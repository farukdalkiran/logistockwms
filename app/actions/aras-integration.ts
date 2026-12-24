"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { requireActor } from "@/lib/auth/page-actor";
import { assertUuid, cleanText } from "@/lib/auth/rules";
import { buildCargoContactSnapshot } from "@/lib/cargo-contact";
import { cargoExportValue, isValidCargoTracking, selectCargoExportRecord, type CargoExportRecord } from "@/lib/cargo-export";

// Service Role ile RLS kalkanlarını delen, tam yetkili Supabase Admin istemcisi
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// Müşteri kişisel verisi içerir. Kural: rolü ne olursa olsun kayıtlı her personel
// yükleyip silebilir; oturumsuz veya profili tanımsız hesap hiçbir işlemi çalıştıramaz.

/**
 * KALKAN DELİCİ MOTOR (PAGINATED FETCH LOOP)
 */
async function fetchAllRows(queryBuilder: any) {
  let allData: any[] = [];
  let from = 0;
  const step = 999;
  let hasMore = true;

  while (hasMore) {
    const { data, error } = await queryBuilder.range(from, from + step);
    if (error) throw error;
    
    if (data && data.length > 0) {
      allData = allData.concat(data);
      from += step + 1;
      if (data.length <= step) hasMore = false; 
    } else {
      hasMore = false;
    }
  }
  return allData;
}

export async function getArasFiles() {
  try {
    await requireActor();
    const { data, error } = await supabaseAdmin
      .from("aras_files")
      .select("id, filename, created_at")
      .order("created_at", { ascending: false });

    if (error) return { success: false, error: `Dosya Çekme Hatası: ${error.message}` };
    return { success: true, data };
  } catch (err: any) {
    return { success: false, error: "Sunucu bağlantı hatası." };
  }
}

export async function deleteArasFile(fileId?: string) {
  try {
    const actor = await requireActor();
    const wipeAll = !fileId || fileId.trim() === "";
    if (!wipeAll) {
      assertUuid(fileId, "Dosya");
      const { error: err1 } = await supabaseAdmin.from("erp_raw_shipments").delete().eq("file_id", fileId);
      if (err1) return { success: false, error: `Kayıt Silme Hatası: ${err1.message}` };
      
      const { error: err2 } = await supabaseAdmin.from("aras_files").delete().eq("id", fileId);
      if (err2) return { success: false, error: `Dosya Silme Hatası: ${err2.message}` };
    } else {
      await supabaseAdmin.from("erp_raw_shipments").delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabaseAdmin.from("aras_files").delete().neq('id', '00000000-0000-0000-0000-000000000000');
    }
    await supabaseAdmin.from("transaction_logs").insert({
      employee_id: actor.employeeId, branch_id: actor.branchId,
      action_type: wipeAll ? "CARGO_DATA_WIPED" : "CARGO_FILE_DELETED",
      description: `Oturum: ${actor.userId}. ${wipeAll ? "Tüm kargo dosyaları silindi." : `Kargo dosyası silindi: ${fileId}`}`,
    });
    revalidatePath("/management/cargo");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: "Silme işlemi sırasında hata oluştu." };
  }
}

/**
 * BARKOD ARAMA MOTORU 
 * HATA DÜZELTİLDİ: "file_id" tablodan kaldırıldığı için Select sorgusundan da çıkarıldı.
 */
export async function getShipmentsByDeliveryNumber(
  deliveryNumber: string,
  fileId?: string
) {
  try {
    await requireActor();
    const search = cleanText(deliveryNumber, 60);

    if (!search) {
      return {
        success: false,
        error: "Delivery Number boş olamaz.",
      };
    }

    let query = supabaseAdmin
      .from("erp_raw_shipments")
      .select(`
        id,
        file_id,
        shipment_number,
        customer_name,
        mobile_number,
        street,
        street_2,
        city,
        region,
        postal_code,
        delivery_number,
        aras_tracking_number,
        is_processed_aras,
        sd_document
      `)
      .eq("delivery_number", search);

    if (fileId?.trim()) {
      query = query.eq("file_id", fileId.trim());
    }

    const { data, error } = await query.order(
      "created_at",
      { ascending: false }
    );

    if (error) {
      return {
        success: false,
        error: `Veritabanı sorgu hatası: ${error.message}`,
      };
    }

    if (!data?.length) {
      return {
        success: false,
        error: "Bu Delivery Number için gönderi bulunamadı.",
      };
    }

    return {
      success: true,
      data,
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Gönderi sorgulanırken hata oluştu.",
    };
  }
}

/**
 * BARKOD KAYDETME VE ÇİFT TABLO SENKRONİZASYON MOTORU
 */
export async function saveArasTracking(deliveryNumber: string, trackingNumber: string, _legacyEmployeeId: string, fileId?: string) {
  try {
    const actor = await requireActor();
    const delivery = cleanText(deliveryNumber, 60);
    if (!delivery) return { success: false, error: "Delivery Number boş olamaz." };
    if (typeof trackingNumber !== "string" || trackingNumber.length > 120) return { success: false, error: "Takip numarası geçersiz." };
    // 1. ADIM: İLK TABLOYU GÜNCELLE VE GÜNCEL VERİYİ GERİ ÇEK (.select().single() ile)
    let query = supabaseAdmin
      .from("erp_raw_shipments")
      .update({
        aras_tracking_number: trackingNumber.trim(),
        is_processed_aras: true,
        processed_at: new Date().toISOString(),
        uploaded_by: actor.employeeId ?? actor.userId
      })
      .eq("delivery_number", delivery);

    if (fileId && fileId.trim() !== "") {
      query = query.eq("file_id", fileId);
    }

    const { data: updatedRecord, error: updateError } = await query.select().single();

    if (updateError) return { success: false, error: `GÜNCELLEME HATASI: ${updateError.message}` };
    if (!updatedRecord) return { success: false, error: "Güncellenecek sipariş bulunamadı!" };

    // 2. ADIM: YENİ KARGO (HEPSİJET/ARAS) VE EKSİK ADRES LOJİĞİ
    const trackingNo = trackingNumber.trim();
    let shipmentNo = updatedRecord.shipment_number ? String(updatedRecord.shipment_number).trim() : "";

    // Hepsijet (CPR) Kontrolü (Büyük/küçük harf duyarsız)
    const isHepsijet = trackingNo.toLowerCase().includes("cpr");

    // Eğer Hepsijet ise Shipment ve Tracking aynı CPR kodu olmalı
    if (isHepsijet) {
      shipmentNo = trackingNo;
    }

    // Eksik Adres Şartı: Sadece "eksik" kelimesi geçiyorsa veya ikisi de tamamen boşsa true olsun.
    // (Eski hasLetter regex'i CPR gibi harfli barkodları bozduğu için tamamen kaldırıldı)
    const isMissingAddress = 
      trackingNo.toLowerCase().includes("eksik") || 
      shipmentNo.toLowerCase().includes("eksik") || 
      (trackingNo === "" && shipmentNo === "");

    // 3. ADIM: İKİNCİ TABLOYA (cargo_records) AKTARILACAK VERİ PAKETİNİ HAZIRLA
    const secondTablePayload = {
      ...buildCargoContactSnapshot(updatedRecord),
      customer_name: updatedRecord.customer_name || "",
      mobile_number: updatedRecord.mobile_number || "",
      sd_document: updatedRecord.sd_document || "",
      delivery_number: updatedRecord.delivery_number || "",
      aras_shipment_number: shipmentNo, // CPR ise trackingNo ile aynı değer gidecek
      aras_tracking_number: trackingNo,
      is_returned: false,
      item_count: 1, // Koli/Kalem başı okutulduğu için 1 geçiyoruz
      missing_address: isMissingAddress,
      created_at: new Date().toISOString()
      // note, batch_id, file_name alanları null kalacak şekilde şemaya uygun bırakıldı
    };

    // 4. ADIM: İKİNCİ TABLOYA YAZ
    const { error: insertError } = await supabaseAdmin
      .from("cargo_records")
      .insert(secondTablePayload);

    if (insertError) {
      return { success: false, error: `CARGO_RECORDS TABLOSUNA AKTARIM HATASI: ${insertError.message}` };
    }

    // 5. ADIM: ZORUNLU İŞLEM LOGU (transaction_logs)
    await supabaseAdmin.from("transaction_logs").insert({
      employee_id: actor.employeeId,
      branch_id: actor.branchId,
      action_type: "KARGO_ESLESTIRME",
      description: `Oturum: ${actor.userId}. Delivery: ${delivery} -> Kargo No: ${trackingNo} eşleştirildi ve cargo_records tablosuna aktarıldı.`
    });

    // İşlem başarılı, UI'ı tazele
    revalidatePath("/management/cargo");
    return { success: true };

  } catch (err: any) {
    console.error("Çift Tablo Yazma Hatası:", err);
    return { success: false, error: "Sunucu bağlantı hatası veya veri uyuşmazlığı." };
  }
}

/** İstatistik satırlarını paralel sayfalarla okur; id sırası sayfalar arasında kayıt atlanmasını önler. */
async function fetchStatsRows(fileId?: string) {
  type StatsRow = { delivery_number: string | null; is_processed_aras: boolean | null; processed_at: string | null };
  const size = 1000;
  const page = (from: number, withCount = false) => {
    let query = supabaseAdmin
      .from("erp_raw_shipments")
      .select("delivery_number, is_processed_aras, processed_at", withCount ? { count: "exact" } : undefined)
      .order("id", { ascending: true })
      .range(from, from + size - 1);
    if (fileId?.trim()) query = query.eq("file_id", fileId.trim());
    return query;
  };
  const first = await page(0, true);
  if (first.error) throw first.error;
  const rows = [...(first.data ?? [])] as StatsRow[];
  const starts: number[] = [];
  for (let from = size; from < (first.count ?? 0); from += size) starts.push(from);
  // Aynı anda en fazla 6 istek: veritabanını yormadan bekleme süresini kısaltır.
  for (let i = 0; i < starts.length; i += 6) {
    const results = await Promise.all(starts.slice(i, i + 6).map((from) => page(from)));
    for (const result of results) {
      if (result.error) throw result.error;
      rows.push(...((result.data ?? []) as StatsRow[]));
    }
  }
  return rows;
}

const istanbulDay = (value: string | Date) =>
  new Date(value).toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });

export async function getKargoStats(fileId?: string) {
  try {
    await requireActor();
    const [data, filesRes] = await Promise.all([
      fetchStatsRows(fileId),
      supabaseAdmin.from("aras_files").select("id", { count: "exact", head: true }),
    ]);

    const uniqueAll = new Set();
    const uniqueProcessed = new Set();
    const uniqueToday = new Set();
    // "Bugün" Türkiye gününe göredir; UTC kullanılınca 00:00-03:00 arası düne yazılıyordu.
    const today = istanbulDay(new Date());
    const recent = Date.now() - 48 * 60 * 60 * 1000;

    data.forEach(row => {
      uniqueAll.add(row.delivery_number);
      if (row.is_processed_aras) {
        uniqueProcessed.add(row.delivery_number);
        if (row.processed_at && Date.parse(row.processed_at) > recent && istanbulDay(row.processed_at) === today) {
          uniqueToday.add(row.delivery_number);
        }
      }
    });

    return {
      success: true,
      totalFiles: filesRes.count || 0,
      total: uniqueAll.size,
      processed: uniqueProcessed.size,
      today: uniqueToday.size
    };
  } catch (e: any) {
    console.error("Stats Error:", e);
    return { success: false, totalFiles: 0, total: 0, processed: 0, today: 0 };
  }
}

export async function getProcessedExportData(fileId?: string) {
  try {
    await requireActor();
    // ERP satırları yalnızca işlenen teslimatları belirler. Gerekçeler cargo_records.note alanındadır.
    let query = supabaseAdmin
      .from("erp_raw_shipments")
      .select("delivery_number,sd_document,file_id,aras_tracking_number")
      .eq("is_processed_aras", true)
      .order("processed_at", { ascending: false });

    if (fileId?.trim()) query = query.eq("file_id", fileId.trim());
    type ShipmentExport = { delivery_number: string; sd_document: string | null; file_id: string | null; aras_tracking_number: string | null };
    const shipments = await fetchAllRows(query) as ShipmentExport[];

    const deliveries = new Map<string, ShipmentExport[]>();
    for (const shipment of shipments) {
      const delivery = shipment.delivery_number?.trim();
      if (!delivery) continue;
      if (!deliveries.has(delivery)) deliveries.set(delivery, []);
      deliveries.get(delivery)!.push(shipment);
    }
    if (deliveries.size === 0) return { success: true, data: [] };

    // Gönderi + SD belgesi aynı değilse, farklı bir kargoya ait notu yazdırma.
    const cargoByDelivery = new Map<string, CargoExportRecord[]>();
    const deliveryNumbers = [...deliveries.keys()];
    for (let i = 0; i < deliveryNumbers.length; i += 150) {
      const batch = deliveryNumbers.slice(i, i + 150);
      const matched = await fetchAllRows(
        supabaseAdmin.from("cargo_records")
          .select("delivery_number,sd_document,aras_tracking_number,missing_address,is_returned,note,file_name,created_at")
          .in("delivery_number", batch)
          .order("created_at", { ascending: false }),
      ) as CargoExportRecord[];
      for (const row of matched) {
        const list = cargoByDelivery.get(row.delivery_number) || [];
        list.push(row);
        cargoByDelivery.set(row.delivery_number, list);
      }
    }

    const { data: fileRows, error: fileError } = await supabaseAdmin.from("aras_files").select("id,filename");
    if (fileError) throw fileError;
    const fileNames = new Map((fileRows || []).map((row) => [row.id, row.filename]));

    const data = [...deliveries].map(([delivery_number, rows]) => {
      const currentFile = fileNames.get(rows[0].file_id || "") || null;
      const record = selectCargoExportRecord(
        cargoByDelivery.get(delivery_number) || [],
        rows.map((row) => row.sd_document || ""),
        currentFile,
      );
      const erpTracking = rows.find((row) => isValidCargoTracking(row.aras_tracking_number))?.aras_tracking_number
        || rows[0].aras_tracking_number;
      return { delivery_number, aras_tracking_number: cargoExportValue(record, erpTracking) };
    });

    return { success: true, data };
  } catch (err) {
    console.error("Kargo çıktı hatası:", err);
    return { success: false, error: "İşlenen kargo verileri alınamadı." };
  }
}

export async function getExactOriginalExportData(fileId?: string) {
  try {
    await requireActor();
    let query = supabaseAdmin
      .from("erp_raw_shipments")
      .select(`
        shipment_number, customer_name, email, mobile_number, street, street_2, 
        city, region, postal_code, country, customer_material, sd_document, 
        delivery_number, material, description_text, quantity, uom, 
        export_price, export_price_currency, local_currency_rate, 
        country_of_origin, commodity_code, net_weight_gm, invoice_number, 
        aras_tracking_number
      `)
      .order("created_at", { ascending: false });

    if (fileId && fileId.trim() !== "") {
      query = query.eq("file_id", fileId);
    }

    const data = await fetchAllRows(query);
    return { success: true, data };
  } catch (err: any) {
    return { success: false, error: "Sunucu hatası." };
  }
}

/**
 * BARKOD PERFORMANS VE GRAFİK MOTORU (Tarih Aralığına Göre)
 */
export async function getPerformanceByDateRange(startDate: string, endDate: string) {
  try {
    await requireActor();
    // Supabase tarafında aralık sorgusu yapabilmek için başlangıç ve bitiş saatlerini belirliyoruz
    const start = `${startDate}T00:00:00.000Z`;
    const end = `${endDate}T23:59:59.999Z`;

    const query = supabaseAdmin
      .from("erp_raw_shipments")
      .select("delivery_number, processed_at")
      .eq("is_processed_aras", true)
      .gte("processed_at", start)
      .lte("processed_at", end);

    // Limit engeline (1000 row) takılmamak için senin yazdığın kalkan delici motoru (pagination) kullanıyoruz
    const data = await fetchAllRows(query);

    if (!data || data.length === 0) {
      return []; // Veri yoksa boş array döner, frontend "İşlem bulunamadı" uyarısını verir
    }

    // Gelen binlerce kaydı Gün bazlı (YYYY-MM-DD) gruplamak için JS Map kullanıyoruz
    const dailyStats = new Map<string, {
      deliveries: Set<string>;
      first_time: string;
      last_time: string;
    }>();

    data.forEach(row => {
      if (!row.processed_at) return;

      const dateObj = new Date(row.processed_at);

      // Vercel server timezone farklarını ezip Türkiye (Istanbul) saatine göre işlem yapıyoruz
      const dateFormatter = new Intl.DateTimeFormat('tr-TR', {
        timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit'
      });
      const parts = dateFormatter.formatToParts(dateObj);
      const day = parts.find(p => p.type === 'day')?.value;
      const month = parts.find(p => p.type === 'month')?.value;
      const year = parts.find(p => p.type === 'year')?.value;
      const dateStr = `${year}-${month}-${day}`; // Frontend'in beklediği Dizi/Map Key Formatı

      // Türkiye saatine göre Saati (HH:mm) alıyoruz
      const timeFormatter = new Intl.DateTimeFormat('tr-TR', {
        timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', hour12: false
      });
      const timeStr = timeFormatter.format(dateObj);

      // O gün için Map'te kayıt yoksa oluştur
      if (!dailyStats.has(dateStr)) {
        dailyStats.set(dateStr, { deliveries: new Set(), first_time: timeStr, last_time: timeStr });
      }

      const dayData = dailyStats.get(dateStr)!;
      dayData.deliveries.add(row.delivery_number); // Unique (Benzersiz) sipariş sayımı için Set kullanıyoruz

      // İlk ve Son işlem saatlerini kıyaslayıp güncelliyoruz
      if (timeStr < dayData.first_time) dayData.first_time = timeStr;
      if (timeStr > dayData.last_time) dayData.last_time = timeStr;
    });

    // Map'i frontend'in beklediği Dizi (Array) formatına çevirip tarihe göre sıralıyoruz
    const result = Array.from(dailyStats.entries()).map(([date, stats]) => ({
      date,
      count: stats.deliveries.size,
      first_time: stats.first_time,
      last_time: stats.last_time
    })).sort((a, b) => a.date.localeCompare(b.date));

    return result;

  } catch (e: any) {
    console.error("Performans verisi çekme hatası:", e);
    return [];
  }
}
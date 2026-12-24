import type { NextRequest } from "next/server";
import { requireActor } from "@/lib/auth/page-actor";
import { isUuid } from "@/lib/auth/rules";
import { matchAddress } from "@/lib/postal-codes";

/** Kaydetme işlemiyle (aras-panel-v2.ts) aynı roller; panel yetkisiz kullanıcıyı baştan uyarır. */
const SAVE_ROLES = ["DEVELOPER", "ADMIN", "ADMNWH", "WAREHOUSE"];
const headers = { "Cache-Control": "private, no-store" };
const fail = (error: string, status: number) => Response.json({ success: false, error }, { status, headers });
const sameText = (a: unknown, b: unknown) =>
  String(a ?? "").trim().toLocaleUpperCase("tr-TR") === String(b ?? "").trim().toLocaleUpperCase("tr-TR");

/**
 * Barkod sorgusu: ERP satırları, varsa işlenmiş kargo kaydı ve resmî mahalle eşleşmesi
 * tek istekte döner. Yalnızca okur; hiçbir kaydı değiştirmez.
 */
export async function GET(request: NextRequest) {
  const deliveryNumber = (request.nextUrl.searchParams.get("delivery") ?? "").trim();
  const requested = request.nextUrl.searchParams.get("fileId");
  const requestedFile = isUuid(requested) ? requested : null;
  if (!/^\d{7,20}$/.test(deliveryNumber)) return fail("Geçerli bir Delivery Number okutun (7-20 hane).", 400);

  let actor;
  try {
    actor = await requireActor();
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Oturum doğrulanamadı.", 401);
  }

  const canSave = SAVE_ROLES.includes(actor.role.toUpperCase());
  const [shipments, stored] = await Promise.all([
    actor.db.from("erp_raw_shipments")
      .select("id,file_id,shipment_number,customer_name,mobile_number,street,street_2,city,region,postal_code,country,delivery_number,aras_tracking_number,is_processed_aras,processed_at,sd_document")
      .eq("delivery_number", deliveryNumber)
      .order("created_at", { ascending: false }),
    canSave
      ? actor.db.from("cargo_records")
        .select("id,customer_name,sd_document,missing_address,is_returned,is_cancelled,aras_tracking_number,note,created_at")
        .eq("delivery_number", deliveryNumber)
        .order("created_at", { ascending: false })
        .limit(50)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (shipments.error || stored.error) {
    console.error("Kargo paneli sorgu hatası:", shipments.error?.message ?? stored.error?.message);
    return fail("Gönderi şu anda sorgulanamadı. Bağlantıyı kontrol edip tekrar deneyin.", 502);
  }

  const all = shipments.data ?? [];
  if (!all.length) return fail("Bu Delivery Number hiçbir profilde bulunamadı.", 404);

  // Seçili profilde yoksa gönderinin bulunduğu profile geçilir; kullanıcı ekranda bilgilendirilir.
  const inRequested = requestedFile ? all.filter((row) => row.file_id === requestedFile) : [];
  const fileId = inRequested.length ? requestedFile : all[0].file_id;
  if (!fileId) return fail("Gönderinin bağlı olduğu dosya profili belirlenemedi.", 409);
  const records = all.filter((row) => row.file_id === fileId);
  const primary = records[0];

  const documents = new Set(records.map((row) => row.sd_document?.trim()).filter(Boolean));
  const related = (stored.data ?? []).filter((row) => documents.has(row.sd_document?.trim()));
  const existing = related.find((row) => sameText(row.customer_name, primary.customer_name)) ?? related[0] ?? null;

  return Response.json({
    success: true,
    records,
    fileId,
    switched: Boolean(requestedFile && fileId !== requestedFile),
    profileIds: [...new Set(all.map((row) => row.file_id).filter(Boolean))],
    existing,
    canSave,
    postal: matchAddress(primary),
  }, { headers });
}

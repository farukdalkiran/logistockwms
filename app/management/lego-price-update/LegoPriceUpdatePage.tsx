"use client";

import { useMemo, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
import {
  ArrowRight, CheckCircle2, CircleAlert, Download,
  FileSpreadsheet, LoaderCircle, PackagePlus, PackageSearch, Search,
  ShieldCheck, UploadCloud, WandSparkles,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import styles from "../_components/CommercialTools.module.css";

type Product = {
  id: string;
  barcode: string;
  sku: string | null;
  name: string;
  lego_net_price: number | null;
};
type ImportRow = {
  key: string;
  rowNumber: number;
  name: string;
  barcode: string;
  sku: string;
  price: number | null;
  duplicate: boolean;
  applied?: "updated" | "created" | "error";
  applyMessage?: string;
};
type PreviewRow = ImportRow & {
  product: Product | null;
  conflict: boolean;
  canCreate: boolean;
  createName: string;
  reason: string;
};
type ParseResult = { rows: ImportRow[]; duplicateCount: number };

function normalise(value: unknown) {
  return String(value ?? "").trim().toLocaleLowerCase("tr-TR")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i").replace(/[^a-z0-9]+/g, " ").trim();
}
function code(value: unknown) {
  return String(value ?? "").trim().replace(/\s+/g, "").toLocaleUpperCase("tr-TR");
}
function parseMoney(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  let text = String(value ?? "").trim().replace(/[₺\s]/g, "");
  if (!text || text === "-" || text === "—") return null;
  if (text.includes(",") && text.includes(".")) text = text.replace(/\./g, "").replace(",", ".");
  else if (text.includes(",")) text = text.replace(",", ".");
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}
function money(value: number | null | undefined) {
  return value == null ? "—" : new Intl.NumberFormat("tr-TR", {
    style: "currency", currency: "TRY", maximumFractionDigits: 2,
  }).format(value);
}
function findColumn(headers: string[], aliases: string[]) {
  const wanted = aliases.map(normalise);
  return headers.findIndex(value => wanted.includes(normalise(value)));
}
function parseFile(file: File): Promise<ParseResult> {
  return file.arrayBuffer().then(buffer => {
    const workbook = XLSX.read(buffer, { type: "array", cellText: true });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) throw new Error("Excel dosyasında sayfa bulunamadı.");
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], {
      header: 1, defval: "", raw: false,
    });
    if (matrix.length < 2) throw new Error("Başlık satırı ve ürün satırları bulunamadı.");
    const headers = matrix[0].map(String);
    const barcodeIndex = findColumn(headers, ["Barkod", "Barcode", "EAN", "EAN Kodu"]);
    const skuIndex = findColumn(headers, ["Satıcı Stok Kodu", "Ürün Kodu", "SKU", "Stok Kodu", "Model Kodu"]);
    const nameIndex = findColumn(headers, ["Ürün İsmi", "Ürün Adı", "Ürün", "Product Name"]);
    const priceIndex = findColumn(headers, [
      "LEGO Fiyat", "LEGO Fiyatı", "LEGO Net Fiyat", "LEGO Alış Fiyatı",
      "LEGO Net Alış Fiyatı", "Lego Maliyet", "Lego Alış", "Net LEGO Fiyatı",
    ]);
    if (barcodeIndex < 0 && skuIndex < 0) {
      throw new Error("Excel'de Barkod veya Satıcı Stok Kodu / Ürün Kodu sütunu bulunmalı.");
    }
    if (priceIndex < 0) {
      throw new Error("LEGO Fiyatı sütunu bulunamadı. Sütun başlığını “LEGO Fiyat” veya “LEGO Net Fiyat” olarak adlandır.");
    }
    const seen = new Set<string>();
    let duplicateCount = 0;
    const rows = matrix.slice(1).map((cells, index) => {
      const barcode = code(barcodeIndex >= 0 ? cells[barcodeIndex] : "");
      const sku = code(skuIndex >= 0 ? cells[skuIndex] : "");
      const identity = barcode ? "b:" + barcode : "s:" + sku;
      const duplicate = Boolean(identity !== "s:" && identity !== "b:" || barcode || sku)
        && seen.has(identity);
      if ((barcode || sku) && duplicate) duplicateCount += 1;
      if (barcode || sku) seen.add(identity);
      return {
        key: String(index) + ":" + (identity || "row"),
        rowNumber: index + 2,
        name: String(nameIndex >= 0 ? cells[nameIndex] ?? "" : "").trim(),
        barcode, sku,
        price: parseMoney(cells[priceIndex]),
        duplicate,
      };
    }).filter(row => row.barcode || row.sku || row.name || row.price != null);
    if (!rows.length) throw new Error("Dosyada ürün satırı bulunamadı.");
    return { rows, duplicateCount };
  });
}

function NavTabs() {
  return <nav className={styles.navTabs} aria-label="Ticari fiyat araçları">
    <Link href="/management/excel-motoru/trendyol-plus-komisyon" className={styles.navTab}><WandSparkles size={14} /> Trendyol Plus Komisyon</Link>
    <Link href="/management/excel-motoru/urun-fiyat-guncelleme" className={styles.navTab + " " + styles.navTabActive}><FileSpreadsheet size={14} /> LEGO Fiyat Güncelleme</Link>
    <Link href="/management/excel-motoru/hamurlabs-transfer" className={styles.navTab}><PackageSearch size={14} /> HamurLabs Transfer</Link>
  </nav>;
}

export default function LegoPriceUpdatePage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [newNameDrafts, setNewNameDrafts] = useState<Record<string, string>>({});
  const [fileName, setFileName] = useState("");
  const [loadingFile, setLoadingFile] = useState(false);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 50;

  async function loadProducts() {
    setLoadingProducts(true);
    try {
      const all: Product[] = [];
      let offset = 0;
      const pageSize = 1000;
      while (true) {
        const { data, error: loadError } = await supabase.from("products")
          .select("id,barcode,sku,name,lego_net_price")
          .order("id", { ascending: true })
          .range(offset, offset + pageSize - 1);
        if (loadError) throw loadError;
        if (!data?.length) break;
        all.push(...data as Product[]);
        if (data.length < pageSize) break;
        offset += pageSize;
      }
      setProducts(all);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Ürün kartları yüklenemedi.");
    } finally {
      setLoadingProducts(false);
    }
  }

  async function onUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setLoadingFile(true);
    setLoadingProducts(true);
    setError("");
    setMessage("");
    try {
      const parsed = await parseFile(file);
      const all: Product[] = [];
      let offset = 0;
      const pageSize = 1000;
      while (true) {
        const { data, error: loadError } = await supabase.from("products")
          .select("id,barcode,sku,name,lego_net_price")
          .order("id", { ascending: true })
          .range(offset, offset + pageSize - 1);
        if (loadError) throw loadError;
        if (!data?.length) break;
        all.push(...data as Product[]);
        if (data.length < pageSize) break;
        offset += pageSize;
      }
      setProducts(all);
      setRows(parsed.rows);
      setDuplicateCount(parsed.duplicateCount);
      setFileName(file.name);
      setMessage(parsed.rows.length.toLocaleString("tr-TR") + " satır okundu. Ürünler barkod ve stok koduyla eşleştirildi; henüz veritabanına yazılmadı.");
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Dosya okunamadı.");
    } finally {
      setLoadingFile(false);
      setLoadingProducts(false);
    }
  }

  const preview = useMemo<PreviewRow[]>(() => {
    const byBarcode = new Map(products.map(product => [code(product.barcode), product]));
    const bySku = new Map(products.filter(product => product.sku).map(product => [code(product.sku), product]));
    return rows.map(row => {
      const barcodeProduct = row.barcode ? byBarcode.get(row.barcode) ?? null : null;
      const skuProduct = row.sku ? bySku.get(row.sku) ?? null : null;
      const conflict = Boolean(barcodeProduct && skuProduct && barcodeProduct.id !== skuProduct.id);
      const product = conflict ? null : barcodeProduct || skuProduct;
      const createName = (newNameDrafts[row.key] ?? row.name).trim();
      const canCreate = !product && !conflict && Boolean(row.barcode && createName);
      let reason = "";
      if (row.duplicate) reason = "Dosyada aynı barkod / kod tekrar ediyor; sonraki satır uygulanmayacak.";
      else if (conflict) reason = "Barkod ve stok kodu farklı ürün kartlarına işaret ediyor.";
      else if (row.price == null || row.price < 0) reason = "LEGO fiyatı boş veya geçersiz.";
      else if (product) reason = "Mevcut ürün kartının LEGO net fiyatı güncellenecek.";
      else if (canCreate) reason = "Yeni ürün kartı açılabilir; barkod ve ürün adı hazır.";
      else reason = "Yeni ürün kartı için barkod ve ürün adı girilmeli.";
      return { ...row, product, conflict, canCreate, createName, reason };
    });
  }, [products, rows, newNameDrafts]);

  const filtered = useMemo(() => {
    const value = search.trim().toLocaleLowerCase("tr-TR");
    if (!value) return preview;
    return preview.filter(row => [
      row.name, row.barcode, row.sku, row.product?.name ?? "",
    ].some(text => text.toLocaleLowerCase("tr-TR").includes(value)));
  }, [preview, search]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visibleRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const validRows = preview.filter(row => !row.duplicate && !row.conflict && row.price != null && row.price >= 0 && (row.product || row.canCreate));
  const updateCount = validRows.filter(row => row.product).length;
  const createCount = validRows.filter(row => !row.product && row.canCreate).length;
  const blockedCount = preview.length - validRows.length;
  const doneCount = rows.filter(row => row.applied === "updated" || row.applied === "created").length;
  const errorCount = rows.filter(row => row.applied === "error").length;

  async function applyImport() {
    if (!validRows.length || processing) return;
    setProcessing(true);
    setError("");
    setMessage("");
    const queue = [...validRows];
    const outcomes = new Map<string, { applied: "updated" | "created" | "error"; applyMessage: string; product?: Product }>();
    async function worker() {
      while (queue.length) {
        const row = queue.shift();
        if (!row) return;
        try {
          if (row.product) {
            const { error: updateError } = await supabase.from("products")
              .update({ lego_net_price: row.price })
              .eq("id", row.product.id);
            if (updateError) throw updateError;
            outcomes.set(row.key, { applied: "updated", applyMessage: "LEGO fiyatı güncellendi." });
          } else {
            const { data, error: insertError } = await supabase.from("products")
              .insert({
                barcode: row.barcode,
                sku: row.sku || null,
                name: row.createName,
                lego_net_price: row.price,
                is_consumable: false,
                is_active: true,
                item_class: "B2B",
                order_unit: "ADET",
              })
              .select("id,barcode,sku,name,lego_net_price")
              .single();
            if (insertError) throw insertError;
            outcomes.set(row.key, {
              applied: "created", applyMessage: "Yeni ürün kartı ve LEGO fiyatı oluşturuldu.",
              product: data as Product,
            });
          }
        } catch (applyError) {
          outcomes.set(row.key, {
            applied: "error",
            applyMessage: applyError instanceof Error ? applyError.message : "İşlem başarısız.",
          });
        }
      }
    }
    try {
      await Promise.all(Array.from({ length: Math.min(6, queue.length) }, () => worker()));
      setRows(current => current.map(row => {
        const outcome = outcomes.get(row.key);
        return outcome ? { ...row, applied: outcome.applied, applyMessage: outcome.applyMessage } : row;
      }));
      const created = [...outcomes.values()].filter(value => value.applied === "created");
      if (created.length) setProducts(current => [...current, ...created.flatMap(value => value.product ? [value.product] : [])]);
      const updatedByKey = new Map(queue.map(row => [row.key, row])); // queue is drained; intentionally no client-side optimistic price mutation.
      const updated = [...outcomes.values()].filter(value => value.applied === "updated").length;
      const failed = [...outcomes.values()].filter(value => value.applied === "error").length;
      setMessage(`${updated} ürün fiyatı güncellendi, ${created.length} yeni ürün kartı açıldı, ${failed} satırda hata oluştu.`);
      if (failed) setError("Hatalı satırlar tabloda açıklamasıyla işaretlendi. Sorunları düzelterek dosyayı tekrar yükleyebilirsin.");
    } finally {
      setProcessing(false);
      await loadProducts();
    }
  }

  function exportPreview() {
    const result = preview.map(row => ({
      "Excel Satırı": row.rowNumber,
      "Ürün İsmi": row.name,
      "Barkod": row.barcode,
      "Satıcı Stok Kodu": row.sku,
      "LEGO Fiyat": row.price,
      "Eşleşen Ürün": row.product?.name ?? "",
      "Mevcut LEGO Fiyatı": row.product?.lego_net_price ?? "",
      "İşlem": row.applied === "updated" ? "Güncellendi" : row.applied === "created" ? "Yeni kart" : row.applied === "error" ? "Hata" : row.product ? "Güncellenecek" : row.canCreate ? "Yeni kart açılacak" : "Engellendi",
      "Açıklama": row.applyMessage ?? row.reason,
    }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(result), "Fiyat Kontrol");
    XLSX.writeFile(workbook, "LEGO_Fiyat_Guncelleme_Kontrol.xlsx");
  }

  return (
    <div className={styles.workspace}>
      <header className={styles.hero}>
        <div className={styles.heroMain}>
          <div>
            <p className={styles.eyebrow}>LogiStock WMS / Ticari Fiyat Araçları</p>
            <h1 className={styles.title}>LEGO Fiyat Ekle / Güncelle</h1>
            <p className={styles.description}>Ürün kodu ve barkod ile eşleşen kartların LEGO net alış fiyatını Excel üzerinden toplu güncelle. Bulunmayan ürünler, gerekli alanlar doluysa yeni kart olarak eklenebilir.</p>
          </div>
          <div className={styles.heroMark}><PackagePlus size={17} /> Katalog fiyat aktarımı</div>
        </div>
      </header>

      <NavTabs />

      <section className={styles.metrics}>
        <div className={styles.metric}><div className={styles.metricLabel}>Okunan satır</div><div className={styles.metricValue}>{preview.length.toLocaleString("tr-TR")}</div><div className={styles.metricHint}>{fileName || "Excel bekleniyor"}</div></div>
        <div className={styles.metric + " " + styles.metricPurple}><div className={styles.metricLabel}>Fiyatı güncellenecek</div><div className={styles.metricValue}>{updateCount.toLocaleString("tr-TR")}</div><div className={styles.metricHint}>Mevcut ürün kartı</div></div>
        <div className={styles.metric + " " + styles.metricOrange}><div className={styles.metricLabel}>Yeni kart açılacak</div><div className={styles.metricValue}>{createCount.toLocaleString("tr-TR")}</div><div className={styles.metricHint}>Barkod + ürün adı mevcut</div></div>
        <div className={styles.metric}><div className={styles.metricLabel}>Kontrol gerekli</div><div className={styles.metricValue}>{blockedCount.toLocaleString("tr-TR")}</div><div className={styles.metricHint}>{duplicateCount} tekrar satırı tespit edildi</div></div>
      </section>

      <section className={styles.panel}>
        <div className={styles.panelHead}>
          <div><div className={styles.panelTitle}><UploadCloud size={16} /> LEGO fiyat Excel'i</div><div className={styles.panelSub}>İlk çalışma sayfası okunur; işlemden önce tüm satırlar önizlenir.</div></div>
          <span className={styles.status}><ShieldCheck size={13} /> Önce kontrol, sonra uygula</span>
        </div>
        <div className={styles.panelBody}>
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.xlsm,.csv" hidden onChange={onUpload} />
          <button type="button" className={styles.dropzone} onClick={() => fileRef.current?.click()} disabled={loadingFile}>
            <span className={styles.dropIcon}>{loadingFile ? <LoaderCircle size={21} className="animate-spin" /> : <FileSpreadsheet size={21} />}</span>
            <span><span className={styles.dropTitle}>{loadingFile ? "Dosya analiz ediliyor…" : "LEGO fiyat Excel dosyasını seç"}</span><span className={styles.dropHint}>{fileName || "Gerekli sütunlar: Barkod veya Ürün Kodu + LEGO Fiyat. Eşleşmeyen yeni kartlarda ürün adını önizlemede girebilirsin."}</span></span>
            <ArrowRight size={16} />
          </button>
          {loadingProducts && <div className={styles.message} style={{ marginTop: 9 }}>Ürün kataloğu yükleniyor…</div>}
          {error && <div className={styles.message + " " + styles.messageError} style={{ marginTop: 9 }}><CircleAlert size={14} style={{ display: "inline", verticalAlign: "-3px" }} /> {error}</div>}
          {message && <div className={styles.message + " " + styles.messageSuccess} style={{ marginTop: 9 }}><CheckCircle2 size={14} style={{ display: "inline", verticalAlign: "-3px" }} /> {message}</div>}
          <div className={styles.info} style={{ marginTop: 10 }}>
            <strong>Çalışma şekli:</strong> Eşleşen ürünlerde yalnızca <code>products.lego_net_price</code> güncellenir. Eşleşmeyen satırda barkod ve ürün adı varsa yeni ürün kartı açılabilir. Barkod / stok kodu çakışması, eksik fiyat, tekrar satır veya zorunlu alan eksikliği olan kayıtlar uygulanmaz.
          </div>
        </div>
      </section>

      <section className={styles.panel}>
        <div className={styles.panelHead}>
          <div><div className={styles.panelTitle}><FileSpreadsheet size={16} /> Yükleme önizlemesi</div><div className={styles.panelSub}>Her satırdaki eski ve yeni LEGO fiyatı işlem öncesi görünür.</div></div>
          <div className={styles.rowActions}>
            <button type="button" className={styles.button} onClick={exportPreview} disabled={!preview.length}><Download size={13} /> Kontrol Excel'i</button>
            <button type="button" className={styles.button + " " + styles.buttonPrimary} onClick={applyImport} disabled={!validRows.length || processing || loadingFile || loadingProducts}>
              {processing ? <LoaderCircle size={13} className="animate-spin" /> : <CheckCircle2 size={13} />} {processing ? "Uygulanıyor…" : "Fiyatları uygula"}
            </button>
          </div>
        </div>
        <div className={styles.toolbar}>
          <div className={styles.searchWrap}><Search size={14} className={styles.searchIcon} /><input className={styles.searchInput} value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Ürün, barkod veya stok kodu ara…" /></div>
          <span className={styles.previewStatus}>{validRows.length.toLocaleString("tr-TR")} uygulanabilir · {blockedCount.toLocaleString("tr-TR")} engelli</span>
        </div>
        <div className={styles.tableWrap}>
          <table className={styles.table} style={{ minWidth: 900 }}>
            <thead><tr><th>Ürün / kod</th><th>Mevcut LEGO fiyatı</th><th>Excel LEGO fiyatı</th><th>İşlem</th><th>Durum / açıklama</th></tr></thead>
            <tbody>
              {visibleRows.map(row => <tr key={row.key}>
                <td>
                  <div className={styles.productName}>{row.product?.name || row.createName || "Yeni ürün adı girilmeli"}</div>
                  {!row.product && !row.conflict && <input
                    className={styles.inlineInput}
                    style={{ width: 230, marginTop: 6, textAlign: "left" }}
                    value={newNameDrafts[row.key] ?? row.name}
                    onChange={event => setNewNameDrafts(current => ({ ...current, [row.key]: event.target.value }))}
                    placeholder="Yeni ürün adı (zorunlu)"
                    aria-label={row.barcode + " için yeni ürün adı"}
                  />}
                  <div className={styles.productCode}>{row.barcode || "Barkod yok"} · {row.sku || "Stok kodu yok"} · Excel satır {row.rowNumber}</div>
                </td>
                <td className={styles.price}>{money(row.product?.lego_net_price)}</td>
                <td className={styles.priceHighlight}>{money(row.price)}</td>
                <td>
                  {row.applied === "updated" ? <span className={styles.status + " " + styles.statusGood}>Güncellendi</span>
                    : row.applied === "created" ? <span className={styles.status + " " + styles.statusGood}>Yeni kart açıldı</span>
                    : row.applied === "error" ? <span className={styles.status + " " + styles.statusBad}>Hata</span>
                    : row.duplicate || row.conflict || row.price == null || row.price < 0 ? <span className={styles.status + " " + styles.statusBad}>Engellendi</span>
                    : row.product ? <span className={styles.status + " " + styles.statusGood}>Fiyat güncelle</span>
                    : row.canCreate ? <span className={styles.status + " " + styles.statusWarn}>Yeni ürün ekle</span>
                    : <span className={styles.status + " " + styles.statusBad}>Eşleşme yok</span>}
                </td>
                <td><span className={styles.productCode}>{row.applyMessage || row.reason}</span></td>
              </tr>)}
              {!filtered.length && <tr><td colSpan={5} className={styles.empty}>{preview.length ? "Aramayla eşleşen satır yok." : "Excel yüklediğinde ürün önizlemesi burada görünecek."}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className={styles.tableFoot}>
          <span>{filtered.length.toLocaleString("tr-TR")} satır · Sayfa {page}/{pageCount} · Tamamlanan {doneCount} · Hatalı {errorCount}</span>
          <div className={styles.rowActions}>
            <span>Ürün kataloğu: {products.length.toLocaleString("tr-TR")}</span>
            <button className={styles.button} type="button" disabled={page <= 1} onClick={() => setPage(value => Math.max(1, value - 1))}>Önceki</button>
            <button className={styles.button} type="button" disabled={page >= pageCount} onClick={() => setPage(value => Math.min(pageCount, value + 1))}>Sonraki</button>
          </div>
        </div>
      </section>

      <div className={styles.notice}>
        Fiyat aktarımı yalnızca “Fiyatları uygula” düğmesine basıldığında yapılır. Yeni ürün kartlarında sistemin zorunlu barkod ve ürün adı alanları doldurulur; SKU boşsa boş bırakılır. Aynı dosyadaki tekrar kayıtlar ikinci kez işlenmez.
      </div>
    </div>
  );
}

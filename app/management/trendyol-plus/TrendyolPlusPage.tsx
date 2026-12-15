"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
import {
  ArrowDownRight, ArrowRight, Calculator, CheckCircle2, CircleAlert,
  Download, FileSpreadsheet, Info, LoaderCircle, PackageSearch, Search,
  Settings2, ShieldCheck, UploadCloud,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import styles from "../_components/CommercialTools.module.css";

type Product = {
  id: string;
  barcode: string;
  sku: string | null;
  name: string;
  lego_net_price: number | null;
  trendyol_target_net_amount: number | null;
};
type ExcelProduct = {
  key: string;
  name: string;
  barcode: string;
  sku: string;
  currentPrice: number | null;
  plusPriceLimit: number | null;
  commission3: number | null;
  commission4: number | null;
  commission7: number | null;
};
type Candidate = {
  label: string;
  days: 3 | 4 | 7;
  rate: number;
  price: number;
  cargo: number;
  net: number;
  gap: number;
  underCap: boolean;
  meetsTarget: boolean;
};
type ResultRow = ExcelProduct & {
  product: Product | null;
  matchConflict: boolean;
  target: number | null;
  candidates: Candidate[];
  best: Candidate | null;
  winner: Candidate | null;
};
type TariffFilter = "all" | "3" | "4" | "7";

const PAGE_SIZE = 50;

function normalise(value: unknown) {
  return String(value ?? "").trim().toLocaleLowerCase("tr-TR")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i").replace(/[^a-z0-9]+/g, " ").trim();
}
function parseMoney(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  let text = String(value ?? "").trim().replace(/[₺\s]/g, "");
  if (!text || text === "-" || text === "—") return null;
  if (text.includes(",") && text.includes(".")) text = text.replace(/\./g, "").replace(",", ".");
  else if (text.includes(",")) text = text.replace(",", ".");
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}
function money(value: number | null | undefined) {
  return value == null ? "—" : new Intl.NumberFormat("tr-TR", {
    style: "currency", currency: "TRY", maximumFractionDigits: 2,
  }).format(value);
}
function percent(value: number | null) {
  return value == null ? "—" : "%" + value.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
}
function code(value: unknown) {
  return String(value ?? "").trim().replace(/\s+/g, "").toLocaleUpperCase("tr-TR");
}
function floorToNine(value: number) {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.max(0, Math.floor((Math.floor(value * 100) / 100 - 9) / 10) * 10 + 9);
}
function headerIndex(headers: string[], exact: string) {
  const wanted = normalise(exact);
  return headers.findIndex(header => normalise(header) === wanted);
}
function occurrences(headers: string[], exact: string) {
  const wanted = normalise(exact);
  return headers.reduce<number[]>((found, header, index) => {
    if (normalise(header) === wanted) found.push(index);
    return found;
  }, []);
}
function readCell(row: unknown[], index: number) {
  return index < 0 ? null : row[index];
}

function parseWorkbook(file: File): Promise<ExcelProduct[]> {
  return file.arrayBuffer().then(buffer => {
    const workbook = XLSX.read(buffer, { type: "array", cellText: true, cellDates: false });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) throw new Error("Excel dosyasında okunabilir sayfa bulunamadı.");
    const sheet = workbook.Sheets[sheetName];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", raw: false });
    if (matrix.length < 2) throw new Error("Excel dosyasında başlık ve ürün satırları bulunamadı.");
    const headers = matrix[0].map(value => String(value ?? ""));
    const offers = occurrences(headers, "Plus Komisyon Teklifi");
    const ix = {
      name: headerIndex(headers, "Ürün İsmi"),
      barcode: headerIndex(headers, "Barkod"),
      sku: headerIndex(headers, "Satıcı Stok Kodu"),
      currentPrice: headerIndex(headers, "Komisyona Esas Fiyat"),
      plusLimit: headerIndex(headers, "Plus Fiyat Üst Limiti"),
      currentCommission: headerIndex(headers, "Güncel Komisyon"),
      offer3: offers[0] ?? -1,
      offer4: offers[1] ?? -1,
    };
    if (ix.barcode < 0 || ix.name < 0 || ix.currentCommission < 0) {
      throw new Error("Dosya başlıkları Trendyol Plus komisyon şablonuyla eşleşmiyor. Ürün İsmi, Barkod ve Güncel Komisyon sütunları gerekli.");
    }
    return matrix.slice(1).map((cells, index) => ({
      key: String(index) + ":" + code(readCell(cells, ix.barcode)),
      name: String(readCell(cells, ix.name) ?? "").trim(),
      barcode: code(readCell(cells, ix.barcode)),
      sku: code(readCell(cells, ix.sku)),
      currentPrice: parseMoney(readCell(cells, ix.currentPrice)),
      plusPriceLimit: parseMoney(readCell(cells, ix.plusLimit)),
      commission3: parseMoney(readCell(cells, ix.offer3)),
      commission4: parseMoney(readCell(cells, ix.offer4)),
      commission7: parseMoney(readCell(cells, ix.currentCommission)),
    })).filter(row => row.barcode || row.name);
  });
}

function calculateCandidate(
  label: string,
  days: 3 | 4 | 7,
  rate: number | null,
  target: number,
  cap: number | null,
  lowCargo: number,
  highCargo: number,
  chargeAboveFiveThousand: boolean,
): Candidate | null {
  if (rate == null || rate < 0 || rate >= 100) return null;
  const possibleFees = chargeAboveFiveThousand ? [lowCargo, highCargo] : [lowCargo, 0];
  const seen = new Set<number>();
  const candidates: Candidate[] = [];
  for (const fee of possibleFees) {
    const price = floorToNine((target + fee) / (1 - rate / 100));
    if (price <= 0 || seen.has(price)) continue;
    seen.add(price);
    const appliedCargo = price > 5000
      ? (chargeAboveFiveThousand ? highCargo : 0)
      : lowCargo;
    if (Math.abs(appliedCargo - fee) > 0.001) continue;
    const net = price * (1 - rate / 100) - appliedCargo;
    const underCap = cap == null || cap <= 0 || price <= cap;
    candidates.push({
      label, days, rate, price, cargo: appliedCargo, net,
      gap: net - target, underCap,
      meetsTarget: net + 0.005 >= target,
    });
  }
  return candidates.sort((a, b) => a.price - b.price)[0] ?? null;
}

function NavTabs({ active }: { active: "tariff" | "lego" }) {
  return (
    <nav className={styles.navTabs} aria-label="Ticari fiyat araçları">
      <Link href="/management/excel-motoru/trendyol-plus-komisyon" className={active === "tariff" ? styles.navTab + " " + styles.navTabActive : styles.navTab}>
        <Calculator size={14} /> Trendyol Plus Komisyon
      </Link>
      <Link href="/management/excel-motoru/urun-fiyat-guncelleme" className={active === "lego" ? styles.navTab + " " + styles.navTabActive : styles.navTab}>
        <FileSpreadsheet size={14} /> LEGO Fiyat Güncelleme
      </Link>
      <Link href="/management/excel-motoru/hamurlabs-transfer" className={styles.navTab}>
        <PackageSearch size={14} /> HamurLabs Transfer
      </Link>
    </nav>
  );
}

export default function TrendyolPlusPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [excelRows, setExcelRows] = useState<ExcelProduct[]>([]);
  const [fileName, setFileName] = useState("");
  const [loadingFile, setLoadingFile] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [lowCargo, setLowCargo] = useState("");
  const [highCargo, setHighCargo] = useState("");
  const [chargeAboveFiveThousand, setChargeAboveFiveThousand] = useState(true);
  const [query, setQuery] = useState("");
  const [tariffFilter, setTariffFilter] = useState<TariffFilter>("all");
  const [page, setPage] = useState(1);
  const [targetDrafts, setTargetDrafts] = useState<Record<string, string>>({});
  const [savingTarget, setSavingTarget] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadProducts() {
      setProductsLoading(true);
      try {
        const all: Product[] = [];
        let from = 0;
        const pageSize = 1000;
        while (true) {
          const { data, error } = await supabase.from("products")
            .select("id,barcode,sku,name,lego_net_price,trendyol_target_net_amount")
            .order("id", { ascending: true })
            .range(from, from + pageSize - 1);
          if (error) throw error;
          if (!data?.length) break;
          all.push(...data as Product[]);
          if (data.length < pageSize) break;
          from += pageSize;
        }
        if (active) setProducts(all);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "Ürün kartları yüklenemedi.");
      } finally {
        if (active) setProductsLoading(false);
      }
    }
    loadProducts();
    return () => { active = false; };
  }, []);

  const lowParsed = parseMoney(lowCargo);
  const highParsed = parseMoney(highCargo);
  const cargoSettingsReady = lowParsed != null && lowParsed >= 0
    && (!chargeAboveFiveThousand || (highParsed != null && highParsed >= 0));

  const calculated = useMemo<ResultRow[]>(() => {
    const byBarcode = new Map(products.map(product => [code(product.barcode), product]));
    const bySku = new Map(products.filter(product => product.sku).map(product => [code(product.sku), product]));
    const low = Math.max(0, lowParsed ?? 0);
    const high = Math.max(0, highParsed ?? 0);
    return excelRows.map(row => {
      const barcodeProduct = row.barcode ? byBarcode.get(row.barcode) ?? null : null;
      const skuProduct = row.sku ? bySku.get(row.sku) ?? null : null;
      const matchConflict = Boolean(barcodeProduct && skuProduct && barcodeProduct.id !== skuProduct.id);
      const product = matchConflict ? null : barcodeProduct || skuProduct;
      const target = product
        ? targetDrafts[product.id] !== undefined
          ? parseMoney(targetDrafts[product.id])
          : product.trendyol_target_net_amount
        : null;
      const candidateSet: Candidate[] = target == null || target < 0 || !cargoSettingsReady ? [] : [
        calculateCandidate("3 Gün", 3, row.commission3, target, row.plusPriceLimit, low, high, chargeAboveFiveThousand),
        calculateCandidate("4 Gün", 4, row.commission4, target, row.plusPriceLimit, low, high, chargeAboveFiveThousand),
        calculateCandidate("7 Gün / Güncel", 7, row.commission7, target, row.plusPriceLimit, low, high, chargeAboveFiveThousand),
      ].filter((candidate): candidate is Candidate => candidate !== null);
      const eligible = candidateSet.filter(candidate => candidate.underCap && candidate.meetsTarget);
      const winner = eligible.sort((a, b) => a.price - b.price || a.rate - b.rate)[0] ?? null;
      const best = winner || candidateSet
        .sort((a, b) => Math.abs(a.gap) - Math.abs(b.gap) || Number(b.underCap) - Number(a.underCap) || a.price - b.price)[0] || null;
      return { ...row, product, matchConflict, target, candidates: candidateSet, best, winner };
    });
  }, [products, excelRows, lowCargo, highCargo, chargeAboveFiveThousand, targetDrafts, cargoSettingsReady, lowParsed, highParsed]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr-TR");
    return calculated.filter(row => {
      if (tariffFilter !== "all" && String(row.winner?.days ?? row.best?.days ?? "") !== tariffFilter) return false;
      return !q || [row.name, row.barcode, row.sku, row.product?.name ?? ""]
        .some(value => value.toLocaleLowerCase("tr-TR").includes(q));
    });
  }, [calculated, query, tariffFilter]);
  useEffect(() => setPage(1), [query, tariffFilter, excelRows.length]);

  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const readyCount = calculated.filter(row => row.winner).length;
  const missingTargetCount = calculated.filter(row => row.product && row.target == null).length;
  const unmatchedCount = calculated.filter(row => !row.product || row.matchConflict).length;
  const notCoveredCount = calculated.filter(row => row.product && row.target != null && !row.winner).length;

  async function onUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    setMessage("");
    setLoadingFile(true);
    try {
      const rows = await parseWorkbook(file);
      setExcelRows(rows);
      setFileName(file.name);
      setTargetDrafts({});
      setMessage(rows.length.toLocaleString("tr-TR") + " satır okundu. Ürün kartları barkod ve satıcı stok koduyla eşleştirildi.");
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Excel dosyası okunamadı.");
    } finally {
      setLoadingFile(false);
    }
  }

  async function saveTarget(product: Product) {
    const raw = targetDrafts[product.id];
    const value = raw == null ? product.trendyol_target_net_amount : parseMoney(raw);
    if (raw != null && value == null) {
      setError(product.name + " için hedef tutar sayı olarak girilmeli.");
      return;
    }
    if (value != null && value < 0) {
      setError("Hedef tutar negatif olamaz.");
      return;
    }
    setSavingTarget(product.id);
    setError("");
    try {
      const { error: updateError } = await supabase.from("products")
        .update({ trendyol_target_net_amount: value })
        .eq("id", product.id);
      if (updateError) throw updateError;
      setProducts(current => current.map(item => item.id === product.id
        ? { ...item, trendyol_target_net_amount: value } : item));
      setTargetDrafts(current => {
        const next = { ...current };
        delete next[product.id];
        return next;
      });
      setMessage(product.name + " için hedef elde kalacak tutar kaydedildi.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Hedef tutar kaydedilemedi.");
    } finally {
      setSavingTarget(null);
    }
  }

  function exportResults() {
    const exportRows = filtered.map(row => ({
      "Ürün İsmi": row.name,
      "Barkod": row.barcode,
      "Satıcı Stok Kodu": row.sku,
      "Hedef Elde Kalacak Tutar": row.target,
      "Seçilen Tarife": row.winner?.label ?? row.best?.label ?? "Uygun tarife yok",
      "Komisyon (%)": row.winner?.rate ?? row.best?.rate ?? null,
      "Önerilen Fiyat": row.winner?.price ?? row.best?.price ?? null,
      "Kargo": row.winner?.cargo ?? row.best?.cargo ?? null,
      "Net Elde Kalır": row.winner?.net ?? row.best?.net ?? null,
      "Hedef Farkı": row.winner?.gap ?? row.best?.gap ?? null,
      "Durum": row.winner ? "Hedefi karşılıyor" : "Hedef karşılanmıyor / kontrol gerekli",
    }));
    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.json_to_sheet(exportRows);
    XLSX.utils.book_append_sheet(workbook, sheet, "Plus Fiyat Önerileri");
    XLSX.writeFile(workbook, "Trendyol_Plus_Fiyat_Onerileri.xlsx");
  }

  return (
    <div className={styles.workspace}>
      <header className={styles.hero}>
        <div className={styles.heroMain}>
          <div>
            <p className={styles.eyebrow}>LogiStock WMS / Ticari Fiyat Araçları</p>
            <h1 className={styles.title}>Trendyol Plus Komisyon Tarifesi</h1>
            <p className={styles.description}>Trendyol Excel tarifesini oku, hedef net tutara göre 3 / 4 / 7 günlük seçenekleri hesapla ve küsuratı aşağı doğru 9 ile biten satış fiyatına indir.</p>
          </div>
          <div className={styles.heroMark}><Calculator size={17} /> Plus fiyat simülatörü</div>
        </div>
      </header>

      <NavTabs active="tariff" />

      <section className={styles.metrics}>
        <div className={styles.metric}><div className={styles.metricLabel}>Excel ürün satırı</div><div className={styles.metricValue}>{excelRows.length.toLocaleString("tr-TR")}</div><div className={styles.metricHint}>{fileName || "Dosya bekleniyor"}</div></div>
        <div className={styles.metric + " " + styles.metricPurple}><div className={styles.metricLabel}>Hedefi karşılayan</div><div className={styles.metricValue}>{readyCount.toLocaleString("tr-TR")}</div><div className={styles.metricHint}>Üst limit içinde, net hedef tamam</div></div>
        <div className={styles.metric + " " + styles.metricOrange}><div className={styles.metricLabel}>Hedef tutar eksik</div><div className={styles.metricValue}>{notCoveredCount.toLocaleString("tr-TR")}</div><div className={styles.metricHint}>Tarife veya fiyat limiti yetersiz</div></div>
        <div className={styles.metric}><div className={styles.metricLabel}>Eşleşmeyen ürün</div><div className={styles.metricValue}>{unmatchedCount.toLocaleString("tr-TR")}</div><div className={styles.metricHint}>{missingTargetCount.toLocaleString("tr-TR")} üründe hedef tutar tanımlı değil</div></div>
      </section>

      <section className={styles.panel}>
        <div className={styles.panelHead}>
          <div><div className={styles.panelTitle}><UploadCloud size={16} /> Komisyon Excel'i ve kargo ayarları</div><div className={styles.panelSub}>Trendyol Plus dışa aktarılan çalışma sayfasının ilk sekmesi okunur.</div></div>
          <span className={styles.status}><ShieldCheck size={13} /> Önizleme / manuel onay</span>
        </div>
        <div className={styles.panelBody}>
          <div className={styles.uploadGrid}>
            <div>
              <input ref={fileRef} type="file" accept=".xlsx,.xls,.xlsm" onChange={onUpload} hidden />
              <button type="button" className={styles.dropzone} onClick={() => fileRef.current?.click()} disabled={loadingFile}>
                <span className={styles.dropIcon}>{loadingFile ? <LoaderCircle size={21} className="animate-spin" /> : <FileSpreadsheet size={21} />}</span>
                <span><span className={styles.dropTitle}>{loadingFile ? "Excel okunuyor..." : "Trendyol Plus Excel dosyasını seç"}</span><span className={styles.dropHint}>{fileName || "XLSX / XLS · Ürün İsmi, Barkod ve komisyon sütunları gerekli."}</span></span>
                <ArrowRight size={16} />
              </button>
            </div>
            <div className={styles.settings}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>5.000 TL ALTINDA KARGO</span>
                <input className={styles.numberInput} type="number" min="0" step="0.01" value={lowCargo} onChange={e => setLowCargo(e.target.value)} />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>5.000 TL ÜZERİNDE KARGO</span>
                <input className={styles.numberInput} type="number" min="0" step="0.01" value={highCargo} onChange={e => setHighCargo(e.target.value)} disabled={!chargeAboveFiveThousand} />
              </label>
              <label className={styles.toggleLine} style={{ gridColumn: "1 / -1" }}>
                <input type="checkbox" checked={chargeAboveFiveThousand} onChange={e => setChargeAboveFiveThousand(e.target.checked)} />
                5.000 TL üzerine kargo hesapla
              </label>
            </div>
          </div>
          <div className={styles.info} style={{ marginTop: 11 }}>
            <Info size={13} style={{ display: "inline", verticalAlign: "-2px" }} /> 3 ve 4 günlük oranlar, Excel'deki aynı adlı iki “Plus Komisyon Teklifi” sütununun sırasından alınır. Şablonda ayrıca 7 günlük teklif oranı bulunmadığı için 7 günlük seçenek “Güncel Komisyon” üzerinden simüle edilir. Fiyatlar her zaman aşağı yuvarlanarak 9 ile biter.
          </div>
          {!cargoSettingsReady && <div className={styles.message + " " + styles.messageError} style={{ marginTop: 10 }}>Hesaplamanın başlaması için 5.000 TL altı kargo tutarını gir; “5.000 TL üzerine kargo hesapla” açıksa üst kargo tutarını da gir.</div>}
          {productsLoading && <div className={styles.message} style={{ marginTop: 10 }}>Ürün kartları ve kayıtlı hedef net tutarlar yükleniyor…</div>}
          {error && <div className={styles.message + " " + styles.messageError} style={{ marginTop: 10 }}><CircleAlert size={14} style={{ display: "inline", verticalAlign: "-3px" }} /> {error}</div>}
          {message && <div className={styles.message + " " + styles.messageSuccess} style={{ marginTop: 10 }}><CheckCircle2 size={14} style={{ display: "inline", verticalAlign: "-3px" }} /> {message}</div>}
        </div>
      </section>

      <section className={styles.panel}>
        <div className={styles.panelHead}>
          <div><div className={styles.panelTitle}><Settings2 size={16} /> Hedef net tutar ve fiyat simülasyonu</div><div className={styles.panelSub}>Hedef tutar ürün kartındaki ayrı alanda saklanır; LEGO alış fiyatı ile karıştırılmaz.</div></div>
          <button className={styles.button} type="button" onClick={exportResults} disabled={!calculated.length}><Download size={14} /> Excel çıktısı</button>
        </div>
        <div className={styles.toolbar}>
          <div className={styles.searchWrap}><Search size={14} className={styles.searchIcon} /><input className={styles.searchInput} value={query} onChange={e => setQuery(e.target.value)} placeholder="Ürün adı, barkod veya stok kodu ara…" /></div>
          {(["all", "3", "4", "7"] as TariffFilter[]).map(value => <button key={value} type="button" onClick={() => setTariffFilter(value)} className={tariffFilter === value ? styles.pill + " " + styles.pillActive : styles.pill}>{value === "all" ? "Tüm tarifeler" : value + " gün"}</button>)}
        </div>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead><tr>
              <th>Ürün / eşleşme</th><th>Hedef net tutar</th><th>3 gün</th><th>4 gün</th><th>7 gün</th><th>Önerilen fiyat</th><th>Net elde kalır</th><th>Tarife</th><th>Durum</th>
            </tr></thead>
            <tbody>
              {visible.map(row => {
                const draft = row.product ? targetDrafts[row.product.id] : undefined;
                const saving = row.product?.id === savingTarget;
                const selected = row.winner || row.best;
                return <tr key={row.key}>
                  <td>
                    <div className={styles.productName}>{row.name || row.product?.name || "İsimsiz ürün"}</div>
                    <div className={styles.productCode}>{row.barcode || "Barkod yok"} · {row.sku || "SKU yok"}</div>
                    {row.matchConflict ? <span className={styles.status + " " + styles.statusBad}>Barkod / SKU çakışıyor</span> : row.product ? <span className={styles.status + " " + styles.statusGood}>Ürün kartı eşleşti</span> : <span className={styles.status + " " + styles.statusWarn}>Ürün kartı bulunamadı</span>}
                  </td>
                  <td>
                    {row.product ? <div className={styles.rowActions}>
                      <input className={styles.inlineInput} type="text" inputMode="decimal"
                        value={draft !== undefined ? draft : row.product.trendyol_target_net_amount ?? ""}
                        placeholder="Hedef tutar"
                        onChange={e => setTargetDrafts(current => ({ ...current, [row.product!.id]: e.target.value }))} />
                      <button type="button" className={styles.button} disabled={saving || draft === undefined}
                        onClick={() => saveTarget(row.product!)}>{saving ? <LoaderCircle size={12} className="animate-spin" /> : "Kaydet"}</button>
                    </div> : <span className={styles.status}>Eşleştirme gerekli</span>}
                    <div className={styles.productCode}>{money(row.target)}</div>
                  </td>
                  {[3,4,7].map(days => {
                    const candidate = row.candidates.filter(item => item.days === days)
                      .sort((a,b) => Number(b.underCap && b.meetsTarget) - Number(a.underCap && a.meetsTarget) || a.price - b.price)[0];
                    return <td key={days}>{candidate ? <><div className={styles.price}>{percent(candidate.rate)}</div><div className={styles.productCode}>{money(candidate.price)}</div></> : <span className={styles.productCode}>—</span>}</td>;
                  })}
                  <td>{selected ? <div className={styles.priceHighlight}>{money(selected.price)}</div> : <span>—</span>}{selected && <div className={styles.productCode}>Kargo: {money(selected.cargo)}</div>}</td>
                  <td>{selected ? <><div className={styles.price}>{money(selected.net)}</div><div className={styles.productCode}>Hedef farkı: {money(selected.gap)}</div></> : "—"}</td>
                  <td>{selected ? <span className={styles.status}>{selected.label} · %{selected.rate.toLocaleString("tr-TR")}</span> : <span className={styles.status}>Uygun değil</span>}</td>
                  <td>
                    {row.winner ? <span className={styles.status + " " + styles.statusGood}><CheckCircle2 size={11} /> Kurtarıyor</span>
                      : row.product && row.target == null ? <span className={styles.status + " " + styles.statusWarn}>Hedef girilmeli</span>
                      : selected ? <span className={styles.status + " " + styles.statusBad}><ArrowDownRight size={11} /> {selected.underCap ? money(Math.abs(selected.gap)) + " eksik" : "Üst limit aşıldı"}</span>
                      : <span className={styles.status + " " + styles.statusBad}>Tarife yok</span>}
                  </td>
                </tr>;
              })}
              {!visible.length && <tr><td colSpan={9} className={styles.empty}>{excelRows.length ? "Filtreye uygun satır bulunamadı." : "Başlamak için Trendyol Plus Excel dosyanı yükle."}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className={styles.tableFoot}>
          <span>{filtered.length.toLocaleString("tr-TR")} satır · Sayfa {page}/{pageCount} · Ürün kartı yüklenenler: {products.length.toLocaleString("tr-TR")}</span>
          <div className={styles.rowActions}>
            <button className={styles.button} type="button" disabled={page <= 1} onClick={() => setPage(value => Math.max(1,value-1))}>Önceki</button>
            <button className={styles.button} type="button" disabled={page >= pageCount} onClick={() => setPage(value => Math.min(pageCount,value+1))}>Sonraki</button>
          </div>
        </div>
      </section>

      <div className={styles.notice}>
        <strong>Hesaplama notu:</strong> Net elde kalır tutarı = önerilen satış fiyatı − komisyon − seçilen kargo bedeli. “Kurtarıyor” etiketi yalnızca net tutar hedefini ve Excel'deki Plus fiyat üst limitini aynı anda karşılayan tarifeye verilir. Aşağı yuvarlama nedeniyle hedefin altında kalan fark ayrıca gösterilir; otomatik fiyat veya ürün kartı güncellemesi yapılmaz.
      </div>
    </div>
  );
}

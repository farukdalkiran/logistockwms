"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import * as XLSX from "xlsx";
import {
  ArrowLeft, ArrowRightLeft, Building2, Check, ChevronDown, FileSpreadsheet,
  Files, LoaderCircle, Package, Plus, RefreshCw, Trash2, UploadCloud, X
} from "lucide-react";

type Branch = { id: string; name: string; type: string };
type Item = { barcode: string; quantity: number; productId?: string; sku?: string; name: string; valid: boolean };
type FileSummary = { name: string; rows: number; quantity: number };

const normalizeBarcode = (value: unknown) => {
  if (typeof value === "number") return Number.isFinite(value) ? value.toLocaleString("fullwide", { useGrouping: false }) : "";
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (/^\d+(?:\.\d+)?e\+\d+$/i.test(raw)) {
    const numeric = Number(raw);
    return Number.isFinite(numeric) ? numeric.toLocaleString("fullwide", { useGrouping: false }) : raw;
  }
  return raw.replace(/\s+/g, "");
};

const readQuantity = (value: unknown) => {
  if (typeof value === "number") return Number.isFinite(value) ? Math.floor(value) : 0;
  const raw = String(value ?? "").trim();
  if (!raw) return 0;
  const normalized = raw.replace(/\.(?=\d{3}(?:\D|$))/g, "").replace(",", ".");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? Math.floor(parsed) : 0;
};

export default function MergeTransfersPage() {
  const router = useRouter();
  const params = useSearchParams();
  const empId = params.get("empId") || "";
  const empName = params.get("empName") || "Personel";
  const branchName = params.get("branch") || "Terminal";
  const inputRef = useRef<HTMLInputElement>(null);

  const [branches, setBranches] = useState<Branch[]>([]);
  const [fromBranchId, setFromBranchId] = useState("");
  const [toBranchId, setToBranchId] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [fileSummaries, setFileSummaries] = useState<FileSummary[]>([]);
  const [isReading, setIsReading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      const [{ data: branchRows, error: branchError }, { data: employee, error: employeeError }] = await Promise.all([
        supabase.from("branches").select("id,name,type").order("name"),
        supabase.from("employees").select("branch_id").eq("id", empId).single(),
      ]);
      if (!active) return;
      if (branchError || employeeError) {
        setError("Şube veya personel bilgisi alınamadı. Terminal oturumunuzu kontrol edin.");
        return;
      }
      setBranches(branchRows || []);
      setFromBranchId(employee?.branch_id || "");
    };
    if (empId) void load();
    return () => { active = false; };
  }, [empId]);

  const totalQuantity = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);
  const validItems = useMemo(() => items.filter(item => item.valid && item.productId && item.quantity > 0), [items]);
  const validQuantity = useMemo(() => validItems.reduce((sum, item) => sum + item.quantity, 0), [validItems]);
  const targetName = branches.find(branch => branch.id === toBranchId)?.name || "Mağaza seçilmedi";
  const sourceName = branches.find(branch => branch.id === fromBranchId)?.name || branchName;

  const selectFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files || []);
    if (selected.length) {
      setFiles(current => [...current, ...selected.filter(file => !current.some(existing => existing.name === file.name && existing.size === file.size))]);
      setItems([]);
      setFileSummaries([]);
      setReviewOpen(false);
      setError("");
    }
    event.target.value = "";
  };

  const removeFile = (index: number) => {
    setFiles(current => current.filter((_, currentIndex) => currentIndex !== index));
    setItems([]);
    setFileSummaries([]);
    setReviewOpen(false);
  };

  const analyzeFiles = async () => {
    if (!files.length) return setError("Bir veya daha fazla Excel dosyası seçin.");
    if (!fromBranchId || !toBranchId) return setError("Çıkış ve hedef mağazayı seçin.");
    if (fromBranchId === toBranchId) return setError("Çıkış ve hedef mağaza aynı olamaz.");

    setIsReading(true);
    setError("");
    try {
      const aggregate = new Map<string, number>();
      const summaries: FileSummary[] = [];
      let missingBarcode = 0;
      let ignoredRows = 0;

      for (const file of files) {
        const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
        const sheetName = workbook.SheetNames[0];
        if (!sheetName) throw new Error(file.name + ": Excel sayfası bulunamadı.");
        const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, defval: "" }) as unknown[][];
        let barcodeIndex = -1;
        let quantityIndex = -1;
        let startRow = -1;

        for (let rowIndex = 0; rowIndex < Math.min(25, rows.length); rowIndex++) {
          const headers = rows[rowIndex].map(value => String(value ?? "").trim().toLocaleLowerCase("tr-TR"));
          const barcode = headers.findIndex(value => ["barkod", "barcode"].includes(value));
          const quantity = headers.findIndex(value => ["net adet", "miktar", "adet", "quantity", "qty"].includes(value));
          if (barcode >= 0 && quantity >= 0) {
            barcodeIndex = barcode;
            quantityIndex = quantity;
            startRow = rowIndex + 1;
            break;
          }
        }
        if (startRow < 0) throw new Error(file.name + ": 'Barkod' ve 'Net Adet/Miktar' sütunları bulunamadı.");

        let fileRows = 0;
        let fileQuantity = 0;
        for (let rowIndex = startRow; rowIndex < rows.length; rowIndex++) {
          const row = rows[rowIndex];
          const barcode = normalizeBarcode(row[barcodeIndex]);
          const quantity = readQuantity(row[quantityIndex]);
          if (!barcode && quantity <= 0) continue;
          if (!barcode && quantity > 0) { missingBarcode++; ignoredRows++; continue; }
          if (quantity <= 0) { ignoredRows++; continue; }
          aggregate.set(barcode, (aggregate.get(barcode) || 0) + quantity);
          fileRows++;
          fileQuantity += quantity;
        }
        summaries.push({ name: file.name, rows: fileRows, quantity: fileQuantity });
      }

      if (!aggregate.size) throw new Error("Dosyalarda geçerli barkod ve adet satırı bulunamadı.");
      const barcodes = Array.from(aggregate.keys());
      const products: any[] = [];
      for (let index = 0; index < barcodes.length; index += 100) {
        const { data, error: productError } = await supabase
          .from("products").select("id,barcode,sku,name").in("barcode", barcodes.slice(index, index + 100));
        if (productError) throw productError;
        products.push(...(data || []));
      }

      const validated: Item[] = Array.from(aggregate.entries()).map(([barcode, quantity]) => {
        const product = products.find(row => normalizeBarcode(row.barcode) === barcode);
        return {
          barcode, quantity, productId: product?.id, sku: product?.sku,
          name: product?.name || "Sistemde bulunamadı", valid: !!product,
        };
      }).sort((a, b) => a.name.localeCompare(b.name, "tr"));
      setItems(validated);
      setFileSummaries(summaries);
      setReviewOpen(true);
      if (missingBarcode || ignoredRows) setError(`Kontrol notu: ${missingBarcode} barkodsuz satır atlandı; ${ignoredRows - missingBarcode} geçersiz/boş miktar satırı atlandı.`);
    } catch (cause: any) {
      setError(cause?.message || "Excel dosyaları okunurken hata oluştu.");
    } finally {
      setIsReading(false);
    }
  };

  const createMergedTransfer = async () => {
    if (!validItems.length) return setError("Kaydedilebilecek eşleşmiş ürün bulunamadı.");
    setIsSaving(true);
    setError("");
    let transferId: string | null = null;
    try {
      const { data: latest, error: latestError } = await supabase.from("transfers")
        .select("transfer_code").like("transfer_code", "LGS%")
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (latestError) throw latestError;
      const latestNumber = Number(String(latest?.transfer_code || "LGS1000").replace(/^LGS/i, ""));
      const transferCode = `LGS${Math.max(1000, Number.isFinite(latestNumber) ? latestNumber : 1000) + 1}`;

      const { data: transfer, error: transferError } = await supabase.from("transfers").insert({
        transfer_code: transferCode, status: "Bekliyor",
        from_branch_id: fromBranchId, to_branch_id: toBranchId,
        picker_employee_id: empId,
      }).select("id").single();
      if (transferError) throw transferError;
      transferId = transfer.id;

      const rows = validItems.map(item => ({
        transfer_id: transfer.id, product_id: item.productId,
        requested_qty: item.quantity, approved_qty: item.quantity,
        sent_qty: 0, received_qty: 0, status: "Bekliyor",
      }));
      const { error: itemError } = await supabase.from("transfer_items").insert(rows);
      if (itemError) throw itemError;

      const { error: logError } = await supabase.from("transaction_logs").insert({
        employee_id: empId, branch_id: fromBranchId,
        action_type: "EXCEL_TRANSFER_MERGED_CREATED",
        description: `${transferCode} numaralı mağaza transferi ${files.length} Excel dosyası birleştirilerek oluşturuldu.`,
        new_value: `${validItems.length} SKU | ${validQuantity} adet | Hedef: ${targetName}`,
      });
      if (logError) throw logError;

      setReviewOpen(false);
      alert(`${transferCode} oluşturuldu. ${files.length} dosya tek transferde birleştirildi.`);
      router.push(`/terminal/menu?empId=${encodeURIComponent(empId)}&empName=${encodeURIComponent(empName)}&branch=${encodeURIComponent(branchName)}`);
    } catch (cause: any) {
      if (transferId) await supabase.from("transfers").delete().eq("id", transferId);
      setError(cause?.message || "Transfer kaydedilemedi.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f4f6fb] font-['Quicksand'] text-slate-800">
      <header className="bg-gradient-to-r from-[#0b1120] via-[#171b36] to-[#382052] text-white shadow-lg">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-4">
          <button onClick={() => router.back()} className="rounded-md border border-white/15 bg-white/5 p-2 text-slate-200 hover:bg-white/10" aria-label="Geri dön"><ArrowLeft size={19}/></button>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-emerald-300"><Files size={22}/></div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-[.18em] text-violet-200">Toplu transfer aracı</p>
            <h1 className="text-lg font-black tracking-tight">Mağaza Transferlerini Birleştir</h1>
          </div>
          <FileSpreadsheet className="hidden text-emerald-300 sm:block" size={25}/>
        </div>
      </header>

      <div className="mx-auto flex max-w-4xl flex-col gap-4 px-4 py-5">
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <ArrowRightLeft className="text-violet-600" size={18}/>
            <h2 className="text-sm font-black">Transfer rotası</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">Çıkış deposu</p>
              <div className="flex items-center gap-2 text-sm font-bold"><Building2 size={16} className="text-slate-500"/>{sourceName}</div>
            </div>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Hedef mağaza</span>
              <span className="relative block">
                <select value={toBranchId} onChange={event => setToBranchId(event.target.value)} className="w-full appearance-none rounded-lg border border-slate-300 bg-white px-3 py-3 pr-9 text-sm font-bold outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100">
                  <option value="">Mağaza seçin…</option>
                  {branches.filter(branch => branch.id !== fromBranchId).map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-3.5 text-slate-400" size={16}/>
              </span>
            </label>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">Yüklenen tüm dosyalar tek hedef mağazaya, tek LGS transfer kodu altında kaydedilir.</p>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div><h2 className="text-sm font-black">Excel dosyaları</h2><p className="mt-0.5 text-[11px] text-slate-500">Birden fazla mağaza transfer Excel'ini birlikte seçin.</p></div>
            <span className="rounded-md bg-emerald-50 px-2 py-1 text-[10px] font-black text-emerald-700"><FileSpreadsheet className="mr-1 inline" size={13}/>.XLSX</span>
          </div>
          <input ref={inputRef} type="file" accept=".xlsx,.xls" multiple className="hidden" onChange={selectFiles}/>
          <button onClick={() => inputRef.current?.click()} className="flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-violet-200 bg-violet-50/50 px-4 py-7 text-center transition hover:border-violet-400 hover:bg-violet-50">
            <UploadCloud size={27} className="mb-2 text-violet-600"/>
            <span className="text-sm font-black text-slate-800">Excel dosyalarını seç</span>
            <span className="mt-1 text-[11px] text-slate-500">Birden fazla dosya seçilebilir · Barkod + Net Adet</span>
          </button>
          {files.length > 0 && <div className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
            {files.map((file, index) => <div key={file.name + file.size} className="flex items-center gap-2 px-3 py-2.5">
              <FileSpreadsheet size={17} className="shrink-0 text-emerald-600"/>
              <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-700">{file.name}</span>
              <span className="text-[10px] text-slate-400">{(file.size / 1024).toFixed(0)} KB</span>
              <button onClick={() => removeFile(index)} aria-label={file.name + " dosyasını kaldır"} className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={15}/></button>
            </div>)}
          </div>}
          <button disabled={!files.length || isReading} onClick={analyzeFiles} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[#0b1120] px-4 py-3 text-sm font-black text-white transition hover:bg-violet-950 disabled:cursor-not-allowed disabled:opacity-40">
            {isReading ? <><LoaderCircle className="animate-spin" size={17}/> DOSYALAR OKUNUYOR…</> : <><RefreshCw size={16}/> DOSYALARI BİRLEŞTİR VE KONTROL ET</>}
          </button>
        </section>

        {error && <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-semibold leading-relaxed text-amber-900">{error}</div>}

        {reviewOpen && <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div><h2 className="text-sm font-black">Birleştirme kontrolü</h2><p className="text-[10px] text-slate-500">{files.length} dosya · {targetName}</p></div>
            <span className="rounded-md bg-violet-100 px-2.5 py-1 text-[10px] font-black text-violet-800">{items.length} farklı barkod</span>
          </div>
          <div className="grid grid-cols-3 gap-2 p-3">
            <div className="rounded-lg bg-slate-50 p-3"><p className="text-[9px] font-bold uppercase text-slate-500">Toplam adet</p><strong className="mt-1 block text-lg tabular-nums">{totalQuantity.toLocaleString("tr-TR")}</strong></div>
            <div className="rounded-lg bg-emerald-50 p-3"><p className="text-[9px] font-bold uppercase text-emerald-700">Kaydedilecek</p><strong className="mt-1 block text-lg tabular-nums text-emerald-800">{validQuantity.toLocaleString("tr-TR")}</strong></div>
            <div className="rounded-lg bg-rose-50 p-3"><p className="text-[9px] font-bold uppercase text-rose-700">Eşleşmeyen SKU</p><strong className="mt-1 block text-lg tabular-nums text-rose-800">{items.length - validItems.length}</strong></div>
          </div>
          <div className="max-h-[360px] overflow-auto border-y border-slate-100">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-white text-[9px] uppercase tracking-wide text-slate-500 shadow-sm"><tr><th className="px-3 py-2">Ürün / Barkod</th><th className="px-3 py-2 text-right">Birleşik adet</th><th className="px-3 py-2 text-right">Durum</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {items.map(item => <tr key={item.barcode} className="hover:bg-slate-50"><td className="max-w-[230px] px-3 py-2"><div className="truncate font-bold text-slate-800">{item.name}</div><div className="mt-0.5 font-mono text-[10px] text-slate-400">{item.sku || item.barcode}</div></td><td className="px-3 py-2 text-right font-black tabular-nums">{item.quantity}</td><td className="px-3 py-2 text-right"><span className={item.valid ? "rounded bg-emerald-50 px-2 py-1 text-[9px] font-bold text-emerald-700" : "rounded bg-rose-50 px-2 py-1 text-[9px] font-bold text-rose-700"}>{item.valid ? "Eşleşti" : "Bulunamadı"}</span></td></tr>)}
              </tbody>
            </table>
          </div>
          <div className="space-y-1 px-4 py-3">
            {fileSummaries.map(summary => <div key={summary.name} className="flex justify-between gap-3 text-[10px] text-slate-500"><span className="truncate">{summary.name} · {summary.rows} satır</span><strong className="shrink-0 tabular-nums">{summary.quantity} adet</strong></div>)}
          </div>
          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 p-3 sm:flex-row sm:justify-end">
            <button onClick={() => setReviewOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50">Düzenlemeye dön</button>
            <button onClick={createMergedTransfer} disabled={isSaving || !validItems.length} className="flex items-center justify-center gap-2 rounded-lg bg-[#dc3545] px-4 py-2.5 text-xs font-black text-white shadow-sm hover:bg-red-700 disabled:opacity-40">{isSaving ? <LoaderCircle className="animate-spin" size={15}/> : <Check size={15}/>} {isSaving ? "KAYDEDİLİYOR…" : "TEK TRANSFER OLARAK OLUŞTUR"}</button>
          </div>
        </section>}
      </div>
    </main>
  );
}

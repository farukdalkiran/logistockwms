import { Download, FileSpreadsheet, FileUp, FolderCog, Loader2 } from "lucide-react";
import type { Profile } from "./types";

type ExcelToolsSectionProps = {
  selectedFileName: string;
  files: Profile[];
  setShowUploader: (value: boolean) => void;
  setShowProfiles: (value: boolean) => void;
  profileBusy: boolean;
  exporting: "short" | "original" | null;
  exportCsv: (mode: "short" | "original") => Promise<void>;
};

export default function ExcelToolsSection({
  selectedFileName,
  files,
  setShowUploader,
  setShowProfiles,
  profileBusy,
  exporting,
  exportCsv,
}: ExcelToolsSectionProps) {
  return (
    <section id="aras-excel-tools" aria-labelledby="aras-excel-title" className="scroll-mt-6">
      <style>{`
          @keyframes arasExcelBorderFlow {
            0% { background-position: 0% 50%; }
            50% { background-position: 100% 50%; }
            100% { background-position: 0% 50%; }
          }
          .aras-excel-border-animated {
            background: linear-gradient(110deg, #065f46, #16a34a, #86efac, #047857, #22c55e, #065f46);
            background-size: 300% 300%;
            animation: arasExcelBorderFlow 8s ease-in-out infinite;
          }
          @media (prefers-reduced-motion: reduce) {
            .aras-excel-border-animated { animation: none; }
          }
        `}</style>
      <div className="aras-excel-border-animated rounded-[9px] p-[2px] shadow-[0_10px_38px_rgba(21,128,61,.13)]">
        <div className="overflow-hidden rounded-[7px] bg-white">
          <div className="flex flex-col justify-between gap-4 border-b border-emerald-800 bg-gradient-to-r from-emerald-950 via-emerald-900 to-green-800 px-5 py-5 text-white sm:px-6 lg:flex-row lg:items-center">
            <div className="flex min-w-0 items-start gap-3">
              <span className="shrink-0 rounded-[6px] border border-emerald-300/30 bg-white/10 p-3">
                <FileSpreadsheet className="h-7 w-7 text-emerald-200" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[.12em] text-emerald-200">Excel / Toplu Dosya İşlemleri</p>
                <h2 id="aras-excel-title" className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">Excel ve Profil Yönetim Merkezi</h2>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-emerald-50/90">
                  Dosya yükleme, profil yönetimi, toplu Excel ve iki sütunlu kargo çıktıları tek yerde.
                  Bu araçlar günlük kargo işleme formundan bağımsız çalışır.
                </p>
              </div>
            </div>
            <div className="rounded-[5px] border border-white/20 bg-white/10 px-3 py-2.5 text-sm">
              <p className="text-xs font-medium text-emerald-100">Çıktı kapsamı</p>
              <p className="mt-1 max-w-[320px] break-words font-semibold text-white">{selectedFileName}</p>
              <p className="mt-1 text-xs text-emerald-100">{files.length} profil kayıtlı</p>
            </div>
          </div>

          <div className="grid gap-3 bg-emerald-50/30 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-4">
            <div className="flex min-w-0 flex-col rounded-[6px] border border-emerald-200 bg-white p-4 shadow-sm">
              <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-[5px] bg-emerald-100 text-emerald-700"><FileUp className="h-5 w-5" /></span>
              <h3 className="text-base font-bold text-slate-900">Profil Yükle</h3>
              <p className="mt-1 flex-1 text-sm leading-6 text-slate-600">Yeni Excel veya CSV dosyasını sisteme alıp gönderi profili oluşturun.</p>
              <button type="button" onClick={() => setShowUploader(true)} disabled={profileBusy} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[5px] bg-emerald-700 px-3 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:opacity-50">
                <FileUp className="h-4 w-4" /> Dosya Yükle
              </button>
            </div>

            <div className="flex min-w-0 flex-col rounded-[6px] border border-emerald-200 bg-white p-4 shadow-sm">
              <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-[5px] bg-emerald-100 text-emerald-700"><FolderCog className="h-5 w-5" /></span>
              <h3 className="text-base font-bold text-slate-900">Profil Yönetimi</h3>
              <p className="mt-1 flex-1 text-sm leading-6 text-slate-600">Yüklenen profilleri inceleyin, dosyaları yönetin ve gerektiğinde silin.</p>
              <button type="button" onClick={() => setShowProfiles(true)} disabled={profileBusy} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[5px] border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-sm font-bold text-emerald-900 transition hover:bg-emerald-100 disabled:opacity-50">
                <FolderCog className="h-4 w-4" /> Profilleri Yönet
              </button>
            </div>

            <div className="flex min-w-0 flex-col rounded-[6px] border border-emerald-200 bg-white p-4 shadow-sm">
              <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-[5px] bg-emerald-100 text-emerald-700"><FileSpreadsheet className="h-5 w-5" /></span>
              <h3 className="text-base font-bold text-slate-900">Toplu Excel Çıktısı</h3>
              <p className="mt-1 flex-1 text-sm leading-6 text-slate-600">Seçili profilin tüm orijinal ERP sütunlarını XLSX dosyası olarak indirin.</p>
              <button type="button" disabled={Boolean(exporting)} onClick={() => void exportCsv("original")} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[5px] bg-emerald-700 px-3 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:opacity-50">
                {exporting === "original" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} XLSX İndir
              </button>
            </div>

            <div className="flex min-w-0 flex-col rounded-[6px] border border-emerald-200 bg-white p-4 shadow-sm">
              <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-[5px] bg-emerald-100 text-emerald-700"><Download className="h-5 w-5" /></span>
              <h3 className="text-base font-bold text-slate-900">İki Sütunlu Çıktı</h3>
              <p className="mt-1 flex-1 text-sm leading-6 text-slate-600">Delivery Number ve takip numarasını; eksik veya iadede kayıtlı sebebi CSV olarak indirin.</p>
              <button type="button" disabled={Boolean(exporting)} onClick={() => void exportCsv("short")} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[5px] border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-sm font-bold text-emerald-900 transition hover:bg-emerald-100 disabled:opacity-50">
                {exporting === "short" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} 2 Sütun CSV İndir
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-2 border-t border-emerald-100 bg-white px-5 py-3 text-xs leading-5 text-slate-600">
            <span>Çıktılar yukarıdaki aktif dosya profiline göre hazırlanır. Tüm profiller için profil seçimini boş bırakın.</span>
            <span className="font-semibold text-emerald-800">Excel araçları · 4 işlem</span>
          </div>
        </div>
      </div>
    </section>
  );
}

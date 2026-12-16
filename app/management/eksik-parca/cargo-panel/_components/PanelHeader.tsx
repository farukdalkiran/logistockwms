import {
  FileSpreadsheet,
  FolderCog,
  RefreshCcw,
  ShieldCheck,
  Truck,
} from "lucide-react";
import type { Profile, Stats } from "./types";

type PanelHeaderProps = {
  selectedFileName: string;
  employeeId: string;
  files: Profile[];
  loadFiles: () => Promise<void>;
  loadStats: (fileId: string) => Promise<void>;
  selectedFileId: string;
  stats: Stats;
  remaining: number;
  percentage: number;
};

export default function PanelHeader({
  selectedFileName,
  employeeId,
  files,
  loadFiles,
  loadStats,
  selectedFileId,
  stats,
  remaining,
  percentage,
}: PanelHeaderProps) {
  return (
    <header className="relative overflow-hidden rounded-[8px] border border-slate-800 bg-slate-950 text-white shadow-lg">
      <div className="pointer-events-none absolute -right-28 -top-32 h-72 w-72 rounded-full bg-rose-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 left-1/3 h-72 w-72 rounded-full bg-sky-600/10 blur-3xl" />
      <div className="relative space-y-6 p-5 sm:p-7">
        <div className="flex flex-col items-start justify-between gap-5 lg:flex-row lg:gap-8">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            <span className="shrink-0 rounded-[7px] border border-rose-400/25 bg-rose-500/15 p-3 text-rose-300">
              <Truck className="h-7 w-7" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[.12em] text-rose-300">LogiStock WMS / Eksik Parça Operasyonu</p>
              <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-3xl">
                Aras Kargo Gönderi İşleme Merkezi
              </h1>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-300 sm:text-base sm:leading-7">
                Gönderiyi Delivery Number ile sorgulayın, alıcı bilgilerini doğrulayın ve takip numarası,
                eksik bilgi veya iade gerekçesiyle kaydedin. Excel yükleme, profil ve toplu çıktı işlemleri
                sayfanın altındaki yeşil Excel Merkezi'nde bulunur.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="inline-flex max-w-full items-center gap-2 rounded-[4px] border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100">
                  <FolderCog className="h-4 w-4 shrink-0 text-emerald-300" />
                  <span className="min-w-0 break-words">Aktif profil: {selectedFileName}</span>
                </span>
                <span className="inline-flex items-center gap-2 rounded-[4px] border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100">
                  <ShieldCheck className="h-4 w-4 text-sky-300" />
                  Personel: {employeeId}
                </span>
                <span className="inline-flex items-center gap-2 rounded-[4px] border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100">
                  <FileSpreadsheet className="h-4 w-4 text-emerald-300" />
                  {files.length} yüklü profil
                </span>
              </div>
            </div>
          </div>
          <div className="flex w-full shrink-0 flex-wrap gap-2 lg:w-auto lg:flex-col">
            <button
              type="button"
              onClick={() => { void loadFiles(); void loadStats(selectedFileId); }}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[5px] border border-slate-500 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 sm:flex-none"
            >
              <RefreshCcw className="h-4 w-4" /> Verileri Yenile
            </button>
            <a
              href="#aras-excel-tools"
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[5px] border border-emerald-500/70 bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-500 sm:flex-none"
            >
              <FileSpreadsheet className="h-4 w-4" /> Excel Merkezine Git
            </a>
          </div>
        </div>

        <div className="grid gap-2 border-t border-white/10 pt-5 sm:grid-cols-3">
          {[
            { step: "01", title: "Gönderiyi sorgula", note: "Delivery Number veya barkodla eşleştir." },
            { step: "02", title: "Alıcıyı doğrula", note: "Telefon, adres ve SD bilgilerini kontrol et." },
            { step: "03", title: "İşlemi kaydet", note: "Takip numarası veya gerekçeyi gir." },
          ].map((step) => (
            <div key={step.step} className="flex items-start gap-3 rounded-[5px] border border-white/10 bg-white/[.045] p-3.5">
              <span className="rounded-[4px] bg-rose-500/15 px-2.5 py-1.5 text-sm font-bold text-rose-200">{step.step}</span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white">{step.title}</div>
                <p className="mt-1 text-xs leading-5 text-slate-300">{step.note}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-[6px] border border-white/10 bg-slate-900/85 p-4">
          <div className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
            {[
              { label: "Toplam gönderi", value: stats.total, text: "text-white" },
              { label: "İşlenen", value: stats.processed, text: "text-emerald-300" },
              { label: "İşlem bekleyen", value: remaining, text: "text-amber-300" },
              { label: "Bugün işlenen", value: stats.today, text: "text-sky-300" },
            ].map((stat) => (
              <div key={stat.label} className="min-w-0">
                <p className="text-xs font-medium text-slate-300">{stat.label}</p>
                <p className={`mt-1 text-2xl font-bold tabular-nums sm:text-3xl ${stat.text}`}>{stat.value.toLocaleString("tr-TR")}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-3 border-t border-white/10 pt-4">
            <span className="shrink-0 text-xs font-semibold text-slate-300">İşlem ilerlemesi</span>
            <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-700" role="progressbar" aria-valuenow={percentage} aria-valuemin={0} aria-valuemax={100} aria-label="İşlenen gönderi yüzdesi">
              <div className="h-full rounded-full bg-emerald-400 transition-[width] duration-300" style={{ width: `${percentage}%` }} />
            </div>
            <span className="shrink-0 text-sm font-bold tabular-nums text-emerald-300">%{percentage}</span>
          </div>
        </div>
      </div>
    </header>
  );
}

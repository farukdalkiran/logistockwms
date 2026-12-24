import { FileSpreadsheet, Loader2, RefreshCcw } from "lucide-react";
import { BTN_OUTLINE, TOUCH } from "./helpers";
import type { Stats } from "./types";

type PanelHeaderProps = {
  selectedFileName: string;
  personnelName: string;
  profileCount: number;
  refreshing: boolean;
  onRefresh: () => void;
  stats: Stats | null;
};

export default function PanelHeader({
  selectedFileName,
  personnelName,
  profileCount,
  refreshing,
  onRefresh,
  stats,
}: PanelHeaderProps) {
  const remaining = stats ? Math.max(stats.total - stats.processed, 0) : 0;
  const percentage = stats?.total ? Math.min(100, Math.round((stats.processed / stats.total) * 100)) : 0;
  const figures = [
    { label: "Bekleyen", value: remaining, tone: "text-amber-700" },
    { label: "İşlenen", value: stats?.processed, tone: "text-emerald-700" },
    { label: "Bugün", value: stats?.today, tone: "text-slate-900" },
    { label: "Toplam", value: stats?.total, tone: "text-slate-900" },
  ];

  return (
    <header className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold leading-tight tracking-tight text-slate-900 sm:text-2xl">Kargo Gönderi İşleme</h1>
          <p className="mt-1 text-sm leading-6 text-slate-600 wrap-anywhere">
            Aktif profil: <strong className="font-semibold text-slate-900">{selectedFileName}</strong>
            <span className="text-slate-500"> ({profileCount} yüklü profil)</span>
            {personnelName && <>, personel: <strong className="font-semibold text-slate-900">{personnelName}</strong></>}
          </p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <button type="button" onClick={onRefresh} disabled={refreshing} className={`${BTN_OUTLINE} ${TOUCH} flex-1 sm:flex-none`}>
            {refreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCcw className="h-4 w-4" />} Verileri yenile
          </button>
          <a href="#excel-merkezi" className={`${BTN_OUTLINE} ${TOUCH} flex-1 border-emerald-600 text-emerald-800 hover:border-emerald-700 hover:bg-emerald-50 sm:flex-none`}>
            <FileSpreadsheet className="h-4 w-4" /> Excel merkezi
          </a>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <dl className="grid grid-cols-4 divide-x divide-slate-200">
          {figures.map((figure) => (
            <div key={figure.label} className="flex min-w-0 flex-col-reverse justify-end px-2.5 py-2.5 sm:flex-row-reverse sm:items-baseline sm:justify-end sm:gap-2 sm:px-4 sm:py-3">
              <dt className="truncate text-[11px] text-slate-500 min-[360px]:text-xs sm:text-sm">{figure.label}</dt>
              <dd className={`text-lg font-bold leading-6 tabular-nums sm:text-xl ${figure.tone}`}>
                {stats ? (figure.value ?? 0).toLocaleString("tr-TR") : <span className="inline-block h-4 w-10 animate-pulse rounded bg-slate-200 align-middle" />}
              </dd>
            </div>
          ))}
        </dl>
        <div
          className="h-1.5 bg-slate-200"
          role="progressbar"
          aria-label="İşlenen gönderi oranı"
          aria-valuenow={percentage}
          aria-valuemin={0}
          aria-valuemax={100}
          title={`Gönderilerin %${percentage} kadarı işlendi`}
        >
          <div className="h-full bg-emerald-600 transition-[width] duration-500" style={{ width: `${percentage}%` }} />
        </div>
      </div>
    </header>
  );
}

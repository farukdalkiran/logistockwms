import { CheckCircle2, Package, Timer, Truck } from "lucide-react";
import type { TransferStatusStats } from "./types";

interface TransferStatusFiltersProps {
  tStats: TransferStatusStats;
  statusFilter: string;
  setStatusFilter: (value: string) => void;
}

export function TransferStatusFilters({
  tStats,
  statusFilter,
  setStatusFilter
}: TransferStatusFiltersProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-0 border-b border-slate-200 shrink-0 bg-white">
      <button
        type="button"
        onClick={() => setStatusFilter(statusFilter === "YOLDA" ? "ALL" : "YOLDA")}
        className={`flex flex-col items-center p-3.5 border-r border-slate-200 transition-all cursor-pointer ${
          statusFilter === "YOLDA"
            ? "bg-blue-50/80 border-b-2 border-b-blue-600"
            : "hover:bg-slate-50"
        }`}
      >
        <span className="text-2xl font-black text-slate-800 font-mono">{tStats.yolda}</span>
        <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest mt-1 flex items-center gap-1">
          <Truck size={12} /> GÖNDERİLDİ
        </span>
      </button>

      <button
        type="button"
        onClick={() =>
          setStatusFilter(statusFilter === "TOPLANIYOR" ? "ALL" : "TOPLANIYOR")
        }
        className={`flex flex-col items-center p-3.5 border-r border-slate-200 transition-all cursor-pointer ${
          statusFilter === "TOPLANIYOR"
            ? "bg-purple-50/80 border-b-2 border-b-purple-600"
            : "hover:bg-slate-50"
        }`}
      >
        <span className="text-2xl font-black text-slate-800 font-mono">
          {tStats.toplaniyor}
        </span>
        <span className="text-[10px] font-black text-purple-600 uppercase tracking-widest mt-1 flex items-center gap-1">
          <Package size={12} /> SAYIMDA
          {tStats.toplaniyor > 0 && (
            <span className="w-1.5 h-1.5 bg-purple-500 rounded-sm animate-pulse"></span>
          )}
        </span>
      </button>

      <button
        type="button"
        onClick={() => setStatusFilter(statusFilter === "BEKLIYOR" ? "ALL" : "BEKLIYOR")}
        className={`flex flex-col items-center p-3.5 border-r border-slate-200 transition-all cursor-pointer ${
          statusFilter === "BEKLIYOR"
            ? "bg-orange-50/80 border-b-2 border-b-orange-500"
            : "hover:bg-slate-50"
        }`}
      >
        <span className="text-2xl font-black text-slate-800 font-mono">{tStats.bekliyor}</span>
        <span className="text-[10px] font-black text-orange-600 uppercase tracking-widest mt-1 flex items-center gap-1">
          <Timer size={12} /> BEKLİYOR
        </span>
      </button>

      <button
        type="button"
        onClick={() =>
          setStatusFilter(statusFilter === "TAMAMLANDI" ? "ALL" : "TAMAMLANDI")
        }
        className={`flex flex-col items-center p-3.5 transition-all cursor-pointer ${
          statusFilter === "TAMAMLANDI"
            ? "bg-emerald-50/80 border-b-2 border-b-emerald-600"
            : "hover:bg-slate-50"
        }`}
      >
        <span className="text-2xl font-black text-slate-800 font-mono">
          {tStats.tamamlandi}
        </span>
        <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mt-1 flex items-center gap-1">
          <CheckCircle2 size={12} /> TAMAMLANDI
        </span>
      </button>
    </div>
  );
}

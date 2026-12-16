import { BarChart2 } from "lucide-react";
import { normalizeStatus } from "./helpers";
import type { TransferData } from "./types";

interface TransferSparklineProps {
  recentTransfers: TransferData[];
  statusFilter: string;
  setStatusFilter: (value: string) => void;
  handleOpenDetail: (tx: TransferData) => Promise<void>;
}

export function TransferSparkline({
  recentTransfers,
  statusFilter,
  setStatusFilter,
  handleOpenDetail
}: TransferSparklineProps) {
  return (
    <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 shrink-0 flex flex-col gap-1.5 relative">
      <div className="flex items-center justify-between relative z-10">
        <h4 className="text-[10px] font-black uppercase text-slate-500 tracking-widest flex items-center gap-1.5">
          <BarChart2 size={13} className="text-slate-500" /> Son 30 Transfer Yoğunluğu (Tıkla & İncele)
        </h4>
        {statusFilter !== "ALL" && (
          <button
            type="button"
            onClick={() => setStatusFilter("ALL")}
            className="text-[10px] font-black text-[#dc3545] uppercase tracking-widest hover:underline font-mono"
          >
            Filtreyi Temizle ({statusFilter})
          </button>
        )}
      </div>
      <div className="flex items-end gap-[3px] h-9 w-full relative z-10 border-b-2 border-slate-300 pb-1 px-1">
        {recentTransfers.slice(0, 30).map((tx, idx) => {
          let barColor = "bg-slate-300";
          let h = "h-3";
          const s = normalizeStatus(tx.status);
          if (s === "TAMAMLANDI") {
            barColor = "bg-emerald-500";
            h = "h-full";
          } else if (s === "YOLDA") {
            barColor = "bg-blue-500";
            h = "h-7";
          } else if (s === "TOPLANIYOR") {
            barColor = "bg-purple-500";
            h = "h-5";
          } else if (s === "BEKLIYOR") {
            barColor = "bg-orange-500";
            h = "h-4";
          } else if (s === "REJECTED" || s === "IPTAL") {
            barColor = "bg-[#dc3545]";
            h = "h-2";
          }
          return (
            <div
              key={tx.id || idx}
              onClick={() => handleOpenDetail(tx)}
              title={`${tx.transfer_code} (${tx.from_branch_name} -> ${tx.to_branch_name}) - Detay için tıkla`}
              className={`flex-1 ${barColor} ${h} hover:opacity-75 hover:scale-y-105 rounded-t-sm transition-all duration-150 cursor-pointer`}
            ></div>
          );
        })}
        {recentTransfers.length === 0 && (
          <div className="w-full text-center text-slate-500 text-xs font-bold uppercase mt-2">
            Veri Yok
          </div>
        )}
      </div>
    </div>
  );
}

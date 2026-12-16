import { ArrowRight, Eye, Hash, Users } from "lucide-react";
import { normalizeStatus } from "./helpers";
import type { TransferData } from "./types";

interface TransferTableProps {
  filteredTransfers: TransferData[];
  getStatusStyle: (status: string) => string;
  getStatusText: (status: string) => string;
  handleOpenDetail: (tx: TransferData) => Promise<void>;
}

export function TransferTable({
  filteredTransfers,
  getStatusStyle,
  getStatusText,
  handleOpenDetail
}: TransferTableProps) {
  return (
    <div className="flex-1 min-h-0 overflow-x-auto overflow-y-auto w-full bg-white">
      <table className="w-full text-left border-collapse min-w-[720px]">
        <thead className="bg-slate-100 border-b-2 border-slate-200 sticky top-0 z-10">
          <tr className="text-[11px] uppercase tracking-widest text-slate-600 font-black">
            <th className="py-3 px-4 w-32 border-r border-slate-200">TR Kodu</th>
            <th className="py-3 px-4 border-r border-slate-200">Rota (Kaynak → Hedef)</th>
            <th className="py-3 px-4 border-r border-slate-200">Toplayan Personel</th>
            <th className="py-3 px-4 text-right border-r border-slate-200">Durum & Tarih</th>
            <th className="py-3 px-4 text-center w-24">İncele</th>
          </tr>
        </thead>
        <tbody className="text-xs font-bold text-slate-700 divide-y divide-slate-100">
          {filteredTransfers.map((tx) => (
            <tr
              key={tx.id}
              onClick={() => handleOpenDetail(tx)}
              className="hover:bg-slate-50/90 transition-colors cursor-pointer group"
            >
              <td className="py-3 px-4 font-black text-slate-900 border-r border-slate-100">
                <span className="bg-white group-hover:border-[#dc3545] group-hover:text-[#dc3545] transition-colors text-slate-800 px-2.5 py-1 rounded-sm font-mono text-[11px] border border-slate-300 shadow-sm inline-flex items-center gap-1">
                  <Hash size={11} className="text-slate-400 group-hover:text-[#dc3545]" />
                  {tx.transfer_code}
                </span>
              </td>

              <td className="py-3 px-4 border-r border-slate-100">
                <div className="flex items-center gap-2">
                  <span
                    className="text-slate-600 font-bold truncate max-w-[130px]"
                    title={tx.from_branch_name}
                  >
                    {tx.from_branch_name}
                  </span>
                  <ArrowRight size={14} className="text-[#dc3545] shrink-0" />
                  <span
                    className="text-slate-900 font-black truncate max-w-[130px]"
                    title={tx.to_branch_name}
                  >
                    {tx.to_branch_name}
                  </span>
                </div>
              </td>

              <td className="py-3 px-4 text-slate-700 uppercase text-[11px] font-bold border-r border-slate-100">
                <div className="flex items-center gap-1.5">
                  <Users size={14} className="text-slate-400 shrink-0" />
                  <span className="truncate max-w-[140px]">{tx.picker_name}</span>
                </div>
              </td>

              <td className="py-3 px-4 text-right border-r border-slate-100">
                <div className="flex flex-col items-end gap-1">
                  <span
                    className={`px-2 py-0.5 border rounded-sm text-[9px] font-black uppercase tracking-widest whitespace-nowrap inline-flex items-center gap-1.5 ${getStatusStyle(
                      tx.status
                    )}`}
                  >
                    {["YOLDA", "TOPLANIYOR"].includes(normalizeStatus(tx.status)) && (
                      <span className="w-1.5 h-1.5 rounded-sm bg-current animate-pulse"></span>
                    )}
                    {getStatusText(tx.status)}
                  </span>
                  {tx.created_at && (
                    <span className="text-[10px] font-mono text-slate-400 block">
                      {new Date(tx.created_at).toLocaleString("tr-TR", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit"
                      })}
                    </span>
                  )}
                </div>
              </td>

              <td className="py-3 px-4 text-center">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenDetail(tx);
                  }}
                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-slate-100 group-hover:bg-[#dc3545] text-slate-700 group-hover:text-white border border-slate-300 group-hover:border-[#dc3545] rounded-sm text-[10px] font-black uppercase tracking-widest transition-all"
                >
                  <Eye size={12} /> DETAY
                </button>
              </td>
            </tr>
          ))}
          {filteredTransfers.length === 0 && (
            <tr>
              <td
                colSpan={5}
                className="py-12 text-center text-slate-500 text-xs font-bold uppercase tracking-widest"
              >
                Kritere uygun transfer kaydı bulunamadı
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

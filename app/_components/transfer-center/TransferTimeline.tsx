import { Activity } from "lucide-react";
import type { TransferFullDetail } from "./types";

interface TransferTimelineProps {
  transferDetail: TransferFullDetail;
}

export function TransferTimeline({ transferDetail }: TransferTimelineProps) {
  return (
    <div className="bg-white border border-slate-300 rounded-sm p-4 flex flex-col gap-2.5 max-h-[380px] overflow-y-auto shrink-0">
      {transferDetail.timeline.map((log) => (
        <div
          key={log.id}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-slate-50 border border-slate-200 rounded-sm"
        >
          <div className="flex items-start gap-2.5">
            <Activity size={15} className="text-[#dc3545] mt-0.5 shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-black text-slate-900 uppercase">
                  {log.employee_name}
                </span>
                <span className="text-[9px] font-black uppercase bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded-sm">
                  {log.action_type}
                </span>
              </div>
              <p className="text-xs text-slate-700 mt-1">{log.description}</p>
            </div>
          </div>
          <span className="text-[10px] font-mono font-bold text-slate-500 shrink-0">
            {new Date(log.created_at).toLocaleString("tr-TR")}
          </span>
        </div>
      ))}
      {transferDetail.timeline.length === 0 && (
        <div className="py-10 text-center text-slate-400 text-xs font-bold uppercase tracking-widest">
          Bu transfer kodu için kayıtlı terminal logu bulunamadı
        </div>
      )}
    </div>
  );
}

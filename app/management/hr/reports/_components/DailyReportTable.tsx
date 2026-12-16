import { CalendarDays, Clock, User } from "lucide-react";
import { formatTime } from "./helpers";

type DailyReportTableProps = {
  dailyData: any[];
};

export default function DailyReportTable({ dailyData }: DailyReportTableProps) {
  return (
    <>
      {dailyData.length === 0 ? (
        <div className="min-h-[260px] p-8 flex flex-col items-center justify-center text-center bg-slate-50/50">
          <div className="w-14 h-14 bg-blue-50 border border-blue-100 flex items-center justify-center rounded-[4px] mb-4">
            <Clock className="w-7 h-7 text-blue-600" />
          </div>

          <h4 className="text-sm font-black text-slate-800 uppercase tracking-wider">
            Günlük Hareket Raporu
          </h4>

          <p className="mt-2 text-xs font-semibold text-slate-400 max-w-sm leading-6">
            Yukarıdaki tarih alanından gün seçerek personellerin giriş,
            çıkış, net çalışma ve mola bilgilerini listeleyebilirsiniz.
          </p>
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[850px] text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200">
                <th className="px-5 py-3 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  Personel Bilgisi
                </th>

                <th className="px-5 py-3 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  Giriş / Çıkış
                </th>

                <th className="px-5 py-3 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  Net Çalışma
                </th>

                <th className="px-5 py-3 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  Mola
                </th>

                <th className="px-5 py-3 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  Sistem Durumu
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {dailyData.map((rec, i) => {
                const isLeave = rec.status.startsWith("LEAVE_");

                const isManual =
                  !isLeave && rec.status.includes("MANUAL");

                const statusStr = isLeave
                  ? rec.status.replace("LEAVE_", "").replace(/_/g, " ")
                  : isManual
                    ? "DÜZELTİLMİŞ"
                    : "NORMAL MESAİ";

                return (
                  <tr
                    key={rec.id ?? i}
                    className="hover:bg-blue-50/40 transition-colors"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 shrink-0 bg-blue-50 border border-blue-100 flex items-center justify-center rounded-[3px]">
                          <User className="w-4 h-4 text-blue-600" />
                        </div>

                        <div className="flex flex-col">
                          <span className="text-xs font-black uppercase text-slate-900 whitespace-nowrap">
                            {rec.employees?.full_name ||
                              "Bilinmeyen Personel"}
                          </span>

                          <span className="text-[10px] font-bold text-slate-400 mt-1">
                            {rec.employees?.position_title ||
                              "Personel"}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-3">
                      {isLeave ? (
                        <span className="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-100 px-2.5 py-1.5 text-[10px] font-black text-blue-700 rounded-[3px]">
                          <CalendarDays className="w-3.5 h-3.5" />
                          İZİN / RAPOR
                        </span>
                      ) : (
                        <div className="flex items-center gap-2 font-mono font-black text-xs whitespace-nowrap">
                          <span className="text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-1.5 rounded-[3px]">
                            {formatTime(rec.check_in_time)}
                          </span>

                          <span className="text-slate-300">→</span>

                          <span className="text-red-600 bg-red-50 border border-red-100 px-2 py-1.5 rounded-[3px]">
                            {formatTime(rec.check_out_time)}
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="px-5 py-3 whitespace-nowrap">
                      <span className="text-sm font-black text-slate-900 font-mono">
                        {rec.working_hours ?? 0}
                      </span>

                      <span className="text-[10px] font-bold text-slate-400 ml-1">
                        SAAT
                      </span>
                    </td>

                    <td className="px-5 py-3 whitespace-nowrap">
                      <span className="text-xs font-black text-violet-700">
                        {rec.break_hours ?? 0}
                      </span>

                      <span className="text-[10px] font-bold text-slate-400 ml-1">
                        SAAT
                      </span>
                    </td>

                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex px-2.5 py-1.5 border rounded-[3px] text-[10px] font-black uppercase tracking-wide whitespace-nowrap ${
                          isLeave
                            ? "bg-blue-50 text-blue-700 border-blue-100"
                            : isManual
                              ? "bg-amber-50 text-amber-700 border-amber-100"
                              : "bg-emerald-50 text-emerald-700 border-emerald-100"
                        }`}
                      >
                        {statusStr}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

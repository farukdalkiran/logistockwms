"use client";

import { CalendarDays, CheckCircle2, Search, User } from "lucide-react";
import { formatDateStr, formatTime } from "./helpers";

type MonthlyReportTableProps = {
  monthlyEmployees: any[];
  selectedEmpFilter: string;
  setSelectedEmpFilter: (value: string) => void;
};

export default function MonthlyReportTable({
  monthlyEmployees,
  selectedEmpFilter,
  setSelectedEmpFilter,
}: MonthlyReportTableProps) {
  return (
    <>
      {monthlyEmployees.length === 0 ? (
        <div className="min-h-[260px] p-8 flex flex-col items-center justify-center text-center bg-slate-50/50">
          <div className="w-14 h-14 bg-red-50 border border-red-100 flex items-center justify-center rounded-[4px] mb-4">
            <CalendarDays className="w-7 h-7 text-[#dc3545]" />
          </div>

          <h4 className="text-sm font-black text-slate-800 uppercase tracking-wider">
            Aylık Puantaj Raporu
          </h4>

          <p className="mt-2 text-xs font-semibold text-slate-400 max-w-sm leading-6">
            Seçtiğiniz aya ait personel çalışma sürelerini ve izin
            kayıtlarını görüntülemek için raporu sorgulayın. Kayıt
            bulunmayan dönemlerde liste boş kalır.
          </p>
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          {/* TÜM PERSONELLER */}
          {selectedEmpFilter === "ALL" && (
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200">
                  <th className="px-5 py-3 text-[10px] font-black uppercase tracking-widest text-slate-500">
                    Personel Bilgisi
                  </th>

                  <th className="px-5 py-3 text-[10px] font-black uppercase tracking-widest text-slate-500 text-right">
                    Net Çalışma
                  </th>

                  <th className="px-5 py-3 text-[10px] font-black uppercase tracking-widest text-slate-500 text-center">
                    İzin / Rapor
                  </th>

                  <th className="px-5 py-3 text-[10px] font-black uppercase tracking-widest text-slate-500 text-center">
                    Kayıt Durumu
                  </th>

                  <th className="px-5 py-3 text-[10px] font-black uppercase tracking-widest text-slate-500 text-right">
                    Detay
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {monthlyEmployees.map((emp) => (
                  <tr
                    key={emp.id}
                    className="hover:bg-blue-50/40 transition-colors"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 shrink-0 bg-slate-100 border border-slate-200 flex items-center justify-center rounded-[3px]">
                          <User className="w-4 h-4 text-slate-500" />
                        </div>

                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-black text-slate-900 uppercase tracking-wide">
                            {emp.name}
                          </span>

                          <span className="text-[10px] text-slate-400 font-bold uppercase mt-1">
                            {emp.title || "Personel"}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <span className="text-sm font-black text-blue-700 font-mono">
                        {emp.totalHours.toFixed(2)}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400 ml-1">
                        SAAT
                      </span>
                    </td>

                    <td className="px-5 py-3">
                      <div className="flex items-center justify-center gap-2">
                        {emp.leaveDays > 0 && (
                          <span className="bg-blue-50 text-blue-700 border border-blue-100 px-2 py-1 text-[10px] font-black rounded-[3px] whitespace-nowrap">
                            İZİN: {emp.leaveDays}
                          </span>
                        )}

                        {emp.reportDays > 0 && (
                          <span className="bg-amber-50 text-amber-700 border border-amber-100 px-2 py-1 text-[10px] font-black rounded-[3px] whitespace-nowrap">
                            RAPOR: {emp.reportDays}
                          </span>
                        )}

                        {emp.leaveDays === 0 &&
                          emp.reportDays === 0 && (
                            <span className="text-slate-300 font-black">
                              -
                            </span>
                          )}
                      </div>
                    </td>

                    <td className="px-5 py-3 text-center">
                      <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-emerald-50 text-emerald-700 border border-emerald-100 text-[9px] font-black uppercase tracking-wide rounded-[3px]">
                        <CheckCircle2 className="w-3 h-3" />
                        KAYIT VAR
                      </span>
                    </td>

                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedEmpFilter(emp.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-blue-600 text-white text-[10px] font-black uppercase tracking-wide rounded-[4px] transition-colors whitespace-nowrap"
                      >
                        <Search className="w-3.5 h-3.5" />
                        İncele
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* TEK PERSONEL DETAYI */}
          {selectedEmpFilter !== "ALL" && (
            <>
              {monthlyEmployees
                .filter((emp) => emp.id === selectedEmpFilter)
                .map((emp) => (
                  <div
                    key={emp.id}
                    className="bg-violet-50 border-b border-violet-100 px-5 py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-violet-600 text-white flex items-center justify-center rounded-[4px]">
                        <User className="w-4 h-4" />
                      </div>

                      <div>
                        <span className="block text-xs font-black text-slate-900 uppercase">
                          {emp.name}
                        </span>

                        <span className="text-[10px] font-bold text-violet-600 uppercase">
                          {emp.title || "Personel"}
                        </span>
                      </div>
                    </div>

                    <span className="text-[10px] font-black text-violet-700 bg-white border border-violet-200 px-3 py-2 rounded-[3px]">
                      TOPLAM: {emp.totalHours.toFixed(2)} SAAT
                    </span>
                  </div>
                ))}

              <table className="w-full min-w-[730px] text-left border-collapse">
                <thead>
                  <tr className="bg-slate-800 text-slate-200">
                    <th className="px-5 py-3 text-[10px] font-black uppercase tracking-wider">
                      Tarih
                    </th>
                    <th className="px-5 py-3 text-[10px] font-black uppercase tracking-wider">
                      Giriş
                    </th>
                    <th className="px-5 py-3 text-[10px] font-black uppercase tracking-wider">
                      Çıkış
                    </th>
                    <th className="px-5 py-3 text-[10px] font-black uppercase tracking-wider text-right">
                      Net Mesai
                    </th>
                    <th className="px-5 py-3 text-[10px] font-black uppercase tracking-wider">
                      Sistem Durumu
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {monthlyEmployees
                    .find((e) => e.id === selectedEmpFilter)
                    ?.days.map((day: any) => {
                      const isLeave = day.status.startsWith("LEAVE_");

                      const isManual =
                        !isLeave && day.status.includes("MANUAL");

                      return (
                        <tr
                          key={day.id}
                          className="hover:bg-slate-50 transition-colors"
                        >
                          <td className="px-5 py-3 text-xs font-black text-slate-800 whitespace-nowrap">
                            {formatDateStr(day.check_in_time)}
                          </td>

                          <td className="px-5 py-3 text-xs font-bold text-emerald-700 font-mono">
                            {isLeave
                              ? "-"
                              : formatTime(day.check_in_time)}
                          </td>

                          <td className="px-5 py-3 text-xs font-bold text-red-600 font-mono">
                            {isLeave
                              ? "-"
                              : formatTime(day.check_out_time)}
                          </td>

                          <td className="px-5 py-3 text-right whitespace-nowrap">
                            <span className="text-sm font-black text-slate-800 font-mono">
                              {day.working_hours || 0}
                            </span>
                            <span className="text-[10px] font-bold text-slate-400 ml-1">
                              SAAT
                            </span>
                          </td>

                          <td className="px-5 py-3">
                            <span
                              className={`inline-flex px-2.5 py-1 text-[10px] font-black uppercase tracking-wide border rounded-[3px] ${
                                isLeave
                                  ? "bg-blue-50 text-blue-700 border-blue-100"
                                  : isManual
                                    ? "bg-amber-50 text-amber-700 border-amber-100"
                                    : "bg-emerald-50 text-emerald-700 border-emerald-100"
                              }`}
                            >
                              {isLeave
                                ? day.status
                                    .replace("LEAVE_", "")
                                    .replace(/_/g, " ")
                                : isManual
                                  ? "DÜZELTME"
                                  : "NORMAL MESAİ"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </>
          )}
        </div>
      )}
    </>
  );
}

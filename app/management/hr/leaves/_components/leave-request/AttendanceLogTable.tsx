"use client";

import { ArrowRight, ChevronLeft, ChevronRight, ListChecks } from "lucide-react";
import { formatDate, formatTime } from "./helpers";

type AttendanceLogTableProps = {
  recentLogs: any[];
  currentMonthDate: Date;
  handlePrevMonth: () => void;
  handleNextMonth: () => void;
};

export default function AttendanceLogTable({ recentLogs, currentMonthDate, handlePrevMonth, handleNextMonth }: AttendanceLogTableProps) {
  return (
    <div className="w-full bg-white border-2 border-slate-200 shadow-sm flex flex-col min-h-[350px]">
      <div className="bg-[#0F172A] p-4 border-b-4 border-[#dc3545] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ListChecks className="w-4 h-4 text-[#dc3545]" />
          <h3 className="text-[11px] font-black text-white uppercase tracking-widest">AYLIK MESAİ & İZİN LOG DÖKÜMÜ</h3>
        </div>
        <div className="flex items-center gap-2 bg-slate-900 border border-slate-700 p-1">
          <button onClick={() => handlePrevMonth()} className="p-1 hover:bg-slate-700 transition-colors text-slate-300">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-[10px] font-black text-white uppercase tracking-widest min-w-[100px] text-center">
            {currentMonthDate.toLocaleDateString("tr-TR", { month: "long", year: "numeric" })}
          </span>
          <button onClick={() => handleNextMonth()} disabled={currentMonthDate.getMonth() === new Date().getMonth() && currentMonthDate.getFullYear() === new Date().getFullYear()} className="p-1 hover:bg-slate-700 transition-colors text-slate-300 disabled:opacity-30 disabled:hover:bg-transparent">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
      <div className="overflow-x-auto flex-1 p-0">
        <table className="w-full text-left border-collapse whitespace-nowrap">
          <thead>
            <tr className="border-b-2 border-slate-200 text-[10px] font-black text-slate-500 uppercase tracking-widest bg-slate-50">
              <th className="py-2.5 px-4 text-center">Tarih</th>
              <th className="py-2.5 px-4 text-center">Durum / Giriş - Çıkış Saati</th>
              <th className="py-2.5 px-4 text-center">Net Süre</th>
            </tr>
          </thead>
          <tbody>
            {recentLogs.length === 0 ? (
              <tr><td colSpan={3} className="p-8 text-center text-xs font-bold text-slate-400 uppercase tracking-widest">Kayıt Bulunmuyor</td></tr>
            ) : (
              recentLogs.map((log) => {
                const isLeave = log.status && log.status.startsWith('LEAVE_');
                const leaveText = isLeave ? log.status.replace('LEAVE_', '').replace('_', ' ') : '';
                const isOpen = log.check_out_time === null;

                return (
                  <tr key={log.id} className={`border-b border-slate-100 transition-colors ${isLeave ? 'bg-blue-50/20' : 'hover:bg-slate-50'}`}>
                    <td className="p-3 text-center font-mono text-xs font-bold text-slate-500">{formatDate(log.check_in_time)}</td>
                    <td className="p-3 font-mono text-sm font-bold text-center">
                      {isLeave ? (
                        <span className={`px-3 py-1 text-[10px] font-black uppercase tracking-widest border border-dashed shadow-sm ${
                          leaveText === 'SAGLIK RAPORU' ? 'bg-red-50 text-red-700 border-red-300' : 'bg-blue-50 text-blue-700 border-blue-300'
                        }`}>
                          {leaveText === 'SAGLIK RAPORU' ? 'SAĞLIK RAPORU' : `${leaveText}`}
                           {log.check_in_time && log.check_out_time && (Date.parse(log.check_out_time)-Date.parse(log.check_in_time))/3600000<=4.1 && (
                             <span className="ml-2 inline-flex items-center rounded-[5px] bg-white px-2 py-1 font-mono text-[10px] text-blue-800">
                               Yarım gün · {formatTime(log.check_in_time)}–{formatTime(log.check_out_time)}
                             </span>
                           )}
                        </span>
                      ) : (
                        <div className="flex items-center justify-center">
                          <span className="text-emerald-700 font-black px-2">{formatTime(log.check_in_time)}</span>
                          <ArrowRight className="inline w-4 h-4 text-slate-300 mx-3" />
                          {isOpen ? <span className="text-white text-[10px] px-2 py-0.5 bg-[#dc3545] font-black animate-pulse">EKSİK</span> : <span className="text-slate-700 font-black px-2">{formatTime(log.check_out_time)}</span>}
                        </div>
                      )}
                    </td>
                    <td className="p-3 font-mono text-sm font-black text-slate-800 text-center">
                      <span className="bg-slate-100 border border-slate-200 px-3 py-1 shadow-sm">{log.working_hours ? `${log.working_hours}s` : "-"}</span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

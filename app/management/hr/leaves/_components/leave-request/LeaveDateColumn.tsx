"use client";

import { AlertTriangle, CalendarDays, Check, ChevronLeft, ChevronRight } from "lucide-react";
import type { PublicHoliday } from "@/lib/attendance/day-coverage";
import { getDaysInMonth, getFirstDayOfMonth } from "./helpers";
import type { EmployeeData, HalfDayPeriod, LeaveCategory } from "./types";

type LeaveDateColumnProps = {
  employee: EmployeeData;
  leaveCategory: LeaveCategory | "";
  leaveType: string;
  isHalfDay: boolean;
  halfDayPeriod: HalfDayPeriod;
  currentMonthDate: Date;
  handlePrevMonth: () => void;
  handleNextMonth: () => void;
  selectedDates: string[];
  toggleDateSelection: (dateString: string) => void;
  publicHolidays: PublicHoliday[];
  holidayWarning: string;
  willAutoApprove: boolean;
  loading: boolean;
};

export default function LeaveDateColumn({
  employee,
  leaveCategory,
  leaveType,
  isHalfDay,
  halfDayPeriod,
  currentMonthDate,
  handlePrevMonth,
  handleNextMonth,
  selectedDates,
  toggleDateSelection,
  publicHolidays,
  holidayWarning,
  willAutoApprove,
  loading,
}: LeaveDateColumnProps) {
  const generateCalendarDays = () => {
    const year = currentMonthDate.getFullYear();
    const month = currentMonthDate.getMonth();
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfMonth(year, month);
    
    const blanks = Array.from({ length: firstDay }, (_, i) => <div key={`blank-${i}`} className="p-2 border border-transparent"></div>);
    
    const days = Array.from({ length: daysInMonth }, (_, i) => {
      const dayNum = i + 1;
      const dateString = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      const isSelected = selectedDates.includes(dateString);
      const holiday = publicHolidays.find(h=>h.holiday_date===dateString);
      
      return (
        <button
          key={dateString}
          type="button"
          onClick={() => toggleDateSelection(dateString)}
          title={holiday?`${holiday.title}: ${holiday.period==="FULL"?"Tam gün":holiday.period==="MORNING"?"08:00–12:00":"13:00–17:00"}`:"Tarih seç"}
          className={`relative flex h-12 w-full flex-col items-center justify-center rounded-[5px] border font-mono text-xs font-black transition-colors ${
            isSelected
              ? "border-[#dc3545] bg-[#dc3545] text-white"
              : holiday
                ? "border-amber-300 bg-amber-50 text-amber-900 hover:border-amber-500"
                : "border-slate-200 bg-white text-slate-700 hover:border-[#0F172A] hover:bg-slate-50"
          }`}
        >
          {dayNum}
          {holiday && <span className={`text-[8px] font-extrabold tracking-tight ${isSelected?"text-white":"text-amber-700"}`}>{holiday.period==="FULL"?"TATİL":"½ TATİL"}</span>}
        </button>
      );
    });

    return [...blanks, ...days];
  };

  return (
    <div className="w-full xl:w-5/12 flex flex-col gap-6">
      
      <div className="flex flex-col bg-white border-2 border-[#0F172A] p-6 shadow-xl h-full flex-1">
        <div className="flex items-center justify-between mb-6 border-b-2 border-slate-100 pb-4">
          <label className="text-xs font-black text-[#0F172A] uppercase tracking-[0.15em] flex items-center gap-2">
             <CalendarDays className="w-5 h-5 text-[#dc3545]" /> 4. TARİH SEÇİMİ
          </label>
          <span className="bg-[#dc3545] text-white px-3 py-1.5 text-[11px] font-black tracking-widest shadow-sm">{selectedDates.length} GÜN</span>
        </div>
        
        <div className="flex items-center justify-between bg-slate-50 p-2 border border-slate-200 mb-4">
          <button type="button" onClick={handlePrevMonth} className="p-2 bg-white border border-slate-200 hover:border-slate-400 transition-colors shadow-sm"><ChevronLeft className="w-4 h-4 text-slate-800" /></button>
          <span className="text-sm font-black text-[#0F172A] uppercase tracking-widest">
            {currentMonthDate.toLocaleDateString("tr-TR", { month: "long", year: "numeric" })}
          </span>
          <button type="button" onClick={handleNextMonth} className="p-2 bg-white border border-slate-200 hover:border-slate-400 transition-colors shadow-sm"><ChevronRight className="w-4 h-4 text-slate-800" /></button>
        </div>

        <div className="grid grid-cols-7 gap-2 mb-2 text-center bg-[#0F172A] text-white p-2.5">
          {['PZT', 'SAL', 'ÇAR', 'PER', 'CUM', 'CTS', 'PAZ'].map(d => (
            <span key={d} className="text-[10px] font-black uppercase tracking-widest">{d}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5 bg-slate-50 p-2 border border-slate-200 flex-1 content-start">
          {generateCalendarDays()}
        </div>
        {publicHolidays.length>0 && <p className="mt-3 text-[11px] font-semibold leading-5 text-amber-800">Amber işaretli günlerde resmî tatil vardır. Öğleden sonra tatil ise sabah yarım gün izin seçebilirsiniz; aynı saatler ikinci kez izin yazılmaz.</p>}
        {holidayWarning && <p className="mt-2 text-[11px] font-bold text-red-700">{holidayWarning}</p>}

        {leaveCategory === "YILLIK" && selectedDates.length > 0 && employee.leave_balance - (isHalfDay ? selectedDates.length * 0.5 : selectedDates.length) < 0 && (
           <div className="mt-4 p-3 bg-red-50 border border-red-200 flex items-start gap-2 shadow-sm">
              <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
              <p className="text-[10px] font-bold text-red-700 leading-relaxed uppercase">
                Dikkat: Bu talep bakiyenizi eksiye ({(employee.leave_balance - (isHalfDay ? selectedDates.length * 0.5 : selectedDates.length))}) düşürecektir. -14 limitini aşmadığınız sürece talebi gönderebilirsiniz.
              </p>
           </div>
        )}
      </div>

      <div className="mt-auto bg-[#0F172A] border-l-8 border-[#dc3545] p-1 shadow-2xl flex items-stretch h-20 shrink-0">
        <div className="flex flex-col justify-center pl-5 pr-8 bg-[#0F172A] text-white shrink-0">
           <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">HESAPLANAN</span>
           <span className="text-3xl font-black font-mono tracking-wide leading-none">
             {isHalfDay ? selectedDates.length * 0.5 : selectedDates.length} <span className="text-xs text-[#dc3545] ml-0.5 tracking-widest">GÜN</span>
              {isHalfDay && <span className="mt-1 block text-[10px] font-medium text-slate-300">{halfDayPeriod==="MORNING"?"08.00–12.00":"13.00–17.00"} • {selectedDates.length*4} saat</span>}
           </span>
        </div>
        
        <button 
          type="submit" 
          disabled={loading || selectedDates.length === 0 || leaveType === ""} 
          className={`flex-1 relative z-10 text-[12px] font-black tracking-[0.2em] uppercase transition-all flex items-center justify-center gap-3 active:scale-[0.98] ${
            loading || selectedDates.length === 0 || leaveType === ""
              ? "bg-slate-800 text-slate-500 cursor-not-allowed" 
              : "bg-[#dc3545] hover:bg-red-600 text-white"
          }`}
        >
          {loading ? "İŞLENİYOR..." : <><Check className="w-5 h-5" strokeWidth={3} /> {willAutoApprove ? 'OTO-ONAYLA VE İŞLE' : 'TALEBİ GÖNDER'}</>}
        </button>
      </div>

    </div>
  );
}

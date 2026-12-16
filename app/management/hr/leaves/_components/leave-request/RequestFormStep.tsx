"use client";

import { HeartPulse, Info, Plus, Scale, ShieldAlert, Umbrella, UserMinus } from "lucide-react";
import LeaveDateColumn from "./LeaveDateColumn";
import type { PublicHoliday } from "@/lib/attendance/day-coverage";
import type { EmployeeData, HalfDayPeriod, LeaveCategory, LeaveStep } from "./types";

type RequestFormStepProps = {
  employee: EmployeeData;
  setStep: (step: LeaveStep) => void;
  submitRequest: (e: React.FormEvent) => void;
  willAutoApprove: boolean;
  isManager: boolean;
  leaveCategory: LeaveCategory | "";
  handleCategorySelect: (cat: LeaveCategory, typeVal: string) => void;
  leaveType: string;
  setLeaveType: (value: string) => void;
  customType: string;
  setCustomType: (value: string) => void;
  isHalfDay: boolean;
  setIsHalfDay: (value: boolean) => void;
  halfDayPeriod: HalfDayPeriod;
  setHalfDayPeriod: (value: HalfDayPeriod) => void;
  reason: string;
  setReason: (value: string) => void;
  currentMonthDate: Date;
  handlePrevMonth: () => void;
  handleNextMonth: () => void;
  selectedDates: string[];
  toggleDateSelection: (dateString: string) => void;
  publicHolidays: PublicHoliday[];
  holidayWarning: string;
  loading: boolean;
};

export default function RequestFormStep({
  employee,
  setStep,
  submitRequest,
  willAutoApprove,
  isManager,
  leaveCategory,
  handleCategorySelect,
  leaveType,
  setLeaveType,
  customType,
  setCustomType,
  isHalfDay,
  setIsHalfDay,
  halfDayPeriod,
  setHalfDayPeriod,
  reason,
  setReason,
  currentMonthDate,
  handlePrevMonth,
  handleNextMonth,
  selectedDates,
  toggleDateSelection,
  publicHolidays,
  holidayWarning,
  loading,
}: RequestFormStepProps) {
  return (
    <div className="flex flex-col w-full bg-slate-100 animate-in fade-in duration-300 min-h-[700px]">
      
      <div className="bg-[#0F172A] p-5 border-b-4 border-[#dc3545] flex justify-between items-center shadow-md z-10">
        <h3 className="text-sm font-black text-white uppercase tracking-[0.1em] flex items-center gap-3">
          <Plus className="w-5 h-5 text-[#dc3545]" strokeWidth={3} /> YENİ İZİN TALEBİ OLUŞTUR
        </h3>
        <button onClick={() => setStep("DASHBOARD")} className="text-[10px] font-black text-white hover:bg-[#dc3545] uppercase tracking-widest px-4 py-2 border border-slate-600 hover:border-[#dc3545] transition-colors">
          İPTAL ET / GERİ DÖN
        </button>
      </div>

      <form onSubmit={submitRequest} className="p-6 md:p-8 flex flex-col xl:flex-row gap-8 max-w-[1600px] mx-auto w-full">
        
        {/* SOL KOLON: KATEGORİ SEÇİMİ VE DETAYLAR */}
        <div className="w-full xl:w-7/12 flex flex-col gap-6">
          
          {willAutoApprove && leaveType !== '' && (
             <div className="bg-slate-900 border-l-4 border-emerald-500 p-4 flex items-start gap-3 shadow-md animate-in slide-in-from-top-2">
               <ShieldAlert className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
               <div className="flex flex-col">
                 <span className="text-[10px] font-black uppercase text-emerald-400 tracking-widest">SİSTEM BİLGİSİ: OTO-ONAY AKTİF</span>
                 <span className="text-xs font-bold text-slate-300 leading-relaxed mt-1">
                   {isManager ? "Yönetici yetkiniz bulunduğu için bu talep sistem tarafından anında onaylanacaktır." : "Sağlık Raporları kurallar gereği sistem tarafından otomatik onaylanır."}
                 </span>
               </div>
             </div>
          )}

          {/* KATEGORİ SEÇİMİ (YENİ GRID MİMARİSİ) */}
          <div className="flex flex-col gap-4">
             <div className="flex items-center justify-between">
                <label className="text-xs font-black text-[#0F172A] uppercase tracking-[0.15em] flex items-center gap-2">
                  <span className="w-2 h-2 bg-[#dc3545]"></span> 1. İZİN TİPİ SEÇİMİ
                </label>
                {leaveType && <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 border border-emerald-200 shadow-sm">SEÇİM YAPILDI</span>}
             </div>

             <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                
                <button type="button" onClick={() => handleCategorySelect("YILLIK", "YILLIK_IZIN")} className={`h-28 flex flex-col justify-center items-center gap-2 border-2 transition-all p-2 ${leaveCategory === "YILLIK" ? "bg-[#0F172A] border-[#0F172A] text-white shadow-md" : "bg-white border-slate-300 text-slate-600 hover:border-emerald-500 hover:bg-emerald-50"}`}>
                   <Umbrella className={`w-7 h-7 ${leaveCategory === "YILLIK" ? "text-emerald-400" : "text-emerald-600"}`} />
                   <span className="text-[10px] font-black uppercase tracking-widest text-center leading-tight">
                     YILLIK İZİN<br/>
                     <span className={`text-[8px] font-bold ${leaveCategory === "YILLIK" ? "text-emerald-400/80" : "text-slate-400"}`}>(Bakiyeden Düşer)</span>
                   </span>
                </button>

                <button type="button" onClick={() => handleCategorySelect("SAGLIK", "SAGLIK_RAPORU")} className={`h-28 flex flex-col justify-center items-center gap-2 border-2 transition-all p-2 ${leaveCategory === "SAGLIK" ? "bg-[#0F172A] border-[#0F172A] text-white shadow-md" : "bg-white border-slate-300 text-slate-600 hover:border-red-400 hover:bg-red-50"}`}>
                   <HeartPulse className={`w-7 h-7 ${leaveCategory === "SAGLIK" ? "text-red-400" : "text-slate-400"}`} />
                   <span className="text-[10px] font-black uppercase tracking-widest text-center leading-tight">
                     SAĞLIK RAPORU<br/>
                     <span className={`text-[8px] font-bold ${leaveCategory === "SAGLIK" ? "text-red-400/80" : "text-slate-400"}`}>(Oto Onaylanır)</span>
                   </span>
                </button>
                
                <button type="button" onClick={() => handleCategorySelect("MAZERET", "MAZERET")} className={`h-28 flex flex-col justify-center items-center gap-2 border-2 transition-all p-2 ${leaveCategory === "MAZERET" ? "bg-[#0F172A] border-[#0F172A] text-white shadow-md" : "bg-white border-slate-300 text-slate-600 hover:border-blue-400 hover:bg-blue-50"}`}>
                   <Scale className={`w-7 h-7 ${leaveCategory === "MAZERET" ? "text-blue-400" : "text-slate-400"}`} />
                   <span className="text-[10px] font-black uppercase tracking-widest text-center leading-tight">
                     RESMİ MAZERET<br/>
                     <span className={`text-[8px] font-bold ${leaveCategory === "MAZERET" ? "text-blue-400/80" : "text-slate-400"}`}>(Evlilik, Doğum)</span>
                   </span>
                </button>

                <button type="button" onClick={() => handleCategorySelect("UCRETSIZ", "UCRETSİZ")} className={`h-28 flex flex-col justify-center items-center gap-2 border-2 transition-all p-2 ${leaveCategory === "UCRETSIZ" ? "bg-[#0F172A] border-[#0F172A] text-white shadow-md" : "bg-white border-slate-300 text-slate-600 hover:border-slate-800 hover:bg-slate-100"}`}>
                   <UserMinus className={`w-7 h-7 ${leaveCategory === "UCRETSIZ" ? "text-slate-300" : "text-slate-400"}`} />
                   <span className="text-[10px] font-black uppercase tracking-widest text-center">ÜCRETSİZ İZİN</span>
                </button>

                <button type="button" onClick={() => handleCategorySelect("DIGER", "DIGER")} className={`h-28 flex flex-col justify-center items-center gap-2 border-2 transition-all p-2 ${leaveCategory === "DIGER" ? "bg-[#0F172A] border-[#0F172A] text-white shadow-md" : "bg-white border-slate-300 text-slate-600 hover:border-slate-500 hover:bg-slate-50"}`}>
                   <Info className={`w-7 h-7 ${leaveCategory === "DIGER" ? "text-slate-400" : "text-slate-400"}`} />
                   <span className="text-[10px] font-black uppercase tracking-widest text-center">DİĞER...</span>
                </button>

             </div>

             {/* Alt Kategori Detayları */}
             {leaveCategory === "MAZERET" && (
                <div className="flex gap-2 animate-in slide-in-from-top-1 mt-1">
                   {['EVLILIK', 'DOGUM', 'VEFAT', 'MAZERET'].map(sub => (
                     <button key={sub} type="button" onClick={() => setLeaveType(sub)} className={`flex-1 h-12 border-2 text-[10px] font-black uppercase tracking-widest transition-colors ${leaveType === sub ? "bg-blue-600 border-blue-600 text-white shadow-sm" : "bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100"}`}>
                        {sub === 'MAZERET' ? 'GENEL MAZERET' : sub}
                     </button>
                   ))}
                </div>
             )}
             {leaveCategory === "DIGER" && (
                <input type="text" required placeholder="Lütfen İzin Sebebini Kısaca Belirtin..." value={customType} onChange={(e) => setCustomType(e.target.value)} className="h-14 border-2 border-slate-400 rounded-none px-4 text-xs font-bold outline-none uppercase bg-white text-[#0F172A] animate-in slide-in-from-top-1 shadow-sm mt-1" />
             )}
          </div>

          {/* SÜRE VE AÇIKLAMA */}
          <div className="flex flex-col lg:flex-row gap-6 mt-4">
             <div className="flex flex-col gap-2 w-full lg:w-1/3">
               <label className="text-[10px] font-black text-[#0F172A] uppercase tracking-[0.15em] flex items-center gap-2">
                 <span className="w-2 h-2 bg-[#dc3545]"></span> 2. KAPSAM
               </label>
               <div className="flex flex-col gap-3">
                 <button type="button" onClick={() => setIsHalfDay(false)} className={`h-14 border-2 text-xs font-black uppercase tracking-widest transition-all ${!isHalfDay ? "bg-[#0F172A] border-[#0F172A] text-white shadow-sm" : "bg-white border-slate-300 text-slate-500 hover:border-[#0F172A]"}`}>TAM GÜN</button>
                 <button type="button" onClick={() => setIsHalfDay(true)} className={`h-14 border-2 text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 ${isHalfDay ? "bg-amber-500 border-amber-600 text-amber-950 shadow-sm" : "bg-white border-slate-300 text-slate-500 hover:border-amber-500"}`}>
                    <div className="w-3 h-3 rounded-full border-2 border-current relative overflow-hidden"><div className="absolute left-0 top-0 bottom-0 w-1/2 bg-current"></div></div>
                    YARIM GÜN
                 </button>
                  {isHalfDay && (
                    <div className="rounded-[5px] border border-amber-200 bg-amber-50 p-3">
                      <p className="mb-2 text-[11px] font-black text-amber-900">Yarım gün aralığı • 4 saat</p>
                      <div className="grid gap-2">
                        <button type="button" onClick={()=>setHalfDayPeriod("MORNING")}
                          className={`rounded-[5px] border px-3 py-3 text-left text-[11px] font-extrabold ${halfDayPeriod==="MORNING"?"border-amber-600 bg-amber-200 text-amber-950":"border-slate-200 bg-white text-slate-700"}`}>
                          Sabah · 08.00–12.00
                        </button>
                        <button type="button" onClick={()=>setHalfDayPeriod("AFTERNOON")}
                          className={`rounded-[5px] border px-3 py-3 text-left text-[11px] font-extrabold ${halfDayPeriod==="AFTERNOON"?"border-amber-600 bg-amber-200 text-amber-950":"border-slate-200 bg-white text-slate-700"}`}>
                          Öğleden sonra · 13.00–17.00
                        </button>
                      </div>
                      <p className="mt-2 text-[10px] leading-5 text-amber-800">Diğer yarım gün gerçek mesai veya resmî tatil olarak kaydedilebilir.</p>
                    </div>
                  )}
               </div>
             </div>

             <div className="flex flex-col gap-2 flex-1">
               <label className="text-[10px] font-black text-[#0F172A] uppercase tracking-[0.15em] flex items-center gap-2">
                 <span className="w-2 h-2 bg-slate-300"></span> 3. AÇIKLAMA (OPSİYONEL)
               </label>
               <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Yöneticinize iletilmek üzere not ekleyebilirsiniz..." className="w-full border-2 border-slate-300 rounded-none p-4 text-sm font-bold text-slate-700 focus:border-[#0F172A] outline-none flex-1 min-h-[120px] resize-none bg-white shadow-sm"></textarea>
             </div>
          </div>

        </div>

        {/* SAĞ KOLON: TAKVİM VE ONAY */}
        <LeaveDateColumn
          employee={employee}
          leaveCategory={leaveCategory}
          leaveType={leaveType}
          isHalfDay={isHalfDay}
          halfDayPeriod={halfDayPeriod}
          currentMonthDate={currentMonthDate}
          handlePrevMonth={handlePrevMonth}
          handleNextMonth={handleNextMonth}
          selectedDates={selectedDates}
          toggleDateSelection={toggleDateSelection}
          publicHolidays={publicHolidays}
          holidayWarning={holidayWarning}
          willAutoApprove={willAutoApprove}
          loading={loading}
        />
      </form>
    </div>
  );
}

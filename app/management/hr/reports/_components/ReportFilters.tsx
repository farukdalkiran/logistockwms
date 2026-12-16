"use client";

import {
  Activity,
  CalendarDays,
  Clock,
  Download,
  Filter,
  Search,
  User,
} from "lucide-react";
import { months, type ReportTab } from "./helpers";

type ReportFiltersProps = {
  activeTab: ReportTab;
  onSelectMonthlyTab: () => void;
  onSelectDailyTab: () => void;
  selectedMonth: number;
  setSelectedMonth: (value: number) => void;
  selectedYear: number;
  setSelectedYear: (value: number) => void;
  selectedDate: string;
  setSelectedDate: (value: string) => void;
  selectedEmpFilter: string;
  setSelectedEmpFilter: (value: string) => void;
  monthlyEmployees: any[];
  isFetching: boolean;
  onFetchReport: () => void;
  onDownloadExcel: () => void;
};

export default function ReportFilters({
  activeTab,
  onSelectMonthlyTab,
  onSelectDailyTab,
  selectedMonth,
  setSelectedMonth,
  selectedYear,
  setSelectedYear,
  selectedDate,
  setSelectedDate,
  selectedEmpFilter,
  setSelectedEmpFilter,
  monthlyEmployees,
  isFetching,
  onFetchReport,
  onDownloadExcel,
}: ReportFiltersProps) {
  return (
    <section className="bg-white border border-slate-200 rounded-[4px] shadow-sm overflow-hidden">
      {/* TAB SEÇİMİ */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-3 sm:px-4 py-3 bg-slate-50 border-b border-slate-200">
        <div
          className="flex items-center gap-1 bg-slate-200/70 p-1 rounded-[4px] w-full sm:w-fit"
          role="tablist"
          aria-label="Rapor türü"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "MONTHLY"}
            onClick={onSelectMonthlyTab}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 h-10 px-3 sm:px-5 text-[10px] sm:text-xs font-black uppercase tracking-wide rounded-[3px] border transition-all ${
              activeTab === "MONTHLY"
                ? "bg-[#dc3545] text-white border-[#dc3545] shadow-sm"
                : "bg-transparent border-transparent text-slate-600 hover:bg-white hover:text-slate-900"
            }`}
          >
            <CalendarDays className="w-4 h-4 shrink-0" />
            Aylık Puantaj
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "DAILY"}
            onClick={onSelectDailyTab}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 h-10 px-3 sm:px-5 text-[10px] sm:text-xs font-black uppercase tracking-wide rounded-[3px] border transition-all ${
              activeTab === "DAILY"
                ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                : "bg-transparent border-transparent text-slate-600 hover:bg-white hover:text-slate-900"
            }`}
          >
            <Clock className="w-4 h-4 shrink-0" />
            Günlük Hareketler
          </button>
        </div>

        <span className="hidden lg:flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
          <Filter className="w-4 h-4" />
          Raporlama Filtreleri
        </span>
      </div>

      {/* TÜM FİLTRELER AYNI ALANDA */}
      <div className="p-3 sm:p-4">
        <div className="flex flex-col xl:flex-row xl:items-end gap-3">
          {/* TARİH FİLTRESİ */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
              {activeTab === "MONTHLY" ? "Rapor Dönemi" : "Hareket Tarihi"}
            </label>

            {activeTab === "MONTHLY" ? (
              <div className="grid grid-cols-[minmax(0,1fr)_110px] sm:flex gap-2">
                <div className="relative">
                  <CalendarDays className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-red-500 pointer-events-none" />

                  <select
                    aria-label="Rapor ayı"
                    value={selectedMonth}
                    onChange={(e) =>
                      setSelectedMonth(Number(e.target.value))
                    }
                    className="w-full sm:w-40 h-11 pl-9 pr-3 bg-red-50/50 border border-red-200 rounded-[4px] text-xs font-black text-slate-800 outline-none focus:border-[#dc3545] focus:ring-2 focus:ring-red-100 cursor-pointer"
                  >
                    {months.map((m, i) => (
                      <option key={i} value={i}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <select
                  aria-label="Rapor yılı"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="h-11 w-full sm:w-28 px-3 bg-white border border-slate-300 rounded-[4px] text-xs font-black text-slate-800 outline-none focus:border-[#dc3545] focus:ring-2 focus:ring-red-100 cursor-pointer"
                >
                  {[selectedYear - 1, selectedYear, selectedYear + 1].map(
                    (y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ),
                  )}
                </select>
              </div>
            ) : (
              <div className="relative">
                <CalendarDays className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-blue-600 pointer-events-none" />

                <input
                  type="date"
                  aria-label="Hareket tarihi"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full sm:w-52 h-11 pl-9 pr-3 bg-blue-50/50 border border-blue-200 rounded-[4px] text-xs font-black text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 cursor-pointer"
                />
              </div>
            )}
          </div>

          {/* PERSONEL FİLTRESİ */}
          {activeTab === "MONTHLY" && monthlyEmployees.length > 0 && (
            <div className="flex flex-col gap-1.5 flex-1 xl:max-w-sm">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                Personel Filtresi
              </label>

              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-violet-500 pointer-events-none" />

                <select
                  value={selectedEmpFilter}
                  onChange={(e) => setSelectedEmpFilter(e.target.value)}
                  className="w-full h-11 pl-9 pr-3 bg-violet-50/50 border border-violet-200 rounded-[4px] text-xs font-black text-slate-800 uppercase outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100 cursor-pointer"
                >
                  <option value="ALL">TÜM PERSONELLER</option>

                  {monthlyEmployees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* BUTONLAR */}
          <div className="flex flex-col sm:flex-row gap-2 xl:ml-auto">
            <button
              type="button"
              onClick={onFetchReport}
              disabled={isFetching}
              className={`h-11 px-5 flex items-center justify-center gap-2 rounded-[4px] text-xs font-black uppercase tracking-widest transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed ${
                activeTab === "MONTHLY"
                  ? "bg-[#dc3545] hover:bg-red-700 text-white"
                  : "bg-blue-600 hover:bg-blue-700 text-white"
              }`}
            >
              {isFetching ? (
                <Activity className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}

              {isFetching ? "SORGULANIYOR..." : "RAPORU SORGULA"}
            </button>

            {activeTab === "MONTHLY" && monthlyEmployees.length > 0 && (
              <button
                type="button"
                onClick={onDownloadExcel}
                className="h-11 px-5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[4px] text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
              >
                <Download className="w-4 h-4" />
                EXCEL İNDİR
              </button>
            )}
          </div>
        </div>

        {/* AKTİF FİLTRE BİLGİSİ */}
        <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-slate-100">
          <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">
            SEÇİLİ RAPOR:
          </span>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide rounded-[3px] border ${
              activeTab === "MONTHLY"
                ? "bg-red-50 text-red-700 border-red-100"
                : "bg-blue-50 text-blue-700 border-blue-100"
            }`}
          >
            {activeTab === "MONTHLY"
              ? `${months[selectedMonth]} ${selectedYear}`
              : selectedDate.split("-").reverse().join(".")}
          </span>

          <span className="text-[9px] font-bold text-slate-400">
            {activeTab === "MONTHLY"
              ? "Personel bazlı aylık çalışma ve izin dökümü"
              : "Seçili günün tüm giriş-çıkış hareketleri"}
          </span>
        </div>
      </div>
    </section>
  );
}

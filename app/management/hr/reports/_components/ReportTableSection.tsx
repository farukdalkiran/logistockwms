"use client";

import { Table2 } from "lucide-react";
import DailyReportTable from "./DailyReportTable";
import MonthlyReportTable from "./MonthlyReportTable";
import { months, type ReportTab } from "./helpers";

type ReportTableSectionProps = {
  activeTab: ReportTab;
  selectedMonth: number;
  selectedYear: number;
  selectedDate: string;
  selectedEmpFilter: string;
  setSelectedEmpFilter: (value: string) => void;
  monthlyEmployees: any[];
  dailyData: any[];
};

export default function ReportTableSection({
  activeTab,
  selectedMonth,
  selectedYear,
  selectedDate,
  selectedEmpFilter,
  setSelectedEmpFilter,
  monthlyEmployees,
  dailyData,
}: ReportTableSectionProps) {
  return (
    <section className="bg-white border border-slate-200 rounded-[4px] shadow-sm overflow-hidden flex-1">
      {/* TABLO ÜST BAŞLIK */}
      <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-9 h-9 flex items-center justify-center rounded-[4px] ${
              activeTab === "MONTHLY" ? "bg-red-50" : "bg-blue-50"
            }`}
          >
            <Table2
              className={`w-5 h-5 ${
                activeTab === "MONTHLY" ? "text-[#dc3545]" : "text-blue-600"
              }`}
            />
          </div>

          <div>
            <h3 className="text-sm font-black uppercase tracking-widest text-slate-900">
              {activeTab === "MONTHLY"
                ? selectedEmpFilter === "ALL"
                  ? "Aylık Personel Özeti"
                  : "Personel Mesai Detayı"
                : "Günlük Hareket Listesi"}
            </h3>

            <p className="text-[10px] font-semibold text-slate-400 mt-1">
              {activeTab === "MONTHLY"
                ? `${months[selectedMonth]} ${selectedYear} dönemi`
                : `${selectedDate.split("-").reverse().join(".")} tarihli kayıtlar`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === "MONTHLY" && selectedEmpFilter !== "ALL" && (
            <button
              type="button"
              onClick={() => setSelectedEmpFilter("ALL")}
              className="text-[10px] font-black uppercase tracking-wide text-violet-700 bg-violet-50 hover:bg-violet-100 px-3 py-2 border border-violet-200 rounded-[4px] transition-colors"
            >
              Tüm Personeller
            </button>
          )}

          <span
            className={`px-3 py-2 border rounded-[3px] text-[10px] font-black uppercase tracking-wide ${
              activeTab === "MONTHLY"
                ? "bg-red-50 text-red-600 border-red-100"
                : "bg-blue-50 text-blue-600 border-blue-100"
            }`}
          >
            {activeTab === "MONTHLY"
              ? `${monthlyEmployees.length} PERSONEL`
              : `${dailyData.length} KAYIT`}
          </span>
        </div>
      </div>

      {/* AYLIK RAPOR */}
      {activeTab === "MONTHLY" && (
        <MonthlyReportTable
          monthlyEmployees={monthlyEmployees}
          selectedEmpFilter={selectedEmpFilter}
          setSelectedEmpFilter={setSelectedEmpFilter}
        />
      )}

      {/* GÜNLÜK RAPOR */}
      {activeTab === "DAILY" && <DailyReportTable dailyData={dailyData} />}
    </section>
  );
}

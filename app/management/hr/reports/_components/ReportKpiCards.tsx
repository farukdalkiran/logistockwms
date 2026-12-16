import { CalendarDays, Clock, User } from "lucide-react";
import type { KpiData } from "./helpers";

type ReportKpiCardsProps = {
  kpi: KpiData;
};

export default function ReportKpiCards({ kpi }: ReportKpiCardsProps) {
  return (
    <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {/* TOPLAM MESAİ */}
      <div className="bg-white border border-slate-200 border-l-[4px] border-l-blue-500 rounded-[4px] p-4 flex items-center justify-between gap-3 shadow-sm">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">
            Toplam Net Mesai
          </p>
          <p className="mt-2 text-2xl font-black text-blue-600 font-mono">
            {kpi.totalHours.toLocaleString("tr-TR")}
            <span className="text-xs font-black text-slate-400 ml-2">
              SAAT
            </span>
          </p>
        </div>

        <div className="w-11 h-11 bg-blue-50 flex items-center justify-center rounded-[4px]">
          <Clock className="w-5 h-5 text-blue-600" />
        </div>
      </div>

      {/* İZİN */}
      <div className="bg-white border border-slate-200 border-l-[4px] border-l-amber-500 rounded-[4px] p-4 flex items-center justify-between gap-3 shadow-sm">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">
            İzin / Rapor Kayıtları
          </p>
          <p className="mt-2 text-2xl font-black text-amber-600 font-mono">
            {kpi.totalLeaves.toLocaleString("tr-TR")}
            <span className="text-xs font-black text-slate-400 ml-2">
              GÜN
            </span>
          </p>
        </div>

        <div className="w-11 h-11 bg-amber-50 flex items-center justify-center rounded-[4px]">
          <CalendarDays className="w-5 h-5 text-amber-600" />
        </div>
      </div>

      {/* PERSONEL */}
      <div className="bg-white border border-slate-200 border-l-[4px] border-l-emerald-500 rounded-[4px] p-4 flex items-center justify-between gap-3 shadow-sm">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">
            Kayıtlı Personel
          </p>
          <p className="mt-2 text-2xl font-black text-emerald-600 font-mono">
            {kpi.employeeCount.toLocaleString("tr-TR")}
            <span className="text-xs font-black text-slate-400 ml-2">
              KİŞİ
            </span>
          </p>
        </div>

        <div className="w-11 h-11 bg-emerald-50 flex items-center justify-center rounded-[4px]">
          <User className="w-5 h-5 text-emerald-600" />
        </div>
      </div>
    </section>
  );
}

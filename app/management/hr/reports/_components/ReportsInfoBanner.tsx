import { BarChart3, CalendarDays, Clock, FileSpreadsheet } from "lucide-react";

export default function ReportsInfoBanner() {
  return (
    <section className="bg-white border border-slate-200 rounded-[4px] overflow-hidden shadow-sm">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px]">
        <div className="p-4 sm:p-6 flex flex-col justify-center">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-5 h-[3px] bg-[#dc3545]" />
            <span className="text-[10px] font-black text-[#dc3545] uppercase tracking-[0.18em]">
              Raporlama ve Veri Merkezi
            </span>
          </div>

          <h2 className="text-lg sm:text-xl font-black uppercase tracking-wide text-slate-900">
            Personel Puantaj ve Mesai Analizi
          </h2>

          <p className="mt-2 text-xs sm:text-sm font-semibold text-slate-500 leading-6 max-w-3xl">
            Personellerin çalışma sürelerini, izin ve rapor kayıtlarını,
            günlük giriş-çıkış hareketlerini tek merkezden inceleyin. Aylık
            raporlarınızı Excel formatında dışa aktarın.
          </p>

          <div className="flex flex-wrap gap-2 mt-4">
            <span className="flex items-center gap-1.5 text-[10px] font-black uppercase text-blue-700 bg-blue-50 border border-blue-100 px-2.5 py-1.5 rounded-[3px]">
              <CalendarDays className="w-3.5 h-3.5" />
              Aylık Puantaj
            </span>

            <span className="flex items-center gap-1.5 text-[10px] font-black uppercase text-violet-700 bg-violet-50 border border-violet-100 px-2.5 py-1.5 rounded-[3px]">
              <Clock className="w-3.5 h-3.5" />
              Günlük Hareketler
            </span>

            <span className="flex items-center gap-1.5 text-[10px] font-black uppercase text-emerald-700 bg-emerald-50 border border-emerald-100 px-2.5 py-1.5 rounded-[3px]">
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Excel Raporlama
            </span>
          </div>
        </div>

        {/* SAĞ BİLGİ GÖRSELİ */}
        <div className="hidden lg:flex relative bg-[#0F172A] overflow-hidden items-center justify-center border-l border-slate-200">
          <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#94a3b8_1px,transparent_1px)] [background-size:18px_18px]" />
          <div className="absolute w-48 h-48 bg-red-500/10 rounded-full blur-3xl" />

          <div className="relative flex flex-col items-center gap-3">
            <div className="relative">
              <FileSpreadsheet
                className="w-20 h-20 text-slate-300"
                strokeWidth={1.2}
              />
              <div className="absolute -bottom-1 -right-3 bg-[#dc3545] p-2 rounded-[4px]">
                <BarChart3 className="w-5 h-5 text-white" />
              </div>
            </div>

            <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
              HR Analytics System
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

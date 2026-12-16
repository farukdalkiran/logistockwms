import { Clock, History, Info, ListChecks, ShieldAlert, TerminalSquare } from "lucide-react";

export default function DashboardGuideBanner() {
  return (
    <div className="w-full bg-slate-900 border-t border-slate-800 flex flex-col lg:flex-row items-stretch animate-in slide-in-from-top-4 fade-in duration-500">
      <div className="flex-1 p-6 md:p-8 flex flex-col justify-center">
        <div className="w-full bg-[#0b1121] border border-slate-700 shadow-inner flex flex-col">
          <div className="bg-slate-800/50 border-b border-slate-700 p-4 flex items-center gap-3">
            <div className="bg-[#dc3545] p-1">
              <TerminalSquare className="w-4 h-4 text-white" />
            </div>
            <h2 className="text-[11px] font-black text-white uppercase tracking-[0.2em]">SİSTEM BİLGİSİ VE KULLANIM KILAVUZU</h2>
          </div>
          
          <div className="p-5 md:p-6 grid grid-cols-1 xl:grid-cols-2 gap-x-8 gap-y-6 relative overflow-hidden">
             <Info className="absolute -right-4 -bottom-4 w-48 h-48 text-slate-800 opacity-20 pointer-events-none" />
             
             <div className="flex items-start gap-3 relative z-10">
               <div className="bg-slate-800 p-1.5 border border-slate-600 shrink-0">
                 <ListChecks className="w-4 h-4 text-emerald-400" />
               </div>
               <div className="flex flex-col">
                 <span className="text-[10px] font-black text-slate-200 uppercase tracking-widest mb-1">NASIL KULLANILIR?</span>
                 <span className="text-[10px] font-bold text-slate-400 leading-relaxed">
                   "Yeni İzin Talebi" butonuna basarak menüden kategori seçin ve takvimden günleri işaretleyin.
                 </span>
               </div>
             </div>

             <div className="flex items-start gap-3 relative z-10">
               <div className="bg-slate-800 p-1.5 border border-slate-600 shrink-0">
                 <Clock className="w-4 h-4 text-emerald-400" />
               </div>
               <div className="flex flex-col">
                 <span className="text-[10px] font-black text-slate-200 uppercase tracking-widest mb-1">OTOMATİK PUANTAJ</span>
                 <span className="text-[10px] font-bold text-slate-400 leading-relaxed">
                   Onaylanan tüm izinleriniz, manuel bir işleme gerek kalmadan puantajınıza net 8 saat (mola: 0) olarak işlenir.
                 </span>
               </div>
             </div>

             <div className="flex items-start gap-3 relative z-10">
               <div className="bg-slate-800 p-1.5 border border-slate-600 shrink-0">
                 <ShieldAlert className="w-4 h-4 text-amber-400" />
               </div>
               <div className="flex flex-col">
                 <span className="text-[10px] font-black text-slate-200 uppercase tracking-widest mb-1">-14 GÜN LİMİT KURALI</span>
                 <span className="text-[10px] font-bold text-slate-400 leading-relaxed">
                   Sadece Yıllık İzin talepleriniz bakiyeden düşer. Bakiyenizi -14 günün altına düşürecek Yıllık İzin talepleri sistem tarafından bloke edilir.
                 </span>
               </div>
             </div>

             <div className="flex items-start gap-3 relative z-10">
               <div className="bg-slate-800 p-1.5 border border-slate-600 shrink-0">
                 <History className="w-4 h-4 text-blue-400" />
               </div>
               <div className="flex flex-col">
                 <span className="text-[10px] font-black text-slate-200 uppercase tracking-widest mb-1">İPTAL VE BAKİYE İADESİ</span>
                 <span className="text-[10px] font-bold text-slate-400 leading-relaxed">
                   Sadece onaylanmamış/bekleyen izinlerinizi iptal edebilirsiniz. Onaylanan izinlerin iptali mümkün değildir.
                 </span>
               </div>
             </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center justify-center p-6 bg-slate-950 border-t lg:border-t-0 lg:border-l border-slate-800 hidden md:flex">
        <div className="w-48 h-48 md:w-56 md:h-56 xl:w-72 xl:h-72 shrink-0 border-4 border-[#0F172A] shadow-2xl relative overflow-hidden group bg-slate-50">
          <div className="absolute inset-0 bg-[#dc3545] opacity-0 group-hover:opacity-10 transition-opacity duration-300 z-10 pointer-events-none"></div>
          <img 
            src="https://img.magnific.com/free-vector/integration-migrants-abstract-concept-vector-illustration-society-accepted-migrants-integration-courses-study-school-learn-foreign-languages-reading-book-refugee-group-abstract-metaphor_335657-1396.jpg?t=st=1782117154~exp=1782120754~hmac=b79817afbb65053f5614539b70235c8d74f8daac5bf47bf75c40d990dbaf9b23&w=1480" 
            alt="System Integration" 
            className="w-full h-full object-cover mix-blend-multiply transition-transform duration-700 group-hover:scale-105"
          />
        </div>
      </div>
    </div>
  );
}

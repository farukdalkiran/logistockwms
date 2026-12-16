import { Ban, CheckCircle2, Clock, XCircle } from "lucide-react";

export const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
export const getFirstDayOfMonth = (year: number, month: number) => {
  let day = new Date(year, month, 1).getDay();
  return day === 0 ? 6 : day - 1; 
};

export const formatDate = (dateStr: string) => {
  if(!dateStr) return "-";
  return new Date(dateStr).toLocaleDateString("tr-TR", { day: "2-digit", month: "short", year: "numeric" });
};

export const formatTime = (isoStr: string) => {
  if (!isoStr) return "--:--";
  return new Date(isoStr).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
};

export const getStatusBadge = (status: string) => {
  switch (status) {
  case 'APPROVED': return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-emerald-700 bg-emerald-50 border border-emerald-200 text-[10px] font-black uppercase tracking-widest rounded-none"><CheckCircle2 className="w-3.5 h-3.5" /> ONAYLANDI</span>;
  case 'REJECTED': return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-red-700 bg-red-50 border border-red-200 text-[10px] font-black uppercase tracking-widest rounded-none"><XCircle className="w-3.5 h-3.5" /> REDDEDİLDİ</span>;
  case 'CANCELLED': return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-slate-600 bg-slate-100 border border-slate-300 text-[10px] font-black uppercase tracking-widest rounded-none"><Ban className="w-3.5 h-3.5" /> İPTAL EDİLDİ</span>;
  case 'PENDING': default: return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-amber-700 bg-amber-50 border border-amber-200 text-[10px] font-black uppercase tracking-widest rounded-none"><Clock className="w-3.5 h-3.5" /> BEKLİYOR</span>;
  }
};

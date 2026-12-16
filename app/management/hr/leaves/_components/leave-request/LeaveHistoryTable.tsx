"use client";

import { ArrowRight, History, MessageSquare, XCircle } from "lucide-react";
import { formatDate, getStatusBadge } from "./helpers";

type LeaveHistoryTableProps = {
  leaveRequests: any[];
  setCancelModal: (req: any) => void;
};

export default function LeaveHistoryTable({ leaveRequests, setCancelModal }: LeaveHistoryTableProps) {
  return (
    <div className="w-full bg-white border-2 border-slate-200 shadow-sm flex flex-col min-h-[350px]">
      <div className="bg-[#0F172A] p-4 border-b-4 border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <History className="w-4 h-4 text-[#dc3545]" />
          <h3 className="text-[11px] font-black text-white uppercase tracking-widest">SON İZİN TALEPLERİ GEÇMİŞİ</h3>
        </div>
        <span className="text-[9px] font-black text-slate-400 tracking-widest uppercase bg-slate-800 px-2 py-0.5 border border-slate-700">SON 6 KAYIT</span>
      </div>
      <div className="overflow-x-auto p-0">
        <table className="w-full text-left border-collapse whitespace-nowrap">
          <thead>
            <tr className="border-b-2 border-slate-200 text-[10px] font-black text-slate-500 uppercase tracking-widest bg-slate-50">
              <th className="py-2.5 px-4 text-center">Oluşturulma</th>
              <th className="py-2.5 px-4 text-center">Tarih Aralığı</th>
              <th className="py-2.5 px-4 text-center">İzin Tipi</th>
              <th className="py-2.5 px-4 text-center">Süre</th>
              <th className="py-2.5 px-4 text-left">Durum & Yönetici Notu</th>
              <th className="py-2.5 px-4 text-center">İşlem</th>
            </tr>
          </thead>
          <tbody>
             {leaveRequests.length === 0 ? (
               <tr>
                 <td colSpan={6} className="p-8 text-center text-xs font-black text-slate-400 uppercase tracking-widest bg-white border-b border-slate-200">
                   SİSTEMDE İZİN KAYDI BULUNMUYOR
                 </td>
               </tr>
             ) : (
               leaveRequests.map((req) => (
                 <tr key={req.id} className="border-b border-slate-200 hover:bg-slate-50 transition-colors">
                   <td className="p-3 text-center align-middle font-mono text-xs font-bold text-slate-500">
                     {formatDate(req.created_at)}
                   </td>
                   <td className="p-3 text-center align-middle font-mono text-xs font-black text-slate-800">
                     <div className="flex items-center justify-center gap-2">
                       <span className="bg-white border border-slate-300 px-2 py-1 shadow-sm">{formatDate(req.start_date)}</span>
                       <ArrowRight className="w-3 h-3 text-[#dc3545]" strokeWidth={3} />
                       <span className="bg-white border border-slate-300 px-2 py-1 shadow-sm">{formatDate(req.end_date)}</span>
                     </div>
                   </td>
                   <td className="p-3 text-center align-middle font-black text-[10px] text-slate-700 uppercase tracking-widest">
                     <span className="bg-slate-100 border border-slate-300 px-2.5 py-1 shadow-inner">
                       {req.leave_type === 'DIGER' ? req.custom_leave_type : req.leave_type.replace('_', ' ')}
                     </span>
                   </td>
                   <td className="p-3 text-center align-middle font-mono text-sm font-black text-[#dc3545]">
                     {req.requested_days} <span className="text-[9px] text-slate-500 ml-0.5">GÜN</span>{req.is_half_day && <span className="block text-[9px] text-sky-700">{req.half_day_period==="AFTERNOON"?"13.00–17.00":"08.00–12.00"}</span>}
                   </td>
                   <td className="p-3 align-middle whitespace-normal min-w-[200px]">
                     <div className="flex flex-col items-start gap-1.5">
                       {getStatusBadge(req.status)}
                       {req.manager_note && (
                         <div className="w-full bg-white border-l-2 border-slate-400 p-2 text-[10px] font-bold text-slate-600 leading-relaxed shadow-sm mt-0.5 break-words">
                           <MessageSquare className="w-3 h-3 inline-block mr-1 text-slate-400 -mt-0.5" />
                           {req.manager_note.replace(/\[.*?\] - /, '')}
                         </div>
                       )}
                     </div>
                   </td>
                   <td className="p-3 text-center align-middle">
                     {req.status === 'PENDING' ? (
                        <button 
                          onClick={() => setCancelModal(req)} 
                          className="text-white bg-[#0F172A] hover:bg-[#dc3545] px-3 py-1.5 rounded-none transition-all duration-200 text-[10px] font-black tracking-widest uppercase flex items-center justify-center gap-1.5 mx-auto border-2 border-[#0F172A] hover:border-[#dc3545] active:scale-95 shadow-sm"
                        >
                          <XCircle className="w-3.5 h-3.5" strokeWidth={2.5} /> İPTAL
                        </button>
                     ) : (
                        <span className="text-[10px] font-bold text-slate-400 tracking-widest uppercase">-</span>
                     )}
                   </td>
                 </tr>
               ))
             )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

"use client";

import { AlertCircle } from "lucide-react";

type CancelLeaveModalProps = {
  loading: boolean;
  setCancelModal: (req: any) => void;
  confirmCancel: () => void;
};

export default function CancelLeaveModal({ loading, setCancelModal, confirmCancel }: CancelLeaveModalProps) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/80 backdrop-blur-sm px-4">
      <div className="bg-white rounded-none shadow-2xl w-full max-w-md border-t-4 border-[#dc3545] animate-in zoom-in-95 duration-200 overflow-hidden">
         <div className="bg-slate-100 p-4 border-b border-slate-200 flex items-center gap-3">
           <AlertCircle className="w-6 h-6 text-[#dc3545]" />
           <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">SİSTEM ONAYI BEKLENİYOR</h3>
         </div>
         <div className="p-6">
           <p className="text-sm font-bold text-slate-600 mb-6 leading-relaxed">
              BEKLEYEN izin talebinizi iptal edip geri çekmek üzeresiniz. Onaylıyor musunuz?
           </p>
           <div className="flex gap-3">
              <button onClick={() => setCancelModal(null)} disabled={loading} className="flex-1 bg-slate-200 hover:bg-slate-300 text-slate-700 py-3 rounded-none font-black text-xs uppercase tracking-widest transition-colors disabled:opacity-50 border border-slate-300">İPTAL / VAZGEÇ</button>
              <button onClick={confirmCancel} disabled={loading} className="flex-1 bg-[#dc3545] hover:bg-red-700 text-white py-3 rounded-none font-black text-xs uppercase tracking-widest transition-colors disabled:opacity-50 border border-[#dc3545]">
                {loading ? "İŞLENİYOR..." : "EVET, İZNİ İPTAL ET"}
              </button>
           </div>
         </div>
      </div>
    </div>
  );
}

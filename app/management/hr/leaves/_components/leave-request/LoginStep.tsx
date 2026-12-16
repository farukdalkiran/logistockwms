"use client";

import type { RefObject } from "react";
import { AlertCircle, Lock } from "lucide-react";
import type { FeedbackData } from "./types";

type LoginStepProps = {
  handleLogin: (e: React.FormEvent) => void;
  inputRef: RefObject<HTMLInputElement | null>;
  terminalId: string;
  setTerminalId: (value: string) => void;
  feedback: FeedbackData | null;
  setFeedback: (feedback: FeedbackData | null) => void;
  loading: boolean;
};

export default function LoginStep({ handleLogin, inputRef, terminalId, setTerminalId, feedback, setFeedback, loading }: LoginStepProps) {
  return (
    <div className="flex flex-col md:flex-row w-full min-h-[500px] bg-white animate-in fade-in duration-300">
      <div className="w-full md:w-5/12 bg-[#0F172A] p-12 flex flex-col justify-center relative overflow-hidden border-r-2 border-slate-800">
        <img 
          src="https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?q=80&w=2070&auto=format&fit=crop" 
          alt="WMS Warehouse Facility" 
          className="absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-screen grayscale" 
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-transparent to-[#0F172A]/50"></div>
        <div className="relative z-10 border-l-4 border-[#dc3545] pl-6">
          <h2 className="text-2xl font-black tracking-[0.15em] uppercase text-white mb-2">OPERASYONEL KİMLİK</h2>
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest leading-relaxed">
            İZİN YÖNETİM MODÜLÜNE ERİŞMEK İÇİN KİŞİSEL 5 HANELİ TERMİNAL ID NUMARANIZI GİRİNİZ.
          </p>
        </div>
      </div>

      <div className="w-full md:w-7/12 p-12 flex flex-col justify-center items-center bg-slate-50 relative">
        <form onSubmit={handleLogin} className="w-full max-w-sm flex flex-col gap-6 relative z-10">
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black text-slate-600 uppercase tracking-[0.15em]">PERSONEL SİCİL NO (ID)</label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input 
                ref={inputRef}
                type="password" 
                value={terminalId} 
                onChange={(e) => {
                  setTerminalId(e.target.value.replace(/[^0-9]/g, ""));
                  if(feedback) setFeedback(null);
                }} 
                maxLength={5} 
                disabled={loading} 
                placeholder="•••••" 
                className="h-16 w-full bg-white border-2 border-slate-300 rounded-none pl-14 pr-4 text-center text-3xl font-black tracking-[0.5em] outline-none transition-all duration-200 focus:border-[#0F172A] text-[#0F172A] shadow-inner" 
                autoComplete="off" />
            </div>
          </div>
          <button type="submit" disabled={loading || terminalId.length !== 5} className={`h-14 w-full flex items-center justify-center rounded-none text-xs font-black tracking-[0.15em] uppercase transition-all duration-200 active:scale-95 ${loading || terminalId.length !== 5 ? "bg-slate-200 text-slate-400 cursor-not-allowed border-2 border-slate-300" : "bg-[#0F172A] text-white hover:bg-[#dc3545] border-2 border-[#0F172A] hover:border-[#dc3545]"}`}>
            {loading ? "SİSTEM SORGULANIYOR..." : "KİMLİĞİ DOĞRULA"}
          </button>
        </form>

        <div className={`mt-6 max-w-sm w-full p-4 bg-white border-2 border-[#dc3545] text-[#dc3545] text-[10px] font-black uppercase tracking-widest flex items-center gap-3 transition-all duration-300 ease-in-out ${feedback ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}`}>
          <AlertCircle className="w-5 h-5 shrink-0" strokeWidth={2} /> 
          <span>{feedback?.msg}</span>
        </div>
      </div>
    </div>
  );
}

"use client";

import { TerminalSquare } from "lucide-react";
import DashboardGuideBanner from "./DashboardGuideBanner";
import type { EmployeeData, LeaveStep } from "./types";

type PanelHeaderProps = {
  isGlobal: boolean;
  employee: EmployeeData | null;
  step: LeaveStep;
  setStep: (step: LeaveStep) => void;
  setEmployee: (employee: EmployeeData | null) => void;
  setTerminalId: (value: string) => void;
};

export default function PanelHeader({ isGlobal, employee, step, setStep, setEmployee, setTerminalId }: PanelHeaderProps) {
  return (
    <div className="w-full flex flex-col z-20 relative shadow-xl border-b-4 border-[#dc3545]">
      <div className="w-full bg-[#0F172A] p-5 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="bg-[#dc3545] p-2.5 rounded-none border border-red-400/30">
            <TerminalSquare className="w-6 h-6 text-white" strokeWidth={2} />
          </div>
          <div>
            <h1 className="text-lg font-black text-white tracking-[0.15em] uppercase flex items-center gap-2">
              PERSONEL İZİN KONTROL MERKEZİ
              {isGlobal && <span className="bg-[#dc3545] text-white px-2 py-0.5 rounded-none text-[9px] font-black tracking-widest ml-2">GLOBAL AUTH</span>}
            </h1>
            <div className="flex items-center gap-2 mt-1">
              <div className="w-1.5 h-1.5 bg-[#dc3545] animate-pulse shadow-[0_0_5px_#dc3545]"></div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em]">Puantaj & Devamsızlık Modülü</p>
            </div>
          </div>
        </div>

        {employee && (
          <div className="bg-slate-900 border border-slate-700 px-4 py-2 rounded-none flex items-center gap-4 shadow-inner">
             <div className="flex flex-col text-right border-r border-slate-700 pr-4">
               <span className="text-[9px] font-black text-[#dc3545] uppercase tracking-widest">{employee.position_title || "OPERATÖR"}</span>
               <span className="text-xs font-black text-slate-100 tracking-widest uppercase">{employee.full_name}</span>
             </div>
             <button onClick={() => { setStep("LOGIN"); setEmployee(null); setTerminalId(""); }} className="text-[10px] font-black tracking-widest text-slate-400 hover:text-white uppercase transition-colors">
               [ ÇIKIŞ ]
             </button>
          </div>
        )}
      </div>

      {employee && step === "DASHBOARD" && <DashboardGuideBanner />}
    </div>
  );
}

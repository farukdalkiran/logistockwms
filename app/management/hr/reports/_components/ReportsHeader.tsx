import { FileSpreadsheet, ShieldCheck } from "lucide-react";
import type { ProfileData } from "./helpers";

type ReportsHeaderProps = {
  isGlobal: boolean;
  profile: ProfileData | null;
};

export default function ReportsHeader({ isGlobal, profile }: ReportsHeaderProps) {
  return (
    <header className="bg-[#0F172A] border-b-[3px] border-[#dc3545]">
      <div className="w-full px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-[#dc3545] flex items-center justify-center rounded-[4px]">
            <FileSpreadsheet className="w-6 h-6 text-white" />
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black text-white uppercase tracking-widest">
                HR Rapor Merkezi
              </h1>

              {isGlobal && (
                <span className="text-[9px] font-black uppercase tracking-wider text-red-200 bg-red-500/15 border border-red-500/30 px-2 py-1 rounded-[3px]">
                  Global Auth
                </span>
              )}
            </div>

            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">
              Puantaj, Mesai ve Personel Raporları
            </p>
          </div>
        </div>

        {profile && (
          <div className="flex items-center gap-3 bg-slate-800/80 border border-slate-700 px-3 sm:px-4 py-2 rounded-[4px]">
            <div className="w-8 h-8 bg-slate-700 flex items-center justify-center rounded-[3px]">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            </div>

            <div>
              <span className="block text-[9px] text-amber-400 font-black uppercase tracking-widest">
                {profile.role || "Yönetici"}
              </span>
              <span className="block text-xs text-white font-black uppercase tracking-wide mt-0.5">
                {profile.branch_name?.toUpperCase() === "IST-DEPO"
                  ? "ONLINE DEPO"
                  : profile.branch_name}
              </span>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

"use client";

import { Activity, CircleAlert, UsersRound } from "lucide-react";

export function AttendanceLegendBar({ recordCount }: { recordCount: number }) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#f8fafc] px-4 py-2.5 sm:px-6">
      <div className="flex items-center gap-2">
        <div className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500">
          <Activity size={12} />
        </div>

        <span className="text-[10px] font-extrabold uppercase tracking-[0.075em] text-slate-700">
          Personel Hareket Listesi
        </span>

        <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-slate-600 tabular-nums">
          {recordCount}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span className="text-[9px] font-bold text-slate-500">
            08:10 ve öncesi
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-500" />
          <span className="text-[9px] font-bold text-slate-500">
            08:11 - 08:15
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#dc3545]" />
          <span className="text-[9px] font-bold text-slate-500">
            08:15 sonrası
          </span>
        </div>
      </div>
    </div>
  );
}

export function AttendanceErrorBar({
  error,
  fetchRecords,
}: {
  error: string;
  fetchRecords: (showRefreshAnim?: boolean) => Promise<void>;
}) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-3 border-b border-red-200 bg-red-50 px-2 py-1.5">
      <div className="flex items-center gap-2 text-[11px] font-semibold text-red-700">
        <CircleAlert size={15} />
        {error}
      </div>

      <button
        type="button"
        onClick={() => void fetchRecords(true)}
        className="shrink-0 text-[10px] font-extrabold uppercase text-red-700 underline underline-offset-2"
      >
        Tekrar Dene
      </button>
    </div>
  );
}

export function AttendanceFooter({ recordCount }: { recordCount: number }) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-[#f8fafc] px-4 py-3 sm:px-6">
      <div className="flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500">
          <UsersRound size={12} />
        </span>
        <span className="text-[10px] font-semibold text-slate-500">
          Toplam{" "}
          <strong className="font-extrabold text-[#0F172B]">{recordCount}</strong>{" "}
          kayıt görüntüleniyor
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Otomatik Veri Takibi</span>
        <span className="hidden text-[9px] font-semibold text-slate-400 sm:inline">• Türkiye Saati (UTC+3)</span>
      </div>
    </div>
  );
}

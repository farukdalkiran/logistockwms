"use client";

import { X } from "lucide-react";

import { gapCount } from "@/lib/attendance/monthly-gaps";

import type { SelectedGap } from "./types";
import { formatGapDate } from "./helpers";

export default function GapDetailModal({
  selectedGap,
  setSelectedGap,
}: {
  selectedGap: SelectedGap;
  setSelectedGap: (value: SelectedGap | null) => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[2px]"
      onClick={() => setSelectedGap(null)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="attendance-gap-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-[340px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3">
          <div className="min-w-0">
            <div className="text-[9px] font-extrabold uppercase tracking-wider text-red-600">Aylık devam kontrolü</div>
            <h3 id="attendance-gap-title" className="mt-0.5 truncate text-[13px] font-extrabold text-slate-900">{selectedGap.name}</h3>
            <p className="mt-0.5 text-[10px] text-slate-500">{gapCount(selectedGap.gaps)} eksik kayıt bulundu</p>
          </div>
          <button type="button" onClick={() => setSelectedGap(null)} aria-label="Pencereyi kapat" className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:bg-slate-100">
            <X size={14}/>
          </button>
        </div>
        <div className="space-y-3 p-4">
          <div className="rounded-lg border border-red-100 bg-red-50/70 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10px] font-extrabold text-red-800">Eksik giriş günleri</span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[9px] font-black text-red-700">{selectedGap.gaps.missingDays.length}</span>
            </div>
            {selectedGap.gaps.missingDays.length ? (
              <div className="flex flex-wrap gap-1.5">
                {selectedGap.gaps.missingDays.map(day => <span key={day} className="rounded-md border border-red-100 bg-white px-2 py-1 text-[9px] font-bold text-red-700">{formatGapDate(day)}</span>)}
              </div>
            ) : <p className="text-[9px] text-slate-500">Eksik giriş günü yok.</p>}
          </div>
          <div className="rounded-lg border border-amber-100 bg-amber-50/70 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10px] font-extrabold text-amber-800">Eksik çıkış günleri</span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[9px] font-black text-amber-700">{selectedGap.gaps.missingExits.length}</span>
            </div>
            {selectedGap.gaps.missingExits.length ? (
              <div className="flex flex-wrap gap-1.5">
                {selectedGap.gaps.missingExits.map(day => <span key={day} className="rounded-md border border-amber-100 bg-white px-2 py-1 text-[9px] font-bold text-amber-800">{formatGapDate(day)}</span>)}
              </div>
            ) : <p className="text-[9px] text-slate-500">Eksik çıkış günü yok.</p>}
          </div>
        </div>
        <div className="flex justify-end border-t border-slate-100 px-4 py-3">
          <button type="button" onClick={() => setSelectedGap(null)} className="rounded-lg bg-[#0B1120] px-3.5 py-2 text-[10px] font-bold text-white transition hover:bg-slate-700">Kapat</button>
        </div>
      </div>
    </div>
  );
}

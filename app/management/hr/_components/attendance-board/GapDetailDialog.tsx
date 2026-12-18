"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { gapCount } from "@/lib/attendance/monthly-gaps";
import type { BoardRow } from "@/lib/attendance/board";
import { formatGapDate } from "./format";

/** Yerel <dialog>: Esc ile kapanır, odak tuzağı ve arka plan kilidi tarayıcıdan gelir. */
export default function GapDetailDialog({ row, onClose }: { row: BoardRow | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (row && !dialog.open) dialog.showModal();
    if (!row && dialog.open) dialog.close();
  }, [row]);

  const gaps = row?.gaps;
  const sections = gaps
    ? [
        { title: "Eksik giriş günleri", days: gaps.missingDays, tone: "bg-red-50 ring-red-100 text-red-700", empty: "Eksik giriş günü yok." },
        { title: "Eksik çıkış günleri", days: gaps.missingExits, tone: "bg-amber-50 ring-amber-100 text-amber-800", empty: "Eksik çıkış günü yok." },
      ]
    : [];

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={event => { if (event.target === ref.current) onClose(); }}
      aria-labelledby="gap-dialog-title"
      className="m-auto w-[min(92vw,380px)] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl backdrop:bg-slate-950/40 backdrop:backdrop-blur-[2px]"
    >
      {row && gaps && (
        <div>
          <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div className="min-w-0">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-red-600">Aylık devam kontrolü</p>
              <h3 id="gap-dialog-title" className="mt-0.5 truncate text-[14px] font-extrabold text-slate-900">{row.name}</h3>
              <p className="mt-0.5 text-[11px] text-slate-500">{gapCount(gaps)} eksik kayıt · yöneticiye bildirilmeli</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Kapat" className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">
              <X size={16} />
            </button>
          </header>
          <div className="space-y-3 p-5">
            {sections.map(section => (
              <section key={section.title} className={`rounded-xl p-3 ring-1 ${section.tone}`}>
                <div className="mb-2 flex items-center justify-between text-[11px] font-extrabold">
                  <span>{section.title}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px]">{section.days.length}</span>
                </div>
                {section.days.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {section.days.map(day => (
                      <span key={day} className="rounded-md bg-white px-2 py-1 text-[10px] font-bold">{formatGapDate(day)}</span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[10px] text-slate-500">{section.empty}</p>
                )}
              </section>
            ))}
          </div>
        </div>
      )}
    </dialog>
  );
}

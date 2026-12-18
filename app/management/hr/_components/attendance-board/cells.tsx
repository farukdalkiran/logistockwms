"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Monitor, Smartphone, Tablet } from "lucide-react";
import { gapCount } from "@/lib/attendance/monthly-gaps";
import type { BoardRow } from "@/lib/attendance/board";
import { cn } from "@/lib/utils";
import { formatElapsed, formatHours, formatTime, initials } from "./format";

/** Dakikada bir güncellenen zaman damgası (yalnızca kullanan hücreler yeniden çizilir). */
export function useMinuteTick() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

const ROLE_TONE: Record<BoardRow["roleType"], string> = {
  DEVELOPER: "bg-violet-100 text-violet-700 ring-violet-200",
  MANAGER: "bg-rose-100 text-rose-700 ring-rose-200",
  PERSONNEL: "bg-slate-100 text-slate-600 ring-slate-200",
};

export function PersonCell({ row }: { row: BoardRow }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span
        aria-hidden
        className={cn("relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[10px] font-black ring-1", ROLE_TONE[row.roleType])}
      >
        {initials(row.name)}
        {row.state === "inside" && (
          <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
        )}
      </span>
      <div className="min-w-0">
        <div title={row.name} className="truncate text-[12px] font-extrabold text-slate-900">{row.name}</div>
        <div className="flex min-w-0 items-center gap-1.5 text-[10px] font-semibold text-slate-400">
          <span className="truncate">{row.positionTitle}</span>
          <span className="shrink-0 font-mono text-slate-300">#{row.employeeId}</span>
        </div>
      </div>
    </div>
  );
}

const PUNCTUALITY: Record<NonNullable<BoardRow["punctuality"]>, { dot: string; label: string }> = {
  on_time: { dot: "bg-emerald-500", label: "Zamanında giriş" },
  tolerance: { dot: "bg-amber-500", label: "Tolerans aralığı (+11–15 dk)" },
  late: { dot: "bg-red-500", label: "Geç giriş (+15 dk sonrası)" },
};

export function CheckInCell({ row }: { row: BoardRow }) {
  const tone = row.punctuality ? PUNCTUALITY[row.punctuality] : null;
  const label = tone ? `${tone.label} · vardiya ${row.shiftStart}` : "Giriş yok";
  return (
    <span title={label} className="inline-flex items-center gap-1.5">
      <span aria-label={label} className={cn("h-2 w-2 shrink-0 rounded-full ring-4 ring-slate-100", tone?.dot ?? "bg-slate-300")} />
      <span className={cn("text-[12px] font-extrabold tabular-nums", row.punctuality === "late" ? "text-red-600" : "text-slate-800")}>
        {formatTime(row.checkIn)}
      </span>
    </span>
  );
}

export function CheckOutCell({ row, now }: { row: BoardRow; now: number }) {
  if (row.checkOut) return <span className="text-[12px] font-bold tabular-nums text-slate-700">{formatTime(row.checkOut)}</span>;
  const elapsed = formatElapsed(row.checkIn, now);
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
      {elapsed ? `${elapsed} içeride` : "İçeride"}
    </span>
  );
}

export function HoursPill({ value, strong = false }: { value: number | null; strong?: boolean }) {
  return (
    <span className={cn("text-[11px] tabular-nums", strong ? "font-black text-slate-900" : "font-bold text-slate-600", value === null && "text-slate-300")}>
      {formatHours(value)}
    </span>
  );
}

export function LateBadge({ count }: { count: number }) {
  const tone = count >= 5 ? "bg-red-50 text-red-700 ring-red-200" : count === 4 ? "bg-amber-50 text-amber-700 ring-amber-200" : count > 0 ? "bg-slate-50 text-slate-700 ring-slate-200" : "bg-transparent text-slate-300 ring-transparent";
  return (
    <span title={`Bu ay ${count} geç giriş`} className={cn("inline-flex min-w-7 items-center justify-center rounded-md px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums ring-1", tone)}>
      {count}
    </span>
  );
}

export function GapButton({ row, onOpen }: { row: BoardRow; onOpen: (row: BoardRow) => void }) {
  if (!row.gaps) return <span title="Kapsam dışı veya veri alınamadı" className="text-[11px] text-slate-300">—</span>;
  const count = gapCount(row.gaps);
  if (!count) return <span title="Eksik kayıt yok" className="text-[11px] font-bold text-slate-300">0</span>;
  return (
    <button
      type="button"
      onClick={() => onOpen(row)}
      aria-label={`${row.name}: ${count} eksik kayıt ayrıntısı`}
      title="Eksik gün ve çıkış ayrıntıları"
      className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-red-50 px-1.5 text-[10px] font-black tabular-nums text-red-700 ring-1 ring-red-200 transition hover:bg-red-100 hover:ring-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
    >
      {count}
    </button>
  );
}

export function DeviceChip({ device }: { device: BoardRow["device"] }) {
  if (!device) return <span className="text-[10px] text-slate-300">—</span>;
  const Icon = device.kind === "mobile" ? Smartphone : device.kind === "tablet" ? Tablet : Monitor;
  return (
    <span
      title={`${device.lastPunch === "OUT" ? "Son çıkış" : "Son giriş"} · ${device.label}`}
      className="inline-flex max-w-full items-center gap-1.5 rounded-md bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-600 ring-1 ring-slate-200"
    >
      <Icon size={11} className="shrink-0 text-slate-400" />
      <span className="truncate">{device.label}</span>
    </span>
  );
}

const LEAVE_TONE: Record<NonNullable<BoardRow["leaveTone"]>, string> = {
  holiday: "bg-amber-50 text-amber-800 ring-amber-200",
  medical: "bg-red-50 text-red-700 ring-red-200",
  leave: "bg-sky-50 text-sky-700 ring-sky-200",
};

export function LeaveBanner({ row }: { row: BoardRow }) {
  return (
    <span className={cn("inline-flex max-w-full items-center gap-2 rounded-lg px-2.5 py-1 text-[10px] font-extrabold ring-1", LEAVE_TONE[row.leaveTone ?? "leave"])}>
      <CalendarDays size={13} className="shrink-0" />
      <span className="truncate uppercase tracking-wide">{row.leaveLabel}</span>
      <span className="shrink-0 font-mono font-bold opacity-80">
        {formatTime(row.checkIn)}–{formatTime(row.checkOut)} · {formatHours(row.workingHours)}
      </span>
    </span>
  );
}

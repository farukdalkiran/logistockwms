"use client";

import { useSyncExternalStore } from "react";
import { ATTENDANCE_TIMEZONE } from "@/lib/attendance/shift-rules";

const timeFormat = new Intl.DateTimeFormat("tr-TR", { timeZone: ATTENDANCE_TIMEZONE, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
const dateFormat = new Intl.DateTimeFormat("tr-TR", { timeZone: ATTENDANCE_TIMEZONE, weekday: "long", day: "numeric", month: "long", year: "numeric" });

// Saniye bazlı saat deposu: aynı saniye içinde anlık görüntü sabit kalır.
const clock = {
  subscribe(listener: () => void) {
    const id = window.setInterval(listener, 1000);
    return () => window.clearInterval(id);
  },
  get: () => Math.floor(Date.now() / 1000),
  server: () => null,
};

/** Saniyelik saat; yalnızca bu küçük bileşen yeniden çizilir. */
export default function LiveClock() {
  const seconds = useSyncExternalStore<number | null>(clock.subscribe, clock.get, clock.server);
  const now = seconds === null ? null : new Date(seconds * 1000);
  return (
    <div className="text-right">
      <div className="font-mono text-[22px] font-black leading-none tabular-nums text-slate-900">
        {now ? timeFormat.format(now) : "--:--:--"}
      </div>
      <div className="mt-1 text-[10px] font-semibold capitalize text-slate-500">{now ? dateFormat.format(now) : "Türkiye saati"}</div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { supabase } from "@/lib/supabase";
import { fetchAttendanceBoard } from "@/app/actions/attendance-board";
import type { BoardSnapshot } from "@/lib/attendance/board";

export type LiveStatus = "connecting" | "live" | "offline";

/** Terminal okutmalarından sonra panoyu hemen yenilemek için yayınlanan olay. */
export const ATTENDANCE_REFRESH_EVENT = "refresh-wms-attendance";

const REALTIME_DEBOUNCE_MS = 2500;
/** Realtime kopsa bile pano bu aralıkta kendini tazeler. */
const SAFETY_POLL_MS = 5 * 60_000;

export function useAttendanceBoard(initial: BoardSnapshot, branchFilter: string | null, enabled: boolean) {
  const [snapshot, setSnapshot] = useState(initial);
  const [liveStatus, setLiveStatus] = useState<LiveStatus>(enabled ? "connecting" : "offline");
  const [isPending, startTransition] = useTransition();
  const requestRef = useRef(0);

  const refresh = useCallback(() => {
    if (!enabled) return;
    const requestId = ++requestRef.current;
    startTransition(async () => {
      try {
        const next = await fetchAttendanceBoard();
        // Yalnızca en son isteğin sonucu ekrana yansır.
        if (requestId !== requestRef.current) return;
        // Geçici bir hatada mevcut satırları koru, yalnızca uyarıyı göster.
        setSnapshot(previous => (next.ok ? next : { ...previous, ok: false, error: next.error }));
      } catch (error) {
        console.error("[WMS_ATTENDANCE_REFRESH]", error);
        if (requestId === requestRef.current) {
          setSnapshot(previous => ({ ...previous, ok: false, error: "Bağlantı sorunu: mesai kayıtları yenilenemedi." }));
        }
      }
    });
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const requests = requestRef;
    let timer: number | null = null;
    const schedule = () => {
      if (timer !== null) return;
      // Toplu izin/tatil yazımlarını tek okumada birleştir.
      timer = window.setTimeout(() => {
        timer = null;
        if (document.visibilityState === "visible") refresh();
      }, REALTIME_DEBOUNCE_MS);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };

    const channel = supabase
      .channel(`attendance_board_${branchFilter ?? "ALL"}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "attendance", ...(branchFilter ? { filter: `branch_id=eq.${branchFilter}` } : {}) },
        schedule,
      )
      .subscribe(status => {
        if (status === "SUBSCRIBED") setLiveStatus("live");
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") setLiveStatus("offline");
      });

    const poll = window.setInterval(onVisible, SAFETY_POLL_MS);
    window.addEventListener(ATTENDANCE_REFRESH_EVENT, refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      window.clearInterval(poll);
      window.removeEventListener(ATTENDANCE_REFRESH_EVENT, refresh);
      document.removeEventListener("visibilitychange", onVisible);
      requests.current++;
      void supabase.removeChannel(channel);
    };
  }, [branchFilter, enabled, refresh]);

  // Gün değişiminde (gece yarısı açık kalan kiosk) panoyu yeni güne taşı.
  useEffect(() => {
    if (!enabled) return;
    const check = window.setInterval(() => {
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
      if (today !== snapshot.dayKey) refresh();
    }, 60_000);
    return () => window.clearInterval(check);
  }, [enabled, refresh, snapshot.dayKey]);

  return { snapshot, liveStatus, isRefreshing: isPending, refresh };
}

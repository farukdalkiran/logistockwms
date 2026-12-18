"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { fetchAttendanceBoard } from "@/app/actions/attendance-board";
import type { BoardSnapshot } from "@/lib/attendance/board";

/** Bu sayfadaki terminal başarılı okutmadan sonra panoyu yenilemek için yayınlar. */
export const ATTENDANCE_REFRESH_EVENT = "refresh-wms-attendance";

/**
 * Supabase kullanımını düşük tutmak için pano yalnızca şu durumlarda yenilenir:
 * sayfa yüklenince (sunucu görüntüsü), "Yenile" butonu ve bu sayfadaki
 * terminalden yapılan başarılı okutma. Sekme değişimi, Realtime veya
 * zamanlayıcı ile otomatik yenileme yapılmaz.
 */
export function useAttendanceBoard(initial: BoardSnapshot, enabled: boolean) {
  const [snapshot, setSnapshot] = useState(initial);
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
    window.addEventListener(ATTENDANCE_REFRESH_EVENT, refresh);
    return () => window.removeEventListener(ATTENDANCE_REFRESH_EVENT, refresh);
  }, [enabled, refresh]);

  return { snapshot, isRefreshing: isPending, refresh };
}

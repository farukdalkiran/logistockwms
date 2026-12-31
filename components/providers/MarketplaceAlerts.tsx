"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Volume2, VolumeX, X } from "lucide-react";
import { useWms } from "@/components/providers/WmsSessionProvider";
import { isSoundOn, onSoundChange, playChime, setSoundOn, unlockChime } from "@/lib/marketplaces/chime";
import { claimRing, takeNew, WATCH_POLL_MS } from "@/lib/marketplaces/new-orders";
import type { WaitingOrder } from "@/lib/marketplaces/types";

/** Yetkisi olmayan hesap veya kopan oturum için; geçici bir hatada bildirim tümden kapanmaz. */
const DENIED_MS = 10 * 60_000;
const ORDERS_PATH = "/management/marketplaces";

type Message = { type: "new"; batch: string; orders: WaitingOrder[] } | { type: "rang" } | { type: "dismiss" };

export const useSoundOn = () => useSyncExternalStore(onSoundChange, isSoundOn, () => true);

/** Sitenin her sayfasında, arka plandaki sekmede de yeni pazaryeri siparişini sesle bildirir. */
export function MarketplaceAlerts() {
  const { userId } = useWms();
  const pathname = usePathname();
  const soundOn = useSoundOn();
  const [orders, setOrders] = useState<WaitingOrder[]>([]);
  const channel = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    if (!userId) return;
    const abort = new AbortController();
    const { signal } = abort;
    let timer: number | undefined;
    let owed: string | null = null;
    let started = false;

    const ring = async (batch: string) => {
      if (!isSoundOn()) return;
      if (!await unlockChime()) { owed = batch; return; }
      // Birden çok sekme açıksa sıraya girerler; ilki çalar, diğerleri çalındığını görür.
      const play = async () => {
        if (!claimRing(batch, localStorage)) return;
        await playChime();
        channel.current?.postMessage({ type: "rang" } satisfies Message);
      };
      if (navigator.locks) await navigator.locks.request("wms-marketplace-chime", play);
      else await play();
    };
    const announce = (batch: string, fresh: WaitingOrder[]) => {
      setOrders(current => [...fresh, ...current.filter(order => !fresh.some(item => item.id === order.id))]);
      void ring(batch).catch(() => { /* Tarayıcı depolamaya izin vermiyorsa yalnızca kart görünür. */ });
    };
    // Ses izni yokken gelen siparişin sesi ilk dokunuşta çalar.
    const onGesture = () => {
      void unlockChime().then(ready => {
        if (ready && owed) { const batch = owed; owed = null; void ring(batch).catch(() => undefined); }
      });
    };
    window.addEventListener("pointerdown", onGesture, { signal, passive: true });
    window.addEventListener("keydown", onGesture, { signal });

    const tabs = "BroadcastChannel" in window ? new BroadcastChannel(`wms-marketplace-alerts:${userId}`) : null;
    channel.current = tabs;
    if (tabs) tabs.onmessage = (event: MessageEvent<Message>) => {
      if (event.data.type === "new") announce(event.data.batch, event.data.orders);
      else { owed = null; if (event.data.type === "dismiss") setOrders([]); }
    };

    const poll = async () => {
      let wait = WATCH_POLL_MS;
      try {
        const response = await fetch("/api/management/marketplaces/watch", { method: "POST", signal });
        if (response.status === 403) wait = DENIED_MS;
        else if (response.ok) {
          const fresh = takeNew(await response.json() as WaitingOrder[], userId, started, localStorage);
          started = true;
          if (fresh.length > 0) {
            const batch = fresh.map(order => order.id).join();
            tabs?.postMessage({ type: "new", batch, orders: fresh } satisfies Message);
            announce(batch, fresh);
          }
        }
      } catch { /* Bağlantı koptuysa sonraki turda yeniden denenir. */ }
      if (!signal.aborted) timer = window.setTimeout(() => void poll(), wait);
    };
    // Kaç sekme açık olursa olsun siteyi yalnızca biri sorgular; o kapanınca diğeri devralır.
    if (navigator.locks) {
      navigator.locks.request(`wms-marketplace-watch:${userId}`, { signal }, () => new Promise<void>(resolve => {
        signal.addEventListener("abort", () => resolve());
        void poll();
      })).catch(() => { /* Sayfa kapanırken sıra bekleyen sekme. */ });
    } else {
      void poll();
    }

    return () => {
      abort.abort();
      window.clearTimeout(timer);
      tabs?.close();
      channel.current = null;
      setOrders([]);
    };
  }, [userId]);

  if (!userId || orders.length === 0) return null;
  const dismiss = () => {
    channel.current?.postMessage({ type: "dismiss" } satisfies Message);
    setOrders([]);
  };
  const isTerminal = pathname.startsWith("/terminal");
  return (
    <aside role="alert" className="fixed bottom-5 left-5 z-[9500] w-[min(360px,calc(100vw-40px))] overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-2xl">
      <div className="flex items-start gap-3 border-l-[6px] border-[#ff6600] py-4 pl-4 pr-2">
        <div className="min-w-0 flex-1">
          <p className="text-base font-bold text-[#c93400]">{orders.length === 1 ? "Yeni pazaryeri siparişi" : `${orders.length} yeni pazaryeri siparişi`}</p>
          <ul className="mt-1 text-sm font-semibold leading-6">
            {orders.slice(0, 3).map(order => <li key={order.id} className="truncate">{order.storeName}: {order.orderNumber}</li>)}
            {orders.length > 3 && <li className="text-slate-600">ve {orders.length - 3} sipariş daha</li>}
          </ul>
        </div>
        <button type="button" onClick={dismiss} aria-label="Bildirimi kapat" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100"><X size={18} aria-hidden /></button>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-4 py-2 text-sm font-bold">
        {isTerminal || pathname === ORDERS_PATH ? <span />
          : <Link href={ORDERS_PATH} onClick={dismiss} className="flex items-center rounded-md bg-[#0f172a] px-4 text-white hover:bg-slate-700">Siparişleri aç</Link>}
        <SoundToggle on={soundOn} />
      </div>
    </aside>
  );
}

function SoundToggle({ on }: { on: boolean }) {
  return (
    <button type="button" aria-pressed={on} onClick={() => setSoundOn(!on)} className="flex h-10 items-center gap-1.5 rounded-md px-2 text-xs font-bold text-slate-700 hover:bg-slate-100">
      {on ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />} Sipariş sesi {on ? "açık" : "kapalı"}
    </button>
  );
}

/** Sipariş ekranındaki aç/kapat ve dinleme düğmeleri; ayar bu tarayıcıda saklanır. */
export function ChimeControls() {
  const on = useSoundOn();
  return (
    <span className="flex items-center">
      <SoundToggle on={on} />
      <button type="button" onClick={() => void playChime()} className="h-10 rounded-md px-2 text-xs font-bold text-slate-700 underline underline-offset-2 hover:bg-slate-100">Dinle</button>
    </span>
  );
}

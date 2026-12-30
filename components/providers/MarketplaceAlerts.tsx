"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Volume2, VolumeX, X } from "lucide-react";
import { useWms } from "@/components/providers/WmsSessionProvider";
import { CHIME_SECONDS, isSoundOn, onSoundChange, playChime, setSoundOn, unlockChime } from "@/lib/marketplaces/chime";
import type { WaitingOrder } from "@/lib/marketplaces/types";

const POLL_MS = 60_000;
/** Yetkisi olmayan hesap veya kopan oturum için; geçici bir hatada bildirim tümden kapanmaz. */
const DENIED_MS = 10 * 60_000;
const MAX_SEEN = 1000;
const ORDERS_PATH = "/management/marketplaces";

type Message = { type: "new"; orders: WaitingOrder[] } | { type: "rang" } | { type: "dismiss" };

export const useSoundOn = () => useSyncExternalStore(onSoundChange, isSoundOn, () => true);

/** Bu tarayıcıda daha önce görülmeyen siparişler. İlk açılışta mevcut siparişler sessizce görülmüş sayılır. */
function takeNew(userId: string, orders: WaitingOrder[]): WaitingOrder[] {
  const key = `wms:marketplaces:seen:${userId}`;
  try {
    const stored = localStorage.getItem(key);
    const seen: string[] = stored ? JSON.parse(stored) : [];
    const known = new Set(seen);
    const fresh = orders.filter(order => !known.has(order.id));
    if (fresh.length > 0 || stored === null) {
      localStorage.setItem(key, JSON.stringify([...seen, ...fresh.map(order => order.id)].slice(-MAX_SEEN)));
    }
    return stored === null ? [] : fresh;
  } catch {
    return [];
  }
}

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
    let owed = false;

    const ring = async () => {
      if (!isSoundOn()) return;
      if (!await unlockChime()) { owed = true; return; }
      // Birden çok sekme açıksa yalnızca biri çalar.
      if (!navigator.locks) { await playChime(); return; }
      await navigator.locks.request("wms-marketplace-chime", { ifAvailable: true }, async lock => {
        if (!lock || !await playChime()) return;
        channel.current?.postMessage({ type: "rang" } satisfies Message);
        await new Promise(resolve => setTimeout(resolve, CHIME_SECONDS * 1000));
      });
    };
    const announce = (fresh: WaitingOrder[]) => {
      setOrders(current => [...fresh, ...current.filter(order => !fresh.some(item => item.id === order.id))]);
      void ring();
    };
    // Ses izni yokken gelen siparişin sesi ilk dokunuşta çalar.
    const onGesture = () => {
      void unlockChime().then(ready => {
        if (ready && owed) { owed = false; void ring(); }
      });
    };
    window.addEventListener("pointerdown", onGesture, { signal, passive: true });
    window.addEventListener("keydown", onGesture, { signal });

    const tabs = "BroadcastChannel" in window ? new BroadcastChannel(`wms-marketplace-alerts:${userId}`) : null;
    channel.current = tabs;
    if (tabs) tabs.onmessage = (event: MessageEvent<Message>) => {
      if (event.data.type === "new") announce(event.data.orders);
      else { owed = false; if (event.data.type === "dismiss") setOrders([]); }
    };

    const poll = async () => {
      let wait = POLL_MS;
      try {
        const response = await fetch("/api/management/marketplaces/watch", { method: "POST", signal });
        if (response.status === 403) wait = DENIED_MS;
        else if (response.ok) {
          const fresh = takeNew(userId, await response.json() as WaitingOrder[]);
          if (fresh.length > 0) {
            tabs?.postMessage({ type: "new", orders: fresh } satisfies Message);
            announce(fresh);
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

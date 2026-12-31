"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertOctagon, CheckCircle2, ChevronRight, Package, ShoppingBag, Store, Timer, Truck, type LucideIcon } from "lucide-react";
import { remaining } from "@/lib/marketplaces/board";
import type { HomeSummary } from "@/lib/marketplaces/types";
import { Panel, nf } from "./Panel";

const POLL_MS = 60_000;
const ORDERS_PATH = "/management/marketplaces";
/** Mağaza satırında sipariş başına bir kutu; fazlası sayıdan okunur. */
const MAX_BLOCKS = 12;

function storeNote(store: HomeSummary["stores"][number], now: number) {
  if (store.lastError) return { text: "Son yenileme başarısız", color: "text-red-700" };
  if (store.waiting === 0) return { text: "Bekleyen yok", color: "text-emerald-700" };
  if (!store.nextShipBy) return { text: "Kargo süresi bildirilmedi", color: "text-orange-700" };
  const left = remaining(store.nextShipBy, now);
  if (left.level === "late") return { text: `${left.text} gecikti`, color: "text-red-700" };
  return { text: `İlk kargoya ${left.text}`, color: left.level === "soon" ? "text-red-700" : left.level === "day" ? "text-purple-700" : "text-blue-700" };
}

/** Bekleyen pazaryeri siparişleri. Sipariş sayfasına yetkisi olmayan hesapta hiç görünmez. */
export function MarketplacePanel() {
  const [state, setState] = useState<{ summary: HomeSummary; at: number } | null>(null);
  const [denied, setDenied] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const abort = new AbortController();
    const load = async () => {
      try {
        const response = await fetch("/api/management/marketplaces/summary", { method: "POST", signal: abort.signal });
        if (response.status === 403) { setDenied(true); clearInterval(timer); return; }
        if (!response.ok) throw new Error();
        setState({ summary: await response.json() as HomeSummary, at: Date.now() });
        setFailed(false);
      } catch {
        if (!abort.signal.aborted) setFailed(true);
      }
    };
    const timer = setInterval(() => { if (!document.hidden) void load(); }, POLL_MS);
    const onVisible = () => { if (!document.hidden) void load(); };
    document.addEventListener("visibilitychange", onVisible);
    void load();
    return () => { abort.abort(); clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, []);

  if (denied || (!state && !failed)) return null;
  const summary = state?.summary;
  const figures: { label: string; value: number; icon: LucideIcon; text: string }[] = summary ? [
    { label: "Bekliyor", value: summary.waiting, icon: Package, text: "text-orange-700" },
    { label: "Hazırlandı", value: summary.prepared, icon: Truck, text: "text-blue-700" },
    { label: "24 saatten az", value: summary.soon, icon: Timer, text: "text-purple-700" },
    summary.late > 0
      ? { label: "Süresi geçen", value: summary.late, icon: AlertOctagon, text: "text-red-700" }
      : { label: "Süresi geçen", value: 0, icon: CheckCircle2, text: "text-emerald-700" },
  ] : [];

  return (
    <Panel
      id="marketplace-title"
      eyebrow="Canlı izleme"
      title="Pazaryeri Siparişleri"
      icon={ShoppingBag}
      accent="orange"
      className="lg:w-5/12 lg:shrink-0"
      actions={
        <Link href={ORDERS_PATH} className="inline-flex items-center gap-1 rounded bg-[#dc3545] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#bb2d3b]">
          Siparişleri aç <ChevronRight size={13} aria-hidden="true" />
        </Link>
      }
    >
      {failed && (
        <p role="status" className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-[11px] font-semibold text-amber-800">
          {summary ? "Sayılar şu an yenilenemiyor, son bilinen durum gösteriliyor." : "Pazaryeri siparişleri okunamadı. Bir dakika içinde yeniden denenecek."}
        </p>
      )}
      {summary && state && (
        <>
          <dl className="grid grid-cols-2 gap-px border-b border-slate-200 bg-slate-200 sm:grid-cols-4">
            {figures.map(({ label, value, icon: Icon, text }) => (
              <div key={label} className="flex flex-col-reverse items-center bg-white px-2 py-3.5">
                <dt className={`mt-1 flex items-center gap-1 whitespace-nowrap text-[11px] font-bold ${text}`}><Icon size={13} aria-hidden="true" /> {label}</dt>
                <dd className={`font-mono text-3xl font-black leading-none tabular-nums ${text}`}>{nf.format(value)}</dd>
              </div>
            ))}
          </dl>
          {summary.stores.length === 0 ? (
            <p className="px-4 py-4 text-center text-xs font-semibold text-orange-800">Bağlı mağaza yok.</p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {summary.stores.map((store) => {
                const note = storeNote(store, state.at);
                return (
                  <li key={store.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-white">
                      {store.logo
                        // eslint-disable-next-line @next/next/no-img-element -- veritabanından gelen küçük data: görseli
                        ? <img src={store.logo} alt="" className="h-full w-full object-contain p-0.5" />
                        : <Store size={18} className="text-orange-500" aria-hidden="true" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-bold text-slate-900">{store.name}</span>
                      <span className={`block text-[11px] font-semibold ${note.color}`}>{note.text}</span>
                    </span>
                    <span className="hidden gap-[3px] sm:flex" aria-hidden="true">
                      {Array.from({ length: Math.min(store.waiting, MAX_BLOCKS) }, (_, index) => <span key={index} className="h-5 w-2 rounded-sm bg-orange-500" />)}
                    </span>
                    <b className={`min-w-7 shrink-0 text-right font-mono text-xl font-black tabular-nums ${store.waiting > 0 ? "text-orange-700" : "text-emerald-700"}`}>
                      <span className="sr-only">Bekleyen sipariş: </span>{nf.format(store.waiting)}
                    </b>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </Panel>
  );
}

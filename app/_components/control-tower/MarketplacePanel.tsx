"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, ShoppingBag, Store } from "lucide-react";
import { remaining } from "@/lib/marketplaces/board";
import type { HomeSummary } from "@/lib/marketplaces/types";
import { Panel, nf } from "./Panel";

const POLL_MS = 60_000;
const ORDERS_PATH = "/management/marketplaces";

function storeNote(store: HomeSummary["stores"][number], now: number) {
  if (store.lastError) return { text: "Son yenileme başarısız", late: true };
  if (store.waiting === 0) return { text: "Bekleyen yok", late: false };
  if (!store.nextShipBy) return { text: "Kargo süresi bildirilmedi", late: false };
  const left = remaining(store.nextShipBy, now);
  return left.level === "late" ? { text: `${left.text} gecikti`, late: true } : { text: `İlk kargoya ${left.text}`, late: left.level === "soon" };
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
  const figures: [string, number, string][] = summary ? [
    ["Bekleyen", summary.waiting, "text-slate-900"],
    ["Hazırlandı", summary.prepared, "text-slate-900"],
    ["24 saatten az", summary.soon, summary.soon > 0 ? "text-amber-700" : "text-slate-900"],
    ["Süresi geçen", summary.late, summary.late > 0 ? "text-[#dc3545]" : "text-slate-900"],
  ] : [];

  return (
    <Panel
      id="marketplace-title"
      eyebrow="Canlı izleme"
      title="Pazaryeri Siparişleri"
      icon={ShoppingBag}
      className="lg:w-5/12 lg:shrink-0"
      actions={
        <Link href={ORDERS_PATH} className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50">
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
          <dl className="grid grid-cols-4 gap-px border-b border-slate-100 bg-slate-100">
            {figures.map(([label, value, color]) => (
              <div key={label} className="bg-white px-3 py-2.5 sm:px-4">
                <dt className="text-[10px] font-bold text-slate-500">{label}</dt>
                <dd className={`font-mono text-xl font-bold leading-tight tabular-nums ${color}`}>{nf.format(value)}</dd>
              </div>
            ))}
          </dl>
          {summary.stores.length === 0 ? (
            <p className="px-4 py-4 text-center text-xs font-semibold text-slate-500">Bağlı mağaza yok.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {summary.stores.map((store) => {
                const note = storeNote(store, state.at);
                return (
                  <li key={store.id} className="flex items-center gap-2.5 px-4 py-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-200 bg-white">
                      {store.logo
                        // eslint-disable-next-line @next/next/no-img-element -- veritabanından gelen küçük data: görseli
                        ? <img src={store.logo} alt="" className="h-full w-full object-contain p-0.5" />
                        : <Store size={14} className="text-slate-400" aria-hidden="true" />}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-slate-800">{store.name}</span>
                    <span className={`shrink-0 text-[11px] font-semibold ${note.late ? "text-[#dc3545]" : "text-slate-500"}`}>{note.text}</span>
                    <b className="w-8 shrink-0 text-right font-mono text-sm tabular-nums text-slate-900">{nf.format(store.waiting)}</b>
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

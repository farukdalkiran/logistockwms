"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { ImageOff, Printer, X } from "lucide-react";
import { tabOf } from "@/lib/marketplaces/board";
import { pickList, pickListHtml, totalPieces } from "@/lib/marketplaces/picklist";
import type { BoardOrder } from "@/lib/marketplaces/types";

type Scope = "waiting" | "prepared" | "all";
const SCOPES: { id: Scope; label: string }[] = [
  { id: "waiting", label: "Bekleyen" }, { id: "prepared", label: "Hazırlandı" }, { id: "all", label: "İkisi birlikte" },
];

/** Kargoya verilmemiş siparişlerde hangi üründen kaç adet toplanacağını gösterir ve A4 yazdırır. */
export default function PickListDialog({ orders, filtered, initialScope, onClose }: {
  orders: BoardOrder[]; filtered: boolean; initialScope: Scope; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [scope, setScope] = useState(initialScope);
  useEffect(() => { dialog.current?.showModal(); }, []);

  const inScope = (id: Scope) => orders.filter(order => id === "all" || tabOf(order) === id);
  const chosen = inScope(scope);
  const items = pickList(chosen);

  async function print() {
    const target = window.open("", "_blank", "width=820,height=900");
    if (!target) { toast.error("Tarayıcı yazdırma penceresini engelledi. Bu site için açılır pencerelere izin verin."); return; }
    const title = `${scope === "all" ? "Bekleyen ve hazırlanan siparişler" : `${SCOPES.find(item => item.id === scope)!.label} sekmesi`}${filtered ? " (ekrandaki filtrelerle)" : ""}: ${chosen.length} sipariş`;
    target.document.open();
    target.document.write(pickListHtml(items, title, new Date().toLocaleString("tr-TR", { dateStyle: "long", timeStyle: "short" })));
    target.document.close();
    target.focus();
    // Görseller gelmeden yazdırılırsa kutular boş çıkar; yavaş görsel için de en fazla 3 saniye beklenir.
    const images = [...target.document.images].map(image => image.decode().catch(() => undefined));
    await Promise.race([Promise.all(images), new Promise(resolve => setTimeout(resolve, 3000))]);
    if (!target.closed) target.print();
  }

  return (
    <dialog ref={dialog} aria-labelledby="toplama-listesi" onClose={onClose}
      className="m-auto max-h-[90dvh] w-[min(820px,calc(100vw-24px))] overflow-hidden rounded-xl bg-white p-0 text-slate-900 backdrop:bg-slate-950/60 open:flex open:flex-col">
      <div className="flex shrink-0 items-center justify-between gap-3 bg-[#0f172a] px-5 py-3 text-white">
        <h2 id="toplama-listesi" className="text-base font-bold text-white">Toplama listesi</h2>
        <button type="button" onClick={() => dialog.current?.close()} aria-label="Kapat" className="flex h-10 w-10 items-center justify-center rounded-md hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-current"><X size={18} aria-hidden /></button>
      </div>
      <div className="flex shrink-0 flex-col gap-3 border-b border-slate-200 px-5 py-4">
        <div className="flex flex-wrap gap-2">
          {SCOPES.map(item => (
            <button key={item.id} type="button" aria-pressed={scope === item.id} onClick={() => setScope(item.id)}
              className={`h-10 rounded-md border px-3 text-sm font-bold focus-visible:ring-2 focus-visible:ring-[#0f172a]/40 ${scope === item.id ? "border-[#0f172a] bg-[#0f172a] text-white" : "border-slate-300 bg-white hover:bg-slate-100"}`}>
              {item.label} ({inScope(item.id).length})
            </button>
          ))}
        </div>
        <p aria-live="polite" className="text-sm font-semibold">
          {chosen.length} siparişte {items.length} çeşit, toplam {totalPieces(items)} adet ürün.
          {filtered && <span className="text-amber-800"> Yalnızca ekrandaki filtrelere uyan siparişler sayıldı.</span>}
        </p>
      </div>
      <ul className="min-h-0 flex-1 divide-y divide-slate-200 overflow-y-auto px-5">
        {items.length === 0 && <li className="py-10 text-center text-sm font-medium text-slate-600">Toplanacak ürün yok.</li>}
        {items.map(item => (
          <li key={item.key} className="flex items-center gap-4 py-3">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-200">
              {item.imageUrl
                // eslint-disable-next-line @next/next/no-img-element -- ürün görselleri farklı alan adlarından gelir
                ? <img src={item.imageUrl} alt="" className="h-full w-full object-contain" />
                : <ImageOff size={18} className="text-slate-400" aria-label="Görsel yok" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">{item.name}</span>
              <span className="block break-all text-sm tabular-nums text-slate-700">{item.code}</span>
              <span className="block break-words text-xs text-slate-600">{item.orders.map(order => order.quantity > 1 ? `${order.orderNumber} (${order.quantity} adet)` : order.orderNumber).join(", ")}</span>
            </span>
            <span className="shrink-0 text-right"><span className="text-3xl font-extrabold tabular-nums">{item.quantity}</span> <span className="text-xs font-semibold">adet</span></span>
          </li>
        ))}
      </ul>
      <div className="flex shrink-0 justify-end border-t border-slate-200 px-5 py-3">
        <button type="button" onClick={() => void print()} disabled={items.length === 0}
          className="flex h-11 items-center gap-2 rounded-md bg-[#dc3545] px-5 text-sm font-bold text-white hover:bg-[#bb2d3b] focus-visible:ring-2 focus-visible:ring-[#0f172a]/40 disabled:opacity-50">
          <Printer size={16} aria-hidden /> Listeyi yazdır
        </button>
      </div>
    </dialog>
  );
}

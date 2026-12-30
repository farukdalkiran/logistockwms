"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { AlertTriangle, Check, ClipboardList, ImageOff, Printer, RefreshCw, Search, X } from "lucide-react";
import { ChimeControls } from "@/components/providers/MarketplaceAlerts";
import { printMarketplaceLabel } from "@/app/actions/marketplaces";
import { EMPTY_FILTERS, filterOrders, isOpen, remaining, tabOf, type Filters, type Tab } from "@/lib/marketplaces/board";
import { MARKETPLACES, type Board, type BoardLine, type BoardOrder, type PrintableLabel, type StoreView } from "@/lib/marketplaces/types";
import { BRAND, BrandPanel, Studs } from "./BrandPanel";
import PickListDialog from "./PickListDialog";
import { StoreLogo } from "./StoreManager";

const POLL_MS = 60_000;
const TABS: { id: Tab; label: string; empty: string }[] = [
  { id: "waiting", label: "Bekleyen", empty: "Hazırlanacak sipariş yok." },
  { id: "shipped", label: "Kargolandı", empty: "Kargoya verilen sipariş yok." },
  { id: "cancelled", label: "İptal", empty: "İptal edilen sipariş yok." },
  { id: "other", label: "Diğer", empty: "Ödeme bekleyen veya bölünmüş paket yok." },
];
const LEVEL_COLOR = {
  late: "bg-red-700 text-white", soon: "bg-red-700 text-white", day: "bg-orange-400 text-slate-950", later: "bg-emerald-100 text-emerald-900",
};
const controlClass = "h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0f172a]/40";
const secondaryClass = "flex h-9 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-bold text-slate-700 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-[#0f172a]/40 disabled:opacity-50";

const timeFormat = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat("tr-TR", { ...options, timeZone: "Europe/Istanbul" });
  return (iso: string | null) => iso ? format.format(new Date(iso)) : "";
};
const formatShort = timeFormat({ day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const formatDeadline = timeFormat({ day: "numeric", month: "long", weekday: "long", hour: "2-digit", minute: "2-digit" });
const formatClock = timeFormat({ hour: "2-digit", minute: "2-digit" });
const formatMoney = (order: BoardOrder) => order.total === null
  ? "" : new Intl.NumberFormat("tr-TR", { style: "currency", currency: order.currency }).format(order.total);

/** Tıklama anında açılan pencereye etiketi yerleştirir. ZPL yazıcı dosyası olarak iner. */
function showLabel(target: Window | null, label: PrintableLabel) {
  if (label.kind === "zpl") {
    const url = URL.createObjectURL(new Blob([label.text], { type: "text/plain" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: label.fileName });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return;
  }
  if (!target) return;
  if (label.kind === "pdf") {
    const bytes = Uint8Array.from(atob(label.base64), char => char.charCodeAt(0));
    target.location.href = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    return;
  }
  target.document.open();
  target.document.write(label.html);
  target.document.close();
  target.focus();
  setTimeout(() => target.print(), 250);
}

export default function MarketplaceOrders({ initial }: { initial: Board }) {
  const [board, setBoard] = useState(initial);
  const [tab, setTab] = useState<Tab>("waiting");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  // Sunucu ve tarayıcı saati farklı olduğundan geri sayım ilk çizimden sonra başlar.
  const [now, setNow] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState("");
  const [busy, setBusy] = useState("");
  const [picking, setPicking] = useState(false);
  const running = useRef(false);

  const sync = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setSyncing(true);
    try {
      const response = await fetch("/api/management/marketplaces/sync", { method: "POST" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setBoard(body as Board);
      setSyncError("");
    } catch (error) {
      setSyncError(error instanceof Error && error.message ? error.message : "Siparişler yenilenemedi.");
    } finally {
      running.current = false;
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(() => { setNow(Date.now()); void sync(); }, 0);
    const clock = setInterval(() => setNow(Date.now()), 10_000);
    const timer = setInterval(() => { if (!document.hidden) void sync(); }, POLL_MS);
    const onVisible = () => { if (!document.hidden) { setNow(Date.now()); void sync(); } };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first); clearInterval(clock); clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [sync]);

  const stores = useMemo(() => new Map(board.stores.map(store => [store.id, store])), [board.stores]);
  const cargos = useMemo(() => [...new Set(board.orders.map(order => order.cargoProvider).filter(Boolean))].sort(), [board.orders]);
  const matching = useMemo(() => filterOrders(board.orders, filters, now ?? 0), [board.orders, filters, now]);
  const visible = matching.filter(order => tabOf(order) === tab);
  const waiting = useMemo(() => board.orders.filter(isOpen), [board.orders]);
  const late = now === null ? 0 : waiting.filter(order => order.shipBy && Date.parse(order.shipBy) < now).length;
  const stopShipping = board.orders.filter(order => order.status === "cancelled" && order.labelPrintedAt);
  const failing = board.stores.filter(store => store.lastError);
  const lastSync = board.stores.map(store => store.lastSyncedAt ?? "").sort().at(-1) ?? "";
  const activeFilters = (Object.keys(EMPTY_FILTERS) as (keyof Filters)[]).filter(key => key !== "sort" && filters[key] !== "").length;
  const set = (change: Partial<Filters>) => setFilters(current => ({ ...current, ...change }));

  async function print(order: BoardOrder, format: string) {
    // Pencere tıklama anında açılmazsa tarayıcı engeller.
    const target = format === "zpl" ? null : window.open("", "_blank", "width=820,height=900");
    if (format !== "zpl" && !target) { toast.error("Tarayıcı etiket penceresini engelledi. Bu site için açılır pencerelere izin verin."); return; }
    target?.document.write("<p style='font:16px Arial;padding:24px'>Etiket hazırlanıyor…</p>");
    setBusy(order.id);
    const result = await printMarketplaceLabel(order.id, format).catch(() => ({ ok: false as const, error: "Etiket alınamadı." }));
    setBusy("");
    if (!result.ok) {
      target?.close();
      toast.error(result.error, { duration: 8000 });
      void sync();
      return;
    }
    const { label, approval } = result.data;
    showLabel(target, label);
    const market = MARKETPLACES[stores.get(order.storeId)?.marketplace ?? "beymen"].label;
    if (approval === "approved") toast.success(`${order.orderNumber} ${market} üzerinde onaylandı.`);
    if (approval === "failed") toast.error(`Etiket hazır, ama ${order.orderNumber} ${market} üzerinde onaylanamadı. Siparişi ${market} panelinden onaylayın.`, { duration: 15000 });
    if (approval === "manual") toast(`${order.orderNumber} henüz onaylanmamış. Siparişi ${market} panelinden onaylayın.`, { duration: 12000 });
    const labelPrintedAt = new Date().toISOString();
    setBoard(current => ({
      ...current, orders: current.orders.map(item => item.id === order.id ? {
        ...item, labelPrintedAt, ...(approval === "approved" ? { status: "preparing" as const } : {}),
      } : item),
    }));
  }

  return (
    <section className="flex w-full flex-col gap-4 pb-6">
      <BrandPanel title="Pazaryeri Siparişleri" art="bags"
        summary={waiting.length === 0 ? "Hazırlanacak sipariş yok." : (
          <>{waiting.length} sipariş hazırlanacak.{late > 0 && <b className="text-red-700"> {late} siparişin kargo süresi geçti.</b>}</>
        )}
        action={<>
          <button type="button" onClick={() => void sync()} disabled={syncing} className="flex h-10 items-center gap-2 rounded-md bg-[#0f172a] px-4 text-sm font-bold text-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f172a] disabled:opacity-60">
            <RefreshCw size={15} className={syncing ? "motion-safe:animate-spin" : ""} aria-hidden /> {syncing ? "Yenileniyor" : "Yenile"}
          </button>
          <button type="button" onClick={() => setPicking(true)} className="flex h-10 items-center gap-2 rounded-md border border-[#0f172a] bg-white px-4 text-sm font-bold text-[#0f172a] hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f172a]">
            <ClipboardList size={16} aria-hidden /> Toplama listesi
          </button>
          <span className="text-xs font-semibold text-slate-600">{lastSync ? `Son yenileme ${formatClock(lastSync)}. ` : ""}Ekran açıkken dakikada bir yenilenir.</span>
          <ChimeControls />
        </>}>
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
          {board.stores.map(store => (
            <StoreBrick key={store.id} store={store} now={now} selected={filters.storeId === store.id}
              orders={waiting.filter(order => order.storeId === store.id)}
              onSelect={() => { set({ storeId: filters.storeId === store.id ? "" : store.id }); setTab("waiting"); }} />
          ))}
        </div>
      </BrandPanel>

      {picking && <PickListDialog orders={matching.filter(isOpen)} filtered={activeFilters > 0} onClose={() => setPicking(false)} />}

      {stopShipping.length > 0 && (
        <div role="alert" className="flex gap-3 rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-900">
          <AlertTriangle size={20} className="shrink-0" aria-hidden />
          <p><b>Kargoya vermeyin.</b> Barkodu yazdırıldıktan sonra iptal edilen siparişler: {stopShipping.map(order => order.orderNumber).join(", ")}</p>
        </div>
      )}
      {(syncError || failing.length > 0) && (
        <div role="alert" className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
          {syncError && <p>{syncError}</p>}
          {failing.map(store => <p key={store.id}>{store.name}: {store.lastError} Bu mağazanın listesi güncel olmayabilir.</p>)}
        </div>
      )}

      <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
        <div role="tablist" aria-label="Sipariş durumu" className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-slate-200 px-3">
          {TABS.map(item => (
            <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} onClick={() => setTab(item.id)}
              className={`flex h-12 shrink-0 items-center gap-2 border-b-[3px] px-3 text-sm font-bold focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[#0f172a] ${tab === item.id ? "border-[#dc3545] text-slate-900" : "border-transparent text-slate-600 hover:text-slate-900"}`}>
              {item.label}
              <span className={`min-w-6 rounded px-1.5 py-0.5 text-center text-xs tabular-nums ${tab === item.id ? "bg-[#0f172a] text-white" : "bg-slate-100 text-slate-700"}`}>{matching.filter(order => tabOf(order) === item.id).length}</span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-3 border-b border-slate-200 bg-slate-50 p-4 md:grid-cols-4 xl:grid-cols-[minmax(200px,1.6fr)_repeat(5,minmax(120px,1fr))]">
          <Field label="Ara" className="col-span-2 xl:col-span-1">
            <span className="relative block">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden />
              <input type="search" placeholder="Sipariş no, barkod veya ürün" value={filters.search} onChange={event => set({ search: event.target.value })} className={`${controlClass} pl-9`} />
            </span>
          </Field>
          <Choice label="Mağaza" value={filters.storeId} onChange={storeId => set({ storeId })}
            options={[["", "Tüm mağazalar"], ...board.stores.map((store): [string, string] => [store.id, store.name])]} />
          <Choice label="Son kargo" value={filters.deadline} onChange={deadline => set({ deadline: deadline as Filters["deadline"] })}
            options={[["", "Tümü"], ["late", "Süresi geçenler"], ["soon", "3 saatten az kalanlar"], ["day", "24 saatten az kalanlar"], ["later", "24 saatten çok kalanlar"]]} />
          <Choice label="Kargo firması" value={filters.cargo} onChange={cargo => set({ cargo })}
            options={[["", "Tümü"], ...cargos.map((name): [string, string] => [name, name])]} />
          <Choice label="Barkod" value={filters.label} onChange={label => set({ label: label as Filters["label"] })}
            options={[["", "Tümü"], ["printed", "Yazdırılanlar"], ["unprinted", "Yazdırılmayanlar"]]} />
          <Choice label="Ürün adedi" value={filters.size} onChange={size => set({ size: size as Filters["size"] })}
            options={[["", "Tümü"], ["single", "Tek ürünlü"], ["multi", "Birden çok ürünlü"]]} />
          <div className="col-span-2 flex flex-wrap items-end gap-3 md:col-span-4 xl:col-span-6">
            <Field label="Sipariş tarihi, ilk gün" className="w-40"><input type="date" value={filters.from} max={filters.to || undefined} onChange={event => set({ from: event.target.value })} className={controlClass} /></Field>
            <Field label="Son gün" className="w-40"><input type="date" value={filters.to} min={filters.from || undefined} onChange={event => set({ to: event.target.value })} className={controlClass} /></Field>
            <div className="w-52"><Choice label="Sıralama" value={filters.sort} onChange={sort => set({ sort: sort as Filters["sort"] })}
              options={[["deadline", "Süresi en yakın"], ["newest", "En yeni sipariş"], ["oldest", "En eski sipariş"], ["total", "Tutarı en yüksek"]]} /></div>
            {activeFilters > 0 && (
              <button type="button" onClick={() => setFilters(current => ({ ...EMPTY_FILTERS, sort: current.sort }))} className={`${secondaryClass} h-10`}>
                <X size={14} aria-hidden /> Filtreleri temizle ({activeFilters})
              </button>
            )}
          </div>
        </div>

        {visible.length === 0 ? (
          <p className="p-12 text-center text-sm font-medium text-slate-600">
            {board.stores.length === 0 ? "Henüz bağlı mağaza yok. Mağaza Yönetimi ekranından ilk mağazayı ekleyin."
              : activeFilters > 0 ? "Bu filtrelere uyan sipariş yok. Filtreleri değiştirin veya temizleyin."
                : TABS.find(item => item.id === tab)!.empty}
          </p>
        ) : (
          <table className="block w-full text-left text-sm text-slate-900 lg:table lg:table-fixed">
            <thead className="hidden border-b border-slate-200 text-xs font-bold text-slate-600 lg:table-header-group">
              <tr>
                <th scope="col" className="w-[21%] px-4 py-3">Sipariş</th>
                <th scope="col" className="px-4 py-3">Ürünler</th>
                <th scope="col" className="w-[18%] px-4 py-3">Son kargo</th>
                <th scope="col" className="w-[14%] px-4 py-3">Kargo ve tutar</th>
                <th scope="col" className="w-[230px] px-4 py-3">Barkod</th>
              </tr>
            </thead>
            <tbody className="block divide-y divide-slate-200 lg:table-row-group">
              {visible.map(order => (
                <OrderRow key={order.id} order={order} store={stores.get(order.storeId)} now={now} busy={busy === order.id} disabled={busy !== ""}
                  onPrint={format => void print(order, format)} />
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

/** Mağazanın bekleyen siparişleri; her çıkıntı bir sipariştir. Basınca liste o mağazaya süzülür. */
function StoreBrick({ store, orders, now, selected, onSelect }: {
  store: StoreView; orders: BoardOrder[]; now: number | null; selected: boolean; onSelect: () => void;
}) {
  const brand = store.isActive ? BRAND[store.marketplace] : { bg: "bg-slate-200", text: "text-slate-700" };
  const nearest = orders.map(order => order.shipBy ?? "").filter(Boolean).sort()[0];
  const left = nearest && now !== null ? remaining(nearest, now) : null;
  return (
    <button type="button" aria-pressed={selected} onClick={onSelect}
      className={`flex flex-col justify-end rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0f172a] ${selected ? "ring-[3px] ring-[#0f172a] ring-offset-[3px]" : ""}`}>
      <Studs count={Math.min(orders.length, 6)} className={brand.bg} />
      <span className={`flex w-full items-center gap-4 rounded-md px-4 py-3 ${brand.bg} ${brand.text}`}>
        <span className="text-3xl font-bold leading-none tabular-nums">{orders.length}</span>
        <span className="min-w-0 text-sm font-bold leading-5">
          <span className="block truncate">{store.name}</span>
          <span className="block text-xs font-semibold">
            {!store.isActive ? "Mağaza kapalı" : orders.length === 0 ? "Bekleyen sipariş yok"
              : left ? (left.level === "late" ? `En eskisi ${left.text} gecikti` : `İlk kargoya ${left.text}`) : "Bekleyen sipariş"}
          </span>
        </span>
      </span>
    </button>
  );
}

function Field({ label, className = "", children }: { label: string; className?: string; children: React.ReactNode }) {
  return <label className={`flex min-w-0 flex-col gap-1 text-xs font-bold text-slate-700 ${className}`}>{label}{children}</label>;
}

function Choice({ label, value, options, onChange }: {
  label: string; value: string; options: [value: string, text: string][]; onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      <select value={value} onChange={event => onChange(event.target.value)} className={`${controlClass} ${value && label !== "Sıralama" ? "border-[#0f172a]" : ""}`}>
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </Field>
  );
}

function OrderRow({ order, store, now, busy, disabled, onPrint }: {
  order: BoardOrder; store?: StoreView; now: number | null; busy: boolean; disabled: boolean;
  onPrint: (format: string) => void;
}) {
  const open = isOpen(order);
  const formats: Partial<Record<string, string>> = store ? MARKETPLACES[store.marketplace].formats : {};
  const cell = "block px-4 py-2 align-top lg:table-cell lg:py-4";
  return (
    <tr className="block py-2 hover:bg-slate-50/70 sm:grid sm:grid-cols-2 lg:table-row lg:py-0">
      <td className={cell}>
        <div className="flex gap-3">
          {store && <StoreLogo store={store} />}
          <div className="min-w-0">
            <p className="break-all font-bold tabular-nums">{order.orderNumber}</p>
            <p className="font-semibold">{order.customer}</p>
            <p className="text-xs text-slate-600">{formatShort(order.orderedAt)}</p>
          </div>
        </div>
      </td>
      <td className={cell}><ul className="flex flex-col gap-3">{order.lines.map((line, index) => <Line key={index} line={line} />)}</ul></td>
      <td className={cell}><Deadline order={order} now={now} /></td>
      <td className={cell}>
        <p className="font-bold">{order.cargoProvider || "Kargo bildirilmedi"}</p>
        <p className="tabular-nums text-slate-600">{formatMoney(order)}</p>
      </td>
      <td className={cell}>
        <div className="flex flex-col gap-2">
          {order.labelPrintedAt ? (
            <p className="flex items-start gap-1.5 text-emerald-800">
              <Check size={16} className="mt-0.5 shrink-0" aria-hidden />
              <span><b>Barkod yazdırıldı</b><span className="block text-xs">{formatShort(order.labelPrintedAt)}</span></span>
            </p>
          ) : !open && <p className="text-slate-600">Barkod WMS’ten yazdırılmadı</p>}
          {open && (
            <div className="flex flex-wrap gap-2">
              {Object.entries(formats).map(([format, label], index) => (
                <button key={format} type="button" disabled={disabled} onClick={() => onPrint(format)}
                  className={`flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 text-xs font-bold focus-visible:ring-2 focus-visible:ring-[#0f172a]/40 disabled:opacity-50 ${index === 0 && !order.labelPrintedAt ? "bg-[#dc3545] text-white hover:bg-[#bb2d3b]" : "border border-slate-300 bg-white hover:bg-slate-100"}`}>
                  <Printer size={14} aria-hidden /> {busy ? "Bekleyin" : label}
                </button>
              ))}
            </div>
          )}
        </div>
      </td>
    </tr>
  );
}

function Line({ line }: { line: BoardLine }) {
  return (
    <li className="flex items-center gap-3">
      <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-200 bg-white">
        {line.imageUrl
          // eslint-disable-next-line @next/next/no-img-element -- ürün görselleri farklı alan adlarından gelir
          ? <img src={line.imageUrl} alt="" loading="lazy" className="h-full w-full object-contain" />
          : <ImageOff size={18} className="text-slate-400" aria-label="Görsel yok" />}
      </span>
      <span className={`w-9 shrink-0 text-center text-lg font-extrabold tabular-nums ${line.quantity > 1 && !line.cancelled ? "rounded bg-[#0f172a] text-white" : ""}`}>{line.quantity}×</span>
      <span className="min-w-0">
        <span className={`font-semibold ${line.cancelled ? "text-slate-500 line-through" : ""}`}>{line.productName ?? line.name}</span>
        <span className="block break-all text-xs tabular-nums text-slate-600">{line.barcode || line.stockCode}</span>
        {!line.productName && <span className="block text-xs font-semibold text-amber-800">WMS kataloğunda yok</span>}
        {line.cancelled && <span className="block text-xs font-bold text-red-700">Bu ürün iptal edildi</span>}
      </span>
    </li>
  );
}

function Deadline({ order, now }: { order: BoardOrder; now: number | null }) {
  if (order.status === "cancelled") return <p className="font-bold text-red-700">Sipariş iptal edildi</p>;
  if (order.status === "delivered") return <p className="font-bold text-emerald-800">Teslim edildi</p>;
  if (order.status === "shipped") return <p className="font-bold">{order.rawStatus === "UnDelivered" ? "Teslim edilemedi" : "Kargoda"}</p>;
  if (!isOpen(order)) return <p className="font-bold text-amber-800">{order.rawStatus || "Bilinmeyen durum"}</p>;
  if (!order.shipBy) return <p className="text-slate-600">Süre bildirilmedi</p>;
  const left = now === null ? null : remaining(order.shipBy, now);
  return (
    <>
      {left && <p className={`inline-block whitespace-nowrap rounded px-2 py-1 text-sm font-bold tabular-nums ${LEVEL_COLOR[left.level]}`}>{left.text} {left.level === "late" ? "geçti" : "kaldı"}</p>}
      <p className="mt-1 text-xs font-semibold text-slate-700">{formatDeadline(order.shipBy)}</p>
    </>
  );
}

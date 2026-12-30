"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Check, ImageOff, PackageCheck, RefreshCw, Search, X } from "lucide-react";
import { decideMarketplaceReturn } from "@/app/actions/marketplaces";
import { allowedAction, decidable } from "@/lib/marketplaces/decision";
import { MARKETPLACES, type BoardReturn, type ReturnAction, type ReturnBoard, type ReturnStage, type StoreView } from "@/lib/marketplaces/types";
import { BrandPanel, StoreBrick } from "./BrandPanel";
import { Choice, controlClass, Field, secondaryClass, timeFormat } from "./controls";
import { StoreLogo } from "./StoreManager";

const POLL_MS = 5 * 60_000;
const DAY_MS = 86_400_000;
const TABS: { id: ReturnStage; label: string; empty: string }[] = [
  { id: "action", label: "Bekleyen", empty: "Karar bekleyen iade yok." },
  { id: "incoming", label: "Yolda", empty: "Yolda olan veya yeni açılan iade yok." },
  { id: "review", label: "İncelemede", empty: "İhtilaflı veya incelemede olan iade yok." },
  { id: "closed", label: "Sonuçlanan", empty: "Son 60 günde sonuçlanan iade yok." },
];
const STAGE_COLOR: Record<ReturnStage, string> = {
  action: "bg-orange-400 text-slate-950", incoming: "bg-sky-100 text-sky-900", review: "bg-amber-100 text-amber-900", closed: "bg-slate-100 text-slate-800",
};
const formatDay = timeFormat({ day: "numeric", month: "long", year: "numeric" });
const formatClock = timeFormat({ hour: "2-digit", minute: "2-digit" });
const formatMoment = timeFormat({ day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const keyOf = (item: BoardReturn) => `${item.storeId}/${item.id}`;
const ACTIONS = {
  approve: { button: "İadeyi onayla", confirm: "Evet, onayla", sent: "Onay iletildi", icon: Check },
  receive: { button: "Teslim aldım", confirm: "Evet, teslim aldım", sent: "Teslim bilgisi iletildi", icon: PackageCheck },
} satisfies Record<ReturnAction, unknown>;
const age = (iso: string | null, now: number) => {
  const days = iso ? Math.floor((now - Date.parse(iso)) / DAY_MS) : -1;
  return days < 0 ? "" : days === 0 ? "Bugün açıldı" : `${days} gün önce açıldı`;
};

/** İade kararı yalnızca onay penceresinden sonra gönderilir. Bu ekranda reddetme yoktur. */
export default function MarketplaceReturns({ stores, canDecide }: { stores: StoreView[]; canDecide: boolean }) {
  const [board, setBoard] = useState<ReturnBoard | null>(null);
  const [tab, setTab] = useState<ReturnStage>("action");
  const [storeId, setStoreId] = useState("");
  const [reason, setReason] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState<BoardReturn | null>(null);
  /** İletilen kararlar: pazaryeri durumu güncelleyene kadar düğme yeniden çıkmaz. */
  const [sent, setSent] = useState<Record<string, ReturnAction>>({});
  const running = useRef(false);

  const load = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setLoading(true);
    try {
      const response = await fetch("/api/management/marketplaces/returns", { method: "POST" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setBoard(body as ReturnBoard);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : "İadeler okunamadı.");
    } finally {
      running.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    const timer = setInterval(() => { if (!document.hidden) void load(); }, POLL_MS);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [load]);

  const returns = useMemo(() => board?.returns ?? [], [board]);
  const reasons = useMemo(() => [...new Set(returns.flatMap(item => item.lines.map(line => line.reason)).filter(Boolean))].sort((a, b) => a.localeCompare(b, "tr")), [returns]);
  const matching = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("tr-TR");
    return returns.filter(item => (!storeId || item.storeId === storeId)
      && (!reason || item.lines.some(line => line.reason === reason))
      && (!term || [item.orderNumber, item.customer, item.trackingNumber, ...item.lines.flatMap(line => [line.name, line.productName ?? "", line.barcode, line.stockCode])]
        .some(value => value.toLocaleLowerCase("tr-TR").includes(term))));
  }, [returns, storeId, reason, search]);
  const time = (item: BoardReturn) => item.requestedAt ? Date.parse(item.requestedAt) : 0;
  // Karar bekleyenlerde en eski, diğerlerinde en yeni talep üstte durur.
  const visible = matching.filter(item => item.stage === tab).sort((a, b) => tab === "action" ? time(a) - time(b) : time(b) - time(a));
  const count = (stage: ReturnStage) => returns.filter(item => item.stage === stage).length;
  const names = new Map(stores.map(store => [store.id, store]));
  const filtered = Boolean(storeId || reason || search);
  const now = board ? Date.parse(board.readAt) : 0;

  return (
    <section className="flex w-full flex-col gap-4 pb-6">
      <BrandPanel title="İade Talepleri" art="stationery"
        summary={!board ? (loading ? "İadeler okunuyor." : "İadeler okunamadı.") : <>
          {count("action") === 0 ? "Karar bekleyen iade yok." : `${count("action")} iade karar bekliyor.`}
          {count("incoming") > 0 && ` ${count("incoming")} iade yolda.`}
        </>}
        action={<>
          <button type="button" onClick={() => void load()} disabled={loading} className="flex h-10 items-center gap-2 rounded-md bg-[#0f172a] px-4 text-sm font-bold text-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f172a] disabled:opacity-60">
            <RefreshCw size={15} className={loading ? "motion-safe:animate-spin" : ""} aria-hidden /> {loading ? "Yenileniyor" : "Yenile"}
          </button>
          <span className="text-xs font-semibold text-slate-600">{board ? `Son yenileme ${formatClock(board.readAt)}. ` : ""}{canDecide ? "Onay ve teslim bilgisi pazaryerine iletilir." : "Onay yetkiniz yok, yalnızca görüntülüyorsunuz."}</span>
        </>}>
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
          {stores.map(store => {
            const waiting = returns.filter(item => item.storeId === store.id && item.stage === "action");
            const failed = board?.failures.some(item => item.storeId === store.id);
            const oldest = waiting.map(item => item.requestedAt ?? "").filter(Boolean).sort()[0];
            return (
              <StoreBrick key={store.id} store={store} count={waiting.length} selected={storeId === store.id}
                detail={!board ? "Okunuyor" : failed ? "Okunamadı" : waiting.length === 0 ? "Bekleyen iade yok" : oldest ? `En eskisi ${age(oldest, now).toLocaleLowerCase("tr-TR")}` : "Bekleyen iade"}
                onSelect={() => { setStoreId(storeId === store.id ? "" : store.id); setTab("action"); }} />
            );
          })}
        </div>
      </BrandPanel>

      {(error || (board?.failures.length ?? 0) > 0) && (
        <div role="alert" className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
          {error && <p>{error}</p>}
          {board?.failures.map(item => <p key={item.storeId}>{names.get(item.storeId)?.name}: {item.error} Bu mağazanın iadeleri listede yok.</p>)}
        </div>
      )}

      <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
        <div role="tablist" aria-label="İade durumu" className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-slate-200 px-3">
          {TABS.map(item => (
            <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} onClick={() => setTab(item.id)}
              className={`flex h-12 shrink-0 items-center gap-2 border-b-[3px] px-3 text-sm font-bold focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[#0f172a] ${tab === item.id ? "border-[#dc3545] text-slate-900" : "border-transparent text-slate-600 hover:text-slate-900"}`}>
              {item.label}
              <span className={`min-w-6 rounded px-1.5 py-0.5 text-center text-xs tabular-nums ${tab === item.id ? "bg-[#0f172a] text-white" : "bg-slate-100 text-slate-700"}`}>{matching.filter(entry => entry.stage === item.id).length}</span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 items-end gap-3 border-b border-slate-200 bg-slate-50 p-4 md:grid-cols-[minmax(200px,1.6fr)_repeat(2,minmax(140px,1fr))_auto]">
          <Field label="Ara" className="col-span-2 md:col-span-1">
            <span className="relative block">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden />
              <input type="search" placeholder="Sipariş no, ürün, barkod veya kargo takip no" value={search} onChange={event => setSearch(event.target.value)} className={`${controlClass} pl-9`} />
            </span>
          </Field>
          <Choice label="Mağaza" value={storeId} onChange={setStoreId}
            options={[["", "Tüm mağazalar"], ...stores.map((store): [string, string] => [store.id, store.name])]} />
          <Choice label="İade sebebi" value={reason} onChange={setReason}
            options={[["", "Tümü"], ...reasons.map((text): [string, string] => [text, text])]} />
          {filtered && (
            <button type="button" onClick={() => { setStoreId(""); setReason(""); setSearch(""); }} className={`${secondaryClass} h-10`}>
              <X size={14} aria-hidden /> Filtreleri temizle
            </button>
          )}
        </div>

        {visible.length === 0 ? (
          <p className="p-12 text-center text-sm font-medium text-slate-600">
            {!board ? (loading ? "İadeler pazaryerlerinden okunuyor." : "İadeler okunamadı. Yenile düğmesiyle tekrar deneyin.")
              : stores.length === 0 ? "Henüz bağlı mağaza yok. Mağaza Yönetimi ekranından ilk mağazayı ekleyin."
                : filtered ? "Bu filtrelere uyan iade yok. Filtreleri değiştirin veya temizleyin."
                  : TABS.find(item => item.id === tab)!.empty}
          </p>
        ) : (
          <table className="block w-full text-left text-sm text-slate-900 lg:table lg:table-fixed">
            <thead className="hidden border-b border-slate-200 text-xs font-bold text-slate-600 lg:table-header-group">
              <tr>
                <th scope="col" className="w-[21%] px-4 py-3">Sipariş</th>
                <th scope="col" className="px-4 py-3">Ürün ve iade sebebi</th>
                <th scope="col" className="w-[17%] px-4 py-3">Talep tarihi</th>
                <th scope="col" className="w-[18%] px-4 py-3">İade kargosu</th>
                <th scope="col" className="w-[17%] px-4 py-3">Durum</th>
              </tr>
            </thead>
            <tbody className="block divide-y divide-slate-200 lg:table-row-group">
              {visible.map(item => <ReturnRow key={keyOf(item)} item={item} store={names.get(item.storeId)} now={now} sent={sent[keyOf(item)]} onAsk={canDecide ? () => setAsking(item) : undefined} />)}
            </tbody>
          </table>
        )}
      </div>
      {asking && names.get(asking.storeId) && (
        <DecisionDialog key={keyOf(asking)} item={asking} store={names.get(asking.storeId)!} onClose={() => setAsking(null)}
          onSent={action => { setSent(current => ({ ...current, [keyOf(asking)]: action })); void load(); }} />
      )}
    </section>
  );
}

function DecisionDialog({ item, store, onClose, onSent }: {
  item: BoardReturn; store: StoreView; onClose: () => void; onSent: (action: ReturnAction) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  // Liste arkada yenilense de pencere açıldığı andaki işlemi sorar; sunucu güncel durumu yeniden denetler.
  const action = allowedAction(store.marketplace, item);
  useEffect(() => { dialog.current?.showModal(); }, []);
  if (!action) return null;
  const { label } = MARKETPLACES[store.marketplace];
  const lines = action === "approve" ? decidable(item) : item.lines;
  const pieces = lines.reduce((sum, line) => sum + line.quantity, 0);

  async function submit() {
    if (sending || !action) return;
    setSending(true);
    setError("");
    try {
      const result = await decideMarketplaceReturn({ storeId: item.storeId, returnId: item.id, action, pieces });
      if (!result.ok) { setError(result.error); return; }
      toast.success(`${item.orderNumber}: ${ACTIONS[action].sent.toLocaleLowerCase("tr-TR")}.`);
      onSent(action);
      dialog.current?.close();
    } catch {
      setError(`Yanıt alınamadı. İşlem ulaşmış olabilir; tekrar denemeden önce ${label} panelinden kontrol edin.`);
    } finally {
      setSending(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="iade-karari" onClose={onClose} onCancel={event => { if (sending) event.preventDefault(); }}
      className="m-auto max-h-[90dvh] w-[min(520px,calc(100vw-24px))] overflow-y-auto rounded-xl bg-white p-0 text-slate-900 backdrop:bg-slate-950/60">
      <h2 id="iade-karari" className="bg-[#0f172a] px-5 py-4 text-base font-bold text-white">{ACTIONS[action].button}: emin misiniz?</h2>
      <div className="flex flex-col gap-4 p-5 text-sm">
        <p className="text-base font-semibold">
          {action === "approve" ? "Bu iadenin onayı" : "Bu iadeyi teslim aldığınız bilgisi"} {label} entegrasyonuna iletilecektir.
        </p>
        <div className="rounded-md border border-slate-200 p-4">
          <p className="font-bold">{store.name}, {item.orderNumber}</p>
          <p className="font-semibold">{item.customer}</p>
          <ul className="mt-2 flex flex-col gap-1">
            {lines.map((line, index) => <li key={index}><b className="tabular-nums">{line.quantity}×</b> {line.productName ?? line.name}</li>)}
          </ul>
        </div>
        <p className="font-semibold text-red-800">
          {action === "approve"
            ? "Onay, müşteriye para iadesi yapılması demektir ve buradan geri alınamaz. Ürünü kontrol etmeden onaylamayın."
            : "Bu işlem iadeyi onaylamaz. İade \"Bekleyen\" sekmesine geçer, kararı sonra verirsiniz."}
        </p>
        {error && <p role="alert" className="rounded-md bg-red-50 p-3 font-semibold text-red-800">{error}</p>}
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" autoFocus disabled={sending} onClick={() => dialog.current?.close()} className={`${secondaryClass} h-11 px-4`}>Vazgeç</button>
          <button type="button" disabled={sending} onClick={() => void submit()} className="h-11 rounded-md bg-[#dc3545] px-5 text-sm font-bold text-white hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f172a] disabled:opacity-60">
            {sending ? "İletiliyor" : ACTIONS[action].confirm}
          </button>
        </div>
      </div>
    </dialog>
  );
}

function ReturnRow({ item, store, now, sent, onAsk }: {
  item: BoardReturn; store?: StoreView; now: number; sent?: ReturnAction; onAsk?: () => void;
}) {
  const action = store && onAsk ? allowedAction(store.marketplace, item) : null;
  const Icon = action ? ACTIONS[action].icon : null;
  const cell = "block px-4 py-2 align-top lg:table-cell lg:py-4";
  return (
    <tr className="block py-2 hover:bg-slate-50/70 sm:grid sm:grid-cols-2 lg:table-row lg:py-0">
      <td className={cell}>
        <div className="flex gap-3">
          {store && <StoreLogo store={store} />}
          <div className="min-w-0">
            <p className="break-all font-bold tabular-nums">{item.orderNumber}</p>
            <p className="font-semibold">{item.customer}</p>
          </div>
        </div>
      </td>
      <td className={cell}>
        <ul className="flex flex-col gap-3">
          {item.lines.map((line, index) => (
            <li key={index} className="flex gap-3">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-200 bg-white">
                {line.imageUrl
                  // eslint-disable-next-line @next/next/no-img-element -- ürün görselleri farklı alan adlarından gelir
                  ? <img src={line.imageUrl} alt="" loading="lazy" className="h-full w-full object-contain" />
                  : <ImageOff size={18} className="text-slate-400" aria-label="Görsel yok" />}
              </span>
              <span className={`flex h-8 w-9 shrink-0 items-center justify-center text-lg font-extrabold tabular-nums ${line.quantity > 1 ? "rounded bg-[#0f172a] text-white" : ""}`}>{line.quantity}×</span>
              <span className="min-w-0">
                <span className="font-semibold">{line.productName ?? line.name}</span>
                <span className="block break-all text-xs tabular-nums text-slate-600">{line.barcode || line.stockCode}</span>
                <span className="mt-1 block font-bold text-[#c93400]">{line.reason || "Sebep bildirilmedi"}</span>
                {line.note && <span className="block break-words text-xs text-slate-700">Müşteri notu: {line.note}</span>}
                {new Set(item.lines.map(entry => entry.status)).size > 1 && <span className="block text-xs font-bold">{line.status}</span>}
              </span>
            </li>
          ))}
        </ul>
      </td>
      <td className={cell}>
        <p className="font-bold">{formatDay(item.requestedAt) || "Tarih bildirilmedi"}</p>
        <p className="text-xs font-semibold text-slate-600">{age(item.requestedAt, now)}</p>
      </td>
      <td className={cell}>
        <p className="font-bold">{item.cargoProvider || "Kargo bildirilmedi"}</p>
        {item.trackingNumber && (item.trackingUrl
          ? <a href={item.trackingUrl} target="_blank" rel="noopener noreferrer" className="break-all font-semibold tabular-nums text-[#0f172a] underline underline-offset-2">{item.trackingNumber}</a>
          : <p className="break-all tabular-nums text-slate-600">{item.trackingNumber}</p>)}
        {item.deliveredAt && <p className="mt-1 font-semibold text-emerald-800">Teslim edildi: {formatMoment(item.deliveredAt)}</p>}
      </td>
      <td className={cell}>
        <p className={`inline-block rounded px-2 py-1 font-bold ${STAGE_COLOR[item.stage]}`}>{item.lines.find(line => line.stage === item.stage)?.status ?? "Durum bildirilmedi"}</p>
        {action && Icon && (sent === action
          ? <p className="mt-2 font-bold text-emerald-800">{ACTIONS[action].sent}</p>
          : <button type="button" onClick={onAsk} aria-label={`${item.orderNumber}: ${ACTIONS[action].button}`}
              className="mt-2 flex h-11 items-center gap-2 whitespace-nowrap rounded-md bg-[#0f172a] px-4 text-sm font-bold text-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f172a]">
              <Icon size={16} aria-hidden /> {ACTIONS[action].button}
            </button>)}
      </td>
    </tr>
  );
}

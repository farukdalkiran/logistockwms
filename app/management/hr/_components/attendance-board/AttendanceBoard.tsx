"use client";

import { useDeferredValue, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  LogIn,
  RefreshCw,
  Search,
  SearchX,
  Sun,
  UsersRound,
  X,
} from "lucide-react";
import { gapCount } from "@/lib/attendance/monthly-gaps";
import type { BoardRow, BoardSnapshot } from "@/lib/attendance/board";
import { cn } from "@/lib/utils";
import {
  CheckInCell,
  CheckOutCell,
  DeviceChip,
  GapButton,
  HoursPill,
  LateBadge,
  LeaveBanner,
  PersonCell,
  useMinuteTick,
} from "./cells";
import GapDetailDialog from "./GapDetailDialog";
import { formatHours, formatTime, searchKey } from "./format";
import { useAttendanceBoard, type LiveStatus } from "./useAttendanceBoard";

type Filter = "all" | "inside" | "completed" | "leave" | "late" | "gaps";

const FILTERS: { key: Filter; label: string; icon: typeof UsersRound; stat: keyof BoardSnapshot["stats"]; tone: string }[] = [
  { key: "all", label: "Toplam kayıt", icon: UsersRound, stat: "total", tone: "text-slate-700" },
  { key: "inside", label: "İçeride", icon: LogIn, stat: "inside", tone: "text-emerald-600" },
  { key: "completed", label: "Çıkış yaptı", icon: CheckCircle2, stat: "completed", tone: "text-sky-600" },
  { key: "leave", label: "İzinli / tatil", icon: CalendarDays, stat: "leaves", tone: "text-indigo-600" },
  { key: "late", label: "Bugün geç", icon: AlertTriangle, stat: "lateToday", tone: "text-red-600" },
  { key: "gaps", label: "Eksik kaydı olan", icon: CircleAlert, stat: "gapPeople", tone: "text-amber-600" },
];

const matchesFilter = (row: BoardRow, filter: Filter) => {
  switch (filter) {
    case "inside": return row.state === "inside";
    case "completed": return row.state === "completed";
    case "leave": return row.state === "leave";
    case "late": return row.punctuality === "late";
    case "gaps": return !!row.gaps && gapCount(row.gaps) > 0;
    default: return true;
  }
};

const LIVE_LABEL: Record<LiveStatus, { text: string; dot: string }> = {
  connecting: { text: "Bağlanıyor", dot: "bg-amber-400" },
  live: { text: "Canlı", dot: "bg-emerald-500" },
  offline: { text: "Canlı bağlantı yok", dot: "bg-slate-400" },
};

export default function AttendanceBoard({
  initialSnapshot,
  branchFilter,
  canFetch,
}: {
  initialSnapshot: BoardSnapshot;
  branchFilter: string | null;
  canFetch: boolean;
}) {
  const { snapshot, liveStatus, isRefreshing, refresh } = useAttendanceBoard(initialSnapshot, branchFilter, canFetch);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [gapRow, setGapRow] = useState<BoardRow | null>(null);
  const now = useMinuteTick();

  const visibleRows = useMemo(() => {
    const needle = searchKey(deferredQuery.trim());
    return snapshot.rows.filter(row =>
      matchesFilter(row, filter) &&
      (!needle || searchKey(`${row.name} ${row.employeeId} ${row.positionTitle}`).includes(needle)),
    );
  }, [snapshot.rows, filter, deferredQuery]);

  const live = LIVE_LABEL[canFetch ? liveStatus : "offline"];

  return (
    <section aria-labelledby="attendance-board-title" className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,.04)]">
      {snapshot.holidayToday && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-[11px] font-semibold text-amber-900 sm:px-5">
          <span className="inline-flex items-center gap-1.5"><Sun size={14} /> Resmî tatil: <strong>{snapshot.holidayToday.title}</strong> · {snapshot.holidayToday.start_time.slice(0, 5)}–{snapshot.holidayToday.end_time.slice(0, 5)}</span>
          <span className="rounded-md bg-white px-2 py-0.5 font-bold ring-1 ring-amber-200">{snapshot.holidayToday.credited_hours} saat · gerçek girişler korunur</span>
        </div>
      )}

      {/* Başlık */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-4 sm:px-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 id="attendance-board-title" className="text-[16px] font-black tracking-tight text-slate-900">Günlük mesai hareketleri</h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-600 ring-1 ring-slate-200">
              <span className={cn("h-1.5 w-1.5 rounded-full", live.dot, liveStatus === "live" && "animate-pulse")} />
              {live.text}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Son güncelleme {formatTime(snapshot.generatedAt)} · giriş/çıkışlar birkaç saniye içinde yansır
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={!canFetch || isRefreshing}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] font-bold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw size={14} className={cn(isRefreshing && "animate-spin")} />
          {isRefreshing ? "Yenileniyor" : "Yenile"}
        </button>
      </header>

      {/* KPI = filtre */}
      <div role="group" aria-label="Mesai filtresi" className="grid grid-cols-2 gap-2 px-4 sm:grid-cols-3 sm:px-5 xl:grid-cols-6">
        {FILTERS.map(item => {
          const Icon = item.icon;
          const active = filter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(active && item.key !== "all" ? "all" : item.key)}
              className={cn(
                "group flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition",
                active ? "border-slate-900 bg-slate-900 text-white shadow-md" : "border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-white",
              )}
            >
              <Icon size={16} className={cn("shrink-0", active ? "text-white" : item.tone)} />
              <span className="min-w-0">
                <span className={cn("block text-[17px] font-black leading-none tabular-nums", active ? "text-white" : "text-slate-900")}>{snapshot.stats[item.stat]}</span>
                <span className={cn("mt-1 block truncate text-[10px] font-bold", active ? "text-slate-300" : "text-slate-500")}>{item.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Arama */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
        <label className="relative min-w-[220px] flex-1">
          <span className="sr-only">Personel ara</span>
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="İsim, personel ID veya görev ara"
            data-keep-focus
            className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-8 text-[12px] font-medium text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="Aramayı temizle" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700">
              <X size={14} />
            </button>
          )}
        </label>
        <div className="flex items-center gap-3 text-[10px] font-semibold text-slate-500">
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" />Zamanında</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-500" />+11–15 dk</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-red-500" />Geç</span>
        </div>
      </div>

      {snapshot.error && (
        <div role="alert" className="flex items-center justify-between gap-3 border-b border-red-200 bg-red-50 px-4 py-2 text-[11px] font-semibold text-red-700 sm:px-5">
          <span className="inline-flex items-center gap-2"><CircleAlert size={14} /> {snapshot.error}</span>
          <button type="button" onClick={refresh} className="font-extrabold underline underline-offset-2">Tekrar dene</button>
        </div>
      )}

      {!canFetch ? (
        <EmptyState title="Şube ataması gerekli" text="Mesai kayıtlarını görmek için hesabınıza şube atanmalıdır." />
      ) : visibleRows.length === 0 ? (
        snapshot.rows.length === 0
          ? <EmptyState title="Henüz mesai kaydı yok" text="Bugün için personel hareketi kaydedilmedi." />
          : <EmptyState title="Eşleşen kayıt yok" text="Filtreyi veya aramayı değiştirin." action={() => { setFilter("all"); setQuery(""); }} />
      ) : (
        <>
          {/* Masaüstü tablo */}
          <div className={cn("hidden overflow-x-auto md:block", isRefreshing && "opacity-80 transition-opacity")}>
            <table className="w-full min-w-[820px] border-separate border-spacing-0 text-left">
              <thead className="sticky top-0 z-10">
                <tr className="bg-slate-50 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  <Th className="w-[25%] pl-5 text-left">Personel</Th>
                  <Th>Giriş</Th>
                  <Th>Çıkış</Th>
                  <Th>Mola</Th>
                  <Th>Günlük</Th>
                  <Th title="Bu ay 08:15 (kişisel vardiya +15 dk) sonrası girişler">Geç (ay)</Th>
                  <Th className="bg-slate-100 text-slate-700">Aylık</Th>
                  <Th title="Geçmiş hafta içi eksik gün ve çıkışlar">Eksik</Th>
                  <Th className="pr-5">Cihaz</Th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map(row => (
                  <tr key={row.id} className="group transition-colors hover:bg-slate-50/80">
                    <Td className="pl-5 text-left"><PersonCell row={row} /></Td>
                    {row.state === "leave" ? (
                      <Td colSpan={5}><LeaveBanner row={row} /></Td>
                    ) : (
                      <>
                        <Td><CheckInCell row={row} /></Td>
                        <Td><CheckOutCell row={row} now={now} /></Td>
                        <Td><span className="text-[11px] font-bold tabular-nums text-amber-700">{formatHours(row.breakHours ?? 0)}</span></Td>
                        <Td><HoursPill value={row.workingHours} /></Td>
                        <Td><LateBadge count={row.monthlyLates} /></Td>
                      </>
                    )}
                    <Td className="bg-slate-50/70 group-hover:bg-slate-100/70"><HoursPill value={row.monthlyHours} strong /></Td>
                    <Td><GapButton row={row} onOpen={setGapRow} /></Td>
                    <Td className="pr-5"><DeviceChip device={row.device} /></Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobil kartlar */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {visibleRows.map(row => (
              <li key={row.id} className="space-y-2.5 px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <PersonCell row={row} />
                  <GapButton row={row} onOpen={setGapRow} />
                </div>
                {row.state === "leave" ? (
                  <LeaveBanner row={row} />
                ) : (
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center">
                    <MobileStat label="Giriş"><CheckInCell row={row} /></MobileStat>
                    <MobileStat label="Çıkış"><CheckOutCell row={row} now={now} /></MobileStat>
                    <MobileStat label="Günlük"><HoursPill value={row.workingHours} /></MobileStat>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-slate-500">
                  <span>Aylık <strong className="text-slate-900">{formatHours(row.monthlyHours)}</strong> · Geç <strong className="text-slate-900">{row.monthlyLates}</strong></span>
                  <DeviceChip device={row.device} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 text-[10px] font-semibold text-slate-500 sm:px-5">
        <span>
          <strong className="text-slate-900">{visibleRows.length}</strong> / {snapshot.rows.length} kayıt gösteriliyor
        </span>
        <span>Türkiye saati (UTC+3) · aylık saatler resmî tatil ve izin kredisini içerir</span>
      </footer>

      <GapDetailDialog row={gapRow} onClose={() => setGapRow(null)} />
    </section>
  );
}

function Th({ children, className, title }: { children: React.ReactNode; className?: string; title?: string }) {
  return <th title={title} className={cn("border-b border-slate-200 px-2 py-2.5 text-center font-extrabold", className)}>{children}</th>;
}

function Td({ children, className, colSpan }: { children: React.ReactNode; className?: string; colSpan?: number }) {
  return <td colSpan={colSpan} className={cn("border-b border-slate-100 px-2 py-2.5 text-center align-middle", className)}>{children}</td>;
}

function MobileStat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="mb-1 text-[9px] font-extrabold uppercase tracking-wider text-slate-400">{label}</div>
      <div className="flex justify-center">{children}</div>
    </div>
  );
}

function EmptyState({ title, text, action }: { title: string; text: string; action?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-5 py-20 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-slate-300 ring-1 ring-slate-200">
        <SearchX size={26} strokeWidth={1.6} />
      </span>
      <div>
        <p className="text-[13px] font-extrabold text-slate-800">{title}</p>
        <p className="mt-1 text-[11px] text-slate-500">{text}</p>
      </div>
      {action && (
        <button type="button" onClick={action} className="rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-700">Filtreleri temizle</button>
      )}
    </div>
  );
}

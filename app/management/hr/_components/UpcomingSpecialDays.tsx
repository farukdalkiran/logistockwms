"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { CalendarDays, PackageCheck, PartyPopper, Sparkles, Star } from "lucide-react";
import {
  getEmployeeFunTitle,
  getIstanbulToday,
  type EmployeeCelebration,
  type EmployeeFunTitle,
  type EmployeeHighlightStats,
} from "@/lib/hr/upcoming-events";
import { cn } from "@/lib/utils";

type OperationalStats = Partial<EmployeeHighlightStats>;
type KindFilter = "all" | EmployeeCelebration["kind"];

const KIND = {
  birthday: { emoji: "🎂", label: "Doğum günü", chip: "bg-pink-50 text-pink-700 ring-pink-200" },
  anniversary: { emoji: "🏆", label: "İş yıl dönümü", chip: "bg-amber-50 text-amber-800 ring-amber-200" },
} as const;
const MILESTONE_YEARS = new Set([1, 3, 5, 10, 15, 20, 25]);
const CONFETTI_COLORS = ["#F97316", "#AD46FF", "#EC4899", "#22C55E", "#0EA5E9", "#FACC15"];

/* ---------- yardımcılar ---------- */

const utcNoon = (date: string) => new Date(date + "T12:00:00Z");
const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("tr-TR", { ...options, timeZone: "UTC" });
const dayFmt = fmt({ day: "2-digit" });
const monthShortFmt = fmt({ month: "short" });
const monthLongFmt = fmt({ month: "long", year: "numeric" });
const fullFmt = fmt({ day: "numeric", month: "long", weekday: "long" });

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toLocaleUpperCase("tr-TR");
}

function countdownText(days: number) {
  if (days === 0) return "Bugün";
  if (days === 1) return "Yarın";
  return `${days} gün`;
}

function titleTone(category: EmployeeFunTitle["category"]) {
  switch (category) {
    case "special": return "bg-slate-900 text-white ring-slate-900";
    case "cargo": return "bg-orange-50 text-orange-800 ring-orange-200";
    case "inventory":
    case "count": return "bg-violet-50 text-violet-800 ring-violet-200";
    default: return "bg-slate-50 text-slate-700 ring-slate-200";
  }
}

function operationalHighlights(stats?: EmployeeHighlightStats): { icon: string; text: string }[] {
  if (!stats) return [];
  const n = (value: number) => new Intl.NumberFormat("tr-TR").format(value);
  const lines: { icon: string; text: string }[] = [];
  if (stats.cargoSessions > 0) lines.push({ icon: "📦", text: `${n(stats.cargoPackages)} paket · ${stats.cargoSessions} kargo oturumu` });
  if (stats.attendanceEntries > 0) lines.push({ icon: "⏱️", text: `${stats.attendanceEntries} mesai · ${stats.lateEntries} geç giriş` });
  const created = stats.transfersCreated ?? 0, completed = stats.transfersCompleted ?? 0, picker = stats.pickerTransfers ?? 0, transferLines = stats.transferLines ?? 0;
  if (created + completed + picker + transferLines > 0) {
    const parts = [created && `${created} oluşturma`, completed && `${completed} çıkış`, picker && `${picker} toplama`, transferLines && `${n(transferLines)} kalem`].filter(Boolean);
    lines.push({ icon: "🚚", text: `Transfer: ${parts.join(" · ")}` });
  }
  const sent = stats.sentUnits ?? 0, received = stats.receivedUnits ?? 0;
  if (sent + received > 0) lines.push({ icon: "🔁", text: `${n(sent)} gönderilen · ${n(received)} alınan adet` });
  const exports = stats.countExports ?? 0, manual = stats.manualScanCompleted ?? 0;
  if (exports + manual > 0) lines.push({ icon: "🧮", text: `Sayım: ${exports} Excel · ${manual} manuel tamamlama` });
  const putaway = stats.putawayEvents ?? 0, picking = stats.pickingEvents ?? 0;
  if (putaway + picking > 0) lines.push({ icon: "🏷️", text: `${n(putaway)} raflama · ${picking} ürün kaldırma` });
  const uploads = stats.boxUploads ?? 0, deletes = stats.boxDeletes ?? 0;
  if (uploads + deletes > 0) lines.push({ icon: "🗃️", text: `Koli: ${uploads} toplu ekleme · ${deletes} silme` });
  return lines;
}

// İstanbul takvim günü; dakikada bir kontrol edilir, gün değişince panel yeniden hesaplanır.
const todayStore = {
  subscribe(listener: () => void) {
    const id = window.setInterval(listener, 60_000);
    return () => window.clearInterval(id);
  },
  get: () => getIstanbulToday(),
  server: () => null,
};

/* ---------- konfeti ---------- */

type ConfettiPiece = { id: number; x: number; y: number; r: number; color: string; delay: number; round: boolean };

function useConfetti() {
  const [pieces, setPieces] = useState<ConfettiPiece[]>([]);
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  const burst = useCallback(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const seed = Date.now();
    setPieces(Array.from({ length: 48 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 48 + Math.random() * 0.4;
      const distance = 90 + Math.random() * 140;
      return {
        id: seed + i,
        x: Math.cos(angle) * distance,
        y: Math.sin(angle) * distance - 60,
        r: Math.random() * 720 - 360,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        delay: Math.random() * 120,
        round: i % 3 === 0,
      };
    }));
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setPieces([]), 1400);
  }, []);
  return { pieces, burst };
}

function Confetti({ pieces }: { pieces: ConfettiPiece[] }) {
  if (!pieces.length) return null;
  return (
    <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-20">
      {pieces.map(piece => (
        <span
          key={piece.id}
          className={cn("absolute block h-2.5 w-1.5 animate-[wms-confetti_1.2s_cubic-bezier(.2,.7,.3,1)_forwards]", piece.round && "h-2 w-2 rounded-full")}
          style={{
            background: piece.color,
            animationDelay: `${piece.delay}ms`,
            ["--x" as string]: `${piece.x}px`,
            ["--y" as string]: `${piece.y}px`,
            ["--r" as string]: `${piece.r}deg`,
          }}
        />
      ))}
    </div>
  );
}

/* ---------- parçalar ---------- */

function Avatar({ event, size }: { event: EmployeeCelebration; size: "lg" | "sm" }) {
  const box = size === "lg" ? "h-20 w-20 text-[22px] rounded-2xl" : "h-10 w-10 text-[12px] rounded-xl";
  return (
    <span className={cn("relative shrink-0", size === "lg" && "p-[3px] rounded-[20px] bg-gradient-to-br from-orange-400 via-pink-500 to-violet-500")}>
      {event.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- personel fotoğrafları harici depolamadan gelir
        <img src={event.photoUrl} alt="" className={cn(box, "object-cover", size === "lg" ? "border-2 border-[#0B1120]" : "ring-1 ring-slate-200")} />
      ) : (
        <span className={cn(box, "flex items-center justify-center font-black", size === "lg" ? "border-2 border-[#0B1120] bg-slate-800 text-white" : "bg-gradient-to-br from-orange-50 to-violet-50 text-slate-800 ring-1 ring-slate-200")}>
          {initials(event.fullName)}
        </span>
      )}
      <span className={cn("absolute flex items-center justify-center rounded-full bg-white shadow", size === "lg" ? "-bottom-1.5 -right-1.5 h-8 w-8 text-[17px]" : "-bottom-1 -right-1 h-5 w-5 text-[11px]")}>
        {KIND[event.kind].emoji}
      </span>
    </span>
  );
}

function CountdownRing({ days }: { days: number }) {
  // 30 günlük pencerede doluluk; bugün tam halka.
  const progress = Math.max(0.04, 1 - Math.min(days, 30) / 30);
  const radius = 34, circumference = 2 * Math.PI * radius;
  return (
    <div className="relative h-[88px] w-[88px] shrink-0">
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90">
        <defs>
          <linearGradient id="wms-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F97316" />
            <stop offset="60%" stopColor="#EC4899" />
            <stop offset="100%" stopColor="#AD46FF" />
          </linearGradient>
        </defs>
        <circle cx="40" cy="40" r={radius} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="6" />
        <circle
          cx="40" cy="40" r={radius} fill="none" stroke="url(#wms-ring)" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress)}
          className="transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
        {days === 0 ? (
          <span className="text-[24px] leading-none motion-safe:animate-bounce">🎉</span>
        ) : (
          <span className="text-[26px] font-black leading-none tabular-nums">{days}</span>
        )}
        <span className="mt-1 text-[9px] font-extrabold uppercase tracking-[.14em] text-white/70">{days === 0 ? "bugün" : days === 1 ? "yarın" : "gün kaldı"}</span>
      </div>
    </div>
  );
}

function Spotlight({ event, stats, badge }: { event: EmployeeCelebration; stats?: EmployeeHighlightStats; badge: EmployeeFunTitle | null }) {
  const { pieces, burst } = useConfetti();
  const highlights = operationalHighlights(stats).slice(0, 4);
  const isToday = event.daysUntil === 0;
  const milestone = event.kind === "anniversary" && event.years && MILESTONE_YEARS.has(event.years);
  const headline = event.kind === "birthday"
    ? isToday ? "İyi ki doğdun!" : "Doğum günü yaklaşıyor"
    : isToday ? `${event.years}. yılın kutlu olsun!` : `${event.years ?? ""}. yıl dönümü yaklaşıyor`;

  return (
    <article className="relative isolate flex min-w-0 flex-col overflow-hidden rounded-2xl bg-[#0B1120] p-5 text-white shadow-[0_24px_48px_-28px_rgba(11,17,32,.8)] sm:p-6">
      {/* atmosfer */}
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 -z-10 h-72 w-72 rounded-full bg-[#AD46FF]/35 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-16 -z-10 h-72 w-72 rounded-full bg-orange-500/30 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-[.07] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]" />
      {["left-[12%] top-[18%] bg-orange-400", "left-[78%] top-[12%] bg-pink-400", "left-[88%] top-[62%] bg-violet-400", "left-[30%] top-[86%] bg-sky-400", "left-[60%] top-[40%] bg-yellow-300"].map((pos, i) => (
        <span key={pos} aria-hidden className={cn("pointer-events-none absolute -z-10 h-1.5 w-1.5 rounded-full opacity-70 motion-safe:animate-[wms-float_6s_ease-in-out_infinite]", pos)} style={{ animationDelay: `${i * 0.9}s` }} />
      ))}
      <Confetti pieces={pieces} />

      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[.14em] text-white/90 ring-1 ring-white/15 backdrop-blur">
          <Sparkles size={12} className="text-yellow-300" /> {isToday ? "Bugünün yıldızı" : event.daysUntil <= 7 ? "Bu hafta" : "Sıradaki kutlama"}
        </span>
        {milestone && (
          <span className="inline-flex items-center gap-1 rounded-full bg-yellow-300 px-2.5 py-1 text-[10px] font-black text-[#0B1120]">
            <Star size={11} fill="currentColor" /> Kilometre taşı
          </span>
        )}
      </div>

      <div className="mt-5 flex items-center gap-4">
        <Avatar event={event} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-bold text-orange-300">{headline}</p>
          <h3 className="mt-1 break-words text-[24px] font-black leading-tight tracking-tight sm:text-[28px]">{event.fullName}</h3>
          <p className="mt-1 truncate text-[12px] font-semibold text-white/60">{event.positionTitle || "LogiStock ekip üyesi"}</p>
        </div>
        <div className="hidden sm:block"><CountdownRing days={event.daysUntil} /></div>
      </div>

      {badge && (
        <div className="mt-5 rounded-xl bg-white/[.06] p-3.5 ring-1 ring-white/10 backdrop-blur">
          <span className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-gradient-to-r from-orange-500 to-pink-500 px-2.5 py-1.5 text-[11px] font-black">
            <Sparkles size={12} className="shrink-0" /> <span className="break-words">{badge.title}</span>
          </span>
          <p className="mt-2 text-[12px] leading-5 text-white/75">{badge.detail}</p>
        </div>
      )}

      {highlights.length > 0 && (
        <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {highlights.map(line => (
            <li key={line.text} className="flex min-w-0 items-start gap-2 rounded-lg bg-white/[.04] px-3 py-2 text-[11px] font-semibold leading-5 text-white/85 ring-1 ring-white/10">
              <span aria-hidden>{line.icon}</span>
              <span className="min-w-0">{line.text}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5">
        <div className="flex items-center gap-3">
          <div className="sm:hidden"><CountdownRing days={event.daysUntil} /></div>
          <p className="text-[12px] font-semibold capitalize text-white/70">
            {fullFmt.format(utcNoon(event.date))}
            {event.kind === "anniversary" && event.years ? ` · ${event.years}. yıl` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={burst}
          className="group inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[12px] font-black text-[#0B1120] shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0"
        >
          <PartyPopper size={16} className="text-pink-500 transition group-hover:rotate-12" />
          {isToday ? "Kutla!" : "Şimdiden kutla"}
        </button>
      </div>
    </article>
  );
}

function UpcomingRow({ event, badge }: { event: EmployeeCelebration; badge: EmployeeFunTitle | null }) {
  const urgent = event.daysUntil <= 7;
  const milestone = event.kind === "anniversary" && event.years && MILESTONE_YEARS.has(event.years);
  const date = utcNoon(event.date);
  return (
    <li className="group flex min-w-0 items-center gap-3 rounded-xl px-2.5 py-2 transition hover:bg-slate-50">
      <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-white ring-1 ring-slate-200">
        <span className="text-[16px] font-black leading-none tabular-nums text-slate-900">{dayFmt.format(date)}</span>
        <span className="mt-0.5 text-[9px] font-extrabold uppercase tracking-wider text-slate-500">{monthShortFmt.format(date).replace(".", "")}</span>
      </div>
      <Avatar event={event} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-extrabold text-slate-900">{event.fullName}</p>
        <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
          <span className={cn("shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold ring-1", KIND[event.kind].chip)}>
            {event.kind === "anniversary" && event.years ? `${event.years}. yıl` : KIND[event.kind].label}
          </span>
          {milestone && <Star size={11} className="shrink-0 text-yellow-500" fill="currentColor" aria-label="Kilometre taşı" />}
          {badge && (
            <span title={badge.detail} className={cn("min-w-0 truncate rounded-md px-1.5 py-0.5 text-[10px] font-bold ring-1", titleTone(badge.category))}>
              {badge.title}
            </span>
          )}
        </div>
      </div>
      <span
        className={cn(
          "shrink-0 rounded-full px-2.5 py-1 text-[10px] font-black tabular-nums",
          event.daysUntil === 0
            ? "bg-gradient-to-r from-orange-500 to-pink-500 text-white"
            : urgent
              ? "bg-orange-50 text-orange-700 ring-1 ring-orange-200"
              : "bg-slate-100 text-slate-600",
        )}
      >
        {countdownText(event.daysUntil)}
      </span>
    </li>
  );
}

/* ---------- ana panel ---------- */

export default function UpcomingSpecialDays({
  events,
  birthdays,
  anniversaries,
  performance = {},
  hasError = false,
}: {
  events: EmployeeCelebration[];
  birthdays: number;
  anniversaries: number;
  performance?: Record<string, EmployeeHighlightStats>;
  hasError?: boolean;
}) {
  const today = useSyncExternalStore<string | null>(todayStore.subscribe, todayStore.get, todayStore.server);
  const [operationalStats, setOperationalStats] = useState<Record<string, OperationalStats>>({});
  const [filter, setFilter] = useState<KindFilter>("all");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/management/hr/highlights", { credentials: "same-origin" })
      .then(response => {
        if (!response.ok) throw new Error("Operasyon özeti alınamadı.");
        return response.json();
      })
      .then((result: { performance?: Record<string, OperationalStats> }) => {
        if (!cancelled && result.performance) setOperationalStats(result.performance);
      })
      .catch(error => console.error("[HR_SPECIAL_DAY_OPERATIONAL_STATS]", error));
    return () => { cancelled = true; };
  }, []);

  const combined = useMemo(() => {
    const result: Record<string, EmployeeHighlightStats> = {};
    for (const id of new Set([...Object.keys(performance), ...Object.keys(operationalStats)])) {
      const base: EmployeeHighlightStats = performance[id] ?? { cargoSessions: 0, cargoPackages: 0, attendanceEntries: 0, lateEntries: 0 };
      result[id] = { ...base, ...operationalStats[id] };
    }
    return result;
  }, [performance, operationalStats]);

  const currentEvents = useMemo(() => events
    .map(event => ({
      ...event,
      daysUntil: today ? Math.round((Date.parse(event.date + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 86_400_000) : event.daysUntil,
    }))
    .filter(event => event.daysUntil >= 0), [events, today]);

  const leaders = useMemo(() => {
    const top = (score: (s: EmployeeHighlightStats) => number) =>
      Object.entries(combined).filter(([, s]) => score(s) > 0).sort((a, b) => score(b[1]) - score(a[1]))[0]?.[0] ?? null;
    return { cargo: top(s => s.cargoPackages), putaway: top(s => s.putawayEvents ?? 0) };
  }, [combined]);

  const badgeFor = useCallback(
    (event: EmployeeCelebration) => getEmployeeFunTitle(event.positionTitle, combined[event.employeeId], leaders.cargo === event.employeeId, event.employeeId, leaders.putaway === event.employeeId),
    [combined, leaders],
  );

  const spotlight = currentEvents[0] ?? null;
  const rest = currentEvents.slice(1).filter(event => filter === "all" || event.kind === filter);
  const groups = useMemo(() => {
    const map = new Map<string, EmployeeCelebration[]>();
    for (const event of rest.slice(0, 14)) {
      const key = monthLongFmt.format(utcNoon(event.date));
      map.set(key, [...(map.get(key) ?? []), event]);
    }
    return [...map.entries()];
  }, [rest]);
  const thisWeek = currentEvents.filter(event => event.daysUntil <= 7).length;

  const filters: { key: KindFilter; label: string; count: number }[] = [
    { key: "all", label: "Tümü", count: birthdays + anniversaries },
    { key: "birthday", label: "🎂 Doğum günü", count: birthdays },
    { key: "anniversary", label: "🏆 Yıl dönümü", count: anniversaries },
  ];

  return (
    <section aria-labelledby="celebrations-title" className="min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[.14em] text-pink-600">
            <PartyPopper size={12} /> Ekip takvimi
          </p>
          <h2 id="celebrations-title" className="mt-1 text-[20px] font-black tracking-tight text-slate-900">Kutlama Panosu</h2>
          <p className="mt-0.5 text-[12px] text-slate-500">
            Önümüzdeki 90 gün · {thisWeek > 0 ? <strong className="font-bold text-orange-600">bu hafta {thisWeek} kutlama var 🎈</strong> : "bu hafta sakin"}
          </p>
        </div>
        <div role="group" aria-label="Kutlama türü" className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
          {filters.map(item => (
            <button
              key={item.key}
              type="button"
              aria-pressed={filter === item.key}
              onClick={() => setFilter(item.key)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-[11px] font-bold transition",
                filter === item.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800",
              )}
            >
              {item.label} <span className="tabular-nums text-slate-400">{item.count}</span>
            </button>
          ))}
        </div>
      </div>

      {hasError ? (
        <div className="mt-4 flex items-center gap-2 rounded-xl bg-amber-50 px-4 py-4 text-[12px] font-semibold text-amber-900 ring-1 ring-amber-200">
          <CalendarDays size={17} /> Personel takvimi şu an getirilemiyor.
        </div>
      ) : !spotlight ? (
        <div className="mt-4 flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-white px-4 py-10 text-center">
          <span className="text-[32px]">🌤️</span>
          <p className="text-[13px] font-bold text-slate-700">Önümüzdeki 90 gün için kayıtlı özel gün yok</p>
          <p className="text-[11px] text-slate-500">Personel kartlarına doğum günü ve işe giriş tarihi eklendikçe burada görünür.</p>
        </div>
      ) : (
        <div className="mt-4 grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,.85fr)]">
          <Spotlight event={spotlight} stats={combined[spotlight.employeeId]} badge={badgeFor(spotlight)} />

          <div className="flex min-w-0 flex-col rounded-2xl bg-white p-3 ring-1 ring-slate-200">
            <p className="px-2.5 pb-1 pt-1 text-[10px] font-extrabold uppercase tracking-[.14em] text-slate-400">Sıradakiler</p>
            {groups.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-1 px-4 py-8 text-center">
                <span className="text-[26px]">✨</span>
                <p className="text-[12px] font-semibold text-slate-500">
                  {filter === "all" ? "Şimdilik sıradaki tek kutlama bu." : "Bu türde başka kutlama yok."}
                </p>
              </div>
            ) : (
              <div className="relative">
                <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1 [scrollbar-width:thin]">
                  {groups.map(([month, items]) => (
                    <div key={month}>
                      <p className="sticky top-0 z-10 bg-white/95 px-2.5 py-1 text-[11px] font-black capitalize text-slate-700 backdrop-blur">{month}</p>
                      <ul>
                        {items.map(event => <UpcomingRow key={`${event.employeeId}-${event.kind}`} event={event} badge={badgeFor(event)} />)}
                      </ul>
                    </div>
                  ))}
                </div>
                {rest.length > 14 && (
                  <p className="pt-2 text-right text-[10px] font-semibold text-slate-400">+{rest.length - 14} kutlama daha</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-medium text-slate-500">
        <PackageCheck size={11} /> Unvanlar ve rozetler son 90 günün kargo, transfer, sayım, depo ve puantaj verilerinden hesaplanır.
      </p>
    </section>
  );
}

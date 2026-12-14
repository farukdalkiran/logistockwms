"use client";

import { useEffect, useMemo, useState } from "react";
import { Award, Cake, CalendarDays, Clock3, PackageCheck, Sparkles } from "lucide-react";
import {
  getEmployeeFunTitle,
  getIstanbulToday,
  type EmployeeCelebration,
  type EmployeeHighlightStats,
} from "@/lib/hr/upcoming-events";

function eventDate(date: string) {
  const parsed = new Date(`${date}T12:00:00Z`);
  return {
    day: new Intl.DateTimeFormat("tr-TR", { day: "2-digit", timeZone: "UTC" }).format(parsed),
    month: new Intl.DateTimeFormat("tr-TR", { month: "short", timeZone: "UTC" }).format(parsed).replace(".", "").toLocaleUpperCase("tr-TR"),
    full: new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", timeZone: "UTC" }).format(parsed),
  };
}

function dateTone(kind: EmployeeCelebration["kind"]) {
  return kind === "birthday"
    ? {
        card: "border-rose-200 bg-rose-50/75",
        accent: "text-rose-700",
        icon: "border-rose-200 bg-rose-100 text-rose-600",
        pill: "border-rose-200 bg-white text-rose-700",
        label: "Doğum günü",
      }
    : {
        card: "border-sky-200 bg-sky-50/80",
        accent: "text-sky-700",
        icon: "border-sky-200 bg-sky-100 text-sky-600",
        pill: "border-sky-200 bg-white text-sky-700",
        label: "İş yıl dönümü",
      };
}

function countdown(days: number) {
  if (days === 0) return "BUGÜN";
  if (days === 1) return "YARIN";
  return "GÜN KALDI";
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toLocaleUpperCase("tr-TR");
}

function FeaturedEvent({
  event,
  stats,
  isTopCargoContributor,
}: {
  event: EmployeeCelebration;
  stats?: EmployeeHighlightStats;
  isTopCargoContributor: boolean;
}) {
  const tone = dateTone(event.kind);
  const date = eventDate(event.date);
  const badge = getEmployeeFunTitle(event.positionTitle, stats, isTopCargoContributor);
  const Icon = event.kind === "birthday" ? Cake : Award;

  return (
    <article className={`relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border p-4 shadow-[0_8px_24px_-20px_rgba(15,23,42,.22)] sm:p-5 ${tone.card}`}>
      <div className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full border-[24px] border-white/45"/>
      <div className="pointer-events-none absolute -bottom-14 left-1/3 h-32 w-32 rounded-full bg-white/45 blur-2xl"/>
      <div className="relative flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[.1em] ${tone.pill}`}>
            <Icon size={11}/> {tone.label}
          </span>
          <p className={`mt-3 text-[9px] font-extrabold uppercase tracking-[.15em] ${tone.accent}`}>
            {event.daysUntil <= 7 ? "Son 7 günlük geri sayım" : "Sıradaki özel gün"}
          </p>
        </div>
        <div className={`relative flex h-[82px] w-[82px] shrink-0 flex-col items-center justify-center rounded-2xl border bg-white/85 shadow-sm ${tone.accent === "text-rose-700" ? "border-rose-200" : "border-sky-200"}`}>
          <span className="text-[34px] font-black leading-none tabular-nums tracking-tight">{date.day}</span>
          <span className="mt-1 text-[9px] font-extrabold tracking-[.14em]">{date.month}</span>
        </div>
      </div>

      <div className="relative mt-4 flex min-w-0 items-center gap-3">
        {event.photoUrl ? (
          <img src={event.photoUrl} alt={event.fullName} className="h-14 w-14 shrink-0 rounded-2xl border-2 border-white object-cover shadow-sm"/>
        ) : (
          <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-white text-[15px] font-black shadow-sm ${tone.icon}`}>
            {initials(event.fullName)}
          </div>
        )}
        <div className="min-w-0">
          <h3 className="break-words text-[19px] font-black leading-tight tracking-tight text-slate-900 sm:text-[22px]">{event.fullName}</h3>
          <p className="mt-1 truncate text-[10px] font-semibold text-slate-500">{event.positionTitle || "LogiStock ekip üyesi"}</p>
        </div>
      </div>

      <div className="relative mt-4 flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1.5 rounded-lg border border-white/90 bg-white/85 px-3 py-2 text-[11px] font-black shadow-sm ${badge.category === "attendance" ? "text-amber-800" : badge.category === "cargo" ? "text-emerald-800" : "text-slate-800"}`}>
          <Sparkles size={13}/> {badge.title}
        </span>
        <span className="text-[9px] font-medium text-slate-600">{badge.detail}</span>
      </div>

      {stats && (
        <div className="relative mt-2 flex flex-wrap gap-1.5">
          {badge.category !== "cargo" && stats.cargoSessions > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-white/90 bg-white/75 px-2 py-1.5 text-[9px] font-bold text-slate-600">
              <PackageCheck size={11} className="text-emerald-600"/>
              {new Intl.NumberFormat("tr-TR").format(stats.cargoPackages)} paket · {stats.cargoSessions} kargo oturumu
            </span>
          )}
          {badge.category !== "attendance" && stats.attendanceEntries > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-white/90 bg-white/75 px-2 py-1.5 text-[9px] font-bold text-slate-600">
              <Clock3 size={11} className="text-sky-600"/>
              {stats.attendanceEntries} mesai kaydı · {stats.lateEntries} geç giriş
            </span>
          )}
        </div>
      )}

      <div className="relative mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-white/80 pt-3">
        <div>
          <p className="text-[9px] font-semibold text-slate-500">{date.full}{event.kind === "anniversary" && event.years ? ` · ${event.years}. yıl` : ""}</p>
          <p className={`mt-1 text-[11px] font-black tracking-wide ${tone.accent}`}>
            {event.daysUntil === 0 ? "Kutlama bugün!" : event.daysUntil === 1 ? "Yarın kutluyoruz!" : `${event.daysUntil} gün sonra kutluyoruz`}
          </p>
        </div>
        <div className={`flex items-end gap-1.5 ${tone.accent}`}>
          <span className="text-[45px] font-black leading-[.85] tracking-[-.06em] tabular-nums">{event.daysUntil}</span>
          <span className="pb-0.5 text-[9px] font-extrabold leading-3 tracking-wider">{countdown(event.daysUntil)}</span>
        </div>
      </div>
    </article>
  );
}

function CompactEvent({ event }: { event: EmployeeCelebration }) {
  const tone = dateTone(event.kind);
  const date = eventDate(event.date);
  const Icon = event.kind === "birthday" ? Cake : Award;

  return (
    <article className={`flex min-w-0 items-center gap-3 rounded-xl border px-3 py-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm ${tone.card}`}>
      <div className={`flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg border bg-white/85 ${tone.icon}`}>
        <span className="text-[15px] font-black leading-none tabular-nums text-slate-800">{date.day}</span>
        <span className="mt-0.5 text-[7px] font-extrabold tracking-wider">{date.month}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <Icon size={11} className={tone.accent}/>
          <p className="truncate text-[10px] font-extrabold text-slate-800">{event.fullName}</p>
        </div>
        <p className="mt-0.5 truncate text-[8px] text-slate-500">
          {event.kind === "birthday" ? "Doğum günü" : `${event.years || ""}. iş yıl dönümü`} · {event.positionTitle || "Ekip üyesi"}
        </p>
      </div>
      <span className={`shrink-0 rounded-full border px-2 py-1 text-[8px] font-black tabular-nums ${tone.pill}`}>
        {event.daysUntil === 0 ? "BUGÜN" : event.daysUntil === 1 ? "YARIN" : `${event.daysUntil} gün`}
      </span>
    </article>
  );
}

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
  const [today, setToday] = useState<string | null>(null);

  useEffect(() => {
    const refreshDay = () => setToday(getIstanbulToday());
    refreshDay();
    const interval = window.setInterval(refreshDay, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const currentEvents = useMemo(() => events
    .map(event => ({
      ...event,
      daysUntil: today
        ? Math.round((Date.parse(`${event.date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000)
        : event.daysUntil,
    }))
    .filter(event => event.daysUntil >= 0), [events, today]);

  const featured = currentEvents.find(event => event.daysUntil <= 7) ?? null;
  const topCargoContributor = Object.entries(performance)
    .filter(([, stats]) => stats.cargoPackages > 0)
    .sort((a, b) => b[1].cargoPackages - a[1].cargoPackages)[0]?.[0] ?? null;
  const secondaryEvents = currentEvents.filter(event => event.employeeId !== featured?.employeeId || event.kind !== featured?.kind);
  const visibleEvents = secondaryEvents.slice(0, featured ? 4 : 6);

  return (
    <section aria-label="Yaklaşan özel günler" className="relative min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[9px] font-extrabold uppercase tracking-[.14em] text-slate-500">
            <Sparkles size={12} className="text-amber-500"/> Ekip takvimi
          </div>
          <h2 className="mt-1 text-[16px] font-extrabold tracking-tight text-slate-900">Yaklaşan Özel Günler</h2>
          <p className="mt-0.5 text-[9px] text-slate-500">Doğum günleri ve ekip yıl dönümleri · Önümüzdeki 90 gün</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-[9px] font-bold text-rose-700">
            <Cake size={12}/><strong className="text-[12px] tabular-nums">{birthdays}</strong> Doğum günü
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-2 text-[9px] font-bold text-sky-700">
            <Award size={12}/><strong className="text-[12px] tabular-nums">{anniversaries}</strong> Yıl dönümü
          </span>
        </div>
      </div>

      {hasError ? (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-4 text-[10px] text-amber-800">
          <CalendarDays size={17}/> Personel takvimi şu an getirilemiyor.
        </div>
      ) : currentEvents.length === 0 ? (
        <div className="mt-3 flex items-center gap-3 rounded-xl border border-dashed border-slate-200 bg-white px-4 py-6 text-[10px] text-slate-500">
          <CalendarDays size={18}/> Önümüzdeki 90 gün için kayıtlı özel gün bulunmuyor.
        </div>
      ) : (
        <div className={`mt-3 grid min-w-0 gap-3 ${featured ? "lg:grid-cols-[minmax(0,1.12fr)_minmax(270px,.88fr)]" : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"}`}>
          {featured && (
            <FeaturedEvent
              event={featured}
              stats={performance[featured.employeeId]}
              isTopCargoContributor={topCargoContributor === featured.employeeId}
            />
          )}
          <div className={`grid content-start gap-2 ${featured ? "sm:grid-cols-2 lg:grid-cols-1" : "sm:col-span-2 xl:col-span-3 sm:grid-cols-2 xl:grid-cols-3"}`}>
            {visibleEvents.map(event => <CompactEvent key={`${event.employeeId}-${event.kind}`} event={event}/>)}
            {!visibleEvents.length && featured && (
              <div className="flex min-h-24 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white/70 px-4 text-center text-[10px] text-slate-400">
                Bu haftanın tek kutlaması. Diğer özel günler yaklaştıkça burada belirecek.
              </div>
            )}
            {currentEvents.length > visibleEvents.length + (featured ? 1 : 0) && (
              <p className="pt-1 text-right text-[8px] font-semibold text-slate-400">
                +{currentEvents.length - visibleEvents.length - (featured ? 1 : 0)} diğer özel gün
              </p>
            )}
          </div>
        </div>
      )}
      <div className="mt-3 flex items-center gap-1.5 text-[8px] font-medium text-slate-400">
        <PackageCheck size={11}/> Kargo ve puantaj rozetleri son 90 günlük kayıtlardan hesaplanır.
        <span className="ml-auto inline-flex items-center gap-1"><Clock3 size={10}/> Geri sayım günlük güncellenir</span>
      </div>
    </section>
  );
}

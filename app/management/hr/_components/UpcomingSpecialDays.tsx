"use client";

import { useMemo, useState } from "react";
import { Award, Cake, CalendarDays, ChevronRight, Sparkles } from "lucide-react";
import type { EmployeeCelebration } from "@/lib/hr/upcoming-events";

type EventFilter = "all" | "birthday" | "anniversary";

const CARD_TONES = [
  { shell: "border-rose-200 bg-gradient-to-br from-rose-50 via-white to-pink-50", icon: "border-rose-200 bg-rose-100 text-rose-600", date: "text-rose-700", tag: "border-rose-200 bg-white/80 text-rose-700", glow: "group-hover:shadow-rose-100" },
  { shell: "border-sky-200 bg-gradient-to-br from-sky-50 via-white to-cyan-50", icon: "border-sky-200 bg-sky-100 text-sky-600", date: "text-sky-700", tag: "border-sky-200 bg-white/80 text-sky-700", glow: "group-hover:shadow-sky-100" },
  { shell: "border-amber-200 bg-gradient-to-br from-amber-50 via-white to-yellow-50", icon: "border-amber-200 bg-amber-100 text-amber-600", date: "text-amber-700", tag: "border-amber-200 bg-white/80 text-amber-700", glow: "group-hover:shadow-amber-100" },
  { shell: "border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-teal-50", icon: "border-emerald-200 bg-emerald-100 text-emerald-600", date: "text-emerald-700", tag: "border-emerald-200 bg-white/80 text-emerald-700", glow: "group-hover:shadow-emerald-100" },
  { shell: "border-violet-200 bg-gradient-to-br from-violet-50 via-white to-fuchsia-50", icon: "border-violet-200 bg-violet-100 text-violet-600", date: "text-violet-700", tag: "border-violet-200 bg-white/80 text-violet-700", glow: "group-hover:shadow-violet-100" },
  { shell: "border-orange-200 bg-gradient-to-br from-orange-50 via-white to-amber-50", icon: "border-orange-200 bg-orange-100 text-orange-600", date: "text-orange-700", tag: "border-orange-200 bg-white/80 text-orange-700", glow: "group-hover:shadow-orange-100" },
];

function eventDate(date: string) {
  const parsed = new Date(`${date}T12:00:00Z`);
  return {
    day: new Intl.DateTimeFormat("tr-TR", { day: "2-digit", timeZone: "UTC" }).format(parsed),
    month: new Intl.DateTimeFormat("tr-TR", { month: "short", timeZone: "UTC" }).format(parsed).replace(".", "").toLocaleUpperCase("tr-TR"),
    full: new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", timeZone: "UTC" }).format(parsed),
  };
}

function countdown(days: number) {
  if (days === 0) return "BUGÜN";
  if (days === 1) return "YARIN";
  return `${days} GÜN KALDI`;
}

export default function UpcomingSpecialDays({
  events,
  birthdays,
  anniversaries,
  hasError = false,
}: {
  events: EmployeeCelebration[];
  birthdays: number;
  anniversaries: number;
  hasError?: boolean;
}) {
  const [filter, setFilter] = useState<EventFilter>("all");
  const filtered = useMemo(
    () => events.filter(event => filter === "all" || event.kind === filter),
    [events, filter],
  );
  const visibleEvents = filtered.slice(0, 6);
  const filters: { id: EventFilter; label: string; count: number }[] = [
    { id: "all", label: "Tümü", count: events.length },
    { id: "birthday", label: "Doğum günü", count: birthdays },
    { id: "anniversary", label: "İş yıl dönümü", count: anniversaries },
  ];

  return (
    <section aria-label="Yaklaşan özel günler" className="relative min-w-0">
      <div className="pointer-events-none absolute -right-5 top-0 h-28 w-28 rounded-full bg-amber-100/60 blur-2xl motion-safe:animate-pulse" />
      <div className="pointer-events-none absolute bottom-0 left-1/3 h-24 w-24 rounded-full bg-sky-100/70 blur-2xl motion-safe:animate-pulse [animation-delay:1.1s]" />
      <div className="relative">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[.12em] text-amber-800">
              <Sparkles size={11}/> Ekip takvimi
            </div>
            <h2 className="mt-1.5 text-[15px] font-extrabold tracking-tight text-slate-900">Yaklaşan Özel Günler</h2>
            <p className="mt-0.5 text-[10px] text-slate-500">Önümüzdeki 90 günde kutlayacağımız güzel anlar</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[9px] font-bold text-rose-700">
              <Cake size={12}/><strong className="text-[12px] tabular-nums">{birthdays}</strong> Doğum günü
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-[9px] font-bold text-sky-700">
              <Award size={12}/><strong className="text-[12px] tabular-nums">{anniversaries}</strong> Yıl dönümü
            </span>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {filters.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              aria-pressed={filter === item.id}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[9px] font-bold transition-all duration-200 ${filter === item.id ? "border-slate-700 bg-slate-800 text-white shadow-sm" : "border-slate-200 bg-white/80 text-slate-600 hover:-translate-y-0.5 hover:border-slate-300 hover:bg-white"}`}
            >
              {item.label}
              <span className={`rounded-full px-1.5 py-0.5 text-[8px] tabular-nums ${filter === item.id ? "bg-white/15 text-white" : "bg-slate-100 text-slate-500"}`}>{item.count}</span>
            </button>
          ))}
          <span className="ml-auto text-[8px] font-semibold uppercase tracking-wider text-slate-400">Tarihe göre sıralı</span>
        </div>

        {hasError ? (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-4 text-[10px] text-amber-800">
            <CalendarDays size={17}/> Personel takvimi şu an getirilemiyor.
          </div>
        ) : visibleEvents.length === 0 ? (
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-dashed border-slate-200 bg-white/75 px-4 py-6 text-[10px] text-slate-500">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500"><CalendarDays size={17}/></div>
            {events.length ? "Bu kategoride yaklaşan özel gün bulunmuyor." : "Önümüzdeki 90 gün için kayıtlı özel gün bulunmuyor."}
          </div>
        ) : (
          <>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {visibleEvents.map((event, index) => {
                const date = eventDate(event.date);
                const birthday = event.kind === "birthday";
                const Icon = birthday ? Cake : Award;
                const tone = CARD_TONES[(index + (birthday ? 0 : 1)) % CARD_TONES.length];
                const featured = index === 0;
                return (
                  <article
                    key={`${event.employeeId}-${event.kind}`}
                    className={`group relative flex min-w-0 items-center gap-2.5 overflow-hidden rounded-xl border p-2.5 shadow-[0_2px_8px_rgba(15,23,42,.035)] transition-all duration-200 hover:-translate-y-1 hover:shadow-lg motion-reduce:transform-none ${tone.shell} ${tone.glow}`}
                    style={{ animationDelay: `${index * 45}ms` }}
                  >
                    <div className="pointer-events-none absolute -right-5 -top-6 h-16 w-16 rounded-full bg-white/65 transition-transform duration-300 group-hover:scale-150"/>
                    <div className={`relative flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border shadow-sm ${tone.icon}`}>
                      <span className="text-[16px] font-black leading-none tabular-nums">{date.day}</span>
                      <span className="mt-1 text-[7px] font-extrabold tracking-wider">{date.month}</span>
                    </div>
                    <div className="relative min-w-0 flex-1">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <Icon size={12} className={tone.date}/>
                        <span title={event.fullName} className="truncate text-[10px] font-extrabold text-slate-800">{event.fullName}</span>
                      </div>
                      <div className="mt-1 truncate text-[8px] font-medium text-slate-500">
                        {birthday ? "Doğum günü" : `${event.years}. iş yıl dönümü`} · {date.full}
                      </div>
                    </div>
                    <div className="relative flex shrink-0 flex-col items-end gap-1">
                      <span className={`rounded-full border px-1.5 py-1 text-[7px] font-black tracking-wide ${tone.tag}`}>{countdown(event.daysUntil)}</span>
                      {featured && <span className="text-[7px] font-extrabold uppercase tracking-wider text-slate-400">İlk sırada</span>}
                    </div>
                    <ChevronRight size={12} className="relative shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5"/>
                  </article>
                );
              })}
            </div>
            {filtered.length > visibleEvents.length && (
              <p className="mt-2 text-right text-[8px] font-semibold text-slate-400">
                +{filtered.length - visibleEvents.length} diğer özel gün · Filtreleri kullanarak görüntüleyin
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}

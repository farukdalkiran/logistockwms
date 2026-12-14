"use client";

import { useMemo, useState } from "react";
import { Award, Cake, CalendarDays, ChevronRight, Sparkles } from "lucide-react";
import type { EmployeeCelebration } from "@/lib/hr/upcoming-events";

type EventFilter = "all" | "birthday" | "anniversary";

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
  const nextEvent = filtered[0] ?? null;
  const additionalEvents = filtered.slice(1, 5);
  const filters: { id: EventFilter; label: string; count: number }[] = [
    { id: "all", label: "Tümü", count: events.length },
    { id: "birthday", label: "Doğum günü", count: birthdays },
    { id: "anniversary", label: "İş yıl dönümü", count: anniversaries },
  ];

  return (
    <section
      aria-label="Yaklaşan doğum günleri ve iş yıl dönümleri"
      className="relative isolate h-full overflow-hidden rounded-xl border border-[#27334b] bg-[#0B1120] text-white shadow-[0_12px_30px_-20px_rgba(11,17,32,.7)]"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(173,70,255,.22),transparent_48%),radial-gradient(ellipse_at_bottom_left,rgba(220,53,69,.13),transparent_46%)]" />
      <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-violet-500/15 blur-3xl motion-safe:animate-pulse" />
      <div className="pointer-events-none absolute -bottom-20 left-1/3 h-44 w-44 rounded-full bg-rose-500/10 blur-3xl motion-safe:animate-pulse [animation-delay:1.2s]" />

      <div className="relative flex h-full flex-col p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-violet-300/20 bg-violet-300/10 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[.15em] text-violet-200">
              <Sparkles size={12} /> Personel takvimi
            </div>
            <h2 className="mt-2 text-[18px] font-extrabold tracking-tight text-white sm:text-[20px]">
              Yaklaşan Özel Günler
            </h2>
            <p className="mt-1 text-[10px] leading-4 text-slate-400">
              Önümüzdeki 90 gün · Ekipte kutlanacak güzel anlar
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div className="rounded-lg border border-white/10 bg-white/[.06] px-2.5 py-2 text-center backdrop-blur">
              <div className="flex items-center justify-center gap-1 text-rose-200"><Cake size={13}/><span className="text-[14px] font-black tabular-nums">{birthdays}</span></div>
              <div className="mt-0.5 text-[8px] font-bold uppercase tracking-wider text-slate-400">Doğum günü</div>
            </div>
            <div className="rounded-lg border border-white/10 bg-white/[.06] px-2.5 py-2 text-center backdrop-blur">
              <div className="flex items-center justify-center gap-1 text-amber-200"><Award size={13}/><span className="text-[14px] font-black tabular-nums">{anniversaries}</span></div>
              <div className="mt-0.5 text-[8px] font-bold uppercase tracking-wider text-slate-400">Yıl dönümü</div>
            </div>
          </div>
        </div>

        {hasError ? (
          <div className="mt-5 flex flex-1 items-center gap-3 rounded-lg border border-amber-300/20 bg-amber-300/10 px-3.5 py-4 text-[11px] text-amber-100">
            <CalendarDays size={18} className="shrink-0"/>
            Personel takvimi şu an getirilemiyor. Mesai terminali kullanılabilir.
          </div>
        ) : events.length === 0 ? (
          <div className="mt-5 flex flex-1 items-center gap-3 rounded-lg border border-dashed border-white/15 bg-white/[.04] px-3.5 py-5 text-[11px] text-slate-300">
            <CalendarDays size={20} className="shrink-0 text-violet-200"/>
            Önümüzdeki 90 gün için kayıtlı özel gün bulunmuyor.
          </div>
        ) : (
          <>
            {nextEvent && (
              <div className="mt-4 flex items-center gap-3 rounded-lg border border-violet-300/20 bg-gradient-to-r from-violet-400/15 to-white/[.04] p-3">
                <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg border border-white/10 bg-[#111b30] shadow-inner">
                  <span className="text-[17px] font-black leading-none text-white">{eventDate(nextEvent.date).day}</span>
                  <span className="mt-1 text-[8px] font-extrabold tracking-wider text-violet-200">{eventDate(nextEvent.date).month}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="mb-0.5 flex items-center gap-1 text-[8px] font-extrabold uppercase tracking-[.14em] text-violet-200">
                    <Sparkles size={10}/> Sıradaki özel gün
                  </div>
                  <div className="truncate text-[12px] font-extrabold text-white">{nextEvent.fullName}</div>
                  <div className="mt-0.5 text-[9px] text-slate-400">
                    {nextEvent.kind === "birthday" ? "Doğum günü" : `${nextEvent.years}. iş yıl dönümü`} · {eventDate(nextEvent.date).full}
                  </div>
                </div>
                <span className={`shrink-0 rounded-full border px-2 py-1 text-[8px] font-black tracking-wide ${nextEvent.daysUntil <= 7 ? "border-rose-300/25 bg-rose-300/10 text-rose-100" : "border-violet-200/20 bg-violet-200/10 text-violet-100"}`}>
                  {countdown(nextEvent.daysUntil)}
                </span>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              {filters.map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  aria-pressed={filter === item.id}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[9px] font-bold transition-all duration-200 ${filter === item.id ? "border-violet-300/40 bg-violet-300/15 text-white shadow-[0_0_18px_rgba(173,70,255,.12)]" : "border-white/10 bg-white/[.03] text-slate-400 hover:border-white/20 hover:bg-white/[.07] hover:text-white"}`}
                >
                  {item.label}
                  <span className="rounded-full bg-black/20 px-1.5 py-0.5 text-[8px] tabular-nums">{item.count}</span>
                </button>
              ))}
              <span className="ml-auto text-[8px] font-semibold uppercase tracking-wider text-slate-500">En yakın tarihe göre</span>
            </div>

            {filtered.length === 0 ? (
              <div className="mt-3 rounded-lg border border-dashed border-white/10 px-3 py-5 text-center text-[10px] text-slate-400">
                Bu kategoride yaklaşan kayıt yok.
              </div>
            ) : additionalEvents.length === 0 ? (
              <p className="mt-2 rounded-lg border border-white/[.08] bg-white/[.035] px-3 py-3 text-[9px] text-slate-400">
                Sıradaki özel gün yukarıda listeleniyor.
              </p>
            ) : (
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {additionalEvents.map((event, index) => {
                  const date = eventDate(event.date);
                  const isBirthday = event.kind === "birthday";
                  const Icon = isBirthday ? Cake : Award;
                  return (
                    <div
                      key={`${event.employeeId}-${event.kind}`}
                      className="group flex min-w-0 items-center gap-2.5 rounded-lg border border-white/[.09] bg-white/[.045] px-2.5 py-2 transition-all duration-200 hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[.08]"
                      style={{ transitionDelay: `${index * 25}ms` }}
                    >
                      <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${isBirthday ? "border-rose-300/15 bg-rose-300/10 text-rose-200" : "border-amber-200/15 bg-amber-200/10 text-amber-200"}`}>
                        <Icon size={15}/>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div title={event.fullName} className="truncate text-[10px] font-bold text-slate-100">{event.fullName}</div>
                        <div className="mt-0.5 truncate text-[8px] text-slate-400">
                          {date.full} · {isBirthday ? "Doğum günü" : `${event.years}. yıl`}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className={`text-[8px] font-black tabular-nums ${event.daysUntil <= 7 ? "text-rose-200" : "text-violet-200"}`}>{countdown(event.daysUntil)}</div>
                        <ChevronRight size={12} className="ml-auto mt-1 text-slate-500 transition-transform group-hover:translate-x-0.5"/>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {filtered.length > 5 && (
              <p className="mt-2 text-right text-[8px] font-semibold text-slate-500">
                +{filtered.length - 5} diğer özel gün
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}

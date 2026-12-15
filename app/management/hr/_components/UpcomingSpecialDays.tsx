"use client";

import { useEffect, useMemo, useState } from "react";
import { Award, Cake, CalendarDays, Clock3, PackageCheck, Sparkles } from "lucide-react";
import {
  getEmployeeFunTitle,
  getIstanbulToday,
  type EmployeeCelebration,
  type EmployeeHighlightStats,
} from "@/lib/hr/upcoming-events";

type OperationalStats = Partial<EmployeeHighlightStats>;

function eventDate(date: string) {
  const parsed = new Date(date + "T12:00:00Z");
  return {
    day: new Intl.DateTimeFormat("tr-TR", { day: "2-digit", timeZone: "UTC" }).format(parsed),
    month: new Intl.DateTimeFormat("tr-TR", { month: "short", timeZone: "UTC" }).format(parsed).replace(".", "").toLocaleUpperCase("tr-TR"),
    full: new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", timeZone: "UTC" }).format(parsed),
  };
}

function dateTone(kind: EmployeeCelebration["kind"]) {
  return {
    card: "border-slate-200 bg-white",
    accent: "text-orange-700",
    icon: "border-orange-200 bg-orange-50 text-orange-700",
    pill: "border-orange-200 bg-orange-50 text-orange-800",
    label: kind === "birthday" ? "Doğum günü" : "İş yıl dönümü",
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

function titleTone(category: string) {
  switch (category) {
    case "special": return "border-slate-800 bg-[#0B1120] text-white";
    case "cargo": return "border-orange-200 bg-orange-50 text-orange-800";
    case "inventory":
    case "count": return "border-violet-200 bg-violet-50 text-violet-800";
    case "attendance": return "border-slate-200 bg-slate-100 text-slate-700";
    default: return "border-slate-200 bg-slate-50 text-slate-700";
  }
}

function operationalHighlights(stats?: EmployeeHighlightStats): string[] {
  if (!stats) return [];
  const lines: string[] = [];
  const number = (value: number) => new Intl.NumberFormat("tr-TR").format(value);
  const transfersCreated = stats.transfersCreated ?? 0;
  const transfersCompleted = stats.transfersCompleted ?? 0;
  const pickerTransfers = stats.pickerTransfers ?? 0;
  const transferLines = stats.transferLines ?? 0;
  const sentUnits = stats.sentUnits ?? 0;
  const receivedUnits = stats.receivedUnits ?? 0;
  const manualScanCompleted = stats.manualScanCompleted ?? 0;
  const countExports = stats.countExports ?? 0;
  const putawayEvents = stats.putawayEvents ?? 0;
  const pickingEvents = stats.pickingEvents ?? 0;
  const boxUploads = stats.boxUploads ?? 0;
  const boxDeletes = stats.boxDeletes ?? 0;

  if (stats.cargoSessions > 0) {
    lines.push(number(stats.cargoPackages) + " paket · " + stats.cargoSessions + " kargo oturumu");
  }
  if (stats.attendanceEntries > 0) {
    lines.push(stats.attendanceEntries + " mesai kaydı · " + stats.lateEntries + " geç giriş");
  }
  if (transfersCreated + transfersCompleted + pickerTransfers + transferLines > 0) {
    const transferParts = [];
    if (transfersCreated) transferParts.push(transfersCreated + " oluşturma");
    if (transfersCompleted) transferParts.push(transfersCompleted + " çıkış");
    if (pickerTransfers) transferParts.push(pickerTransfers + " toplama");
    if (transferLines) transferParts.push(number(transferLines) + " kalem");
    lines.push("Transfer: " + transferParts.join(" · "));
    if (sentUnits + receivedUnits > 0) {
      lines.push("Transfer adetleri: " + number(sentUnits) + " gönderilen · " + number(receivedUnits) + " alınan");
    }
  }
  if (countExports + manualScanCompleted > 0) {
    lines.push("Sayım: " + countExports + " Excel çıktısı · " + manualScanCompleted + " manuel tamamlama");
  }
  if (putawayEvents + pickingEvents > 0) {
    lines.push("Depo: " + number(putawayEvents) + " raflama · " + pickingEvents + " ürün kaldırma");
  }
  if (boxUploads + boxDeletes > 0) {
    lines.push("Koli: " + boxUploads + " toplu ekleme · " + boxDeletes + " silme");
  }
  return lines;
}

function FeaturedEvent({
  event,
  stats,
  isTopCargoContributor,
  isTopPutawayContributor,
}: {
  event: EmployeeCelebration;
  stats?: EmployeeHighlightStats;
  isTopCargoContributor: boolean;
  isTopPutawayContributor: boolean;
}) {
  const tone = dateTone(event.kind);
  const date = eventDate(event.date);
  const badge = getEmployeeFunTitle(
    event.positionTitle,
    stats,
    isTopCargoContributor,
    event.employeeId,
    isTopPutawayContributor,
  );
  const Icon = event.kind === "birthday" ? Cake : Award;
  const highlights = operationalHighlights(stats);

  return (
    <article className="group relative isolate flex min-w-0 flex-col overflow-hidden rounded-xl border-2 border-slate-400 bg-white shadow-[0_12px_30px_-24px_rgba(15,23,42,.42)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-500 hover:shadow-[0_18px_36px_-24px_rgba(15,23,42,.48)]">
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0B1120] via-[#AD46FF] to-[#F97316]" />
      <div className="pointer-events-none absolute -right-16 -top-20 h-44 w-44 rounded-full bg-orange-100/70 blur-3xl" />

      <div className="relative flex h-full flex-col gap-4 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className={"inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-extrabold uppercase tracking-[.08em] " + tone.pill}>
              <Icon size={12}/> {tone.label}
            </span>
            <p className="mt-3 text-[11px] font-extrabold uppercase tracking-[.12em] text-slate-600">
              {event.daysUntil <= 7 ? "Yaklaşan kutlama" : "Sıradaki özel gün"}
            </p>
          </div>

          <div className="flex h-[76px] w-[76px] shrink-0 flex-col items-center justify-center rounded-xl border border-orange-200 bg-gradient-to-br from-orange-50 to-white shadow-sm">
            <span className="text-[34px] font-black leading-none tracking-tight text-[#0B1120] tabular-nums">{date.day}</span>
            <span className="mt-1.5 text-[11px] font-extrabold tracking-[.12em] text-orange-800">{date.month}</span>
          </div>
        </div>

        <div className="flex min-w-0 items-center gap-3">
          {event.photoUrl ? (
            <img
              src={event.photoUrl}
              alt={event.fullName}
              className="h-14 w-14 shrink-0 rounded-xl border-2 border-slate-300 object-cover shadow-sm"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border-2 border-orange-300 bg-gradient-to-br from-orange-50 to-violet-50 text-[14px] font-black text-[#0B1120]">
              {initials(event.fullName)}
            </div>
          )}
          <div className="min-w-0">
            <h3 className="break-words text-[21px] font-extrabold leading-tight tracking-tight text-[#0B1120] sm:text-[23px]">
              {event.fullName}
            </h3>
            <p className="mt-1.5 truncate text-[12px] font-semibold text-slate-600">
              {event.positionTitle || "LogiStock ekip üyesi"}
            </p>
          </div>
        </div>

        {badge && (
          <div className="rounded-xl border-2 border-slate-300 bg-slate-50 p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className={"inline-flex max-w-full items-center gap-1.5 rounded-lg border px-3 py-2 text-[12px] font-extrabold " + titleTone(badge.category)}>
                <Sparkles size={12} className="shrink-0"/>
                <span className="break-words">{badge.title}</span>
              </span>
            </div>
            <p className="mt-2.5 text-[12px] leading-5 text-slate-700">{badge.detail}</p>
          </div>
        )}

        {highlights.length > 0 && (
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {highlights.slice(0, 4).map((line, index) => (
              <div key={index} className="flex min-w-0 items-start gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-[11px] font-semibold leading-[1.4rem] text-slate-800">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500"/>
                <span className="min-w-0">{line}</span>
              </div>
            ))}
          </div>
        )}

        <div className="mt-auto flex flex-wrap items-end justify-between gap-3 border-t-2 border-slate-300 pt-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-600">
              {date.full}{event.kind === "anniversary" && event.years ? " · " + event.years + ". yıl" : ""}
            </p>
            <p className="mt-1.5 text-[13px] font-extrabold text-orange-800">
              {event.daysUntil === 0 ? "Kutlama bugün!" : event.daysUntil === 1 ? "Yarın kutluyoruz!" : event.daysUntil + " gün sonra"}
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-orange-800">
            <span className="text-[29px] font-black leading-none tracking-tight tabular-nums">{event.daysUntil}</span>
            <span className="text-[10px] font-extrabold leading-4 tracking-[.08em]">{countdown(event.daysUntil)}</span>
          </div>
        </div>
      </div>
    </article>
  );
}

function CompactEvent({
  event,
  stats,
  isTopCargoContributor,
  isTopPutawayContributor,
}: {
  event: EmployeeCelebration;
  stats?: EmployeeHighlightStats;
  isTopCargoContributor: boolean;
  isTopPutawayContributor: boolean;
}) {
  const tone = dateTone(event.kind);
  const date = eventDate(event.date);
  const badge = getEmployeeFunTitle(
    event.positionTitle,
    stats,
    isTopCargoContributor,
    event.employeeId,
    isTopPutawayContributor,
  );
  const Icon = event.kind === "birthday" ? Cake : Award;

  return (
    <article className="group flex min-w-0 items-center gap-3 rounded-xl border-2 border-slate-300 bg-white p-3 shadow-[0_4px_14px_-12px_rgba(15,23,42,.35)] transition-all duration-150 hover:-translate-y-0.5 hover:border-orange-400 hover:shadow-md">
      <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg border border-orange-200 bg-gradient-to-br from-orange-50 to-white">
        <span className="text-[17px] font-black leading-none tabular-nums text-[#0B1120]">{date.day}</span>
        <span className="mt-1 text-[10px] font-extrabold tracking-wider text-orange-800">{date.month}</span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <Icon size={11} className="shrink-0 text-orange-600"/>
          <p className="truncate text-[13px] font-extrabold text-[#0B1120]">{event.fullName}</p>
        </div>
        <p className="mt-1 truncate text-[11px] font-semibold text-slate-600">
          {event.positionTitle || "LogiStock ekip üyesi"}
        </p>
        <div className="mt-2 flex min-w-0 items-center gap-1.5">
          {badge ? (
            <span title={badge.title} className={"max-w-full truncate rounded-md border px-2.5 py-1.5 text-[10px] font-extrabold " + titleTone(badge.category)}>
              {badge.title}
            </span>
          ) : (
            <span className="truncate text-[10px] font-bold text-slate-500">{tone.label}</span>
          )}
        </div>
      </div>

      <span className="shrink-0 rounded-lg border border-orange-300 bg-orange-50 px-2.5 py-2 text-[10px] font-extrabold text-orange-900 tabular-nums">
        {event.daysUntil === 0 ? "BUGÜN" : event.daysUntil === 1 ? "YARIN" : event.daysUntil + " GÜN"}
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
  const [operationalStats, setOperationalStats] = useState<Record<string, OperationalStats>>({});

  useEffect(() => {
    const refreshDay = () => setToday(getIstanbulToday());
    refreshDay();
    const interval = window.setInterval(refreshDay, 60_000);
    return () => window.clearInterval(interval);
  }, []);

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
      .catch(error => {
        console.error("[HR_SPECIAL_DAY_OPERATIONAL_STATS]", error);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const combinedPerformance = useMemo(() => {
    const combined: Record<string, EmployeeHighlightStats> = {};
    for (const [employeeId, stats] of Object.entries(performance)) {
      combined[employeeId] = { ...stats, ...(operationalStats[employeeId] || {}) };
    }
    for (const [employeeId, stats] of Object.entries(operationalStats)) {
      if (!combined[employeeId]) {
        combined[employeeId] = {
          cargoSessions: 0,
          cargoPackages: 0,
          attendanceEntries: 0,
          lateEntries: 0,
          ...stats,
        } as EmployeeHighlightStats;
      }
    }
    return combined;
  }, [performance, operationalStats]);

  const currentEvents = useMemo(() => events
    .map(event => ({
      ...event,
      daysUntil: today
        ? Math.round((Date.parse(event.date + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 86_400_000)
        : event.daysUntil,
    }))
    .filter(event => event.daysUntil >= 0), [events, today]);

  const featured = currentEvents.find(event => event.daysUntil <= 7) ?? null;
  const topCargoContributor = Object.entries(combinedPerformance)
    .filter(([, stats]) => stats.cargoPackages > 0)
    .sort((a, b) => b[1].cargoPackages - a[1].cargoPackages)[0]?.[0] ?? null;
  const topPutawayContributor = Object.entries(combinedPerformance)
    .filter(([, stats]) => (stats.putawayEvents ?? 0) > 0)
    .sort((a, b) => (b[1].putawayEvents ?? 0) - (a[1].putawayEvents ?? 0))[0]?.[0] ?? null;
  const secondaryEvents = currentEvents.filter(event => event.employeeId !== featured?.employeeId || event.kind !== featured?.kind);
  const visibleEvents = secondaryEvents.slice(0, featured ? 4 : 6);

  return (
    <section aria-label="Yaklaşan özel günler" className="relative min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.12em] text-slate-600">
            <Sparkles size={12} className="text-orange-600"/> Ekip takvimi
          </div>
          <h2 className="mt-1 text-[19px] font-extrabold tracking-tight text-slate-950">Yaklaşan Özel Günler</h2>
          <p className="mt-1 text-[12px] text-slate-600">Doğum günleri ve ekip yıl dönümleri · Önümüzdeki 90 gün</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="inline-flex items-center gap-1.5 border border-rose-300 bg-rose-50 px-3 py-2.5 text-[11px] font-bold text-rose-800 rounded-[4px]">
            <Cake size={12}/><strong className="text-[14px] tabular-nums">{birthdays}</strong> Doğum günü
          </span>
          <span className="inline-flex items-center gap-1.5 border border-orange-300 bg-orange-50 px-3 py-2.5 text-[11px] font-bold text-orange-900 rounded-[4px]">
            <Award size={12}/><strong className="text-[14px] tabular-nums">{anniversaries}</strong> Yıl dönümü
          </span>
        </div>
      </div>

      {hasError ? (
        <div className="mt-3 flex items-center gap-2 rounded-lg border-2 border-amber-400 bg-amber-50 px-4 py-4 text-[12px] font-semibold text-amber-900">
          <CalendarDays size={17}/> Personel takvimi şu an getirilemiyor.
        </div>
      ) : currentEvents.length === 0 ? (
        <div className="mt-3 flex items-center gap-3 rounded-lg border-2 border-dashed border-slate-400 bg-white px-4 py-6 text-[12px] font-medium text-slate-700">
          <CalendarDays size={18}/> Önümüzdeki 90 gün için kayıtlı özel gün bulunmuyor.
        </div>
      ) : (
        <div className={"mt-3 grid min-w-0 gap-3 " + (featured ? "lg:grid-cols-[minmax(0,1.12fr)_minmax(270px,.88fr)]" : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3")}>
          {featured && (
            <FeaturedEvent
              event={featured}
              stats={combinedPerformance[featured.employeeId]}
              isTopCargoContributor={topCargoContributor === featured.employeeId}
              isTopPutawayContributor={topPutawayContributor === featured.employeeId}
            />
          )}
          <div className={"grid content-start gap-2 " + (featured ? "sm:grid-cols-2 lg:grid-cols-1" : "sm:col-span-2 xl:col-span-3 sm:grid-cols-2 xl:grid-cols-3")}>
            {visibleEvents.map(event => (
              <CompactEvent
                key={event.employeeId + "-" + event.kind}
                event={event}
                stats={combinedPerformance[event.employeeId]}
                isTopCargoContributor={topCargoContributor === event.employeeId}
                isTopPutawayContributor={topPutawayContributor === event.employeeId}
              />
            ))}
            {!visibleEvents.length && featured && (
              <div className="flex min-h-24 items-center justify-center rounded-lg border-2 border-dashed border-slate-400 bg-white px-4 text-center text-[12px] font-medium text-slate-600">
                Bu haftanın tek kutlaması. Diğer özel günler yaklaştıkça burada belirecek.
              </div>
            )}
            {currentEvents.length > visibleEvents.length + (featured ? 1 : 0) && (
              <p className="pt-1 text-right text-[10px] font-semibold text-slate-500">
                +{currentEvents.length - visibleEvents.length - (featured ? 1 : 0)} diğer özel gün
              </p>
            )}
          </div>
        </div>
      )}
      <div className="mt-3 flex items-center gap-2 text-[10px] font-medium text-slate-600">
        <PackageCheck size={11}/> Kargo, transfer, sayım, depo ve puantaj verileri son 90 günden hesaplanır.
        <span className="ml-auto inline-flex items-center gap-1"><Clock3 size={10}/> Geri sayım günlük güncellenir</span>
      </div>
    </section>
  );
}

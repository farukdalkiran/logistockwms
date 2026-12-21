"use client";

import Link from "next/link";
import {
  AlertOctagon, AlertTriangle, CalendarDays, ClipboardX, CheckCircle2, ChevronRight, Clock3, Info,
  MapPinOff, RotateCcw, ScanLine, ShieldAlert, Timer, Truck, type LucideIcon,
} from "lucide-react";
import { Panel, nf } from "./Panel";

type Severity = "critical" | "warning" | "info";

export type ExceptionItem = {
  key: string;
  label: string;
  hint: string;
  count: number;
  severity: Severity;
  icon: LucideIcon;
  href?: string;
};

const tone: Record<Severity, { badge: string; icon: LucideIcon; name: string; bar: string }> = {
  critical: { badge: "bg-red-50 text-red-700 ring-red-200", icon: AlertOctagon, name: "Kritik", bar: "bg-red-600" },
  warning: { badge: "bg-amber-50 text-amber-800 ring-amber-200", icon: AlertTriangle, name: "Uyarı", bar: "bg-amber-500" },
  info: { badge: "bg-sky-50 text-sky-800 ring-sky-200", icon: Info, name: "Bilgi", bar: "bg-sky-500" },
};

export function buildExceptions(input: {
  pendingLeave: number;
  pendingAttendance: number;
  staleOpenTransfers: number;
  uncountedTransfers30d: number;
  missingAddress7d: number;
  returns7d: number;
  scanFailures7d: number;
  activeCargoSessions: number;
}): ExceptionItem[] {
  return [
    { key: "stale", label: "Hareketsiz açık transfer", hint: "48 saattir işlem görmeyen", count: input.staleOpenTransfers, severity: "critical", icon: Timer },
    { key: "uncounted", label: "Sayımsız kapanan transfer", hint: "Son 30 gün · varış sayımı yok", count: input.uncountedTransfers30d, severity: "warning", icon: ClipboardX },
    { key: "leave", label: "Bekleyen izin onayı", hint: "Onay merkezi", count: input.pendingLeave, severity: "warning", icon: CalendarDays, href: "/management/hr/approvals?tab=leaves" },
    { key: "attendance", label: "Bekleyen mesai düzeltmesi", hint: "Onay merkezi", count: input.pendingAttendance, severity: "warning", icon: Clock3, href: "/management/hr/approvals?tab=attendance" },
    { key: "address", label: "Eksik adresli gönderi", hint: "Son 7 gün · eksik parça", count: input.missingAddress7d, severity: "warning", icon: MapPinOff, href: "/management/eksik-parca/dashboard" },
    { key: "scan", label: "Hatalı barkod okutma", hint: "Son 7 gün · transfer", count: input.scanFailures7d, severity: "warning", icon: ScanLine },
    { key: "returns", label: "İade edilen gönderi", hint: "Son 7 gün · eksik parça", count: input.returns7d, severity: "info", icon: RotateCcw, href: "/management/eksik-parca/dashboard" },
    { key: "cargo", label: "Açık kargo oturumu", hint: "Terminalde devam eden", count: input.activeCargoSessions, severity: "info", icon: Truck },
  ];
}

export function ExceptionsPanel({ items }: { items: ExceptionItem[] }) {
  const open = items.filter((i) => i.count > 0);
  const clear = items.filter((i) => i.count === 0);
  const criticalCount = open.filter((i) => i.severity === "critical").length;

  return (
    <Panel
      id="exceptions-title"
      eyebrow="Müdahale gerektirenler"
      title="İstisna Yönetimi"
      icon={ShieldAlert}
      className="lg:col-span-4"
      actions={
        <span className={`rounded px-2 py-1 text-[10px] font-bold ring-1 ${open.length ? (criticalCount ? tone.critical.badge : tone.warning.badge) : "bg-emerald-50 text-emerald-700 ring-emerald-200"}`}>
          {open.length ? `${open.length} açık konu` : "Temiz"}
        </span>
      }
    >
      <ul className="divide-y divide-slate-100">
        {open.length === 0 && (
          <li className="flex items-center gap-2 px-4 py-6 text-xs font-semibold text-emerald-700">
            <CheckCircle2 size={16} /> Müdahale bekleyen istisna yok.
          </li>
        )}
        {open.map((item) => {
          const t = tone[item.severity];
          const Icon = item.icon;
          const SevIcon = t.icon;
          const body = (
            <>
              <span className={`absolute inset-y-2 left-0 w-[3px] rounded-r ${t.bar}`} aria-hidden="true" />
              <Icon size={16} className="shrink-0 text-slate-500" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-bold text-slate-800">{item.label}</span>
                <span className="flex items-center gap-1 text-[10px] font-medium text-slate-500">
                  <SevIcon size={10} /> {t.name} · {item.hint}
                </span>
              </span>
              <span className={`rounded px-2 py-0.5 font-mono text-xs font-bold tabular-nums ring-1 ${t.badge}`}>{nf.format(item.count)}</span>
              {item.href && <ChevronRight size={14} className="shrink-0 text-slate-300 group-hover:text-slate-600" />}
            </>
          );
          return (
            <li key={item.key}>
              {item.href ? (
                <Link href={item.href} className="group relative flex !min-h-0 items-center gap-3 px-4 py-2.5 hover:bg-slate-50 active:!scale-100">
                  {body}
                </Link>
              ) : (
                <div className="relative flex items-center gap-3 px-4 py-2.5">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
      {clear.length > 0 && (
        <div className="border-t border-slate-100 px-4 py-3">
          <p className="mb-1.5 text-[9px] font-extrabold uppercase tracking-[0.14em] text-slate-400">Kontrol edildi · sorun yok</p>
          <ul className="flex flex-wrap gap-1.5">
            {clear.map((item) => (
              <li key={item.key} className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-semibold text-slate-600">
                <CheckCircle2 size={11} className="text-emerald-600" /> {item.label}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}

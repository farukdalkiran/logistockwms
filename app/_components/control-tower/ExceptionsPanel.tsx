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
  hue: keyof typeof HUES;
  href?: string;
};

const SEVERITY: Record<Severity, { icon: LucideIcon; name: string }> = {
  critical: { icon: AlertOctagon, name: "Kritik" },
  warning: { icon: AlertTriangle, name: "Uyarı" },
  info: { icon: Info, name: "Bilgi" },
};

/** Transfer & Toplama Merkezi ile aynı renkler. Renk konuyu ayırt eder; önem derecesi yazıyla da belirtilir. */
const HUES = {
  red: { hover: "hover:border-[#dc3545]", text: "text-red-700" },
  orange: { hover: "hover:border-orange-500", text: "text-orange-700" },
  purple: { hover: "hover:border-purple-500", text: "text-purple-700" },
  blue: { hover: "hover:border-blue-500", text: "text-blue-700" },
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
    { key: "stale", label: "Hareketsiz açık transfer", hint: "48 saattir işlem görmeyen", count: input.staleOpenTransfers, severity: "critical", icon: Timer, hue: "red" },
    { key: "uncounted", label: "Sayımsız kapanan transfer", hint: "Son 30 gün · varış sayımı yok", count: input.uncountedTransfers30d, severity: "warning", icon: ClipboardX, hue: "orange" },
    { key: "leave", label: "Bekleyen izin onayı", hint: "Onay merkezi", count: input.pendingLeave, severity: "warning", icon: CalendarDays, hue: "purple", href: "/management/hr/approvals?tab=leaves" },
    { key: "attendance", label: "Bekleyen mesai düzeltmesi", hint: "Onay merkezi", count: input.pendingAttendance, severity: "warning", icon: Clock3, hue: "blue", href: "/management/hr/approvals?tab=attendance" },
    { key: "address", label: "Eksik adresli gönderi", hint: "Son 7 gün · eksik parça", count: input.missingAddress7d, severity: "warning", icon: MapPinOff, hue: "red", href: "/management/eksik-parca/dashboard" },
    { key: "scan", label: "Hatalı barkod okutma", hint: "Son 7 gün · transfer", count: input.scanFailures7d, severity: "warning", icon: ScanLine, hue: "orange" },
    { key: "returns", label: "İade edilen gönderi", hint: "Son 7 gün · eksik parça", count: input.returns7d, severity: "info", icon: RotateCcw, hue: "purple", href: "/management/eksik-parca/dashboard" },
    { key: "cargo", label: "Açık kargo oturumu", hint: "Terminalde devam eden", count: input.activeCargoSessions, severity: "info", icon: Truck, hue: "blue" },
  ];
}

export function ExceptionsPanel({ items }: { items: ExceptionItem[] }) {
  const open = items.filter((i) => i.count > 0);
  const clear = items.filter((i) => i.count === 0);

  return (
    <Panel
      id="exceptions-title"
      eyebrow="Müdahale gerektirenler"
      title="İstisna Yönetimi"
      icon={ShieldAlert}
      accent={open.length ? "red" : "emerald"}
      className="lg:flex-1"
      actions={
        <span className={`rounded px-2.5 py-1 text-[11px] font-bold ring-1 ${open.length ? "text-red-700 ring-red-200" : "text-emerald-700 ring-emerald-200"}`}>
          {open.length ? `${open.length} açık konu` : "Temiz"}
        </span>
      }
    >
      <div className="flex h-full flex-col">
        {open.length === 0 ? (
          <p className="flex items-center gap-2 px-4 py-6 text-sm font-bold text-emerald-800">
            <CheckCircle2 size={18} aria-hidden="true" /> Müdahale bekleyen istisna yok.
          </p>
        ) : (
          <ul className="grid flex-1 auto-rows-fr gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {open.map((item) => {
              const hue = HUES[item.hue];
              const Icon = item.icon;
              const severity = SEVERITY[item.severity];
              const tile = "flex h-full flex-col justify-center rounded-md border border-slate-200 bg-white p-4";
              const body = (
                <>
                  <span className="flex items-center justify-between gap-2">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 ${hue.text}`}><Icon size={18} aria-hidden="true" /></span>
                    <span className={`font-mono text-3xl font-black leading-none tabular-nums ${hue.text}`}>{nf.format(item.count)}</span>
                  </span>
                  <span className="mt-2.5 flex items-center justify-between gap-1 text-[13px] font-bold leading-tight text-slate-900">
                    {item.label} {item.href && <ChevronRight size={15} className={`shrink-0 ${hue.text}`} aria-hidden="true" />}
                  </span>
                  <span className={`mt-1 flex items-start gap-1 text-[11px] font-semibold ${hue.text}`}>
                    <severity.icon size={12} className="mt-0.5 shrink-0" aria-hidden="true" /> {severity.name}: {item.hint}
                  </span>
                </>
              );
              return (
                <li key={item.key}>
                  {item.href
                    ? <Link href={item.href} className={`${tile} ${hue.hover} transition-colors active:!scale-100`}>{body}</Link>
                    : <div className={tile}>{body}</div>}
                </li>
              );
            })}
          </ul>
        )}
        {clear.length > 0 && (
          <div className="mt-auto border-t border-slate-200 px-4 py-3">
            <p className="mb-2 text-[11px] font-bold text-emerald-800">Kontrol edildi, sorun yok</p>
            <ul className="flex flex-wrap gap-1.5">
              {clear.map((item) => (
                <li key={item.key} className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-white px-2 py-1 text-[11px] font-semibold text-emerald-800">
                  <CheckCircle2 size={12} className="text-emerald-600" aria-hidden="true" /> {item.label}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Panel>
  );
}

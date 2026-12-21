"use client";

import { ArrowRightLeft } from "lucide-react";
import type { ControlTowerMetrics } from "@/lib/dashboard/control-tower";
import { Panel, nf } from "./Panel";

const pct = (n: number, d: number) => (d ? (n / d) * 100 : null);
const fmtPct = (v: number | null) => (v === null ? "—" : `%${v.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}`);

function leadLabel(hours: number | null) {
  if (hours === null) return "—";
  if (hours < 1) return `${Math.round(hours * 60)} dk`;
  if (hours < 48) return `${hours.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} sa`;
  return `${(hours / 24).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} gün`;
}

export function TransferPerformancePanel({ t }: { t: ControlTowerMetrics["transfers30"] }) {
  const completion = pct(t.completed, t.total);
  const lineAccuracy = pct(t.matchedLines, t.lines);
  const qtyFill = pct(t.receivedQty, t.sentQty);
  const segments = [
    { label: "Tamamlandı", value: t.completed, cls: "bg-slate-700" },
    { label: "Açık", value: t.open, cls: "bg-sky-500" },
    { label: "İptal", value: t.cancelled, cls: "bg-slate-300" },
  ];

  return (
    <Panel
      id="transfer-perf-title"
      eyebrow="Son 30 gün"
      title="Transfer Performansı"
      icon={ArrowRightLeft}
      className="lg:col-span-5"
      footer={<>Teslim doğruluğu yalnızca varışta sayımı yapılan transferlerden hesaplanır{t.uncounted > 0 ? ` · ${nf.format(t.uncounted)} transfer sayımsız kapandı` : ""}.</>}
    >
      <div className="px-4 pt-3">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-slate-400">Transfer emri</p>
            <p className="font-mono text-[26px] font-bold leading-none text-slate-900 tabular-nums">{nf.format(t.total)}</p>
          </div>
          <p className="text-right text-[10px] font-semibold text-slate-500">
            Tamamlanma <b className="ml-1 font-mono text-sm text-slate-900">{fmtPct(completion)}</b>
          </p>
        </div>
        <div className="mt-3 flex h-2.5 gap-[2px] overflow-hidden rounded" aria-hidden="true">
          {segments.filter((s) => s.value > 0).map((s) => (
            <div key={s.label} className={`${s.cls} first:rounded-l last:rounded-r`} style={{ flexGrow: s.value }} />
          ))}
          {t.total === 0 && <div className="flex-1 rounded bg-slate-100" />}
        </div>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] font-semibold text-slate-600">
          {segments.map((s) => (
            <li key={s.label} className="inline-flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-sm ${s.cls}`} aria-hidden="true" />
              {s.label} <b className="font-mono text-slate-900">{nf.format(s.value)}</b>
            </li>
          ))}
        </ul>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-px border-t border-slate-100 bg-slate-100">
        {[
          ["Ort. çevrim süresi", leadLabel(t.avgLeadHours), "Oluşturma → son hareket"],
          ["Teslim doğruluğu", fmtPct(lineAccuracy), `${nf.format(t.matchedLines)} / ${nf.format(t.lines)} kalem`],
          ["Gönderilen", nf.format(t.sentQty), `adet · ${nf.format(t.counted)} sayımlı transfer`],
          ["Teslim alınan", nf.format(t.receivedQty), `karşılama ${fmtPct(qtyFill)}`],
        ].map(([k, v, s]) => (
          <div key={k} className="bg-white px-4 py-3">
            <dt className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-slate-400">{k}</dt>
            <dd className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums">{v}</dd>
            <dd className="text-[10px] font-medium text-slate-500">{s}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

"use client";

import { Boxes, Layers3, ScanLine, Truck, UsersRound, type LucideIcon } from "lucide-react";
import type { ControlTowerMetrics, ThroughputDay } from "@/lib/dashboard/control-tower";
import { nf } from "./Panel";

type FlowKey = "parcels" | "transferScans" | "putaways";

/** Bugünü, önceki 7 günün aktif (sıfır olmayan) günlerinin ortalamasıyla karşılaştırır. */
export function flowStats(days: ThroughputDay[], key: FlowKey) {
  const today = days[days.length - 1]?.[key] ?? 0;
  const prior = days.slice(-8, -1).map((d) => d[key]).filter((v) => v > 0);
  const avg = prior.length ? prior.reduce((a, b) => a + b, 0) / prior.length : 0;
  return { today, avg };
}

function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  const w = 84;
  const h = 26;
  const bw = w / values.length;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="shrink-0">
      {values.map((v, i) => {
        const bh = Math.max(v > 0 ? 2 : 1, (v / max) * h);
        const last = i === values.length - 1;
        return (
          <rect
            key={i}
            x={i * bw + 1}
            y={h - bh}
            width={Math.max(1, bw - 2)}
            height={bh}
            rx={1}
            className={last ? "fill-[#dc3545]" : v > 0 ? "fill-slate-300" : "fill-slate-200"}
          />
        );
      })}
    </svg>
  );
}

/** Gün sürerken bugünü ortalamayla "düşüş" gibi göstermek yanıltıcıdır;
 *  bunun yerine ortalamaya göre ilerleme (pace) gösterilir. */
function Pace({ today, avg }: { today: number; avg: number }) {
  if (avg <= 0) return <span className="text-[10px] font-semibold text-slate-400">Karşılaştırma için veri yok</span>;
  const ratio = (today / avg) * 100;
  const over = ratio >= 100;
  return (
    <span className="flex w-full items-center gap-2">
      <span className="h-1 flex-1 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
        <span className={`block h-full rounded-full ${over ? "bg-emerald-600" : "bg-slate-500"}`} style={{ width: `${Math.min(100, ratio)}%` }} />
      </span>
      <span className="shrink-0">
        Ort. <b className="font-mono font-bold text-slate-700">{nf.format(Math.round(avg))}</b> ·{" "}
        <b className={`font-mono font-bold ${over ? "text-emerald-700" : "text-slate-700"}`}>%{nf.format(Math.round(ratio))}</b>
      </span>
    </span>
  );
}

function Tile({
  icon: Icon,
  label,
  value,
  unit,
  foot,
  side,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  unit?: string;
  foot: React.ReactNode;
  side?: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col justify-between gap-2 bg-white px-4 py-3.5">
      <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-slate-500">
        <Icon size={13} className="shrink-0 text-slate-400" />
        <span className="truncate">{label}</span>
      </div>
      <div className="flex items-end justify-between gap-2">
        <p className="min-w-0 truncate font-mono text-[26px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
          {value}
          {unit && <span className="ml-1 font-sans text-[11px] font-semibold tracking-normal text-slate-500">{unit}</span>}
        </p>
        {side}
      </div>
      <div className="flex min-h-[18px] flex-wrap items-center gap-1.5 text-[10px] font-medium text-slate-500">{foot}</div>
    </div>
  );
}

export function KpiStrip({ m, activeEmployees }: { m: ControlTowerMetrics; activeEmployees: number }) {
  const days = m.throughput;
  const parcels = flowStats(days, "parcels");
  const scans = flowStats(days, "transferScans");
  const putaway = flowStats(days, "putaways");
  const scanTotal = m.scanQuality7d.success + m.scanQuality7d.failed;
  const accuracy = scanTotal ? (m.scanQuality7d.success / scanTotal) * 100 : null;

  return (
    <section aria-label="Temel performans göstergeleri" className="grid grid-cols-1 gap-px overflow-hidden rounded-md border border-slate-200 bg-slate-200 shadow-sm sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
      <Tile
        icon={Truck}
        label="Giden kargo · bugün"
        value={nf.format(parcels.today)}
        unit="gönderi"
        side={<Sparkline values={days.map((d) => d.parcels)} />}
        foot={<Pace today={parcels.today} avg={parcels.avg} />}
      />
      <Tile
        icon={ScanLine}
        label="Transfer toplama · bugün"
        value={nf.format(scans.today)}
        unit="adet"
        side={<Sparkline values={days.map((d) => d.transferScans)} />}
        foot={<Pace today={scans.today} avg={scans.avg} />}
      />
      <Tile
        icon={Layers3}
        label="Rafa yerleştirme · bugün"
        value={nf.format(putaway.today)}
        unit="işlem"
        side={<Sparkline values={days.map((d) => d.putaways)} />}
        foot={<Pace today={putaway.today} avg={putaway.avg} />}
      />
      <Tile
        icon={Boxes}
        label="Eldeki stok"
        value={nf.format(m.inventory.totalQty)}
        unit="adet"
        foot={<><b className="font-mono font-bold text-slate-700">{nf.format(m.inventory.skuCount)}</b> SKU · <b className="font-mono font-bold text-slate-700">{nf.format(m.inventory.locationCount)}</b> raf adresi</>}
      />
      <Tile
        icon={ScanLine}
        label="Okutma doğruluğu · 7 gün"
        value={accuracy === null ? "—" : `%${accuracy.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}`}
        foot={<><b className="font-mono font-bold text-slate-700">{nf.format(m.scanQuality7d.failed)}</b> hatalı / {nf.format(scanTotal)} okutma</>}
      />
      <Tile
        icon={UsersRound}
        label="Sahadaki personel"
        value={nf.format(m.workforce.onSiteNow)}
        unit={`/ ${nf.format(activeEmployees)}`}
        foot={<>Bugün giriş yapan <b className="font-mono font-bold text-slate-700">{nf.format(m.workforce.checkedInToday)}</b></>}
      />
    </section>
  );
}

"use client";

import { useState } from "react";
import { BarChart3, Table2 } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ThroughputDay } from "@/lib/dashboard/control-tower";
import { Panel, nf } from "./Panel";

const METRICS = [
  { key: "parcels", label: "Giden kargo", unit: "gönderi" },
  { key: "transferScans", label: "Transfer toplama", unit: "adet" },
  { key: "putaways", label: "Rafa yerleştirme", unit: "işlem" },
] as const;

type MetricKey = (typeof METRICS)[number]["key"];

export function ThroughputPanel({ days }: { days: ThroughputDay[] }) {
  const [metric, setMetric] = useState<MetricKey>("parcels");
  const [asTable, setAsTable] = useState(false);
  const meta = METRICS.find((m) => m.key === metric)!;
  const active = days.filter((d) => d[metric] > 0);
  const avg = active.length ? active.reduce((s, d) => s + d[metric], 0) / active.length : 0;
  const total = days.reduce((s, d) => s + d[metric], 0);
  const peak = days.reduce((best, d) => (d[metric] > best[metric] ? d : best), days[0]);
  const todayKey = days[days.length - 1]?.date;

  return (
    <Panel
      id="throughput-title"
      eyebrow={`Son ${days.length} gün · TR saati`}
      title="Operasyon Akışı"
      icon={BarChart3}
      className="lg:col-span-8"
      actions={
        <button
          type="button"
          onClick={() => setAsTable((v) => !v)}
          aria-pressed={asTable}
          className="inline-flex !min-h-0 items-center gap-1.5 rounded border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-600 hover:bg-slate-50 active:!scale-100"
        >
          {asTable ? <BarChart3 size={12} /> : <Table2 size={12} />}
          {asTable ? "Grafik" : "Tablo"}
        </button>
      }
      footer={<>Aktif gün ortalaması, işlem yapılmayan günleri (hafta sonu vb.) dışarıda bırakır.</>}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-3">
        <div role="tablist" aria-label="Akış metriği" className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
          {METRICS.map((m) => (
            <button
              key={m.key}
              role="tab"
              type="button"
              aria-selected={metric === m.key}
              onClick={() => setMetric(m.key)}
              className={`!min-h-0 rounded px-3 py-1.5 text-[11px] font-bold active:!scale-100 ${
                metric === m.key ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <dl className="flex items-center gap-5 text-right">
          {[
            ["Toplam", nf.format(total)],
            ["Aktif gün ort.", nf.format(Math.round(avg))],
            ["Zirve", peak && peak[metric] > 0 ? `${nf.format(peak[metric])} · ${peak.label}` : "—"],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-slate-400">{k}</dt>
              <dd className="font-mono text-sm font-bold text-slate-900 tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      {asTable ? (
        <div className="custom-scrollbar mt-3 max-h-[262px] overflow-y-auto px-4 pb-3">
          <table className="w-full text-left text-[11px]">
            <thead className="sticky top-0 bg-white text-[9px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="py-1.5 font-extrabold">Gün</th>
                {METRICS.map((m) => (
                  <th key={m.key} className="py-1.5 text-right font-extrabold">{m.label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...days].reverse().map((d) => (
                <tr key={d.date} className={d.date === todayKey ? "bg-rose-50/50" : ""}>
                  <td className="py-1.5 font-semibold text-slate-700">{d.label} <span className="text-slate-400">{d.weekday}</span></td>
                  {METRICS.map((m) => (
                    <td key={m.key} className="py-1.5 text-right font-mono tabular-nums text-slate-800">{nf.format(d[m.key])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="h-[262px] px-2 pb-2 pt-3" aria-label={`${meta.label} günlük grafik`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={days} margin={{ top: 14, right: 12, left: 0, bottom: 0 }} barCategoryGap="22%">
              <CartesianGrid vertical={false} stroke="#eef2f6" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={{ stroke: "#e2e8f0" }}
                tick={{ fontSize: 10, fill: "#64748b", fontWeight: 600 }}
                interval={0}
                tickFormatter={(v: string, i: number) => (i % 2 === (days.length - 1) % 2 ? v : "")}
              />
              <YAxis
                width={44}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fill: "#94a3b8" }}
                tickFormatter={(v: number) => nf.format(v)}
                allowDecimals={false}
              />
              <Tooltip
                cursor={{ fill: "#f1f5f9" }}
                content={({ active: isActive, payload }) => {
                  if (!isActive || !payload?.length) return null;
                  const d = payload[0].payload as ThroughputDay;
                  return (
                    <div className="rounded-md border border-slate-200 bg-white px-3 py-2 text-[11px] shadow-lg">
                      <p className="font-bold text-slate-900">{d.label} · {d.weekday}{d.date === todayKey ? " (bugün)" : ""}</p>
                      <p className="mt-0.5 text-slate-600">
                        {meta.label}: <b className="font-mono text-slate-900">{nf.format(d[metric])}</b> {meta.unit}
                      </p>
                    </div>
                  );
                }}
              />
              {avg > 0 && (
                <ReferenceLine
                  y={avg}
                  stroke="#64748b"
                  strokeDasharray="4 4"
                  label={{ value: `ort. ${nf.format(Math.round(avg))}`, position: "insideTopRight", fontSize: 10, fill: "#475569", fontWeight: 700 }}
                />
              )}
              <Bar dataKey={metric} radius={[4, 4, 0, 0]} maxBarSize={34}>
                {days.map((d) => (
                  <Cell key={d.date} fill={d.date === todayKey ? "#dc3545" : "#475569"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Panel>
  );
}

"use client";

import { Building2, Store, Warehouse } from "lucide-react";
import type { ControlTowerMetrics } from "@/lib/dashboard/control-tower";
import { Panel, nf } from "./Panel";

const TOP = 8;

export function InventoryPanel({ inventory }: { inventory: ControlTowerMetrics["inventory"] }) {
  const rows = inventory.byBranch.slice(0, TOP);
  const rest = inventory.byBranch.slice(TOP);
  const restQty = rest.reduce((s, r) => s + r.qty, 0);
  const max = Math.max(1, ...rows.map((r) => r.qty));
  const coverage = inventory.addressingRows ? (inventory.locatedRows / inventory.addressingRows) * 100 : 0;

  return (
    <Panel
      id="inventory-title"
      eyebrow="Anlık stok · miktar > 0"
      title="Envanter Dağılımı"
      icon={Warehouse}
      className="lg:col-span-7"
      footer={<>Adresleme oranı yalnızca raf adreslemesi kullanan depolar için hesaplanır; mağaza stokları raf adresi taşımaz.</>}
    >
      <div className="grid grid-cols-2 gap-px border-b border-slate-100 bg-slate-100 sm:grid-cols-4">
        {[
          ["Toplam adet", nf.format(inventory.totalQty)],
          ["SKU", nf.format(inventory.skuCount)],
          ["Stok satırı", nf.format(inventory.rowCount)],
          ["Lokasyon", nf.format(inventory.byBranch.length)],
        ].map(([k, v]) => (
          <div key={k} className="bg-white px-4 py-2.5">
            <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-slate-400">{k}</p>
            <p className="font-mono text-base font-bold text-slate-900 tabular-nums">{v}</p>
          </div>
        ))}
      </div>

      <div className="px-4 py-3">
        <div className="mb-1 flex items-center justify-between text-[10px] font-bold text-slate-600">
          <span>Raf adresi tanımlı stok · adresli depolar</span>
          <span className="font-mono tabular-nums text-slate-900">
            %{coverage.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}
            <span className="ml-1 font-sans font-medium text-slate-500">({nf.format(inventory.locatedRows)} / {nf.format(inventory.addressingRows)} satır)</span>
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(coverage)} aria-label="Raf adresi tanımlı stok oranı">
          <div className="h-full rounded-full bg-slate-700" style={{ width: `${coverage}%` }} />
        </div>
      </div>

      <table className="w-full text-left text-[11px]">
        <caption className="sr-only">Lokasyon bazında stok adedi ve SKU sayısı</caption>
        <thead className="border-y border-slate-100 bg-slate-50/70 text-[9px] uppercase tracking-[0.12em] text-slate-400">
          <tr>
            <th className="px-4 py-1.5 font-extrabold">Lokasyon</th>
            <th className="hidden w-[38%] py-1.5 font-extrabold sm:table-cell"><span className="sr-only">Pay</span></th>
            <th className="px-2 py-1.5 text-right font-extrabold">SKU</th>
            <th className="px-4 py-1.5 text-right font-extrabold">Adet</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.length === 0 && (
            <tr><td colSpan={4} className="px-4 py-6 text-center text-xs font-semibold text-slate-500">Stok kaydı bulunamadı.</td></tr>
          )}
          {rows.map((r) => {
            const Icon = r.type === "Depo" ? Warehouse : r.type === "Mağaza" ? Store : Building2;
            const share = inventory.totalQty ? (r.qty / inventory.totalQty) * 100 : 0;
            return (
              <tr key={r.id} className="hover:bg-slate-50" title={`${r.name}: ${nf.format(r.qty)} adet · %${share.toFixed(1)}`}>
                <td className="max-w-0 px-4 py-2">
                  <span className="flex items-center gap-2">
                    <Icon size={13} className="shrink-0 text-slate-400" />
                    <span className="truncate font-semibold text-slate-800">{r.name}</span>
                  </span>
                </td>
                <td className="hidden py-2 sm:table-cell">
                  <div className="h-2 rounded-r bg-slate-100">
                    <div className="h-2 rounded-r bg-slate-600" style={{ width: `${(r.qty / max) * 100}%` }} />
                  </div>
                </td>
                <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-600">{nf.format(r.sku)}</td>
                <td className="px-4 py-2 text-right font-mono font-bold tabular-nums text-slate-900">{nf.format(r.qty)}</td>
              </tr>
            );
          })}
          {rest.length > 0 && (
            <tr className="text-slate-500">
              <td className="px-4 py-2 font-semibold" colSpan={3}>Diğer {rest.length} lokasyon</td>
              <td className="px-4 py-2 text-right font-mono font-bold tabular-nums">{nf.format(restQty)}</td>
            </tr>
          )}
        </tbody>
      </table>
    </Panel>
  );
}

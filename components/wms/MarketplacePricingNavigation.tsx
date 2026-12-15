"use client";

import Link from "next/link";
import { Calculator, FileSpreadsheet, Sparkles } from "lucide-react";

type ActivePage = "calculator" | "prices";

export default function MarketplacePricingNavigation({ active }: { active: ActivePage }) {
  return (
    <section className="relative isolate overflow-hidden rounded-[5px] border border-slate-700 bg-[#0b1120] text-white shadow-lg">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_82%_15%,rgba(173,70,255,.24),transparent_34%),radial-gradient(circle_at_7%_100%,rgba(220,53,69,.16),transparent_38%)]" />
      <div className="relative flex flex-col gap-5 px-5 py-5 md:flex-row md:items-center md:justify-between md:px-7 md:py-6">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.18em] text-[#c69aff]">
            <Sparkles size={13} /> LogiStock WMS / HamurLabs ticari araçlar
          </p>
          <h1 className="mt-2 text-xl font-semibold tracking-tight md:text-2xl">
            Trendyol Plus Fiyat Merkezi
          </h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-300 md:text-sm">
            LEGO net hedeflerini, komisyon tekliflerini ve kargo maliyetlerini tek panelde yönet.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 rounded-[5px] border border-white/10 bg-white/[.06] p-1">
          <Link href="/management/trendyol-plus"
            aria-current={active === "calculator" ? "page" : undefined}
            className={`inline-flex items-center gap-2 rounded-[4px] px-3 py-2 text-xs font-semibold transition-colors ${active === "calculator" ? "bg-[#ad46ff] text-white shadow" : "text-slate-300 hover:bg-white/10 hover:text-white"}`}>
            <Calculator size={15} /> Komisyon Hesapla
          </Link>
          <Link href="/management/lego-prices"
            aria-current={active === "prices" ? "page" : undefined}
            className={`inline-flex items-center gap-2 rounded-[4px] px-3 py-2 text-xs font-semibold transition-colors ${active === "prices" ? "bg-[#ad46ff] text-white shadow" : "text-slate-300 hover:bg-white/10 hover:text-white"}`}>
            <FileSpreadsheet size={15} /> LEGO Net Fiyatlar
          </Link>
        </div>
      </div>
      <div className="relative h-[3px] bg-gradient-to-r from-[#dc3545] via-[#ad46ff] to-transparent" />
    </section>
  );
}

"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  FileSpreadsheet,
  BadgePercent,
  PackageSearch,
} from "lucide-react";

const tools = [
  {
    href: "/management/excel-motoru/urun-fiyat-guncelleme",
    title: "Ürün Fiyat Güncelleme",
    description: "Excel üzerinden LEGO ürün fiyatlarını toplu ekle veya güncelle.",
    detail: "LEGO net fiyatı",
    icon: FileSpreadsheet,
    accent: "border-l-[#AD46FF]",
    iconTone: "bg-purple-50 text-[#8b35cb]",
  },
  {
    href: "/management/excel-motoru/trendyol-plus-komisyon",
    title: "Trendyol Plus Komisyon",
    description: "Komisyon ve kargo kesintilerine göre hedef net satış fiyatını hesapla.",
    detail: "Fiyat simülasyonu",
    icon: BadgePercent,
    accent: "border-l-orange-400",
    iconTone: "bg-orange-50 text-orange-600",
  },
  {
    href: "/management/excel-motoru/hamurlabs-transfer",
    title: "HamurLabs Transfer Planlayıcı",
    description: "Depo stoklarını Excel ile karşılaştır, transfer miktarlarını planla.",
    detail: "Stok eşleştirme",
    icon: PackageSearch,
    accent: "border-l-slate-700",
    iconTone: "bg-slate-100 text-slate-700",
  },
];

export const metadata = {
  title: "Excel Motoru | LogiStock WMS",
  description: "Fiyat ve transfer işlemleri için Excel araçları.",
};

export default function ExcelMotoruPage() {
  return (
    <section className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 pb-6">
      <header className="relative overflow-hidden rounded-lg border border-slate-800/10 bg-[linear-gradient(112deg,#0B1120_0%,#20203D_58%,#44245E_100%)] px-5 py-5 text-white shadow-[0_5px_18px_rgba(20,17,40,.14)] md:px-7">
        <div className="pointer-events-none absolute -right-12 -top-20 h-56 w-56 rounded-full bg-[#AD46FF]/20 blur-3xl" />
        <p className="relative text-[10px] font-extrabold uppercase tracking-[.14em] text-purple-200">LogiStock WMS / İşlem Araçları</p>
        <div className="relative mt-1 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[25px] font-extrabold tracking-tight md:text-[29px]">Excel Motoru</h1>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-200">
              Fiyat yönetimi, komisyon hesaplama ve depo transfer araçları tek merkezde.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-md border border-white/15 bg-white/10 px-3 py-2 text-[11px] font-semibold text-purple-100">
            <FileSpreadsheet size={16} /> 3 işlem aracı
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {tools.map(({ href, title, description, detail, icon: Icon, accent, iconTone }) => (
          <Link
            key={href}
            href={href}
            className={`group flex min-h-[154px] flex-col rounded-lg border border-slate-200 border-l-[3px] ${accent} bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#AD46FF]`}
          >
            <div className="flex items-start justify-between gap-3">
              <span className={`flex h-9 w-9 items-center justify-center rounded-md ${iconTone}`}>
                <Icon size={18} />
              </span>
              <ArrowUpRight size={16} className="text-slate-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#8b35cb]" />
            </div>
            <div className="mt-4">
              <h2 className="text-sm font-extrabold text-slate-900">{title}</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
            </div>
            <span className="mt-auto pt-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">{detail}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

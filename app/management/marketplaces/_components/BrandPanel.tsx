import Image from "next/image";
import type { Marketplace, StoreView } from "@/lib/marketplaces/types";

/** Pazaryerlerinin kendi renkleri; yazı rengi okunurluğa göre seçildi. */
export const BRAND: Record<Marketplace, { bg: string; text: string }> = {
  n11: { bg: "bg-[#ff44ee]", text: "text-slate-950" },
  boyner: { bg: "bg-[#d7301f]", text: "text-white" },
  beymen: { bg: "bg-black", text: "text-white" },
};

const ART = {
  bags: { src: "/marketplaces/bags.webp", width: 900, height: 423 },
  stationery: { src: "/marketplaces/stationery.webp", width: 1000, height: 314 },
};

/** Pazaryeri ekranlarının başlığı: MiniConcept mağaza afişinin beyaz zemini, turuncu köşeleri ve ürünleri. */
export function BrandPanel({ title, art, action, summary, children }: {
  title: string; art: keyof typeof ART; summary: React.ReactNode; action?: React.ReactNode; children?: React.ReactNode;
}) {
  return (
    <header className="relative isolate overflow-hidden rounded-xl border border-slate-200 bg-white">
      <span aria-hidden className="absolute right-0 top-0 -z-10 h-16 w-24 bg-[#ff6600] [clip-path:polygon(0_0,100%_0,100%_100%)] md:h-24 md:w-36" />
      <span aria-hidden className="absolute bottom-0 left-0 -z-10 h-10 w-16 bg-[#ff6600] [clip-path:polygon(0_0,100%_100%,0_100%)]" />
      <div className="flex items-center gap-5 px-5 pt-5 md:gap-7 md:px-8">
        <Image src="/marketplaces/miniconcept.webp" alt="MiniConcept" width={440} height={261} priority unoptimized className="h-auto w-24 shrink-0 md:w-36" />
        <div className="min-w-0 flex-1 border-l-[3px] border-[#ff6600] pl-5 md:pl-7">
          <h1 className="text-xl font-bold leading-tight text-[#c93400] md:text-[28px]">{title}</h1>
          <div className="mt-1 text-sm font-semibold text-slate-700 md:text-base">{summary}</div>
          {action && <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">{action}</div>}
        </div>
        <Image {...ART[art]} alt="" priority unoptimized className="mr-24 hidden h-36 w-auto max-w-[36%] shrink-0 object-contain lg:block" />
      </div>
      <div className="px-5 pb-5 pt-6 md:px-8 md:pb-6">{children}</div>
    </header>
  );
}

/** Yapım parçası çıkıntıları. */
export function Studs({ count, className }: { count: number; className: string }) {
  return (
    <span aria-hidden className="flex h-2 gap-2 px-4">
      {Array.from({ length: count }, (_, index) => <span key={index} className={`h-2 w-5 rounded-t-[3px] ${className}`} />)}
    </span>
  );
}

/** Mağazanın bekleyen kayıtları; her çıkıntı bir kayıttır. Basınca liste o mağazaya süzülür. */
export function StoreBrick({ store, count, detail, selected, onSelect }: {
  store: StoreView; count: number; detail: string; selected: boolean; onSelect: () => void;
}) {
  const brand = store.isActive ? BRAND[store.marketplace] : { bg: "bg-slate-200", text: "text-slate-700" };
  return (
    <button type="button" aria-pressed={selected} onClick={onSelect}
      className={`flex flex-col justify-end rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0f172a] ${selected ? "ring-[3px] ring-[#0f172a] ring-offset-[3px]" : ""}`}>
      <Studs count={Math.min(count, 6)} className={brand.bg} />
      <span className={`flex w-full items-center gap-4 rounded-md px-4 py-3 ${brand.bg} ${brand.text}`}>
        <span className="text-3xl font-bold leading-none tabular-nums">{count}</span>
        <span className="min-w-0 text-sm font-bold leading-5">
          <span className="block truncate">{store.name}</span>
          <span className="block text-xs font-semibold">{store.isActive ? detail : "Mağaza kapalı"}</span>
        </span>
      </span>
    </button>
  );
}

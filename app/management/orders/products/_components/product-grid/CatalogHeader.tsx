import { Boxes } from "lucide-react";
import { COLORS } from "./helpers";

interface CatalogHeaderProps {
  shownCount: number;
  displayedTotal: number;
}

// KATALOG BAŞLIĞI
export default function CatalogHeader({
  shownCount,
  displayedTotal,
}: CatalogHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
      <div className="flex items-center gap-3">
        <div
          className="w-10 h-10 flex items-center justify-center rounded-[4px] shrink-0"
          style={{
            backgroundColor: COLORS.yellow,
            color: COLORS.dark,
          }}
        >
          <Boxes size={21} strokeWidth={2.2} />
        </div>

        <div className="min-w-0">
          <h2
            className="text-base sm:text-lg font-black uppercase tracking-wider"
            style={{ color: COLORS.dark }}
          >
            Ürün Kataloğu
          </h2>

          <p
            className="text-[11px] font-semibold mt-0.5"
            style={{ color: COLORS.muted }}
          >
            Ürün seçin, miktar belirleyin ve talebe ekleyin.
          </p>
        </div>
      </div>

      <div
        className="flex items-center gap-3 px-3 py-2 rounded-[4px] border w-fit"
        style={{
          backgroundColor: COLORS.white,
          borderColor: COLORS.border,
        }}
      >
        <span
          className="w-2 h-2 rounded-full"
          style={{ backgroundColor: COLORS.green }}
        />

        <span
          className="text-[10px] font-black uppercase tracking-wider"
          style={{ color: COLORS.muted }}
        >
          GÖSTERİLEN
        </span>

        <span
          className="font-mono text-sm font-black"
          style={{ color: COLORS.dark }}
        >
          {shownCount.toLocaleString("tr-TR")}
          <span className="text-slate-300 mx-1">/</span>
          {displayedTotal.toLocaleString("tr-TR")}
        </span>
      </div>
    </div>
  );
}

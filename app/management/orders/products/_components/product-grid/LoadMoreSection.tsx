"use client";

import { Plus } from "lucide-react";
import { COLORS } from "./helpers";

interface LoadMoreSectionProps {
  shownCount: number;
  displayedTotal: number;
  progress: number;
  onLoadMore: () => void;
}

// DAHA FAZLA GÖSTER
export default function LoadMoreSection({
  shownCount,
  displayedTotal,
  progress,
  onLoadMore,
}: LoadMoreSectionProps) {
  return (
    <div className="mt-10 flex flex-col items-center justify-center gap-4">

      <div className="w-full max-w-xs flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <span
            className="text-[10px] font-black uppercase tracking-widest"
            style={{ color: COLORS.muted }}
          >
            ÜRÜN LİSTESİ
          </span>

          <span
            className="text-xs font-black font-mono"
            style={{ color: COLORS.dark }}
          >
            {shownCount.toLocaleString("tr-TR")}
            {" / "}
            {displayedTotal.toLocaleString("tr-TR")}
          </span>
        </div>

        <div
          className="w-full h-[5px] overflow-hidden rounded-[2px]"
          style={{ backgroundColor: "#E2E8F0" }}
        >
          <div
            className="h-full transition-all duration-300"
            style={{
              width: `${progress}%`,
              backgroundColor: COLORS.red,
            }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={onLoadMore}
        className="group flex items-center justify-center gap-3 min-w-[230px] h-12 px-6 rounded-[4px] text-xs font-black uppercase tracking-widest transition-all hover:-translate-y-0.5 hover:shadow-lg"
        style={{
          backgroundColor: COLORS.dark,
          color: COLORS.white,
          border: `1px solid ${COLORS.dark}`,
        }}
      >
        <Plus
          size={18}
          strokeWidth={2.5}
          style={{ color: COLORS.yellow }}
        />

        DAHA FAZLA GÖSTER
      </button>

      <span className="text-[10px] font-medium text-slate-400">
        Daha fazla ürün için listeyi genişletebilirsiniz.
      </span>
    </div>
  );
}

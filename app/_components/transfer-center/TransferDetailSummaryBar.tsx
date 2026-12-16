import { Layers } from "lucide-react";
import type {
  TransferDetailTab,
  TransferFullDetail,
  TransferItemTotals
} from "./types";

interface TransferDetailSummaryBarProps {
  transferDetail: TransferFullDetail;
  itemTotals: TransferItemTotals;
  activeTab: TransferDetailTab;
  setActiveTab: (tab: TransferDetailTab) => void;
}

export function TransferDetailSummaryBar({
  transferDetail,
  itemTotals,
  activeTab,
  setActiveTab
}: TransferDetailSummaryBarProps) {
  return (
    <div className="bg-white border border-slate-300 rounded-sm p-3 flex flex-wrap items-center justify-between gap-4 shrink-0">
      <div className="flex flex-wrap items-center gap-4 sm:gap-6">
        <div className="flex items-center gap-2">
          <Layers size={16} className="text-slate-500" />
          <div>
            <span className="block text-[9px] font-black text-slate-400 uppercase">
              Kalem Çeşidi
            </span>
            <span className="text-sm font-black font-mono text-slate-800">
              {transferDetail.items.length} SKU
            </span>
          </div>
        </div>

        <div className="h-7 w-px bg-slate-200 hidden sm:block"></div>

        <div>
          <span className="block text-[9px] font-black text-slate-400 uppercase">
            Talep Edilen
          </span>
          <span className="text-sm font-black font-mono text-slate-700">
            {itemTotals.requested} Adet
          </span>
        </div>

        <div>
          <span className="block text-[9px] font-black text-slate-400 uppercase">
            Onaylanan
          </span>
          <span className="text-sm font-black font-mono text-blue-600">
            {itemTotals.approved} Adet
          </span>
        </div>

        <div>
          <span className="block text-[9px] font-black text-slate-400 uppercase">
            Sevk Edilen
          </span>
          <span className="text-sm font-black font-mono text-purple-600">
            {itemTotals.sent} Adet
          </span>
        </div>

        <div>
          <span className="block text-[9px] font-black text-slate-400 uppercase">
            Sayılan (Teslim)
          </span>
          <span className="text-sm font-black font-mono text-emerald-600">
            {transferDetail.actors.completer.isCompleted
              ? `${itemTotals.received} Adet`
              : "-"}
          </span>
        </div>
      </div>

      {/* SEKME GEÇİŞİ */}
      <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-sm border border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab("ITEMS")}
          className={`px-3 py-1 rounded-sm text-[10px] font-black uppercase tracking-widest transition-colors cursor-pointer ${
            activeTab === "ITEMS"
              ? "bg-[#0F172B] text-white"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Ürün Listesi ({transferDetail.items.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("TIMELINE")}
          className={`px-3 py-1 rounded-sm text-[10px] font-black uppercase tracking-widest transition-colors cursor-pointer ${
            activeTab === "TIMELINE"
              ? "bg-[#0F172B] text-white"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Terminal Logları ({transferDetail.timeline.length})
        </button>
      </div>
    </div>
  );
}

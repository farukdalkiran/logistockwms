import { Download, Package, Search, X } from "lucide-react";
import type { TransferData } from "./types";

interface TransferListHeaderProps {
  filteredTransfers: TransferData[];
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  handleExportTransferListExcel: () => void;
}

export function TransferListHeader({
  filteredTransfers,
  searchQuery,
  setSearchQuery,
  handleExportTransferListExcel
}: TransferListHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 p-4 border-b-2 border-slate-200 bg-slate-50 shrink-0">
      <div className="flex items-center gap-3">
        <div className="bg-white p-2 rounded-md border border-slate-300 shadow-sm">
          <Package className="w-5 h-5 text-[#dc3545]" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">
              Transfer & Toplama Merkezi
            </h3>
            <span className="bg-slate-200 text-slate-700 text-[10px] font-mono font-black px-2 py-0.5 rounded-sm">
              {filteredTransfers.length} KAYIT
            </span>
          </div>
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono mt-0.5">
            Detayları ve ürün içeriklerini görmek için satıra tıklayın
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 w-full sm:w-auto">
        {/* Hızlı Arama Inputu */}
        <div className="relative flex-1 sm:w-56">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="LS Kodu, Şube, Personel..."
            className="w-full pl-8 pr-7 py-1.5 bg-white border border-slate-300 rounded-sm text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#dc3545] transition-colors font-mono"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* Ana Liste Excel İndirme Butonu */}
        <button
          type="button"
          onClick={handleExportTransferListExcel}
          disabled={filteredTransfers.length === 0}
          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white rounded-sm text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 transition-colors shadow-xs shrink-0 cursor-pointer"
          title="Filtrelenmiş Transfer Listesini Excel (CSV) Olarak İndir"
        >
          <Download size={13} />
          <span className="hidden md:inline">EXCEL İNDİR</span>
        </button>
      </div>
    </div>
  );
}

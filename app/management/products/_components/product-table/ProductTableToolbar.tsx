"use client";

import {
  Search,
  Download,
  RefreshCw,
  X,
  Layers,
  Tags,
  ArrowDownUp,
  RotateCcw,
} from "lucide-react";
import type {
  ProductFilters,
  ProductSortConfig,
  StateSetter,
} from "./types";

interface ProductTableToolbarProps {
  searchTerm: string;
  setSearchTerm: StateSetter<string>;
  setPage: StateSetter<number>;
  showArchived: boolean;
  setShowArchived: StateSetter<boolean>;
  setSelectedIds: StateSetter<string[]>;
  exportToCSV: () => void;
  handleSuccess: () => void;
  loading: boolean;
  filters: ProductFilters;
  setFilters: StateSetter<ProductFilters>;
  availableCategories: string[];
  sortConfig: ProductSortConfig;
  setSortConfig: StateSetter<ProductSortConfig>;
}

export default function ProductTableToolbar({
  searchTerm,
  setSearchTerm,
  setPage,
  showArchived,
  setShowArchived,
  setSelectedIds,
  exportToCSV,
  handleSuccess,
  loading,
  filters,
  setFilters,
  availableCategories,
  sortConfig,
  setSortConfig,
}: ProductTableToolbarProps) {
  return (
    <div className="bg-white border border-slate-200 border-t-4 border-t-[#dc3545] rounded-sm shadow-sm flex flex-col shrink-0 relative overflow-hidden z-10 ">
      {/* Hafif Endüstriyel Dokunuş (Sadece çok silik bir arka plan çizgisi) */}
      <div className="absolute inset-0 opacity-[0.015] bg-[repeating-linear-gradient(45deg,#000,#000_1px,transparent_1px,transparent_10px)] pointer-events-none"></div>

      {/* 1. SATIR: HIZLI ARAMA VE DIŞA AKTARMA ARAÇLARI */}
      <div className="p-4 border-b border-slate-100 bg-slate-50/80 flex flex-col md:flex-row items-center justify-between gap-4 relative z-10">
        {/* Arama Çubuğu (Light Tema Yüksek Kontrast) */}
        <div className="relative w-full md:max-w-lg">
          <Search
            size={16}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder="Barkod, SKU veya Ürün Adı ile hızlı ara..."
            className="w-full h-10 pl-11 pr-10 text-sm font-semibold border border-slate-300 rounded-sm bg-white text-slate-800 outline-none focus:border-[#dc3545] focus:ring-1 focus:ring-[#dc3545] transition-all placeholder:text-slate-400 shadow-sm"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
          />
          {searchTerm && (
            <button
              onClick={() => {
                setSearchTerm("");
                setPage(1);
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#dc3545] bg-slate-100 hover:bg-red-50 rounded-sm transition-colors"
            >
              <X size={14} strokeWidth={3} />
            </button>
          )}
        </div>

        {/* Sağ Taraf: İndirme ve Yenileme Butonları */}
        <div className="flex items-center gap-3 w-full md:w-auto justify-end">
          <button type="button"
            onClick={() => { setShowArchived((value) => !value); setSelectedIds([]); setPage(1); }}
            aria-pressed={showArchived}
            className={`h-10 px-3 rounded-[5px] text-[11px] font-bold border transition-colors ${showArchived ? "border-amber-300 bg-amber-50 text-amber-800" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"}`}>
            {showArchived ? "Aktif Ürünlere Dön" : "Arşivlenenler"}
          </button>
          <button
            onClick={exportToCSV}
            className="h-10 flex items-center justify-center gap-2 px-4 bg-white border border-slate-300 text-slate-700 hover:text-[#dc3545] hover:bg-red-50 hover:border-red-200 rounded-sm text-[11px] font-black uppercase tracking-wider transition-all shadow-sm"
          >
            <Download size={16} /> CSV İndir
          </button>
          <button
            onClick={handleSuccess}
            className="h-10 w-10 flex items-center justify-center text-slate-500 bg-white border border-slate-300 rounded-sm hover:text-[#dc3545] hover:bg-red-50 hover:border-red-200 transition-all shadow-sm group shrink-0"
            title="Verileri Yenile"
          >
            <RefreshCw
              size={16}
              className={`${loading ? "animate-spin text-[#dc3545]" : "group-hover:rotate-180 transition-transform duration-500"}`}
            />
          </button>
        </div>
      </div>

      {/* 2. SATIR: SABİT DETAYLI FİLTRELEME PANELİ */}
      <div className="px-5 py-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 relative z-10 bg-white">
        {/* 1. Ürün Sınıfı */}
        <div className="space-y-1.5">
          <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
            <Layers size={14} className="text-[#dc3545]" /> 1. Ürün Sınıfı
          </label>
          <select
            className="w-full h-10 bg-slate-50 border border-slate-200 text-slate-700 rounded-sm px-3 text-sm outline-none focus:border-[#dc3545] focus:ring-1 focus:ring-[#dc3545] font-bold shadow-sm transition-all cursor-pointer hover:border-slate-300"
            value={filters.type}
            onChange={(e) => {
              setFilters((f) => ({
                ...f,
                type: e.target.value,
                category: "all",
              }));
              setPage(1);
            }}
          >
            <option value="all">Tümü (Sarf & Ürün)</option>
            <option value="commercial">Ürünler</option>
            <option value="consumable">Sarf Malzemeler</option>
          </select>
        </div>

        {/* 2. Alt Kategori */}
        <div className="space-y-1.5">
          <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
            <Tags size={14} className="text-[#dc3545]" /> 2. Alt Kategori
          </label>
          <select
            className="w-full h-10 bg-slate-50 border border-slate-200 text-slate-700 rounded-sm px-3 text-sm outline-none focus:border-[#dc3545] focus:ring-1 focus:ring-[#dc3545] font-bold shadow-sm transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:border-slate-300"
            value={filters.category}
            onChange={(e) => {
              setFilters((f) => ({ ...f, category: e.target.value }));
              setPage(1);
            }}
            disabled={availableCategories.length === 0}
          >
            <option value="all">Tüm Kategoriler</option>
            {availableCategories.map((cat, idx) => (
              <option key={idx} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {/* 3. Sıralama Ölçütü */}
        <div className="space-y-1.5">
          <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
            <ArrowDownUp size={14} className="text-[#dc3545]" /> Sıralama
            Algoritması
          </label>
          <select
            className="w-full h-10 bg-slate-50 border border-slate-200 text-slate-700 rounded-sm px-3 text-sm outline-none focus:border-[#dc3545] focus:ring-1 focus:ring-[#dc3545] font-bold shadow-sm transition-all cursor-pointer hover:border-slate-300"
            value={`${sortConfig.key}-${sortConfig.direction}`}
            onChange={(e) => {
              const [key, direction] = e.target.value.split("-");
              setSortConfig({ key, direction });
              setPage(1);
            }}
          >
            <option value="created_at-desc">
              En Yeni Eklenenler (Önce)
            </option>
            <option value="created_at-asc">
              En Eski Eklenenler (Önce)
            </option>
            <option value="name-asc">İsimlendirme (A-Z)</option>
            <option value="name-desc">İsimlendirme (Z-A)</option>
            <option value="max_order_limit-desc">
              Sipariş Limiti (Yüksekten Düşüğe)
            </option>
          </select>
        </div>

        {/* 4. Genel Sıfırlama Butonu */}
        <div className="flex items-end">
          <button
            onClick={() => {
              setFilters({ category: "all", type: "all" });
              setSortConfig({ key: "created_at", direction: "desc" });
              setSearchTerm("");
              setPage(1);
            }}
            className="h-10 px-4 flex items-center justify-center gap-2 text-[11px] font-black text-slate-600 bg-slate-100 border border-slate-200 hover:bg-red-50 hover:text-[#dc3545] hover:border-red-200 rounded-sm transition-all w-full shadow-sm uppercase tracking-wider"
          >
            <RotateCcw size={14} strokeWidth={2.5} /> FİLTRELERİ SIFIRLA
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import {
  CheckSquare,
  Square,
  PackageSearch,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import ProductTableRow from "./ProductTableRow";
import type { Product, ProductSortConfig } from "./types";

interface ProductDataTableProps {
  products: Product[];
  loading: boolean;
  selectedIds: string[];
  sortConfig: ProductSortConfig;
  showArchived: boolean;
  handleSelectAll: () => void;
  handleSort: (key: string) => void;
  handleSelectRow: (id: string) => void;
  setZoomedImage: (url: string | null) => void;
  restoreArchivedProduct: (id: string) => void;
  setEditingProduct: (product: Product | null) => void;
  setProductToDelete: (product: Product | null) => void;
}

export default function ProductDataTable({
  products,
  loading,
  selectedIds,
  sortConfig,
  showArchived,
  handleSelectAll,
  handleSort,
  handleSelectRow,
  setZoomedImage,
  restoreArchivedProduct,
  setEditingProduct,
  setProductToDelete,
}: ProductDataTableProps) {
  return (
    <div className="flex-1 overflow-auto bg-white">
      <table className="w-full text-left text-[13px] text-slate-600">
        <thead className="bg-slate-50 text-slate-700 sticky top-0 z-10 border-b border-slate-200 shadow-sm">
          <tr>
            <th className="p-3 w-12 text-center">
              <button
                onClick={handleSelectAll}
                className="text-slate-400 hover:text-[#dc3545] transition-colors"
              >
                {selectedIds.length === products.length &&
                products.length > 0 ? (
                  <CheckSquare size={18} className="text-[#dc3545]" />
                ) : (
                  <Square size={18} />
                )}
              </button>
            </th>
            <th className="p-3 font-bold w-20 text-center">Görsel</th>
            <th
              className="p-3 font-bold cursor-pointer hover:bg-slate-200 transition-colors"
              onClick={() => handleSort("barcode")}
            >
              <div className="flex items-center gap-1">
                Barkod / SKU{" "}
                {sortConfig.key === "barcode" &&
                  (sortConfig.direction === "asc" ? (
                    <ChevronUp size={14} />
                  ) : (
                    <ChevronDown size={14} />
                  ))}
              </div>
            </th>
            <th
              className="p-3 font-bold cursor-pointer hover:bg-slate-200 transition-colors"
              onClick={() => handleSort("name")}
            >
              <div className="flex items-center gap-1">
                Ürün Adı{" "}
                {sortConfig.key === "name" &&
                  (sortConfig.direction === "asc" ? (
                    <ChevronUp size={14} />
                  ) : (
                    <ChevronDown size={14} />
                  ))}
              </div>
            </th>
            <th className="p-3 font-bold">Kategori</th>
            <th className="p-3 font-bold text-center">Sınıf</th>
            <th className="p-3 font-bold text-right pr-6">İşlemler</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {loading ? (
            [...Array(5)].map((_, i) => (
              <tr key={i} className="animate-pulse">
                <td colSpan={7} className="p-4 bg-slate-50/50 h-16"></td>
              </tr>
            ))
          ) : products.length === 0 ? (
            <tr>
              <td colSpan={7}>
                <div className="flex flex-col items-center justify-center py-20 text-slate-400 bg-slate-50/30">
                  <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mb-4 border border-slate-200 shadow-inner">
                    <PackageSearch
                      size={32}
                      className="opacity-50 text-slate-500"
                    />
                  </div>
                  <p className="text-base font-bold text-slate-600">
                    Kayıt bulunamadı.
                  </p>
                  <p className="text-xs text-slate-400 mt-1 max-w-sm text-center">
                    Arama kriterlerinizi veya sınıf filtrelerinizi
                    değiştirerek tekrar deneyin.
                  </p>
                </div>
              </td>
            </tr>
          ) : (
            products.map((product) => (
              <ProductTableRow
                key={product.id}
                product={product}
                selectedIds={selectedIds}
                showArchived={showArchived}
                handleSelectRow={handleSelectRow}
                setZoomedImage={setZoomedImage}
                restoreArchivedProduct={restoreArchivedProduct}
                setEditingProduct={setEditingProduct}
                setProductToDelete={setProductToDelete}
              />
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

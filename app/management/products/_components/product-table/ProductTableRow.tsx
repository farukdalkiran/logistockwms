"use client";

import {
  Edit,
  Trash2,
  CheckSquare,
  Square,
  PackageSearch,
  ZoomIn,
} from "lucide-react";
import type { Product } from "./types";

interface ProductTableRowProps {
  product: Product;
  selectedIds: string[];
  showArchived: boolean;
  handleSelectRow: (id: string) => void;
  setZoomedImage: (url: string | null) => void;
  restoreArchivedProduct: (id: string) => void;
  setEditingProduct: (product: Product | null) => void;
  setProductToDelete: (product: Product | null) => void;
}

export default function ProductTableRow({
  product,
  selectedIds,
  showArchived,
  handleSelectRow,
  setZoomedImage,
  restoreArchivedProduct,
  setEditingProduct,
  setProductToDelete,
}: ProductTableRowProps) {
  return (
    <tr
      className={`hover:bg-slate-50 transition-colors group/row ${selectedIds.includes(product.id) ? "bg-red-50/30" : ""}`}
    >
      <td className="p-3 text-center">
        <button
          onClick={() => handleSelectRow(product.id)}
          className="text-slate-300 hover:text-[#dc3545] transition-colors"
        >
          {selectedIds.includes(product.id) ? (
            <CheckSquare size={18} className="text-[#dc3545]" />
          ) : (
            <Square size={18} />
          )}
        </button>
      </td>
      <td className="p-3 flex justify-center">
        {product.image_url ? (
          <div
            className="relative w-12 h-12 rounded cursor-pointer group/image overflow-hidden shadow-sm border border-slate-200 bg-white"
            onClick={() => setZoomedImage(product.image_url)}
            title="Görseli Büyüt"
          >
            <img
              src={product.image_url}
              alt={product.name}
              className="w-full h-full object-cover group-hover/image:scale-110 transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/image:opacity-100 transition-opacity duration-300 flex items-center justify-center">
              <ZoomIn size={18} className="text-white" />
            </div>
          </div>
        ) : (
          <div className="w-12 h-12 bg-slate-100 border border-slate-200 rounded flex items-center justify-center text-slate-400">
            <PackageSearch size={18} />
          </div>
        )}
      </td>
      <td className="p-3">
        <div className="font-mono font-bold text-slate-800">
          {product.barcode}
        </div>
        <div className="text-[11px] text-slate-500 font-semibold">
          {product.sku || "SKU Yok"}
        </div>
      </td>
      <td className="p-3">
        <span className="font-bold text-slate-700 group-hover/row:text-[#dc3545] transition-colors">
          {product.name}
        </span>
      </td>
      <td className="p-3">
        <span className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-md text-xs font-bold border border-slate-200 shadow-sm">
          {product.category || "Tanımsız"}
        </span>
      </td>
      <td className="p-3 text-center">
        {product.is_consumable ? (
          <span className="px-2 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded text-[11px] font-black uppercase tracking-wider shadow-sm">
            Sarf Malzeme
          </span>
        ) : (
          <span className="px-2 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[11px] font-black uppercase tracking-wider shadow-sm">
            Ürün
          </span>
        )}
      </td>
      <td className="p-3 text-right pr-4">
        <div className="flex items-center justify-end gap-2 opacity-80 group-hover/row:opacity-100 transition-opacity">
          {showArchived ? (
            <button type="button" onClick={() => restoreArchivedProduct(product.id)}
              className="rounded-[5px] border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100">
              Yeniden Etkinleştir
            </button>
          ) : (<>
          <button
            onClick={() => setEditingProduct(product)}
            className="p-1.5 text-slate-500 bg-white border border-slate-200 hover:text-indigo-600 hover:bg-indigo-50 hover:border-indigo-200 rounded-md transition-all shadow-sm"
            title="Düzenle"
          >
            <Edit size={16} />
          </button>
          <button
            onClick={() => setProductToDelete(product)}
            className="p-1.5 text-slate-500 bg-white border border-slate-200 hover:text-[#dc3545] hover:bg-red-50 hover:border-red-200 rounded-md transition-all shadow-sm"
            title="Ürünü Arşivle"
          >
            <Trash2 size={16} />
          </button>
          </>)}
        </div>
      </td>
    </tr>
  );
}

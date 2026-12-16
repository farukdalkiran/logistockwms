"use client";

import { Edit, X, Loader2 } from "lucide-react";
import type { Product } from "./types";

interface ProductEditModalProps {
  editingProduct: Product;
  setEditingProduct: (product: Product | null) => void;
  handleUpdateProduct: (e: React.FormEvent) => void;
  editLoading: boolean;
}

export default function ProductEditModal({
  editingProduct,
  setEditingProduct,
  handleUpdateProduct,
  editLoading,
}: ProductEditModalProps) {
  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in"
      onClick={() => setEditingProduct(null)}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col overflow-hidden animate-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <h2 className="text-lg font-black text-slate-800 flex items-center gap-2">
            <Edit size={18} className="text-[#dc3545]" /> Ürünü Düzenle
          </h2>
          <button
            onClick={() => setEditingProduct(null)}
            className="p-2 text-slate-400 hover:text-slate-700 bg-white border border-slate-200 rounded-md"
          >
            <X size={16} />
          </button>
        </div>
        <form onSubmit={handleUpdateProduct} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600">
                Barkod
              </label>
              <input
                type="text"
                required
                className="w-full h-10 px-3 border border-slate-300 rounded-md font-mono text-sm bg-slate-50 text-slate-500 cursor-not-allowed shadow-inner"
                value={editingProduct.barcode}
                readOnly
                title="Barkod değiştirilemez"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600">
                SKU
              </label>
              <input
                type="text"
                className="w-full h-10 px-3 border border-slate-300 rounded-md text-sm outline-none focus:border-[#dc3545] shadow-sm transition-colors"
                value={editingProduct.sku || ""}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    sku: e.target.value,
                  })
                }
              />

            </div>
            <div className="space-y-1 col-span-2">
              <label className="text-xs font-bold text-slate-600">
                Ürün Adı *
              </label>
              <input
                type="text"
                required
                className="w-full h-10 px-3 border border-slate-300 rounded-md text-sm outline-none focus:border-[#dc3545] font-bold shadow-sm transition-colors"
                value={editingProduct.name}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    name: e.target.value,
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600">
                Kategori
              </label>
              <input
                type="text"
                className="w-full h-10 px-3 border border-slate-300 rounded-md text-sm outline-none focus:border-[#dc3545] shadow-sm transition-colors"
                value={editingProduct.category || ""}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    category: e.target.value,
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600">
                Görsel URL
              </label>
              <input
                type="url"
                className="w-full h-10 px-3 border border-slate-300 rounded-md text-sm outline-none focus:border-[#dc3545] shadow-sm transition-colors"
                value={editingProduct.image_url || ""}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    image_url: e.target.value,
                  })
                }
              />
            </div>
          </div>
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                className="w-4 h-4 text-[#dc3545] rounded border-slate-300 focus:ring-[#dc3545]"
                checked={editingProduct.is_consumable}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    is_consumable: e.target.checked,
                  })
                }
              />
              <span className="text-sm font-bold text-slate-700 select-none">
                Bu bir Sarf Malzemedir
              </span>
            </label>
            {editingProduct.is_consumable && (
              <div className="flex items-center gap-2 animate-in fade-in slide-in-from-right-4">
                <label className="text-xs font-bold text-amber-600">
                  Max Sipariş:
                </label>
                <input
                  type="number"
                  min="0"
                  className="w-24 h-9 px-2 border border-amber-300 bg-amber-50 rounded-md text-sm font-bold outline-none focus:border-amber-500 shadow-sm transition-colors"
                  value={editingProduct.max_order_limit || 0}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      max_order_limit: parseInt(e.target.value) || 0,
                    })
                  }
                />
              </div>
            )}
          </div>
          <div className="pt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setEditingProduct(null)}
              className="px-4 py-2 border border-slate-300 text-slate-700 font-bold rounded-lg hover:bg-slate-50 transition-colors shadow-sm"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={editLoading}
              className="px-6 py-2 bg-[#dc3545] text-white font-bold rounded-lg hover:bg-red-700 flex items-center gap-2 shadow-sm transition-colors"
            >
              {editLoading ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                "Değişiklikleri Kaydet"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

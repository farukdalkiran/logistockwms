"use client";

import { Loader2, AlertCircle, AlertTriangle } from "lucide-react";
import type { Product } from "./types";

interface ArchiveProductModalProps {
  productToDelete: Product;
  setProductToDelete: (product: Product | null) => void;
  executeDelete: () => void;
  deleteLoading: boolean;
}

export function ArchiveProductModal({
  productToDelete,
  setProductToDelete,
  executeDelete,
  deleteLoading,
}: ArchiveProductModalProps) {
  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in"
      onClick={() => setProductToDelete(null)}
    >
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-md flex flex-col overflow-hidden animate-in zoom-in-95 p-6 border-t-4 border-[#dc3545]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mb-4 mx-auto border-4 border-white shadow-sm">
          <AlertCircle size={32} className="text-[#dc3545]" />
        </div>
        <h2 className="text-xl font-black text-slate-800 text-center mb-2">
          Ürünü Arşivlemek İstediğinize Emin Misiniz?
        </h2>
        <p className="text-sm text-slate-500 text-center mb-6 leading-relaxed">
          <strong className="text-slate-800 block mb-2 text-base bg-slate-50 p-2 rounded border border-slate-100">
            {productToDelete.barcode} - {productToDelete.name}
          </strong>
          Kart pasife alınacak; stok ve sipariş geçmişi korunacaktır.{" "}
          <span className="text-[#dc3545] font-bold block mt-1">
            Bu işlem geri alınamaz.
          </span>
        </p>
        <div className="flex gap-3 w-full">
          <button
            type="button"
            onClick={() => setProductToDelete(null)}
            className="flex-1 py-2.5 border border-slate-300 text-slate-700 font-bold rounded-lg hover:bg-slate-50 transition-colors shadow-sm"
          >
            İptal
          </button>
          <button
            type="button"
            onClick={executeDelete}
            disabled={deleteLoading}
            className="flex-1 py-2.5 bg-[#dc3545] text-white font-bold rounded-lg hover:bg-red-700 transition-colors flex items-center justify-center gap-2 shadow-sm"
          >
            {deleteLoading ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              "Arşivle"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

interface BulkArchiveModalProps {
  selectedCount: number;
  setIsBulkDeleteModalOpen: (open: boolean) => void;
  executeBulkDelete: () => void;
  bulkDeleteLoading: boolean;
}

export function BulkArchiveModal({
  selectedCount,
  setIsBulkDeleteModalOpen,
  executeBulkDelete,
  bulkDeleteLoading,
}: BulkArchiveModalProps) {
  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in"
      onClick={() => setIsBulkDeleteModalOpen(false)}
    >
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-md flex flex-col overflow-hidden animate-in zoom-in-95 p-6 border-t-4 border-[#dc3545]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mb-4 mx-auto border-4 border-white shadow-sm">
          <AlertTriangle size={32} className="text-[#dc3545]" />
        </div>
        <h2 className="text-xl font-black text-slate-800 text-center mb-2">
          Toplu Arşivleme İşlemi
        </h2>
        <p className="text-sm text-slate-500 text-center mb-6 leading-relaxed">
          Seçili{" "}
          <strong className="text-slate-800 font-bold">
            {selectedCount}
          </strong>{" "}
          kaydı arşivlemek istediğinize emin misiniz? Geçmiş kayıtlar korunacaktır.{" "}
          <span className="text-[#dc3545] font-bold block mt-1">
            Bu işlem geri alınamaz.
          </span>
        </p>
        <div className="flex gap-3 w-full">
          <button
            type="button"
            onClick={() => setIsBulkDeleteModalOpen(false)}
            className="flex-1 py-2.5 border border-slate-300 text-slate-700 font-bold rounded-lg hover:bg-slate-50 transition-colors shadow-sm"
          >
            İptal
          </button>
          <button
            type="button"
            onClick={executeBulkDelete}
            disabled={bulkDeleteLoading}
            className="flex-1 py-2.5 bg-[#dc3545] text-white font-bold rounded-lg hover:bg-red-700 transition-colors flex items-center justify-center gap-2 shadow-sm"
          >
            {bulkDeleteLoading ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              "Seçilenleri Arşivle"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

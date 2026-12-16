"use client";

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { Trash2 } from "lucide-react";
import type { Product } from "./product-table/types";
import ProductTableToolbar from "./product-table/ProductTableToolbar";
import ProductDataTable from "./product-table/ProductDataTable";
import ProductTablePagination from "./product-table/ProductTablePagination";
import ImageZoomModal from "./product-table/ImageZoomModal";
import ProductEditModal from "./product-table/ProductEditModal";
import {
  ArchiveProductModal,
  BulkArchiveModal,
} from "./product-table/ArchiveConfirmModals";

export default function ProductsTable({
  externalRefresh = 0,
}: {
  externalRefresh?: number;
}) {
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [showArchived, setShowArchived] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<
    { name: string; isConsumable: boolean }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);

  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const [filters, setFilters] = useState({ category: "all", type: "all" });
  const [sortConfig, setSortConfig] = useState({
    key: "lgs_id",
    direction: "desc",
  });

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editLoading, setEditLoading] = useState(false);

  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState(false);
  const [bulkDeleteLoading, setBulkDeleteLoading] = useState(false);

  const [zoomedImage, setZoomedImage] = useState<string | null>(null);

  const isFilterActive = Object.values(filters).some((v) => v !== "all");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 500);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const fetchCategories = async () => {
    try {
      const { data: catData } = await supabase
        .from("products")
        .select("category, is_consumable")
        .eq("is_active", true);

      if (catData) {
        const validCats = catData.filter((d) => d.category);
        const uniqueCats = Array.from(
          new Set(
            validCats.map((c) =>
              JSON.stringify({
                name: c.category,
                isConsumable: c.is_consumable,
              }),
            ),
          ),
        ).map((c) => JSON.parse(c));

        setCategories(uniqueCats);
      }
    } catch (error) {
      console.error("Kategori Hatası:", error);
    }
  };

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase.from("products").select("*", { count: "exact" }).eq("is_active", !showArchived);

      if (debouncedSearch) {
        // İsim, SKU, Ana Barkod veya Alternatif Barkod Dizisinde (exact match) arama
        const safeSearch = debouncedSearch.replace(/[^\p{L}\p{N}\s-]/gu, "").trim();
        if (safeSearch) query = query.or(
          `barcode.ilike.%${safeSearch}%,sku.ilike.%${safeSearch}%,name.ilike.%${safeSearch}%,alt_barcodes.cs.{${safeSearch.replace(/\s/g, "")}}`,
        );
      }
      if (filters.category !== "all")
        query = query.eq("category", filters.category);
      if (filters.type === "consumable")
        query = query.eq("is_consumable", true);
      if (filters.type === "commercial")
        query = query.eq("is_consumable", false);

      const from = (page - 1) * rowsPerPage;
      const to = from + rowsPerPage - 1;
      query = query.order(sortConfig.key, { ascending: sortConfig.direction === "asc" });
      if (sortConfig.key !== "lgs_id") query = query.order("lgs_id", { ascending: false });
      query = query.range(from, to);

      const { data, count, error } = await query;
      if (error) throw error;
      setProducts(data || []);
      if (count !== null) setTotalCount(count);
    } catch (error) {
      console.error("Tablo Hatası:", error);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, filters, sortConfig, page, rowsPerPage, showArchived]);

  useEffect(() => {
    fetchCategories();
    fetchProducts();
  }, [fetchProducts, refreshTrigger, externalRefresh]);

  const handleSuccess = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  const handleSort = (key: string) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  const handleSelectAll = () =>
    setSelectedIds(
      selectedIds.length === products.length && products.length > 0
        ? []
        : products.map((p) => p.id),
    );
  const handleSelectRow = (id: string) =>
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((rId) => rId !== id) : [...prev, id],
    );

  const availableCategories = Array.from(
    new Set(
      categories
        .filter((c) =>
          filters.type === "all"
            ? true
            : filters.type === "consumable"
              ? c.isConsumable
              : !c.isConsumable,
        )
        .map((c) => c.name),
    ),
  );

  const exportToCSV = async () => {
    setLoading(true);
    try {
      let allExportData: any[] = [];
      let from = 0;
      const step = 1000;
      let fetchMore = true;

      while (fetchMore) {
        let query = supabase
          .from("products")
          .select("*")
          .eq("is_active", true)
          .range(from, from + step - 1);
        if (debouncedSearch)
          query = query.or(
            `barcode.ilike.%${debouncedSearch}%,sku.ilike.%${debouncedSearch}%,name.ilike.%${debouncedSearch}%`,
          );
        if (filters.category !== "all")
          query = query.eq("category", filters.category);
        if (filters.type === "consumable")
          query = query.eq("is_consumable", true);
        if (filters.type === "commercial")
          query = query.eq("is_consumable", false);

        const { data, error } = await query;
        if (error) throw error;

        if (data && data.length > 0) {
          allExportData = [...allExportData, ...data];
          from += step;
        } else {
          fetchMore = false;
        }
      }

      const headers = [
        "ID",
        "Barkod",
        "SKU",
        "Ürün Adı",
        "Kategori",
        "Sınıf",
        "Max Sipariş",
      ];
      const csvRows = allExportData.map(
        (p) =>
          `"${p.id}";"${p.barcode}";"${p.sku || ""}";"${p.name.replace(/"/g, '""')}";"${p.category || ""}";"${p.is_consumable ? "Sarf Malzeme" : "Ürün"}";"${p.max_order_limit || 0}"`,
      );

      const csvContent =
        "\uFEFF" + headers.join(";") + "\n" + csvRows.join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `LogiStock_Urunler_${new Date().toISOString().split("T")[0]}.csv`;
      link.click();
    } catch (error) {
      console.error("Export hatası:", error);
      alert("Dışa aktarma sırasında bir hata oluştu.");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    const name = editingProduct.name.trim().replace(/\s+/g, " ");
    const sku = (editingProduct.sku || "").trim().toUpperCase();
    if (!name) { alert("Ürün adı boş olamaz."); return; }
    setEditLoading(true);
    try {
      const [skuResult, nameResult] = await Promise.all([
        sku ? supabase.from("products").select("id,name").ilike("sku", sku).neq("id", editingProduct.id).limit(1)
          : Promise.resolve({ data: [] as { id: string; name: string }[], error: null }),
        supabase.from("products").select("id,name,is_consumable")
          .ilike("name", name).neq("id", editingProduct.id).limit(30),
      ]);
      if (skuResult.error || nameResult.error) throw new Error(skuResult.error?.message || nameResult.error?.message);
      if (skuResult.data?.length) throw new Error(`SKU başka üründe kullanılıyor: ${skuResult.data[0].name}`);
      const duplicate = nameResult.data?.find((item) =>
        item.is_consumable === editingProduct.is_consumable &&
        item.name.trim().toLocaleLowerCase("tr-TR") === name.toLocaleLowerCase("tr-TR"));
      if (duplicate) throw new Error(`Aynı isimde ürün kartı var: ${duplicate.name}`);
      const { error } = await supabase.from("products").update({
        sku: sku || null,
        name,
        category: editingProduct.category,
        image_url: editingProduct.image_url,
        is_consumable: editingProduct.is_consumable,
        max_order_limit: editingProduct.is_consumable ? editingProduct.max_order_limit : 0,
      }).eq("id", editingProduct.id);
      if (error) throw new Error(error.code === "23505" ? "Barkod veya SKU zaten kullanılıyor." : error.message);
      setEditingProduct(null);
      handleSuccess();
    } catch (error) {
      alert("Güncelleme engellendi: " + (error instanceof Error ? error.message : "Bilinmeyen hata"));
    } finally {
      setEditLoading(false);
    }
  };

  // Stok ve hareket geçmişi referanslarını korumak için kalıcı DELETE yerine arşivle.
  const executeDelete = async () => {
    if (!productToDelete) return;
    setDeleteLoading(true);
    const { error } = await supabase.from("products")
      .update({ is_active: false }).eq("id", productToDelete.id);
    if (!error) {
      setProductToDelete(null);
      setSelectedIds((prev) => prev.filter((id) => id !== productToDelete.id));
      handleSuccess();
    } else alert("Arşivleme hatası: " + error.message);
    setDeleteLoading(false);
  };

  const executeBulkDelete = async () => {
    if (!selectedIds.length) return;
    setBulkDeleteLoading(true);
    const { error } = await supabase.from("products")
      .update({ is_active: false }).in("id", selectedIds);
    if (!error) {
      setIsBulkDeleteModalOpen(false);
      setSelectedIds([]);
      handleSuccess();
    } else alert("Toplu arşivleme hatası: " + error.message);
    setBulkDeleteLoading(false);
  };

  const restoreArchivedProduct = async (id: string) => {
    const { error } = await supabase.from("products").update({ is_active: true }).eq("id", id);
    if (error) alert("Kart yeniden etkinleştirilemedi: " + error.message);
    else handleSuccess();
  };

  return (
    <div className="flex flex-col h-full w-full">
      <div className="flex-1 min-h-0 bg-white rounded-sm shadow-sm border border-slate-200 flex flex-col overflow-hidden">
        {/* ================================================================= */}
        {/* BİRLEŞİK KONTROL MERKEZİ (FERAH, AYDINLIK VE YÜKSEK KONTRASTLI) */}
        {/* ================================================================= */}
        <ProductTableToolbar
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          setPage={setPage}
          showArchived={showArchived}
          setShowArchived={setShowArchived}
          setSelectedIds={setSelectedIds}
          exportToCSV={exportToCSV}
          handleSuccess={handleSuccess}
          loading={loading}
          filters={filters}
          setFilters={setFilters}
          availableCategories={availableCategories}
          sortConfig={sortConfig}
          setSortConfig={setSortConfig}
        />

        {/* TOPLU İŞLEM ÇUBUĞU */}
        {selectedIds.length > 0 && !showArchived && (
          <div className="bg-red-50 px-4 py-2 border-b border-red-100 flex items-center justify-between animate-in fade-in slide-in-from-top-2 shrink-0">
            <span className="text-sm font-bold text-[#dc3545]">
              {selectedIds.length} kayıt seçildi
            </span>
            <button
              onClick={() => setIsBulkDeleteModalOpen(true)}
              className="text-xs font-bold px-3 py-1.5 bg-red-600 text-white rounded hover:bg-red-700 shadow-sm transition-all flex items-center gap-1.5"
            >
              <Trash2 size={14} /> Toplu Arşivle
            </button>
          </div>
        )}

        {/* TABLO GÖVDESİ */}
        <ProductDataTable
          products={products}
          loading={loading}
          selectedIds={selectedIds}
          sortConfig={sortConfig}
          showArchived={showArchived}
          handleSelectAll={handleSelectAll}
          handleSort={handleSort}
          handleSelectRow={handleSelectRow}
          setZoomedImage={setZoomedImage}
          restoreArchivedProduct={restoreArchivedProduct}
          setEditingProduct={setEditingProduct}
          setProductToDelete={setProductToDelete}
        />

        {/* TABLO SAYFALAMA */}
        <ProductTablePagination
          page={page}
          setPage={setPage}
          rowsPerPage={rowsPerPage}
          setRowsPerPage={setRowsPerPage}
          totalCount={totalCount}
        />
      </div>

      {/* MODALLAR */}
      {zoomedImage && (
        <ImageZoomModal
          zoomedImage={zoomedImage}
          setZoomedImage={setZoomedImage}
        />
      )}

      {editingProduct && (
        <ProductEditModal
          editingProduct={editingProduct}
          setEditingProduct={setEditingProduct}
          handleUpdateProduct={handleUpdateProduct}
          editLoading={editLoading}
        />
      )}

      {productToDelete && (
        <ArchiveProductModal
          productToDelete={productToDelete}
          setProductToDelete={setProductToDelete}
          executeDelete={executeDelete}
          deleteLoading={deleteLoading}
        />
      )}

      {isBulkDeleteModalOpen && (
        <BulkArchiveModal
          selectedCount={selectedIds.length}
          setIsBulkDeleteModalOpen={setIsBulkDeleteModalOpen}
          executeBulkDelete={executeBulkDelete}
          bulkDeleteLoading={bulkDeleteLoading}
        />
      )}
    </div>
  );
}

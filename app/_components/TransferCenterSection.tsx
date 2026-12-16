// app/management/_components/TransferCenterSection.tsx
"use client";

import { useState } from "react";
import { getTransferDetailsServer } from "@/app/actions/dashboard";
import {
  exportTransferDetailCsv,
  exportTransferListCsv,
  normalizeStatus
} from "./transfer-center/helpers";
import { TransferDetailModal } from "./transfer-center/TransferDetailModal";
import { TransferListHeader } from "./transfer-center/TransferListHeader";
import { TransferSparkline } from "./transfer-center/TransferSparkline";
import { TransferStatusFilters } from "./transfer-center/TransferStatusFilters";
import { TransferTable } from "./transfer-center/TransferTable";
import type { TransferData, TransferFullDetail } from "./transfer-center/types";

export type { TransferData } from "./transfer-center/types";

interface Props {
  recentTransfers: TransferData[];
  getStatusStyle: (status: string) => string;
  getStatusText: (status: string) => string;
}

export function TransferCenterSection({
  recentTransfers,
  getStatusStyle,
  getStatusText
}: Props) {
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Pop-up (Modal) State'leri
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [modalLoading, setModalLoading] = useState<boolean>(false);
  const [selectedSummary, setSelectedSummary] = useState<TransferData | null>(null);
  const [transferDetail, setTransferDetail] = useState<TransferFullDetail | null>(null);
  const [activeTab, setActiveTab] = useState<"ITEMS" | "TIMELINE">("ITEMS");

  const tStats = {
    yolda: recentTransfers.filter((t) => normalizeStatus(t.status) === "YOLDA").length,
    toplaniyor: recentTransfers.filter((t) => normalizeStatus(t.status) === "TOPLANIYOR").length,
    bekliyor: recentTransfers.filter((t) => normalizeStatus(t.status) === "BEKLIYOR").length,
    tamamlandi: recentTransfers.filter((t) => normalizeStatus(t.status) === "TAMAMLANDI").length
  };

  // Tablo Filtreleme
  const filteredTransfers = recentTransfers.filter((tx) => {
    const normStatus = normalizeStatus(tx.status);
    const matchesStatus = statusFilter === "ALL" || normStatus === statusFilter;
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      tx.transfer_code?.toLowerCase().includes(q) ||
      tx.from_branch_name?.toLowerCase().includes(q) ||
      tx.to_branch_name?.toLowerCase().includes(q) ||
      tx.picker_name?.toLowerCase().includes(q);

    return matchesStatus && matchesSearch;
  });

  // Pop-up Açma ve Veriyi Sunucudan Çekme
  const handleOpenDetail = async (tx: TransferData) => {
    setSelectedSummary(tx);
    setIsModalOpen(true);
    setModalLoading(true);
    setActiveTab("ITEMS");
    setTransferDetail(null);

    const res = await getTransferDetailsServer(tx.id);
    if (res.success && res.data) {
      setTransferDetail(res.data as TransferFullDetail);
    }
    setModalLoading(false);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedSummary(null);
    setTransferDetail(null);
  };

  // 1. ANA TRANSFER LİSTESİNİ EXCEL (CSV) OLARAK İNDİRME
  const handleExportTransferListExcel = () => {
    exportTransferListCsv(filteredTransfers, getStatusText);
  };

  // 2. SEÇİLİ TRANSFERİN DETAYLI ÜRÜN VE PERSONEL LİSTESİNİ EXCEL OLARAK İNDİRME (ID'SİZ)
  const handleExportDetailItemsExcel = () => {
    exportTransferDetailCsv(transferDetail, getStatusText);
  };

  // Pop-up İçi Toplam Hesaplamaları
  const itemTotals = transferDetail?.items.reduce(
    (acc, item) => {
      acc.requested += item.requested_qty;
      acc.approved += item.approved_qty;
      acc.sent += item.sent_qty;
      acc.received += item.received_qty;
      if (
        transferDetail.actors.completer.isCompleted &&
        item.sent_qty !== item.received_qty
      ) {
        acc.discrepancies += 1;
      }
      return acc;
    },
    { requested: 0, approved: 0, sent: 0, received: 0, discrepancies: 0 }
  ) || { requested: 0, approved: 0, sent: 0, received: 0, discrepancies: 0 };

  return (
    <>
      <div className="lg:col-span-8 bg-white border border-slate-300 shadow-lg shadow-slate-200/70 rounded-md flex flex-col w-full h-[600px] overflow-hidden">
        {/* 1. Header, Arama Çubuğu ve Liste Excel Butonu */}
        <TransferListHeader
          filteredTransfers={filteredTransfers}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          handleExportTransferListExcel={handleExportTransferListExcel}
        />

        {/* 2. İnteraktif İstatistik ve Filtre Butonları */}
        <TransferStatusFilters
          tStats={tStats}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
        />

        {/* 3. Tıklanabilir Sparkline Grafiği */}
        <TransferSparkline
          recentTransfers={recentTransfers}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          handleOpenDetail={handleOpenDetail}
        />

        {/* 4. Detaylı Transfer Tablosu */}
        <TransferTable
          filteredTransfers={filteredTransfers}
          getStatusStyle={getStatusStyle}
          getStatusText={getStatusText}
          handleOpenDetail={handleOpenDetail}
        />
      </div>

      {/* =====================================================================
          AÇILIR TRANSFER DETAY POP-UP (ID GİZLİLİĞİ + GERÇEK STATÜ KUTULARI)
          ===================================================================== */}
      {isModalOpen && (
        <TransferDetailModal
          handleCloseModal={handleCloseModal}
          selectedSummary={selectedSummary}
          transferDetail={transferDetail}
          modalLoading={modalLoading}
          getStatusStyle={getStatusStyle}
          getStatusText={getStatusText}
          handleExportDetailItemsExcel={handleExportDetailItemsExcel}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          itemTotals={itemTotals}
        />
      )}
    </>
  );
}
import type { TransferData, TransferFullDetail } from "./types";

export const normalizeStatus = (s: string) => s?.toUpperCase().replace("İ", "I") || "";

// 1. ANA TRANSFER LİSTESİNİ EXCEL (CSV) OLARAK İNDİRME
export function exportTransferListCsv(
  filteredTransfers: TransferData[],
  getStatusText: (status: string) => string
) {
  if (filteredTransfers.length === 0) return;

  const headers = [
    "Transfer Kodu",
    "Kaynak Şube",
    "Hedef Şube",
    "Toplayan Personel",
    "Durum",
    "Oluşturulma Tarihi"
  ];

  const rows = filteredTransfers.map((tx) => [
    tx.transfer_code || "-",
    tx.from_branch_name || "-",
    tx.to_branch_name || "-",
    tx.picker_name || "-",
    getStatusText(tx.status),
    tx.created_at ? new Date(tx.created_at).toLocaleString("tr-TR") : "-"
  ]);

  const csvContent =
    "\uFEFF" +
    [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(";")
      )
      .join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute(
    "download",
    `LogiStock_Transfer_Listesi_${new Date().toISOString().slice(0, 10)}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// 2. SEÇİLİ TRANSFERİN DETAYLI ÜRÜN VE PERSONEL LİSTESİNİ EXCEL OLARAK İNDİRME (ID'SİZ)
export function exportTransferDetailCsv(
  transferDetail: TransferFullDetail | null,
  getStatusText: (status: string) => string
) {
  if (!transferDetail) return;

  const metaRows = [
    ["TRANSFER DETAY RAPORU", transferDetail.transfer_code],
    ["Rota", `${transferDetail.from_branch} -> ${transferDetail.to_branch}`],
    ["Durum", getStatusText(transferDetail.status)],
    ["1. Oluşturan", transferDetail.actors.creator.name],
    [
      "2. Depoda Toplayan",
      transferDetail.actors.picker.isAssigned
        ? transferDetail.actors.picker.name
        : "Henüz Atanmadı"
    ],
    [
      "3. Teslim Sayımını Tamamlayan",
      transferDetail.actors.completer.isCompleted
        ? transferDetail.actors.completer.name
        : "-"
    ],
    []
  ];

  const itemHeaders = [
    "Barkod",
    "SKU",
    "Ürün Adı",
    "Kategori",
    "Tür",
    "Talep Edilen Adet",
    "Onaylanan Adet",
    "Sevk Edilen Adet",
    "Sayılan (Teslim) Adet",
    "Fark"
  ];

  const itemRows = transferDetail.items.map((item) => [
    item.barcode,
    item.sku,
    item.name,
    item.category,
    item.is_consumable ? "SARF MALZEME" : "TİCARİ ÜRÜN",
    item.requested_qty,
    item.approved_qty,
    item.sent_qty,
    item.received_qty,
    transferDetail.actors.completer.isCompleted
      ? item.received_qty - item.sent_qty
      : "-"
  ]);

  const csvContent =
    "\uFEFF" +
    [...metaRows, itemHeaders, ...itemRows]
      .map((row) =>
        row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(";")
      )
      .join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute(
    "download",
    `Transfer_${transferDetail.transfer_code}_Urun_Detaylari.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

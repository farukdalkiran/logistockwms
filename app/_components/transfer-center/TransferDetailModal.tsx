import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Download,
  ScanLine,
  X
} from "lucide-react";
import { TransferActorCards } from "./TransferActorCards";
import { TransferDetailSummaryBar } from "./TransferDetailSummaryBar";
import { TransferItemsTable } from "./TransferItemsTable";
import { TransferTimeline } from "./TransferTimeline";
import type {
  TransferData,
  TransferDetailTab,
  TransferFullDetail,
  TransferItemTotals
} from "./types";

interface TransferDetailModalProps {
  handleCloseModal: () => void;
  selectedSummary: TransferData | null;
  transferDetail: TransferFullDetail | null;
  modalLoading: boolean;
  getStatusStyle: (status: string) => string;
  getStatusText: (status: string) => string;
  handleExportDetailItemsExcel: () => void;
  activeTab: TransferDetailTab;
  setActiveTab: (tab: TransferDetailTab) => void;
  itemTotals: TransferItemTotals;
}

export function TransferDetailModal({
  handleCloseModal,
  selectedSummary,
  transferDetail,
  modalLoading,
  getStatusStyle,
  getStatusText,
  handleExportDetailItemsExcel,
  activeTab,
  setActiveTab,
  itemTotals
}: TransferDetailModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-6 animate-in fade-in duration-200 overflow-hidden"
      onClick={handleCloseModal}
    >
      <div
        className="bg-white border-2 border-slate-800 rounded-md shadow-2xl w-full max-w-5xl h-[88vh] max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* MODAL DARK INDUSTRIAL HEADER */}
        <div className="bg-[#0F172B] border-b-2 border-slate-800 border-l-[6px] border-l-[#dc3545] px-5 py-4 flex items-center justify-between gap-4 shrink-0">
          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-slate-900 border border-slate-700 px-3 py-1.5 rounded-sm flex items-center gap-2">
              <ScanLine className="w-4 h-4 text-[#dc3545]" />
              <span className="font-mono text-base font-black text-white tracking-wider">
                {selectedSummary?.transfer_code}
              </span>
            </div>

            {selectedSummary && (
              <span
                className={`px-2.5 py-1 border rounded-sm text-[10px] font-black uppercase tracking-widest ${getStatusStyle(
                  selectedSummary.status
                )}`}
              >
                {getStatusText(selectedSummary.status)}
              </span>
            )}

            <div className="hidden sm:flex items-center gap-2 text-xs font-black text-slate-300 uppercase bg-slate-900/90 border border-slate-800 px-3 py-1.5 rounded-sm">
              <span>{selectedSummary?.from_branch_name}</span>
              <ArrowRight size={14} className="text-[#dc3545]" />
              <span className="text-white">{selectedSummary?.to_branch_name}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {transferDetail && (
              <button
                type="button"
                onClick={handleExportDetailItemsExcel}
                className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-sm text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 transition-colors border border-emerald-500 cursor-pointer"
                title="Bu Transferin Ürün Listesini Excel Olarak İndir"
              >
                <Download size={14} />
                <span className="hidden sm:inline">LİSTEYİ EXCEL İNDİR</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCloseModal}
              className="w-9 h-9 rounded-sm bg-slate-800 hover:bg-[#dc3545] text-slate-300 hover:text-white flex items-center justify-center transition-colors border border-slate-700 cursor-pointer"
              title="Kapat"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* MODAL SCROLLABLE BODY */}
        {modalLoading ? (
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-3 bg-slate-50">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 bg-slate-400 rounded-full animate-bounce"></div>
              <div
                className="w-2.5 h-2.5 bg-[#dc3545] rounded-full animate-bounce"
                style={{ animationDelay: "150ms" }}
              ></div>
              <div
                className="w-2.5 h-2.5 bg-slate-400 rounded-full animate-bounce"
                style={{ animationDelay: "300ms" }}
              ></div>
            </div>
            <p className="text-[11px] font-black text-slate-500 uppercase tracking-widest font-mono">
              Transfer Kalemleri ve Operasyon Kayıtları Çözümleniyor...
            </p>
          </div>
        ) : transferDetail ? (
          <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-5 p-4 sm:p-6 bg-slate-50">
            {/* 1. OPERASYONEL SORUMLULUK ZİNCİRİ (ID'SİZ & GERÇEK DURUM DUYARLI) */}
            <TransferActorCards transferDetail={transferDetail} />

            {/* 2. MİKTAR VE SEKME ÖZET BARI */}
            <TransferDetailSummaryBar
              transferDetail={transferDetail}
              itemTotals={itemTotals}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
            />

            {/* SAYIM FARKI KRİTİK UYARISI */}
            {itemTotals.discrepancies > 0 && (
              <div className="bg-red-50 border border-red-300 border-l-4 border-l-[#dc3545] p-3 rounded-sm flex items-center gap-3 shrink-0">
                <AlertTriangle className="w-5 h-5 text-[#dc3545] shrink-0" />
                <p className="text-xs font-bold text-[#dc3545] uppercase tracking-wider">
                  DİKKAT: Bu transferde gönderilen (sent_qty) ile mağazada teslim alınan
                  (received_qty) arasında{" "}
                  <span className="underline font-black">
                    {itemTotals.discrepancies} kalemde sayım farkı
                  </span>{" "}
                  tespit edilmiştir!
                </p>
              </div>
            )}

            {/* 3. SEKME İÇERİĞİ: ÜRÜN MATRİSİ VEYA LOGLAR */}
            {activeTab === "ITEMS" ? (
              <TransferItemsTable transferDetail={transferDetail} />
            ) : (
              <TransferTimeline transferDetail={transferDetail} />
            )}
          </div>
        ) : (
          <div className="p-12 text-center text-xs font-bold uppercase text-[#dc3545]">
            Transfer detayı yüklenemedi.
          </div>
        )}

        {/* MODAL FOOTER */}
        <div className="bg-slate-100 border-t border-slate-300 px-5 py-3 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-[10px] font-mono text-slate-500">
            <Calendar size={13} />
            <span>
              Kayıt Tarihi:{" "}
              {selectedSummary?.created_at
                ? new Date(selectedSummary.created_at).toLocaleString("tr-TR")
                : "-"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {transferDetail && (
              <button
                type="button"
                onClick={handleExportDetailItemsExcel}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-widest rounded-sm transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Download size={14} /> EXCEL İNDİR
              </button>
            )}
            <button
              type="button"
              onClick={handleCloseModal}
              className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-black uppercase tracking-widest rounded-sm transition-colors cursor-pointer"
            >
              KAPAT
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

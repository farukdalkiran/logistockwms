import type React from "react";
import {
  AlertCircle,
  Barcode,
  ChevronDown,
  Loader2,
  RotateCcw,
  ScanLine,
  Search,
} from "lucide-react";
import { BTN, BTN_OUTLINE, CARD, INPUT, LABEL } from "./helpers";
import type { Profile } from "./types";

type ShipmentLookupCardProps = {
  files: Profile[];
  selectedFileId: string;
  setSelectedFileId: (value: string) => void;
  clearForm: () => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  deliveryNo: string;
  setDeliveryNo: (value: string) => void;
  loading: boolean;
  lookup: () => Promise<void>;
};

export default function ShipmentLookupCard({
  files,
  selectedFileId,
  setSelectedFileId,
  clearForm,
  inputRef,
  deliveryNo,
  setDeliveryNo,
  loading,
  lookup,
}: ShipmentLookupCardProps) {
  return (
    <div className={CARD}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-100 px-3 py-3 sm:px-4">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <ScanLine className="h-4 w-4 text-rose-600" /> 01 · Gönderi
          Sorgulama
        </h2>
        <span className="text-[11px] text-slate-500">
          Barkod / Delivery Number
        </span>
      </div>
      <div className="space-y-3 p-3 sm:p-4">
        <label className={LABEL} htmlFor="aras-file-select">
          Aktif dosya profili
        </label>
        <div className="relative min-w-0">
          <select
            id="aras-file-select"
            className={`${INPUT} appearance-none pr-9`}
            value={selectedFileId}
            onChange={(e) => {
              setSelectedFileId(e.target.value);
              clearForm();
            }}
          >
            <option value="">
              TÜM VERİTABANINDA ÇALIŞ · Otomatik profil tespiti
            </option>
            {files.map((file) => (
              <option value={file.id} key={file.id}>
                {file.filename}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-slate-400" />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <Barcode className="pointer-events-none absolute left-3 top-3 h-5 w-5 text-slate-400" />
            <input
              ref={inputRef}
              value={deliveryNo}
              onChange={(e) => setDeliveryNo(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !loading) {
                  e.preventDefault();
                  void lookup();
                }
              }}
              placeholder="Delivery Number okutun..."
              inputMode="numeric"
              autoComplete="off"
              className={`${INPUT} pl-10`}
              aria-label="Delivery Number"
            />
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void lookup()}
            className={`${BTN} w-full border-rose-700 bg-rose-600 text-white hover:bg-rose-700 sm:w-auto sm:min-w-[145px]`}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}{" "}
            Sorgula
          </button>
          <button
            type="button"
            onClick={clearForm}
            aria-label="Sorguyu temizle"
            className={`${BTN_OUTLINE} w-full sm:w-auto`}
          >
            <RotateCcw className="h-4 w-4" />
            <span className="sm:hidden">Temizle</span>
          </button>
        </div>
        <div className="flex items-start gap-2 text-xs leading-relaxed text-slate-500">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Global
          modda ilk eşleşmede dosya profili otomatik seçilir; başka profilde
          aramak için global moda dönün.
        </div>
      </div>
    </div>
  );
}

"use client";

import type { RefObject } from "react";
import { Camera, Check, ChevronDown, Loader2, ScanBarcode, Search, X } from "lucide-react";
import { TOUCH } from "./helpers";
import type { Profile } from "./types";

type ShipmentLookupCardProps = {
  files: Profile[];
  selectedFileId: string;
  onSelectFile: (id: string) => void;
  onClear: () => void;
  onOpenCamera: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
  deliveryNo: string;
  setDeliveryNo: (value: string) => void;
  loading: boolean;
  lookup: () => void;
  /** 1: sorgula, 2: kargo paneline kopyala, 3: üretilen barkodu kaydet */
  step: 1 | 2 | 3;
};

const STEPS = ["Gönderiyi sorgula", "Bilgileri kopyala", "Barkodu kaydet"];

export default function ShipmentLookupCard({
  files,
  selectedFileId,
  onSelectFile,
  onClear,
  onOpenCamera,
  inputRef,
  deliveryNo,
  setDeliveryNo,
  loading,
  lookup,
  step,
}: ShipmentLookupCardProps) {
  return (
    <section aria-label="Gönderi sorgulama" className="rounded-lg bg-slate-900 p-3 text-white shadow-md sm:p-4 md:sticky md:top-[calc(var(--navbar-height,98px)+6px)] md:z-20 md:before:absolute md:before:inset-x-0 md:before:-top-3 md:before:h-3 md:before:bg-slate-50">
      <form
        className="flex flex-col gap-2 md:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          lookup();
        }}
      >
        <div className="relative min-w-0 flex-1">
          <ScanBarcode className="pointer-events-none absolute left-3.5 top-1/2 h-6 w-6 -translate-y-1/2 text-slate-400" />
          <input
            ref={inputRef}
            value={deliveryNo}
            onChange={(event) => setDeliveryNo(event.target.value)}
            onFocus={(event) => event.target.select()}
            onKeyDown={(event) => {
              if (event.key === "Escape") onClear();
            }}
            placeholder="Delivery Number okutun"
            aria-label="Delivery Number"
            inputMode="numeric"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="h-14 w-full rounded-md border-2 border-transparent bg-white pl-12 pr-12 text-lg font-bold tabular-nums tracking-wide text-slate-900 outline-none placeholder:text-base placeholder:font-medium placeholder:tracking-normal placeholder:text-slate-400 focus:border-primary"
          />
          {deliveryNo && (
            <button
              type="button"
              onClick={onClear}
              aria-label="Sorguyu temizle"
              title="Temizle (Esc)"
              className="absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900 active:scale-100!"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={loading || !deliveryNo.trim()}
            className="inline-flex h-14 flex-1 items-center justify-center gap-2 rounded-md bg-primary px-6 text-base font-bold text-white hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed! disabled:bg-slate-700 disabled:text-slate-300 md:min-w-[140px]"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />} Sorgula
          </button>
          <button
            type="button"
            onClick={onOpenCamera}
            aria-label="Barkodu kamerayla okut"
            title="Kamerayla okut"
            className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-md border border-slate-600 text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <Camera className="h-5 w-5" />
          </button>
        </div>
      </form>

      <div className="mt-3 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative min-w-0 md:w-[340px]">
          <select
            aria-label="Aktif dosya profili"
            value={selectedFileId}
            onChange={(event) => onSelectFile(event.target.value)}
            className={`${TOUCH} h-11 w-full appearance-none truncate rounded-md border border-slate-600 bg-slate-800 pl-3 pr-9 text-base text-white outline-none focus:border-white md:text-sm`}
          >
            <option value="">Tüm profillerde ara (otomatik tespit)</option>
            {files.map((file) => (
              <option value={file.id} key={file.id}>{file.filename}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        </div>
        <ol className="flex gap-4 text-[13px] leading-5 lg:gap-6">
          {STEPS.map((label, index) => {
            const done = index + 1 < step;
            const current = index + 1 === step;
            return (
              <li key={label} aria-current={current ? "step" : undefined} className={`flex min-w-0 items-center gap-2 ${current ? "font-bold text-white" : "text-slate-400"}`}>
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${done ? "bg-emerald-600 text-white" : current ? "bg-white text-slate-900" : "border border-slate-600"}`}>
                  {done ? <Check className="h-3 w-3" /> : index + 1}
                </span>
                <span className={current ? "" : "max-lg:sr-only"}>{label}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

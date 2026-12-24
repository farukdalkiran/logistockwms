"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { TOUCH } from "./helpers";

export type CopyHandler = (value: string, label: string) => Promise<boolean>;

type CopyFieldProps = {
  label: string;
  value: string;
  /** Ekrandakinden farklı bir biçim kopyalanacaksa (ör. başında 0 olmayan telefon). */
  copyValue?: string;
  hint?: string;
  copy: CopyHandler;
};

/**
 * Kopyalanan alan, gönderi değişene kadar işaretli kalır: bilgiler kargo paneline tek tek
 * yapıştırılırken hangisinde kalındığı görülür. Değer değişirse işaret kendiliğinden kalkar.
 */
function useCopied(value: string, label: string, copy: CopyHandler) {
  const [copiedValue, setCopiedValue] = useState("");
  return {
    copied: Boolean(value) && copiedValue === value,
    handleCopy: async () => { if (await copy(value, label)) setCopiedValue(value); },
  };
}

const CopyMark = ({ copied }: { copied: boolean }) => (
  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded ${copied ? "bg-emerald-600 text-white" : "text-slate-400 group-hover:bg-slate-200 group-hover:text-slate-900"}`}>
    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
  </span>
);

const FOCUS = "focus-visible:relative focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-slate-900 disabled:cursor-default!";

/** Satırın tamamı kopyalama düğmesidir; küçük bir ikonu hedeflemek gerekmez. */
export default function CopyRow({ label, value, copyValue, hint, copy }: CopyFieldProps) {
  const { copied, handleCopy } = useCopied(copyValue ?? value, label, copy);
  return (
    <button
      type="button"
      disabled={!value}
      onClick={() => void handleCopy()}
      aria-label={value ? `${label}: ${value}. ${copied ? "Kopyalandı" : "Kopyala"}` : `${label} kayıtta yok`}
      className={`${TOUCH} ${FOCUS} group flex w-full min-w-0 items-center gap-3 bg-white px-3 py-2 text-left hover:bg-slate-50 disabled:hover:bg-white sm:px-4`}
    >
      <span className="w-[92px] shrink-0 text-[13px] leading-5 text-slate-500 sm:w-[104px]">{label}</span>
      <span className="min-w-0 flex-1">
        <span className={`block text-[15px] leading-6 wrap-anywhere ${value ? "font-semibold text-slate-900" : "text-slate-400"}`}>
          {value || "Kayıtta yok"}
        </span>
        {hint && value && <span className="block text-xs leading-5 text-slate-500">{hint}</span>}
      </span>
      {value && <CopyMark copied={copied} />}
    </button>
  );
}

/** İl, ilçe ve mahalle: kargo paneline en çok taşınan üç bilgi, büyük hedef olarak. */
export function CopyTile({ label, value, copyValue, copy }: CopyFieldProps) {
  const { copied, handleCopy } = useCopied(copyValue ?? value, label, copy);
  return (
    <button
      type="button"
      disabled={!value}
      onClick={() => void handleCopy()}
      aria-label={value ? `${label}: ${value}. ${copied ? "Kopyalandı" : "Kopyala"}` : `${label} belirlenemedi`}
      className={`${FOCUS} group flex min-h-14! w-full min-w-0 items-center gap-2 bg-white px-3 py-2.5 text-left hover:bg-slate-50 active:scale-100! disabled:hover:bg-white sm:items-start sm:px-4 sm:py-3`}
    >
      <span className="flex min-w-0 flex-1 items-center gap-3 sm:block">
        <span className="block w-[92px] shrink-0 text-[13px] leading-5 text-slate-500 sm:w-auto">{label}</span>
        <span className={`block min-w-0 leading-6 wrap-anywhere ${value ? "text-[17px] font-bold text-slate-900" : "text-[15px] text-slate-400"}`}>
          {value || "Belirlenemedi"}
        </span>
      </span>
      {value && <CopyMark copied={copied} />}
    </button>
  );
}

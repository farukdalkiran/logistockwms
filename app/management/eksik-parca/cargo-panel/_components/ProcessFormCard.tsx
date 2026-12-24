"use client";

import type { RefObject } from "react";
import { AlertTriangle, CheckCircle2, ClipboardPaste, Loader2, ScanBarcode, Undo2 } from "lucide-react";
import type { CargoProcessType } from "@/app/actions/aras-panel-v2";
import { CARD, LABEL, MISSING_OPTIONS, RETURN_OPTIONS, TOUCH } from "./helpers";
import type { Group } from "./types";

type ProcessFormCardProps = {
  group: Group | null;
  loading: boolean;
  saving: boolean;
  type: CargoProcessType;
  chooseType: (next: CargoProcessType) => void;
  trackingRef: RefObject<HTMLInputElement | null>;
  trackingNo: string;
  setTrackingNo: (value: string) => void;
  trackingError: string;
  onPaste: () => void;
  save: () => void;
  reason: string;
  setReason: (value: string) => void;
  extraNote: string;
  setExtraNote: (value: string) => void;
  canSave: boolean;
};

const TYPES = [
  { value: "success", label: "Gönderildi", Icon: CheckCircle2, tone: "text-emerald-600", action: "Barkodu kaydet" },
  { value: "missing", label: "Eksik bilgi", Icon: AlertTriangle, tone: "text-amber-600", action: "Eksik bilgi olarak kaydet" },
  { value: "returned", label: "İade", Icon: Undo2, tone: "text-primary", action: "İade olarak kaydet" },
] as const;

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900";

export default function ProcessFormCard({
  group,
  loading,
  saving,
  type,
  chooseType,
  trackingRef,
  trackingNo,
  setTrackingNo,
  trackingError,
  onPaste,
  save,
  reason,
  setReason,
  extraNote,
  setExtraNote,
  canSave,
}: ProcessFormCardProps) {
  if (!group) {
    return (
      <section aria-labelledby="process-title" aria-busy={loading} className={`${CARD} flex items-center gap-4 p-4`}>
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-500">
          {loading ? <Loader2 className="h-6 w-6 animate-spin" /> : <ScanBarcode className="h-6 w-6" />}
        </span>
        <div className="min-w-0">
          <h2 id="process-title" className="text-base font-bold text-slate-900">Barkod kaydı</h2>
          <p className="text-sm leading-6 text-slate-600">Gönderiyi okuttuğunuzda kayıt alanı burada açılır.</p>
        </div>
      </section>
    );
  }

  const locked = !group.canSave || saving;
  const noteRequired = type !== "success" && reason === "other";
  const action = TYPES.find((item) => item.value === type)!.action;
  const barcode = trackingNo.trim().toUpperCase();
  // Farklı biçimde barkod da kaydedilebilir; yalnızca yanlış okutmaya karşı hatırlatılır.
  const unusual = Boolean(barcode) && !trackingError && !barcode.startsWith("CPR");
  const frame = trackingError ? "border-rose-600 focus-within:ring-rose-100"
    : unusual ? "border-amber-500 focus-within:ring-amber-100"
    : barcode ? "border-emerald-600 focus-within:ring-emerald-100"
    : "border-slate-300 focus-within:border-primary focus-within:ring-primary/10";

  return (
    <form
      aria-labelledby="process-title"
      className={`${CARD} min-w-0`}
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      {/* Barkodun hangi gönderiye yazılacağı, kaydetmeden önce burada görünür. */}
      <div className="px-3 pt-4 sm:px-4">
        <h2 id="process-title" className="text-base font-bold text-slate-900">Barkod kaydı</h2>
        <p className="text-sm leading-6 text-slate-600 wrap-anywhere">
          <span className="font-semibold tabular-nums text-slate-900">{group.primary.delivery_number}</span> {group.primary.customer_name}
        </p>
        {!group.canSave && (
          <p role="alert" className="mt-1 text-sm font-medium leading-6 text-rose-700">
            Rolünüz kargo kaydı yapmaya yetkili değil. Bilgileri görüntüleyebilir ve kopyalayabilirsiniz.
          </p>
        )}
      </div>

      <div className="space-y-5 p-3 sm:p-4">
        <fieldset disabled={locked} className="disabled:opacity-60">
          <legend className="sr-only">İşlem sonucu</legend>
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
            {TYPES.map(({ value, label, Icon, tone }) => (
              <button
                key={value}
                type="button"
                aria-pressed={type === value}
                onClick={() => chooseType(value)}
                className={`${TOUCH} ${FOCUS} flex items-center justify-center gap-1.5 rounded-md px-1 text-[13px] leading-4 disabled:cursor-not-allowed! min-[400px]:text-sm ${type === value ? "bg-white font-bold text-slate-900 shadow-sm ring-1 ring-slate-200" : "font-semibold text-slate-600 hover:text-slate-900"}`}
              >
                <Icon className={`h-4 w-4 shrink-0 max-[339px]:hidden ${type === value ? tone : "text-slate-400"}`} /> {label}
              </button>
            ))}
          </div>
        </fieldset>

        {type === "success" ? (
          <div>
            <label className={LABEL} htmlFor="cargo-barcode">Kargo barkodu</label>
            <div className={`mt-1.5 flex h-14 items-center rounded-md border-2 bg-white focus-within:ring-4 ${frame} ${locked ? "bg-slate-100" : ""}`}>
              <ScanBarcode className="ml-3 h-6 w-6 shrink-0 text-slate-400" />
              <input
                ref={trackingRef}
                id="cargo-barcode"
                disabled={locked}
                autoComplete="off"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="done"
                aria-invalid={Boolean(trackingError)}
                aria-describedby="cargo-barcode-help"
                className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-[17px] font-bold uppercase tabular-nums text-slate-900 outline-none placeholder:text-base placeholder:font-medium placeholder:normal-case placeholder:text-slate-400"
                value={trackingNo}
                onChange={(event) => setTrackingNo(event.target.value)}
                placeholder="CPR..."
              />
              <button
                type="button"
                disabled={locked}
                onClick={onPaste}
                className={`${TOUCH} ${FOCUS} mr-1 inline-flex shrink-0 items-center gap-1.5 rounded px-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900`}
              >
                <ClipboardPaste className="h-5 w-5 min-[360px]:h-4 min-[360px]:w-4" /> <span className="max-[359px]:sr-only">Yapıştır</span>
              </button>
            </div>
            <p id="cargo-barcode-help" className={`mt-1.5 text-[13px] leading-5 ${trackingError ? "font-medium text-rose-700" : unusual ? "font-medium text-amber-800" : "text-slate-500"}`}>
              {trackingError || (unusual
                ? "Barkod CPR ile başlamıyor. Doğruysa kaydedebilirsiniz."
                : "Kargo panelinde üretilen barkodu yapıştırın veya okutun.")}
            </p>
          </div>
        ) : (
          <fieldset disabled={locked} className="disabled:opacity-60">
            <legend className={LABEL}>{type === "missing" ? "Eksik olan bilgi" : "İade sebebi"}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {(type === "missing" ? MISSING_OPTIONS : RETURN_OPTIONS).map((option) => (
                <label
                  key={option.value}
                  className={`flex min-h-11 cursor-pointer items-center rounded-md border px-3 py-1.5 text-sm leading-5 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-slate-900 ${reason === option.value ? "border-slate-900 bg-slate-900 font-semibold text-white" : "border-slate-300 bg-white font-medium text-slate-700 hover:border-slate-500"}`}
                >
                  <input
                    type="radio"
                    name="cargo-reason"
                    value={option.value}
                    checked={reason === option.value}
                    onChange={() => setReason(option.value)}
                    className="sr-only"
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <div>
          <label className={`${LABEL} flex items-baseline justify-between gap-3`} htmlFor="cargo-note">
            <span>Açıklama</span>
            <span className={`text-[13px] font-medium tabular-nums ${noteRequired ? "text-amber-800" : "text-slate-500"}`}>
              {extraNote ? `${extraNote.length}/500` : noteRequired ? "Zorunlu, en az 3 karakter" : "İsteğe bağlı"}
            </span>
          </label>
          <textarea
            id="cargo-note"
            value={extraNote}
            onChange={(event) => setExtraNote(event.target.value.slice(0, 500))}
            disabled={locked}
            rows={2}
            className="mt-1.5 block w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:bg-slate-100"
          />
        </div>
      </div>

      {/* Telefonda uzun formda bile kaydet düğmesi ekranda kalır. */}
      <div className="z-10 rounded-b-lg bg-white px-3 pb-3 max-md:sticky max-md:bottom-0 max-md:border-t max-md:border-slate-200 max-md:pt-3 sm:px-4 sm:pb-4">
        <button
          type="submit"
          disabled={!canSave}
          title="Kaydet (Ctrl + Enter)"
          className={`${FOCUS} inline-flex h-14 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-base font-bold text-white hover:bg-primary-hover active:scale-100! disabled:cursor-not-allowed! disabled:bg-slate-200 disabled:text-slate-500`}
        >
          {saving && <Loader2 className="h-5 w-5 animate-spin" />}
          {saving ? "Kaydediliyor" : action}
        </button>
        {(group.processed || group.count > 1) && (
          <p className="mt-2 text-center text-[13px] leading-5 text-slate-600">
            {group.processed && "Önceki kaydın üzerine yazılır. "}
            {group.count > 1 && `Bu profildeki ${group.count} satırın tamamına uygulanır.`}
          </p>
        )}
      </div>
    </form>
  );
}

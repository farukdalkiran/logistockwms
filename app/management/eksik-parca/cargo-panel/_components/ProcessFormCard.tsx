import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clipboard,
  Loader2,
  XCircle,
} from "lucide-react";
import type { CargoProcessType } from "@/app/actions/aras-panel-v2";
import {
  BTN,
  CARD,
  INPUT,
  LABEL,
  MISSING_LABELS,
  MISSING_OPTIONS,
  RETURN_LABELS,
  RETURN_OPTIONS,
} from "./helpers";
import type { Group } from "./types";

type ProcessFormCardProps = {
  group: Group | null;
  saving: boolean;
  type: CargoProcessType;
  chooseType: (next: CargoProcessType) => void;
  trackingNo: string;
  setTrackingNo: (value: string) => void;
  isValidTracking: boolean;
  save: () => Promise<void>;
  reason: string;
  setReason: (value: string) => void;
  extraNote: string;
  setExtraNote: (value: string) => void;
  canSave: boolean;
};

export default function ProcessFormCard({
  group,
  saving,
  type,
  chooseType,
  trackingNo,
  setTrackingNo,
  isValidTracking,
  save,
  reason,
  setReason,
  extraNote,
  setExtraNote,
  canSave,
}: ProcessFormCardProps) {
  return (
    <div className={`${CARD} min-w-0 overflow-hidden`}>
      <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-slate-900">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <Clipboard className="h-4 w-4 text-rose-600" /> 03 · İşlem Durumu
          ve Kayıt
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          İşlem tipine göre gereken alanlar otomatik belirlenir.
        </p>
      </div>
      <div className="space-y-4 p-3 sm:p-5">
        <fieldset disabled={!group || saving}>
          <legend className={LABEL}>İşlem sonucu</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {([
              { value: "success", label: "Gönderildi" },
              { value: "missing", label: "Eksik bilgi" },
              { value: "returned", label: "İade" },
            ] as const).map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={type === item.value}
                onClick={() => chooseType(item.value)}
                className={`min-h-11 rounded-[4px] border px-2 py-2 text-xs font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 ${type === item.value
                  ? "border-rose-600 bg-rose-50 text-rose-800"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-400"}`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </fieldset>
        <div
          className={`flex items-start gap-3 rounded-[4px] border p-3 ${type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : type === "missing" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-rose-200 bg-rose-50 text-rose-900"}`}
        >
          {type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          ) : type === "missing" ? (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          ) : (
            <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
          )}
          <div>
            <div className="text-sm font-bold">
              {type === "success"
                ? "Başarılı gönderim"
                : type === "missing"
                  ? "Eksik bilgi kaydı"
                  : "İade kaydı"}
            </div>
            <p className="mt-1 text-xs leading-relaxed">
              {type === "success"
                ? "Geçerli takip numarası zorunlu. Hata açıklaması takip alanına kabul edilmez."
                : type === "missing"
                  ? "missing_address = true kaydedilir. Açıklama yalnızca note alanına yazılır."
                  : "is_returned = true kaydedilir. Hata gerekçesi note alanına yazılır."}
            </p>
          </div>
        </div>
        {type === "success" ? (
          <div>
            <label className={LABEL} htmlFor="aras-tracking">
              Aras takip numarası <span className="text-rose-600">*</span>
            </label>
            <input
              id="aras-tracking"
              disabled={!group || saving}
              autoComplete="off"
              className={`${INPUT} mt-1.5 ${trackingNo && !isValidTracking ? "border-rose-400" : ""}`}
              value={trackingNo}
              onChange={(e) => setTrackingNo(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void save();
                }
              }}
              placeholder="Örn: CPR123456789012"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              En az 10 karakter, yalnızca harf/rakam. 5-6 haneli dahili
              kodlar engellenir.
            </p>
          </div>
        ) : (
          <div>
            <label className={LABEL} htmlFor="aras-reason">
              {type === "missing"
                ? "Eksik bilgi gerekçesi"
                : "İade gerekçesi"}{" "}
              <span className="text-rose-600">*</span>
            </label>
            <div className="relative mt-1.5">
              <select
                id="aras-reason"
                disabled={!group || saving}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className={`${INPUT} appearance-none pr-9`}
              >
                {(type === "missing"
                  ? MISSING_OPTIONS
                  : RETURN_OPTIONS
                ).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-slate-400" />
            </div>
          </div>
        )}
        <div>
          <label className={LABEL} htmlFor="aras-note">
            Ek açıklama{" "}
            {type !== "success" && reason === "other"
              ? "*"
              : "(isteğe bağlı)"}
          </label>
          <textarea
            id="aras-note"
            value={extraNote}
            onChange={(e) => setExtraNote(e.target.value.slice(0, 500))}
            disabled={!group || saving}
            rows={3}
            placeholder="Açıklama yazın..."
            className="mt-1.5 w-full resize-y rounded-[4px] border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100 disabled:bg-slate-100"
          />
          <div className="text-right text-[11px] text-slate-400">
            {extraNote.length}/500
          </div>
        </div>
        <div className="rounded-[4px] border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs leading-5 text-slate-600">
          <strong>Kayıt önizleme:</strong>{" "}
          {type === "success"
            ? `Takip no: ${trackingNo || "—"}`
            : type === "missing"
              ? `Eksik adres: EVET • ${MISSING_LABELS[reason] || "—"}`
              : `İade: EVET • ${RETURN_LABELS[reason] || "—"}`}
        </div>
        <button
          type="button"
          disabled={!canSave}
          onClick={() => void save()}
          className={`${BTN} h-12 w-full border-rose-700 bg-rose-600 text-white hover:bg-rose-700`}
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Check className="h-4 w-4" />
          )}{" "}
          {group?.processed ? "Kaydı Güncelle" : "İşlemi Kaydet"}{" "}
          <ArrowRight className="ml-auto h-4 w-4" />
        </button>
        <p className="text-center text-xs text-slate-500">
          Durum değişikliği, aktif profilin tüm eşleşen ERP satırlarına
          uygulanır.
        </p>
      </div>
    </div>
  );
}

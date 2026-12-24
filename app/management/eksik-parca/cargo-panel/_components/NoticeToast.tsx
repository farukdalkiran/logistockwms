import { AlertTriangle, BadgeCheck, Info, X } from "lucide-react";
import type { Notice } from "./types";

type NoticeToastProps = {
  notice: NonNullable<Notice>;
  setNotice: (value: Notice) => void;
};

const TONES = {
  success: "border-emerald-300 text-emerald-900",
  error: "border-rose-300 text-rose-900",
  info: "border-slate-300 text-slate-800",
};

/** Sağ alttaki destek düğmesini ve mobildeki kaydet çubuğunu kapatmaması için üstte durur. */
export default function NoticeToast({ notice, setNotice }: NoticeToastProps) {
  const Icon = notice.type === "error" ? AlertTriangle : notice.type === "success" ? BadgeCheck : Info;
  return (
    <div
      role={notice.type === "error" ? "alert" : "status"}
      className={`fixed inset-x-3 top-3 z-[9999] flex items-center gap-3 rounded-lg border bg-white py-1.5 pl-4 pr-1.5 text-sm font-medium shadow-xl sm:left-auto sm:right-5 sm:top-5 sm:max-w-md ${TONES[notice.type]}`}
    >
      <Icon className="h-5 w-5 shrink-0" />
      <span className="min-w-0 flex-1 py-1.5 leading-5 wrap-anywhere">{notice.message}</span>
      <button
        type="button"
        aria-label="Bildirimi kapat"
        onClick={() => setNotice(null)}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-slate-100"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

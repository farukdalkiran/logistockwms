import { AlertTriangle, BadgeCheck, X } from "lucide-react";
import type { Notice } from "./types";

type NoticeToastProps = {
  notice: NonNullable<Notice>;
  setNotice: (value: Notice) => void;
};

export default function NoticeToast({ notice, setNotice }: NoticeToastProps) {
  return (
    <div
      role="status"
      className={`fixed bottom-4 right-4 z-[9999] flex max-w-[calc(100vw-2rem)] items-start gap-2 rounded-[5px] border bg-white p-3.5 text-sm shadow-xl sm:max-w-md ${notice.type === "success" ? "border-emerald-300 text-emerald-800" : notice.type === "error" ? "border-rose-300 text-rose-800" : "border-slate-300 text-slate-800"}`}
    >
      {notice.type === "error" ? (
        <AlertTriangle className="h-4 w-4 shrink-0" />
      ) : (
        <BadgeCheck className="h-4 w-4 shrink-0" />
      )}
      <span className="flex-1 leading-5">{notice.message}</span>
      <button
        type="button"
        aria-label="Bildirimi kapat"
        onClick={() => setNotice(null)}
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

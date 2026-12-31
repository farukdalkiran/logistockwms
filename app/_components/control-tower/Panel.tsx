import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export const nf = new Intl.NumberFormat("tr-TR");

/** Başlıktaki simge ve üst yazının rengi; zemin her zaman beyazdır. */
const ACCENTS = {
  orange: { icon: "text-orange-600", eyebrow: "text-orange-700" },
  red: { icon: "text-[#dc3545]", eyebrow: "text-red-700" },
  emerald: { icon: "text-emerald-600", eyebrow: "text-emerald-700" },
  neutral: { icon: "text-slate-700", eyebrow: "text-slate-400" },
};

export function Panel({
  id,
  eyebrow,
  title,
  icon: Icon,
  actions,
  footer,
  className = "",
  accent = "neutral",
  children,
}: {
  id: string;
  eyebrow?: string;
  title: string;
  icon: LucideIcon;
  actions?: ReactNode;
  footer?: ReactNode;
  className?: string;
  accent?: keyof typeof ACCENTS;
  children: ReactNode;
}) {
  const tone = ACCENTS[accent];
  return (
    <section
      aria-labelledby={id}
      className={`flex min-w-0 flex-col overflow-hidden rounded-md border border-slate-200 bg-white shadow-sm ${className}`}
    >
      <header className="flex min-h-[56px] shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white ${tone.icon}`}>
            <Icon size={16} strokeWidth={2.2} />
          </span>
          <div className="min-w-0">
            {eyebrow && (
              <p className={`text-[9px] font-extrabold uppercase tracking-[0.16em] ${tone.eyebrow}`}>{eyebrow}</p>
            )}
            <h2 id={id} className="truncate text-[13px] font-extrabold text-slate-900">
              {title}
            </h2>
          </div>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </header>
      <div className="min-h-0 flex-1">{children}</div>
      {footer && (
        <footer className="border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[10px] font-medium text-slate-500">
          {footer}
        </footer>
      )}
    </section>
  );
}

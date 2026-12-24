import { CARD, TOUCH } from "./helpers";
import type { RecentItem } from "./types";

const TYPE_LABELS = {
  success: { text: "Gönderildi", tone: "text-emerald-700" },
  missing: { text: "Eksik bilgi", tone: "text-amber-700" },
  returned: { text: "İade", tone: "text-rose-700" },
};

/** Hatalı kaydı hemen düzeltebilmek için bu oturumdaki son işlemler. */
export default function RecentList({ items, onOpen }: { items: RecentItem[]; onOpen: (item: RecentItem) => void }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="recent-title" className={`${CARD} overflow-hidden`}>
      <h2 id="recent-title" className="px-3 pt-4 text-base font-bold text-slate-900 sm:px-4">Son kaydettikleriniz</h2>
      <p className="px-3 pb-3 text-sm leading-6 text-slate-600 sm:px-4">Düzeltmek için birini açın. Sayfa yenilenince liste temizlenir.</p>
      <ul className="divide-y divide-slate-100 border-t border-slate-200">
        {items.map((item) => (
          <li key={item.delivery}>
            <button type="button" onClick={() => onOpen(item)} className={`${TOUCH} flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-slate-50 sm:px-4`}>
              <span className="w-11 shrink-0 text-sm tabular-nums text-slate-500">{item.time}</span>
              <span className="min-w-0 flex-1 text-sm leading-5 wrap-anywhere">
                <span className="font-semibold tabular-nums text-slate-900">{item.delivery}</span>
                <span className="text-slate-600"> {item.name}</span>
                <span className="block text-[13px] text-slate-500">{item.detail}</span>
              </span>
              <span className={`shrink-0 text-sm font-semibold ${TYPE_LABELS[item.type].tone}`}>{TYPE_LABELS[item.type].text}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Copy, Loader2, Search } from "lucide-react";
import type { PostalPlace } from "@/lib/postal-match";
import type { CopyHandler } from "./CopyRow";
import { CARD, INPUT, TOUCH, getJson, placeLabel } from "./helpers";

type Regions = { date: string; count: number; regions: { province: string; districts: string[] }[] };
type Results = { total: number; places: PostalPlace[] };

type PostalFinderProps = {
  /** Gönderide mahalle bulunamadığında il/ilçe hazır gelir ve ilçenin mahalleleri listelenir. */
  initialProvince?: string;
  initialDistrict?: string;
  onPick?: (place: PostalPlace) => void;
  copy: CopyHandler;
};

export default function PostalFinder({ initialProvince = "", initialDistrict = "", onPick, copy }: PostalFinderProps) {
  const [regions, setRegions] = useState<Regions | null>(null);
  const [province, setProvince] = useState(initialProvince);
  const [district, setDistrict] = useState(initialDistrict);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Results | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getJson<Regions>("/api/management/postal-codes", controller.signal)
      .then(setRegions)
      .catch((reason) => { if (!controller.signal.aborted) setError(reason.message); });
    return () => controller.abort();
  }, []);

  const text = query.trim();
  const active = text.length >= 2 || Boolean(province && district);
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const params = new URLSearchParams();
        if (text.length >= 2) params.set("q", text);
        if (province) params.set("il", province);
        if (district) params.set("ilce", district);
        setResults(await getJson<Results>(`/api/management/postal-codes?${params}`, controller.signal));
        setError("");
      } catch (reason) {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Arama yapılamadı.");
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 180);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [active, text, province, district]);

  const districts = regions?.regions.find((item) => item.province === province)?.districts ?? [];
  const shown = active ? results : null;

  return (
    <section aria-labelledby="postal-finder-title" className={`${CARD} overflow-hidden`}>
      <div className="p-3 sm:p-4">
        <h2 id="postal-finder-title" className="text-base font-bold text-slate-900">Posta kodu bul</h2>
        <p className="mt-0.5 text-sm leading-6 text-slate-600">
          Mahalle, köy, ilçe ya da posta kodu yazın. {regions ? `Resmî PTT listesi, ${regions.count.toLocaleString("tr-TR")} mahalle ve köy (${new Date(regions.date).toLocaleDateString("tr-TR")}).` : ""}
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <div className="relative min-w-0 sm:col-span-2 lg:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Göztepe veya 34730"
              aria-label="Mahalle, ilçe veya posta kodu ara"
              autoComplete="off"
              className={`${INPUT} pl-9`}
            />
          </div>
          <select
            aria-label="İl"
            value={province}
            onChange={(event) => { setProvince(event.target.value); setDistrict(""); }}
            className={INPUT}
          >
            <option value="">Tüm iller</option>
            {province && !regions && <option value={province}>{province}</option>}
            {regions?.regions.map((item) => <option key={item.province} value={item.province}>{item.province}</option>)}
          </select>
          <select
            aria-label="İlçe"
            value={district}
            disabled={!province}
            onChange={(event) => setDistrict(event.target.value)}
            className={INPUT}
          >
            <option value="">{province ? "Tüm ilçeler" : "Önce il seçin"}</option>
            {district && !regions && <option value={district}>{district}</option>}
            {districts.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
        {error && <p role="alert" className="mt-2 text-sm font-medium text-rose-700">{error}</p>}
      </div>

      {active && (
        <div className="border-t border-slate-200" aria-busy={searching}>
          <p role="status" className="flex items-center gap-2 px-3 py-2 text-sm text-slate-600 sm:px-4">
            {searching && <Loader2 className="h-4 w-4 animate-spin" />}
            {!shown ? "Aranıyor" : !shown.total
              ? "Eşleşen mahalle yok. Yazımı kontrol edin veya yalnızca il ve ilçe seçin."
              : shown.total > shown.places.length
                ? `${shown.total.toLocaleString("tr-TR")} sonuçtan ilk ${shown.places.length} tanesi. Daraltmak için ilçe ekleyin.`
                : `${shown.total.toLocaleString("tr-TR")} sonuç`}
          </p>
          {Boolean(shown?.places.length) && (
            <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto overscroll-contain border-t border-slate-100">
              {shown!.places.map((place) => (
                <li key={`${place.province}-${place.district}-${place.name}`} className="flex items-center gap-1 pr-1.5 sm:pr-2.5">
                  <button
                    type="button"
                    onClick={() => void copy(`${placeLabel(place)} ${place.codes[0]} ${place.district}/${place.province}`, "Mahalle ve posta kodu")}
                    className={`${TOUCH} group flex min-w-0 flex-1 items-center gap-3 px-3 py-2 text-left hover:bg-slate-50 sm:px-4`}
                  >
                    <span className="w-12 shrink-0 text-[15px] font-bold tabular-nums text-slate-900">{place.codes[0]}</span>
                    <span className="min-w-0 flex-1 text-sm leading-5 wrap-anywhere">
                      <span className="font-semibold text-slate-900">{placeLabel(place)}</span>
                      <span className="text-slate-500"> {place.district}, {place.province}{place.codes.length > 1 ? ` (${place.codes.slice(1).join(", ")})` : ""}</span>
                    </span>
                    <Copy className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-slate-700" />
                  </button>
                  {onPick && (
                    <button type="button" onClick={() => onPick(place)} className={`${TOUCH} shrink-0 rounded-md px-3 text-sm font-semibold text-slate-700 hover:bg-slate-100`}>
                      Seç
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

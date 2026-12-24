"use client";

import { AlertTriangle, BadgeCheck, Copy, MapPin, SearchCheck } from "lucide-react";
import { foldText, type PostalPlace } from "@/lib/postal-match";
import CopyRow, { CopyTile, type CopyHandler } from "./CopyRow";
import { BTN_OUTLINE, CARD, TOUCH, extractNeighborhood, placeLabel } from "./helpers";
import type { Group } from "./types";

type PostalCardProps = {
  group: Group;
  /** Personelin listeden seçtiği mahalle; otomatik eşleşmenin önüne geçer. Kayda yazılmaz. */
  picked: PostalPlace | null;
  onPick: (place: PostalPlace) => void;
  copy: CopyHandler;
};

const isSamePlace = (a: PostalPlace | null, b: PostalPlace) =>
  a?.name === b.name && a.district === b.district && a.province === b.province;

function describe(group: Group, place: PostalPlace | null, picked: boolean) {
  const { postal } = group;
  if (!place) {
    return postal.candidates.length
      ? { ok: false, text: `Bu adla ${postal.candidates.length} mahalle var. Doğru olanı aşağıdan seçin.` }
      : { ok: false, text: "Adreste resmî bir mahalle adı bulunamadı. Aşağıdaki listeden seçebilirsiniz." };
  }
  const code = postal.recordCode;
  const sameCode = Boolean(code && place.codes.includes(code));
  const certain = picked || postal.confidence === "exact";
  if (sameCode) {
    return certain
      ? { ok: true, text: "Kayıttaki posta kodu resmî listeyle aynı." }
      : { ok: true, text: "Posta kodu ve adres bu mahalleyi gösteriyor. Adresi yine de kontrol edin." };
  }
  const recorded = code ? `Kayıtta ${code} yazıyor` : "Kayıtta posta kodu yok";
  return { ok: false, text: `${recorded}, bu mahallenin resmî ${place.codes.length > 1 ? "kodları" : "kodu"} ${place.codes.join(", ")}.${certain ? "" : " Eşleşme olası, adresi kontrol edin."}` };
}

export default function PostalCard({ group, picked, onPick, copy }: PostalCardProps) {
  const { primary, postal } = group;
  const place = picked ?? postal.best;
  const status = describe(group, place, Boolean(picked));
  const code = place?.codes[0] ?? "";
  const recordCity = [primary.region, primary.city].filter(Boolean).join(" / ");
  const recordLine = [primary.street, primary.street_2].filter(Boolean).join(", ");
  const province = place?.province ?? postal.province;
  const district = place?.district ?? postal.district;
  const neighborhood = place ? placeLabel(place) : extractNeighborhood(primary.street, primary.street_2);
  const fullAddress = [recordLine, [primary.region, primary.city, primary.postal_code].filter(Boolean).join(" / ")].filter(Boolean).join(" / ");
  // Mahalle adı satırda zaten yazılıysa etikette ikinci kez tekrarlanmaz.
  const named = place && foldText(recordLine).includes(foldText(place.name));
  const labelAddress = place ? `${recordLine}, ${named ? "" : `${placeLabel(place)} `}${code} ${place.district}/${place.province}` : "";
  const others = postal.candidates.length > 1 ? postal.candidates : postal.best ? [] : postal.sameCode.places;

  return (
    <section aria-labelledby="postal-title" className={`${CARD} overflow-hidden`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-slate-200 px-3 py-3 sm:px-4">
        <h2 id="postal-title" className="flex items-center gap-2 text-base font-bold text-slate-900">
          <MapPin className="h-4 w-4 shrink-0 self-center text-primary" /> Adres
        </h2>
        <p className="text-[13px] leading-5 text-slate-500">Kopyalamak için alana dokunun</p>
      </div>

      {/* Kargo panelindeki sırayla: il, ilçe, mahalle. */}
      <div className="grid gap-px bg-slate-200 sm:grid-cols-3">
        <CopyTile label="İl" value={province ?? primary.city ?? ""} copy={copy} />
        <CopyTile label="İlçe" value={district ?? ""} copy={copy} />
        <CopyTile label="Mahalle" value={neighborhood} copyValue={place?.name} copy={copy} />
      </div>

      {/* Kayıttan değil, sistemdeki PTT listesinden gelen kod: pul gibi kesik çizgili çerçeveyle ayrılır. */}
      <div className="border-t border-slate-200 p-3 sm:p-4">
        <div className="rounded-lg border-2 border-dashed border-primary bg-primary/[.03]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 p-3 sm:p-4">
            <button
              type="button"
              disabled={!place}
              onClick={() => void copy(code, "Posta kodu")}
              aria-label={place ? `PTT listesindeki posta kodu ${code}. Kopyala` : "PTT listesinde posta kodu bulunamadı"}
              title="Posta kodunu kopyala"
              className="group flex items-center gap-1 rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-900 active:scale-100! disabled:cursor-default!"
            >
              {Array.from({ length: 5 }, (_, index) => (
                <span
                  key={index}
                  className={`flex h-12 w-9 items-center justify-center rounded border bg-white text-2xl font-bold tabular-nums text-slate-900 sm:h-13 sm:w-10 ${place ? "border-slate-400 group-hover:border-slate-900" : "border-slate-200"}`}
                >
                  {place ? code[index] : ""}
                </span>
              ))}
              {place && <Copy className="ml-2 h-4 w-4 shrink-0 text-slate-400 group-hover:text-slate-900" />}
            </button>
            <div className="min-w-0 flex-1 basis-[190px]">
              <p className="text-[13px] font-semibold leading-5 text-primary">PTT listesindeki posta kodu</p>
              <p className="text-[17px] font-bold leading-6 text-slate-900 wrap-anywhere">
                {place ? placeLabel(place) : "Mahalle eşleşmedi"}
              </p>
              {place && place.codes.length > 1 && (
                <p className="text-[13px] leading-5 text-slate-600">Bu mahallenin diğer kodları: {place.codes.slice(1).join(", ")}</p>
              )}
            </div>
          </div>
          <p className={`flex items-start gap-2 border-t border-dashed border-primary/40 px-3 py-2.5 text-sm font-medium leading-5 sm:px-4 ${status.ok ? "text-emerald-800" : "text-amber-800"}`}>
            {status.ok ? <BadgeCheck className="mt-px h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-px h-4 w-4 shrink-0" />}
            <span className="min-w-0 wrap-anywhere">{status.text}</span>
          </p>
        </div>
      </div>

      <div className="grid gap-px border-t border-slate-200 bg-slate-200">
        <CopyRow label="Kayıttaki kod" value={primary.postal_code?.trim() ?? ""} copy={copy} />
        <CopyRow label="Kayıtlı adres" value={recordLine} copyValue={fullAddress} hint={recordCity} copy={copy} />
        {labelAddress && <CopyRow label="Etiket adresi" value={labelAddress} copy={copy} />}
      </div>

      {others.length > 0 && (
        <div className="border-t border-slate-200 px-3 py-3 sm:px-4">
          <h3 className="text-sm font-semibold text-slate-900">
            {postal.candidates.length > 1 ? "Olası mahalleler" : `${postal.recordCode} kodunu kullanan ${postal.sameCode.total} mahalle`}
          </h3>
          <ul className="mt-2 grid max-h-72 gap-1.5 overflow-y-auto overscroll-contain sm:grid-cols-2">
            {others.map((item) => {
              const active = isSamePlace(place, item);
              return (
                <li key={`${item.district}-${item.name}`} className={`flex min-w-0 items-center rounded-md border ${active ? "border-slate-900 bg-slate-50" : "border-slate-200"}`}>
                  <button
                    type="button"
                    onClick={() => onPick(item)}
                    aria-pressed={active}
                    className={`${TOUCH} flex min-w-0 flex-1 items-center gap-2.5 rounded-l-md px-3 py-2 text-left hover:bg-slate-50`}
                  >
                    <span className="shrink-0 text-sm font-bold tabular-nums text-slate-900">{item.codes[0]}</span>
                    <span className="min-w-0 text-sm leading-5 text-slate-700 wrap-anywhere">{placeLabel(item)}, {item.district}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void copy(`${placeLabel(item)} ${item.codes[0]} ${item.district}/${item.province}`, "Mahalle ve posta kodu")}
                    aria-label={`${placeLabel(item)} ${item.district} bilgisini kopyala`}
                    className={`${TOUCH} flex w-11 shrink-0 items-center justify-center rounded-r-md text-slate-400 hover:bg-slate-100 hover:text-slate-900`}
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {place && (
        <div className="flex flex-wrap gap-2 border-t border-slate-200 px-3 py-3 sm:px-4">
          <button
            type="button"
            className={`${BTN_OUTLINE} ${TOUCH} flex-1 sm:flex-none`}
            onClick={() => void copy(`${placeLabel(place)} ${code} ${place.district}/${place.province}`, "Mahalle, posta kodu, ilçe ve il")}
          >
            <Copy className="h-4 w-4" /> Mahalle, kod, ilçe ve ili kopyala
          </button>
          {picked && postal.best && !isSamePlace(postal.best, picked) && (
            <button type="button" className={`${BTN_OUTLINE} ${TOUCH} flex-1 sm:flex-none`} onClick={() => onPick(postal.best!)}>
              <SearchCheck className="h-4 w-4" /> Otomatik eşleşmeye dön
            </button>
          )}
        </div>
      )}
    </section>
  );
}

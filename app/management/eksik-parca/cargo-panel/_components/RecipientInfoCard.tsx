"use client";

import { AlertTriangle, UserRound } from "lucide-react";
import CopyRow, { type CopyHandler } from "./CopyRow";
import { CARD, TOUCH, formatPhoneForCopy, fullNameParts } from "./helpers";
import type { Group, Profile } from "./types";

type RecipientInfoCardProps = {
  group: Group;
  files: Profile[];
  onOpenInProfile: (fileId: string) => void;
  copy: CopyHandler;
};

export default function RecipientInfoCard({ group, files, onOpenInProfile, copy }: RecipientInfoCardProps) {
  const { primary } = group;
  const names = fullNameParts(primary.customer_name);
  const otherProfiles = group.profileIds.filter((id) => id !== group.fileId);

  return (
    <section aria-labelledby="recipient-title" className={`${CARD} overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-3 sm:px-4">
        <h2 id="recipient-title" className="flex min-w-0 items-center gap-2 text-base font-bold text-slate-900">
          <UserRound className="h-4 w-4 shrink-0 text-primary" /> Alıcı ve gönderi
        </h2>
        <span className={`rounded px-2 py-1 text-xs font-semibold ${group.processed ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-900"}`}>
          {group.processed ? "Daha önce işlendi, güncellenecek" : "Yeni gönderi"}
        </span>
      </div>

      {group.cancelled && (
        <p className="flex items-start gap-2 border-b border-rose-200 bg-rose-50 px-3 py-2.5 text-sm font-medium leading-5 text-rose-900 sm:px-4">
          <AlertTriangle className="mt-px h-4 w-4 shrink-0" />
          Bu kayıt iptal edilmiş. Buradan kaydederseniz iptal durumu kalkar.
        </p>
      )}

      <div className="grid gap-px bg-slate-200 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <CopyRow label="Müşteri" value={primary.customer_name?.trim() ?? ""} copy={copy} />
        <CopyRow label="Telefon" value={primary.mobile_number?.trim() ?? ""} copyValue={formatPhoneForCopy(primary.mobile_number)} copy={copy} />
        <CopyRow label="Ad" value={names.first} copy={copy} />
        <CopyRow label="Soyad" value={names.last} copy={copy} />
        <CopyRow label="Delivery No" value={primary.delivery_number} copy={copy} />
        <CopyRow label="SD Document" value={group.uniqueSd.join(", ")} copy={copy} />
      </div>

      <details className="group border-t border-slate-200" open={group.count > 1}>
        <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:px-4">
          <span>Gönderi satırları</span>
          <span className="font-medium text-slate-500">{group.count} satır, {group.uniqueSd.length} SD</span>
        </summary>
        <ul className="max-h-48 divide-y divide-slate-100 overflow-y-auto overscroll-contain border-t border-slate-100">
          {group.records.map((record) => (
            <li key={record.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm sm:px-4">
              <span className="min-w-0 tabular-nums text-slate-800 wrap-anywhere">{record.sd_document || "SD belirtilmemiş"}</span>
              <span className={`shrink-0 font-semibold ${record.is_processed_aras ? "text-emerald-700" : "text-amber-700"}`}>
                {record.is_processed_aras ? "İşlendi" : "Bekliyor"}
              </span>
            </li>
          ))}
        </ul>
      </details>

      {otherProfiles.length > 0 && (
        <div className="border-t border-slate-200 px-3 py-3 sm:px-4">
          <p className="text-sm font-medium text-slate-700">Bu gönderi başka profillerde de var. O profilde açmak için seçin:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {otherProfiles.map((id) => (
              <button key={id} type="button" onClick={() => onOpenInProfile(id)} className={`${TOUCH} rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-800 wrap-anywhere hover:bg-slate-50`}>
                {files.find((file) => file.id === id)?.filename ?? "Adı bilinmeyen profil"}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

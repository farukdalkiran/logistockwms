import type React from "react";
import {
  Barcode,
  Copy,
  Hash,
  MapPin,
  Phone,
  ScanLine,
  UserRound,
} from "lucide-react";
import { CARD, LABEL, formatPhoneForCopy } from "./helpers";
import type { Group } from "./types";

type RecipientInfoCardProps = {
  group: Group | null;
  names: { first: string; last: string };
  address: { line: string; location: string; neighborhood: string };
  copy: (value: string, label: string) => Promise<void>;
};

export default function RecipientInfoCard({
  group,
  names,
  address,
  copy,
}: RecipientInfoCardProps) {
  return (
    <div className={CARD}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-100 px-4 py-3">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <UserRound className="h-4 w-4 text-rose-600" /> 02 · Alıcı ve
          Gönderi Bilgileri
        </h2>
        {group && (
          <span className="rounded-[3px] border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-600">
            {group.processed ? "Kayıt güncelleme" : "Yeni gönderi"}
          </span>
        )}
      </div>
      {!group ? (
        <div className="flex min-h-[160px] flex-col items-center justify-center gap-3 p-6 text-center">
          <div className="rounded-[5px] bg-slate-100 p-4">
            <ScanLine className="h-9 w-9 text-slate-400" />
          </div>
          <div className="font-semibold">Henüz gönderi seçilmedi</div>
          <p className="max-w-sm text-sm leading-relaxed text-slate-500">
            Sorgudan sonra müşteri bilgileri, adres alanları, SD belgeleri
            ve kopyalama araçları burada görüntülenecek.
          </p>
        </div>
      ) : (
        <div className="space-y-4 p-3 sm:p-4">
          <div className="grid min-w-0 gap-2 sm:grid-cols-2">
            <InfoBox
              title="Müşteri"
              value={group.primary.customer_name || "—"}
              icon={<UserRound className="h-4 w-4" />}
              onCopy={() =>
                void copy(group.primary.customer_name || "", "Müşteri adı")
              }
            />
            <InfoBox
              title="Telefon"
              value={group.primary.mobile_number || "—"}
              icon={<Phone className="h-4 w-4" />}
              onCopy={() =>
                void copy(
                  formatPhoneForCopy(group.primary.mobile_number),
                  "Telefon",
                )
              }
            />
            <InfoBox
              title="Delivery Number"
              value={group.primary.delivery_number}
              icon={<Barcode className="h-4 w-4" />}
              onCopy={() =>
                void copy(group.primary.delivery_number, "Delivery Number")
              }
            />
            <InfoBox
              title="SD Document"
              value={group.uniqueSd.join(" · ") || "—"}
              icon={<Hash className="h-4 w-4" />}
              onCopy={() =>
                void copy(group.uniqueSd.join(", "), "SD Document")
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              ["Ad", names.first],
              ["Soyad", names.last],
              ["Mahalle", address.neighborhood],
            ].map(([title, value]) => (
              <button
                type="button"
                key={title}
                onClick={() => void copy(value, title)}
                className="min-h-[68px] min-w-0 rounded-[4px] border border-slate-200 bg-slate-50 p-3 text-left transition hover:border-rose-300 hover:bg-rose-50"
              >
                <div className="mb-1 flex items-center justify-between gap-1 text-[11px] font-bold uppercase text-slate-500">
                  {title}
                  <Copy className="h-3.5 w-3.5 shrink-0" />
                </div>
                <div className="break-words text-sm font-semibold leading-5 text-slate-800">
                  {value || "—"}
                </div>
              </button>
            ))}
          </div>
          <div className="min-w-0 rounded-[4px] border border-slate-200 bg-slate-50 p-3">
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className={LABEL}>
                <MapPin className="mr-1 inline h-3.5 w-3.5" /> Adres
                bilgileri
              </span>
              <button
                type="button"
                className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:underline"
                onClick={() =>
                  void copy(
                    [address.line, address.location]
                      .filter(Boolean)
                      .join(" / "),
                    "Adres",
                  )
                }
              >
                <Copy className="h-3.5 w-3.5" /> Kopyala
              </button>
            </div>
            <p className="break-words text-sm leading-6 text-slate-800">
              {address.line || "Adres satırı bulunamadı."}
            </p>
            <p className="mt-1 text-xs font-semibold text-slate-500">
              {address.location || "Konum bilgisi yok"}
            </p>
          </div>
          <div className="rounded-[4px] border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold">
              <span>Gönderi Satırları</span>
              <span>
                {group.count} satır / {group.uniqueSd.length} SD
              </span>
            </div>
            <div className="max-h-48 overflow-auto">
              {group.records.map((r, index) => (
                <div
                  key={r.id || index}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3 py-2 text-xs last:border-b-0"
                >
                  <span className="font-mono text-slate-700">
                    {r.sd_document || "SD belirtilmemiş"}
                  </span>
                  <span
                    className={
                      r.is_processed_aras
                        ? "font-semibold text-emerald-700"
                        : "font-semibold text-amber-700"
                    }
                  >
                    {r.is_processed_aras ? "İşlenmiş" : "Bekliyor"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function InfoBox({
  title,
  value,
  icon,
  onCopy,
}: {
  title: string;
  value: string;
  icon: React.ReactNode;
  onCopy: () => void;
}) {
  return (
    <div className="min-w-0 rounded-[4px] border border-slate-200 bg-white p-3">
      <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-slate-500">
        {icon}
        {title}
      </div>
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 break-all text-sm font-semibold leading-5 sm:break-words">
          {value}
        </span>
        <button
          type="button"
          aria-label={`${title} kopyala`}
          onClick={onCopy}
          className="shrink-0 rounded-[3px] border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-rose-600"
        >
          <Copy className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

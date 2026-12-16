"use client";

import type { Dispatch, SetStateAction } from "react";
import { AlertCircle, ShieldCheck } from "lucide-react";
import {
  dateLabel,
  numberLabel,
  type Context,
  type OrderDetail,
} from "@/lib/order-approvals/types";
import s from "../../approvals.module.css";

export default function SummaryPanel({
  order,
  context,
  editable,
  action,
  setAction,
  requested,
  approved,
  missingCount,
  fulfillRatio,
  revised,
  shortage,
  submitting,
  note,
  setNote,
  employee,
  setEmployee,
  setDirty,
  setError,
}: {
  order: OrderDetail;
  context: Context | null;
  editable: boolean;
  action: "APPROVE" | "REJECT";
  setAction: Dispatch<SetStateAction<"APPROVE" | "REJECT">>;
  requested: number;
  approved: number;
  missingCount: number;
  fulfillRatio: number;
  revised: number;
  shortage: number;
  submitting: boolean;
  note: string;
  setNote: Dispatch<SetStateAction<string>>;
  employee: string;
  setEmployee: Dispatch<SetStateAction<string>>;
  setDirty: Dispatch<SetStateAction<boolean>>;
  setError: Dispatch<SetStateAction<string>>;
}) {
  return (
    <aside className={s.summary}>
      <div className={s.summaryHead}>
        <ShieldCheck size={17} />
        <h3>{editable ? "Onay Özeti" : "İşlem Özeti"}</h3>
      </div>
      <div className={s.summaryBody}>
        <dl className={s.summaryNumbers}>
          <div className={s.sumBoxBlue}>
            <dt>Talep Edilen</dt>
            <dd>
              {numberLabel(requested)}
              <small>adet</small>
            </dd>
          </div>
          <div className={s.sumBoxGreen}>
            <dt>{editable ? "Onaylanacak" : "Onaylanan"}</dt>
            <dd>
              {numberLabel(
                action === "REJECT" && editable ? 0 : approved,
              )}
              <small>adet</small>
            </dd>
          </div>
          <div
            className={
              missingCount > 0 ? s.sumBoxRed : s.sumBoxNeutral
            }
          >
            <dt>Karşılanmayan</dt>
            <dd>
              {numberLabel(missingCount)}
              <small>adet</small>
            </dd>
          </div>
        </dl>

        <div className={s.fulfillment}>
          <span>
            Karşılama Oranı
            <strong>%{fulfillRatio}</strong>
          </span>
          <div>
            <i
              className={
                fulfillRatio === 100
                  ? s.barFull
                  : fulfillRatio > 0
                    ? s.barPartial
                    : s.barZero
              }
              style={{
                width: `${Math.min(100, Math.max(0, fulfillRatio))}%`,
              }}
            />
          </div>
        </div>

        {editable ? (
          <>
            {action === "APPROVE" && revised > 0 && (
              <p className={s.summaryNotice}>
                {revised} kalemde miktar revizyonu yapıldı.
              </p>
            )}
            {action === "APPROVE" && shortage > 0 && (
              <p className={s.stockWarning}>
                <AlertCircle size={15} />
                <span>
                  {shortage} üründe onay miktarı görünen stoktan
                  fazla. Fiziki stoğu kontrol ediniz.
                </span>
              </p>
            )}
            <label className={s.fieldLabel}>
              Karar
              <select
                value={action}
                disabled={submitting}
                className={
                  action === "REJECT"
                    ? s.selectReject
                    : s.selectApprove
                }
                onChange={(e) => {
                  setAction(e.target.value as "APPROVE" | "REJECT");
                  setDirty(true);
                  setError("");
                }}
              >
                <option value="APPROVE">
                  Onayla ve gönderime al
                </option>
                <option value="REJECT">Siparişi reddet</option>
              </select>
            </label>
            <label className={s.fieldLabel}>
              {action === "REJECT"
                ? "Ret Gerekçesi *"
                : "Operasyon Notu"}
              <textarea
                placeholder={
                  action === "REJECT"
                    ? "Ret gerekçesini açıklayınız…"
                    : "Depoya iletilecek not (isteğe bağlı)"
                }
                maxLength={2000}
                rows={3}
                value={note}
                disabled={submitting}
                onChange={(e) => {
                  setNote(e.target.value);
                  setDirty(true);
                }}
              />
              <small>{note.length} / 2000</small>
            </label>
            <label className={s.fieldLabel}>
              İşlemi Yapan Personel ID (5 Hane)
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={5}
                value={employee}
                className={s.empInput}
                onChange={(e) =>
                  setEmployee(e.target.value.replace(/\D/g, ""))
                }
                placeholder="00000"
                disabled={submitting}
              />
            </label>
            <p className={s.identityNote}>
              İşlem, oturum sahibi{" "}
              <b>{context?.actorName || "yetkili"}</b> ve girilen
              personel adına loglanır.
            </p>
          </>
        ) : (
          <>
            <div className={s.savedMeta}>
              <span>
                İşlemi Yapan
                <strong>{order.prepared_by_name || "—"}</strong>
              </span>
              <span>
                İşlem Tarihi
                <strong>{dateLabel(order.approved_at)}</strong>
              </span>
            </div>
            {order.decision_note && (
              <blockquote className={s.savedNote}>
                {order.decision_note}
              </blockquote>
            )}
          </>
        )}
      </div>
    </aside>
  );
}

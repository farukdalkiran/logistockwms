"use client";

import type { Dispatch, RefObject, SetStateAction } from "react";
import { ClipboardList, X } from "lucide-react";
import {
  kindLabel,
  statusLabel,
  type OrderDetail,
} from "@/lib/order-approvals/types";
import s from "../../approvals.module.css";

export function DialogHeader({
  order,
  editable,
  submitting,
  requestClose,
}: {
  order: OrderDetail | null;
  editable: boolean;
  submitting: boolean;
  requestClose: () => void;
}) {
  return (
    <header className={s.dialogHeader}>
      <div className={s.dialogTitle}>
        <span className={s.dialogIcon}>
          <ClipboardList size={21} />
        </span>
        <div>
          <span className={s.eyebrow}>
            MERKEZ DEPO · SİPARİŞ İNCELEMESİ
          </span>
          <h2 id="approval-dialog-title">
            {order?.order_code || "Sipariş detayı"}
            {order && (
              <span
                className={`${s.pill} ${
                  order.has_consumable && order.has_product
                    ? s.pillIndigo
                    : order.has_consumable
                      ? s.pillPurple
                      : s.pillBlue
                }`}
              >
                {kindLabel(order)}
              </span>
            )}
          </h2>
        </div>
      </div>
      <div className={s.dialogHeaderRight}>
        {order && (
          <span
            className={`${s.pill} ${
              editable
                ? s.pillAmber
                : order.status === "REJECTED"
                  ? s.pillRed
                  : s.pillGreen
            }`}
          >
            <span className={s.statusDot} />
            {statusLabel(order.status)}
          </span>
        )}
        <button
          className={s.closeButton}
          onClick={requestClose}
          disabled={submitting}
          aria-label="Sipariş detayını kapat"
        >
          <X size={19} />
        </button>
      </div>
    </header>
  );
}

export function DiscardBanner({
  setDiscard,
  closeRef,
}: {
  setDiscard: Dispatch<SetStateAction<boolean>>;
  closeRef: RefObject<() => void>;
}) {
  return (
    <div className={s.discard} role="alert">
      <span>Kaydedilmemiş miktar veya gerekçe değişiklikleri var.</span>
      <button className={s.button} onClick={() => setDiscard(false)}>
        Düzenlemeye dön
      </button>
      <button
        className={s.dangerButton}
        onClick={() => closeRef.current()}
      >
        Değişiklikleri bırak
      </button>
    </div>
  );
}

"use client";

import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCheck,
  Loader2,
  X,
} from "lucide-react";
import {
  numberLabel,
  type Context,
  type OrderDetail,
} from "@/lib/order-approvals/types";
import s from "../../approvals.module.css";
import PrintDeliveryReceiptButton from "../PrintDeliveryReceiptButton";

export default function DialogFooter({
  order,
  context,
  error,
  editable,
  action,
  approved,
  requested,
  loading,
  submitting,
  employee,
  requestClose,
  submit,
}: {
  order: OrderDetail | null;
  context: Context | null;
  error: string;
  editable: boolean;
  action: "APPROVE" | "REJECT";
  approved: number;
  requested: number;
  loading: boolean;
  submitting: boolean;
  employee: string;
  requestClose: () => void;
  submit: () => Promise<void>;
}) {
  return (
    <footer className={s.dialogFooter}>
      <div className={s.footerInfo}>
        {error && order ? (
          <div className={s.inlineError} role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        ) : (
          <>
            <span className={s.footerCheck}>
              <Check size={14} />
            </span>
            <span>
              {editable
                ? action === "REJECT"
                  ? `${order?.items.length ?? 0} kalem · sipariş gerekçesiyle reddedilecek`
                  : `${order?.items.length ?? 0} kalem · ${numberLabel(approved)} / ${numberLabel(requested)} adet karşılanacak`
                : "Sipariş detayları ve kayıt geçmişi"}
            </span>
          </>
        )}
      </div>
      <div className={s.footerActions}>
        <button
          className={s.button}
          disabled={submitting}
          onClick={requestClose}
        >
          {editable ? "Vazgeç" : "Kapat"}
        </button>
        {editable && (
          <button
            className={
              action === "REJECT" ? s.dangerButton : s.primaryButton
            }
            disabled={
              loading || submitting || !order?.items.length || !employee
            }
            onClick={() => void submit()}
          >
            {submitting ? (
              <Loader2 className={s.spin} size={16} />
            ) : action === "REJECT" ? (
              <X size={16} />
            ) : (
              <CheckCheck size={17} />
            )}
            <span>
              {submitting
                ? "Kaydediliyor…"
                : action === "REJECT"
                  ? "Gerekçesiyle Reddet"
                  : "Onayla ve Gönderime Al"}
            </span>
            {!submitting && <ArrowRight size={15} />}
          </button>
        )}
        {order && !loading && !editable && (
          <PrintDeliveryReceiptButton
            order={order}
            warehouseName={
              context?.warehouseName || "LEGO Online Merkez Depo"
            }
          />
        )}
      </div>
    </footer>
  );
}

"use client";

import { Minus, Plus } from "lucide-react";
import { numberLabel, type OrderItem } from "@/lib/order-approvals/types";
import s from "../../approvals.module.css";
import ProductImage from "./ProductImage";
import { REASONS, reasonText, valueOf, type Revision } from "./helpers";

export default function ItemRow({
  item: i,
  r,
  editable,
  submitting,
  setRevision,
}: {
  item: OrderItem;
  r: Revision;
  editable: boolean;
  submitting: boolean;
  setRevision: (id: string, patch: Partial<Revision>) => void;
}) {
  const qty = valueOf(r);
  const changed = qty < i.requested_qty;
  const isZero = qty === 0;

  const itemStateClass = editable
    ? isZero
      ? s.itemZero
      : changed
        ? s.itemRevised
        : s.itemFull
    : (i.approved_qty ?? 0) === 0
      ? s.itemZero
      : (i.approved_qty ?? 0) < i.requested_qty
        ? s.itemRevised
        : s.itemFull;

  return (
    <article
      className={`${s.itemRow} ${itemStateClass}`}
    >
      <div className={s.itemIdentity}>
        <ProductImage item={i} />
        <div>
          <span className={s.sku}>
            <span className={s.skuBadge}>
              {i.product?.sku || "SKU yok"}
            </span>
            <b
              className={
                i.product?.is_consumable
                  ? s.typeConsumable
                  : s.typeProduct
              }
            >
              {i.product?.is_consumable ? "Sarf" : "Ürün"}
            </b>
          </span>
          <h4>
            {i.product?.name ||
              "Ürün bağlantısı bulunamadı"}
          </h4>
          <small>
            {i.product?.barcode || "Barkod yok"}
            {i.product?.category
              ? ` · ${i.product.category}`
              : ""}
          </small>
        </div>
      </div>

      <div className={s.itemQuantities}>
        <div
          className={
            i.warehouse_stock < i.requested_qty
              ? s.qtyBoxLow
              : s.qtyBoxStock
          }
        >
          <span>Depo</span>
          <strong>
            {numberLabel(i.warehouse_stock)}
          </strong>
        </div>
        <div className={s.qtyBoxReq}>
          <span>Talep</span>
          <strong>{numberLabel(i.requested_qty)}</strong>
        </div>
      </div>

      <div className={s.itemEditor}>
        {editable ? (
          <>
            <div className={s.quantityControls}>
              <button
                aria-label={`${i.product?.name} miktarını azalt`}
                disabled={submitting || qty <= 0}
                onClick={() =>
                  setRevision(i.id, {
                    qty: String(Math.max(0, qty - 1)),
                  })
                }
              >
                <Minus size={13} />
              </button>
              <input
                aria-label={`${i.product?.name} onay miktarı`}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={r.qty}
                onChange={(e) => {
                  if (
                    /^\d*$/.test(e.target.value) &&
                    e.target.value.length <= 10
                  )
                    setRevision(i.id, {
                      qty: e.target.value,
                    });
                }}
                onBlur={() => {
                  if (
                    r.qty &&
                    Number(r.qty) > i.requested_qty
                  )
                    setRevision(i.id, {
                      qty: String(i.requested_qty),
                    });
                }}
                disabled={submitting}
              />
              <button
                aria-label={`${i.product?.name} miktarını artır`}
                disabled={
                  submitting || qty >= i.requested_qty
                }
                onClick={() =>
                  setRevision(i.id, {
                    qty: String(
                      Math.min(i.requested_qty, qty + 1),
                    ),
                  })
                }
              >
                <Plus size={13} />
              </button>
              <span
                className={
                  isZero
                    ? s.zeroAmount
                    : changed
                      ? s.revisionDifference
                      : s.fullAmount
                }
              >
                {isZero
                  ? "İptal (0)"
                  : changed
                    ? `−${numberLabel(i.requested_qty - qty)} adet`
                    : "Tam"}
              </span>
            </div>
            {changed && (
              <>
                <select
                  aria-label={`${i.product?.name} revizyon gerekçesi`}
                  value={r.reason}
                  onChange={(e) =>
                    setRevision(i.id, {
                      reason: e.target.value,
                    })
                  }
                  disabled={submitting}
                  className={
                    !reasonText(r)
                      ? s.requiredField
                      : undefined
                  }
                >
                  <option value="">
                    Revizyon gerekçesi seçiniz *
                  </option>
                  {REASONS.map((reason) => (
                    <option key={reason}>{reason}</option>
                  ))}
                </select>
                {r.reason === "Diğer" && (
                  <input
                    aria-label={`${i.product?.name} diğer gerekçe`}
                    placeholder="Revizyon gerekçesini yazınız…"
                    maxLength={500}
                    value={r.custom}
                    onChange={(e) =>
                      setRevision(i.id, {
                        custom: e.target.value,
                      })
                    }
                    disabled={submitting}
                    className={
                      !r.custom.trim()
                        ? s.requiredField
                        : undefined
                    }
                  />
                )}
              </>
            )}
          </>
        ) : (
          <div className={s.savedQuantity}>
            <span
              className={
                (i.approved_qty ?? 0) === 0
                  ? s.savedBadgeRed
                  : (i.approved_qty ?? 0) <
                      i.requested_qty
                    ? s.savedBadgeAmber
                    : s.savedBadgeGreen
              }
            >
              {numberLabel(i.approved_qty ?? 0)} adet
              onaylandı
            </span>
            {i.revision_reason && (
              <p>{i.revision_reason}</p>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

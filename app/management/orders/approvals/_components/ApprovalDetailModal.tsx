"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, Loader2 } from "lucide-react";
import {
  decideApproval,
  getApprovalDetail,
} from "@/app/actions/order-approvals";
import { type Context, type OrderDetail } from "@/lib/order-approvals/types";
import s from "../approvals.module.css";
import {
  reasonText,
  valueOf,
  type Revision,
} from "@/app/management/orders/approvals/_components/approval-detail/helpers";
import {
  DialogHeader,
  DiscardBanner,
} from "@/app/management/orders/approvals/_components/approval-detail/DialogHeader";
import OrderMeta from "@/app/management/orders/approvals/_components/approval-detail/OrderMeta";
import ItemsPanel from "@/app/management/orders/approvals/_components/approval-detail/ItemsPanel";
import OrderHistory from "@/app/management/orders/approvals/_components/approval-detail/OrderHistory";
import SummaryPanel from "@/app/management/orders/approvals/_components/approval-detail/SummaryPanel";
import DialogFooter from "@/app/management/orders/approvals/_components/approval-detail/DialogFooter";

export default function ApprovalDetailModal({
  orderId,
  context,
  close,
  onSuccess,
}: {
  orderId: string;
  context: Context | null;
  close: () => void;
  onSuccess: (status: string) => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [revisions, setRevisions] = useState<Record<string, Revision>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [itemType, setItemType] = useState("ALL");
  const [employee, setEmployee] = useState("");
  const [note, setNote] = useState("");
  const [action, setAction] = useState<"APPROVE" | "REJECT">("APPROVE");
  const [submitting, setSubmitting] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [reload, setReload] = useState(0);
  const dialog = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const closeRef = useRef(close);
  closeRef.current = close;
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;

  const requestClose = useCallback(() => {
    if (busy.current) return;
    if (dirtyRef.current) setDiscard(true);
    else closeRef.current();
  }, []);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getApprovalDetail(orderId)
      .then((r) => {
        if (!active) return;
        if (!r.ok) {
          setError(r.error);
          setOrder(null);
          return;
        }
        setOrder(r.data);
        setRevisions(
          Object.fromEntries(
            r.data.items.map((i) => [
              i.id,
              {
                qty: String(
                  r.data.status === "PENDING"
                    ? i.requested_qty
                    : (i.approved_qty ?? 0),
                ),
                reason: i.revision_reason || "",
                custom: "",
              },
            ]),
          ),
        );
        setDirty(false);
      })
      .catch(() => {
        if (active) setError("Sipariş detayı alınamadı.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderId, reload]);

  useEffect(() => {
    if (!mounted) return;
    const previous = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.focus();
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        requestClose();
      }
      if (e.key !== "Tab") return;
      const nodes = Array.from(
        dialog.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]',
        ) ?? [],
      ).filter((el) => el.getClientRects().length > 0);
      const first = nodes[0],
        last = nodes[nodes.length - 1];
      if (!first) {
        e.preventDefault();
        return;
      }
      if (
        e.shiftKey &&
        (document.activeElement === first ||
          document.activeElement === dialog.current)
      ) {
        e.preventDefault();
        last.focus();
      } else if (
        !e.shiftKey &&
        (document.activeElement === last ||
          document.activeElement === dialog.current)
      ) {
        e.preventDefault();
        first.focus();
      }
    };
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    document.addEventListener("keydown", handler);
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", handler);
      window.removeEventListener("beforeunload", beforeUnload);
      previous?.focus();
    };
  }, [mounted, requestClose]);

  const editable = order?.status === "PENDING";
  const approved =
    order?.items.reduce((sum, i) => sum + valueOf(revisions[i.id]), 0) ?? 0;
  const requested =
    order?.items.reduce((sum, i) => sum + i.requested_qty, 0) ?? 0;
  const revised =
    order?.items.filter((i) => valueOf(revisions[i.id]) < i.requested_qty)
      .length ?? 0;

  const shortage = useMemo(() => {
    const byProduct = new Map<string, { qty: number; stock: number }>();
    order?.items.forEach((i) => {
      if (!i.product_id) return;
      const p = byProduct.get(i.product_id) || {
        qty: 0,
        stock: Math.max(0, i.warehouse_stock),
      };
      p.qty += valueOf(revisions[i.id]);
      byProduct.set(i.product_id, p);
    });
    return [...byProduct.values()].filter((v) => v.qty > v.stock).length;
  }, [order, revisions]);

  const visible =
    order?.items.filter((i) => {
      const matchType =
        itemType === "ALL" ||
        (itemType === "CONSUMABLE"
          ? i.product?.is_consumable
          : !i.product?.is_consumable);
      const text = [i.product?.name, i.product?.sku, i.product?.barcode]
        .join(" ")
        .toLocaleLowerCase("tr-TR");
      return matchType && text.includes(query.toLocaleLowerCase("tr-TR"));
    }) ?? [];

  const setRevision = (id: string, patch: Partial<Revision>) => {
    setDirty(true);
    setError("");
    setRevisions((old) => ({ ...old, [id]: { ...old[id], ...patch } }));
  };

  const fillAll = () => {
    if (!order) return;
    setDirty(true);
    setError("");
    setRevisions(
      Object.fromEntries(
        order.items.map((i) => [
          i.id,
          { qty: String(i.requested_qty), reason: "", custom: "" },
        ]),
      ),
    );
  };

  const fillStock = () => {
    if (!order) return;
    const stocks = new Map<string, number>();
    const entries = order.items.map((i) => {
      const key = i.product_id || i.id;
      const available = stocks.get(key) ?? Math.max(0, i.warehouse_stock);
      const qty = Math.min(i.requested_qty, available);
      stocks.set(key, available - qty);
      return [
        i.id,
        {
          qty: String(qty),
          reason: qty < i.requested_qty ? "Yetersiz stok" : "",
          custom: "",
        },
      ];
    });
    setRevisions(Object.fromEntries(entries));
    setDirty(true);
    setError("");
  };

  const submit = async () => {
    if (!order || !editable || busy.current) return;
    setError("");
    if (!/^\d{1,5}$/.test(employee.trim())) {
      setError("İşlemi yapan aktif personelin ID bilgisini giriniz.");
      return;
    }
    if (action === "REJECT" && note.trim().length < 5) {
      setError("Siparişi reddetmek için en az 5 karakterlik gerekçe yazınız.");
      return;
    }
    if (action === "APPROVE") {
      for (const i of order.items) {
        const r = revisions[i.id];
        if (
          !r ||
          !/^\d+$/.test(r.qty) ||
          !Number.isSafeInteger(Number(r.qty)) ||
          Number(r.qty) > i.requested_qty
        ) {
          setError(
            `${i.product?.sku || i.product?.name || "Ürün"}: 0 ile ${i.requested_qty} arasında tam sayı giriniz.`,
          );
          return;
        }
        if (Number(r.qty) < i.requested_qty && !reasonText(r)) {
          setError(
            `${i.product?.name || "Ürün"} için revizyon gerekçesi giriniz. Gizlenen satırları da kontrol ediniz.`,
          );
          return;
        }
        if (!i.product) {
          setError(
            "Ürün bağlantısı olmayan kalemler var. Bu sipariş onaylanamaz.",
          );
          return;
        }
      }
      if (approved === 0) {
        setError("Tüm miktarlar sıfır. Siparişi reddet seçeneğini kullanınız.");
        return;
      }
    }
    busy.current = true;
    setSubmitting(true);
    try {
      const r = await decideApproval({
        orderId: order.id,
        employeeId: employee.trim(),
        action,
        note,
        items:
          action === "APPROVE"
            ? order.items.map((i) => ({
                id: i.id,
                qty: valueOf(revisions[i.id]),
                reason: reasonText(revisions[i.id]),
              }))
            : [],
      });
      if (!r.ok) throw new Error(r.error);
      dirtyRef.current = false;
      setDirty(false);
      if (r.data.status === "READY_TO_SHIP") {
        setLoading(true);
        setReload((value) => value + 1);
      }
      onSuccess(r.data.status);
    } catch (e) {
      setError(e instanceof Error ? e.message : "İşlem tamamlanamadı.");
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  };

  if (!mounted) return null;

  const missingCount =
    action === "REJECT" && editable ? requested : requested - approved;
  const fulfillRatio = requested
    ? Math.round(
        ((action === "REJECT" && editable ? 0 : approved) / requested) * 100,
      )
    : 0;

  return createPortal(
    <div
      className={s.modalRoot}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <div
        className={s.dialog}
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="approval-dialog-title"
        tabIndex={-1}
      >
        <DialogHeader
          order={order}
          editable={editable}
          submitting={submitting}
          requestClose={requestClose}
        />

        {discard && (
          <DiscardBanner setDiscard={setDiscard} closeRef={closeRef} />
        )}

        <div className={s.dialogBody}>
          {loading ? (
            <div className={s.empty}>
              <Loader2 className={s.spin} size={30} />
              <strong>Sipariş ve depo stokları getiriliyor</strong>
            </div>
          ) : !order ? (
            <div className={s.empty}>
              <AlertCircle size={30} />
              <strong>{error || "Sipariş bulunamadı"}</strong>
              <button
                className={s.button}
                onClick={() => setReload((v) => v + 1)}
              >
                Tekrar dene
              </button>
            </div>
          ) : (
            <>
              <OrderMeta order={order} context={context} />

              <div className={s.detailGrid}>
                <section className={s.detailMain}>
                  <ItemsPanel
                    order={order}
                    editable={editable}
                    submitting={submitting}
                    fillStock={fillStock}
                    fillAll={fillAll}
                    query={query}
                    setQuery={setQuery}
                    itemType={itemType}
                    setItemType={setItemType}
                    visible={visible}
                    revisions={revisions}
                    setRevision={setRevision}
                  />

                  {order.events.length > 0 && <OrderHistory order={order} />}
                </section>

                <SummaryPanel
                  order={order}
                  context={context}
                  editable={editable}
                  action={action}
                  setAction={setAction}
                  requested={requested}
                  approved={approved}
                  missingCount={missingCount}
                  fulfillRatio={fulfillRatio}
                  revised={revised}
                  shortage={shortage}
                  submitting={submitting}
                  note={note}
                  setNote={setNote}
                  employee={employee}
                  setEmployee={setEmployee}
                  setDirty={setDirty}
                  setError={setError}
                />
              </div>
            </>
          )}
        </div>

        <DialogFooter
          order={order}
          context={context}
          error={error}
          editable={editable}
          action={action}
          approved={approved}
          requested={requested}
          loading={loading}
          submitting={submitting}
          employee={employee}
          requestClose={requestClose}
          submit={submit}
        />
      </div>
    </div>,
    document.body,
  );
}

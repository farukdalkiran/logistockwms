"use client";

import type { Dispatch, SetStateAction } from "react";
import { CheckCheck, Package, Search, Warehouse, X } from "lucide-react";
import type { OrderDetail, OrderItem } from "@/lib/order-approvals/types";
import s from "../../approvals.module.css";
import ItemRow from "./ItemRow";
import type { Revision } from "./helpers";

export default function ItemsPanel({
  order,
  editable,
  submitting,
  fillStock,
  fillAll,
  query,
  setQuery,
  itemType,
  setItemType,
  visible,
  revisions,
  setRevision,
}: {
  order: OrderDetail;
  editable: boolean;
  submitting: boolean;
  fillStock: () => void;
  fillAll: () => void;
  query: string;
  setQuery: Dispatch<SetStateAction<string>>;
  itemType: string;
  setItemType: Dispatch<SetStateAction<string>>;
  visible: OrderItem[];
  revisions: Record<string, Revision>;
  setRevision: (id: string, patch: Partial<Revision>) => void;
}) {
  return (
    <>
      <div className={s.itemsHeading}>
        <div>
          <h3>
            Sipariş Kalemleri <span>{order.items.length}</span>
          </h3>
          <p>
            {editable
              ? "Miktarları düzenleyin; eksik karşılanan her kaleme gerekçe seçin."
              : "Kaydedilmiş onay miktarları ve revizyon gerekçeleri."}
          </p>
        </div>
        {editable && (
          <div className={s.fillButtons}>
            <button
              className={s.fillBtnStock}
              onClick={fillStock}
              disabled={submitting}
            >
              <Warehouse size={13} />
              Stoğa göre doldur
            </button>
            <button
              className={s.fillBtnFull}
              onClick={fillAll}
              disabled={submitting}
            >
              <CheckCheck size={14} />
              Tam miktara getir
            </button>
          </div>
        )}
      </div>

      <div className={s.itemFilters}>
        <div className={s.search}>
          <Search size={15} />
          <input
            aria-label="Sipariş kalemlerinde ara"
            placeholder="Ürün adı, SKU veya barkod ara…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              aria-label="Ürün aramasını temizle"
              onClick={() => setQuery("")}
            >
              <X size={14} />
            </button>
          )}
        </div>
        <select
          aria-label="Kalem türü"
          value={itemType}
          onChange={(e) => setItemType(e.target.value)}
        >
          <option value="ALL">Tüm kalemler</option>
          <option value="PRODUCT">Ticari Ürünler</option>
          <option value="CONSUMABLE">Sarf Malzemeleri</option>
        </select>
      </div>

      <div className={s.itemColumnHead}>
        <span>Ürün Bilgisi</span>
        <span className={s.center}>Depo / Talep</span>
        <span>Onay Miktarı & Revizyon</span>
      </div>

      <div className={s.itemList}>
        {visible.length === 0 ? (
          <div className={s.empty}>
            <Package size={26} />
            <p>Gösterilecek kalem bulunamadı.</p>
          </div>
        ) : (
          visible.map((i) => {
            const r = revisions[i.id];
            if (!r) return null;
            return (
              <ItemRow
                key={i.id}
                item={i}
                r={r}
                editable={editable}
                submitting={submitting}
                setRevision={setRevision}
              />
            );
          })
        )}
      </div>

      <p className={s.stockNote}>
        Depo stoğu, bu depodaki stok satırlarının toplamıdır. Onay
        işlemi stok ayırmaz veya stok düşmez; fiziki uygunluk
        hazırlamada kontrol edilir.
      </p>
    </>
  );
}

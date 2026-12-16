import { History } from "lucide-react";
import { dateLabel, type OrderDetail } from "@/lib/order-approvals/types";
import s from "../../approvals.module.css";

export default function OrderHistory({ order }: { order: OrderDetail }) {
  return (
    <section className={s.history}>
      <h3>
        <History size={16} />
        İşlem Geçmişi
      </h3>
      {order.events.map((e) => (
        <article key={e.id}>
          <span
            className={`${s.historyDot} ${
              e.action === "REJECT" ? s.historyDotRed : ""
            }`}
          />
          <div>
            <strong>
              {e.action === "APPROVE"
                ? "Sipariş onaylandı"
                : "Sipariş reddedildi"}
            </strong>
            <small>{dateLabel(e.created_at)}</small>
            <p>
              {e.employee_name} · Yetkili: {e.actor_name}
            </p>
            {e.note && <blockquote>{e.note}</blockquote>}
          </div>
        </article>
      ))}
    </section>
  );
}

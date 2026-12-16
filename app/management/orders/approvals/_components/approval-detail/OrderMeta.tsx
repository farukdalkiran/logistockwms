import { Clock3, MapPin, User, Warehouse } from "lucide-react";
import {
  dateLabel,
  type Context,
  type OrderDetail,
} from "@/lib/order-approvals/types";
import s from "../../approvals.module.css";

export default function OrderMeta({
  order,
  context,
}: {
  order: OrderDetail;
  context: Context | null;
}) {
  return (
    <div className={s.orderMeta}>
      <div>
        <span className={`${s.metaIcon} ${s.metaIconBlue}`}>
          <MapPin size={16} />
        </span>
        <span>
          Talep Eden Şube<strong>{order.branch_name}</strong>
        </span>
      </div>
      <div>
        <span className={`${s.metaIcon} ${s.metaIconPurple}`}>
          <User size={16} />
        </span>
        <span>
          Talep Eden<strong>{order.requester_name}</strong>
        </span>
      </div>
      <div>
        <span className={`${s.metaIcon} ${s.metaIconAmber}`}>
          <Clock3 size={16} />
        </span>
        <span>
          Oluşturulma<strong>{dateLabel(order.created_at)}</strong>
        </span>
      </div>
      <div>
        <span className={`${s.metaIcon} ${s.metaIconGreen}`}>
          <Warehouse size={16} />
        </span>
        <span>
          İşlem Deposu<strong>{context?.warehouseName || "—"}</strong>
        </span>
      </div>
    </div>
  );
}

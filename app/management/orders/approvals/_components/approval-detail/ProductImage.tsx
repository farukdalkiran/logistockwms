"use client";

import { useState } from "react";
import { Box } from "lucide-react";
import type { OrderItem } from "@/lib/order-approvals/types";
import s from "../../approvals.module.css";

export default function ProductImage({ item }: { item: OrderItem }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={s.productImage}>
      {item.product?.image_url && !failed ? (
        <img
          src={item.product.image_url}
          alt={item.product.name}
          onError={() => setFailed(true)}
          loading="lazy"
        />
      ) : (
        <Box size={20} />
      )}
    </div>
  );
}

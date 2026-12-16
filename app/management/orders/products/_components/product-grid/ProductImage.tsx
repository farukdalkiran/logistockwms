"use client";

import { useState, useEffect } from "react";
import { ImageOff } from "lucide-react";
import { COLORS } from "./helpers";

// Ürün görseli, hata durumunda boş görsel alanı
export default function ProductImage({
  src,
  name,
}: {
  src?: string;
  name: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
        <div
          className="w-14 h-14 flex items-center justify-center rounded-[4px]"
          style={{
            backgroundColor: "#F1F5F9",
            border: `1px solid ${COLORS.border}`,
          }}
        >
          <ImageOff
            size={25}
            strokeWidth={1.5}
            color="#94A3B8"
          />
        </div>

        <span className="text-[10px] font-black tracking-widest text-slate-400 uppercase">
          Görsel Bulunamadı
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
      className="pg-product-image absolute inset-0 w-full h-full object-contain p-4 sm:p-5"
    />
  );
}

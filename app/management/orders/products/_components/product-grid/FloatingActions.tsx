"use client";

import { ShoppingCart, ArrowUp } from "lucide-react";
import { COLORS } from "./helpers";

interface FloatingActionsProps {
  showScrollTop: boolean;
  cartItemCount: number;
  cartBadgeCount: number | string;
  onOpenCart: () => void;
  scrollToTop: () => void;
}

// SABİT SEPET / YUKARI ÇIK BUTONLARI
export default function FloatingActions({
  showScrollTop,
  cartItemCount,
  cartBadgeCount,
  onOpenCart,
  scrollToTop,
}: FloatingActionsProps) {
  const visible = showScrollTop || cartItemCount > 0;

  return (
    <div
      className="pg-floating-actions"
      style={{
        position: "fixed",
        right: "16px",
        bottom: "max(16px, env(safe-area-inset-bottom))",
        zIndex: 2147483647,
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-end",
        gap: "10px",
        opacity: visible ? 1 : 0,
        transform: visible
          ? "translateY(0)"
          : "translateY(25px)",
        pointerEvents: visible ? "auto" : "none",
        transition: "opacity .25s, transform .25s",
      }}
    >
      {cartItemCount > 0 && (
        <button
          type="button"
          onClick={onOpenCart}
          aria-label={`Sepeti aç, ${cartItemCount} adet ürün`}
          className="pg-floating-cart flex items-center gap-3 px-4 py-3 rounded-[4px] shadow-xl"
          style={{
            backgroundColor: COLORS.dark,
            border: `2px solid ${COLORS.yellow}`,
            color: COLORS.white,
          }}
        >
          <div className="relative">
            <ShoppingCart
              size={23}
              color={COLORS.yellow}
              strokeWidth={2.2}
            />
          </div>

          <div className="flex flex-col text-left">
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-300">
              TALEP SEPETİ
            </span>

            <span className="text-sm font-black leading-tight">
              {cartBadgeCount} ADET
            </span>
          </div>
        </button>
      )}

      {showScrollTop && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Sayfanın başına git"
          title="Yukarı çık"
          className="pg-scroll-top w-11 h-11 flex items-center justify-center rounded-[4px] shadow-lg"
          style={{
            backgroundColor: COLORS.yellow,
            color: COLORS.dark,
            border: `1px solid ${COLORS.dark}`,
          }}
        >
          <ArrowUp size={20} strokeWidth={2.7} />
        </button>
      )}
    </div>
  );
}

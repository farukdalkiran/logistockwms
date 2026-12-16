"use client";

import {
  Plus,
  Minus,
  ShoppingBasket,
  ExternalLink,
  Check,
  Search,
} from "lucide-react";
import ProductImage from "./ProductImage";
import { COLORS, checkTrue } from "./helpers";
import type { Product } from "./types";

interface ProductCardProps {
  product: Product;
  qty: number | "";
  isAdded: boolean;
  handleQuantityChange: (productId: string, delta: number) => void;
  handleManualQuantityChange: (productId: string, value: string) => void;
  handleQuantityBlur: (productId: string) => void;
  handleAddToCart: (product: Product) => void;
}

export default function ProductCard({
  product,
  qty,
  isAdded,
  handleQuantityChange,
  handleManualQuantityChange,
  handleQuantityBlur,
  handleAddToCart,
}: ProductCardProps) {
  // SARF MALZEMESİ TESPİTİ
  // Personel kıyafeti ile mağaza sarfını aynı APPAREL kataloğunda
  // tutuyoruz; sınıf tek başına kıyafet tespiti için yeterli değil.
  const isApparel = product.category === "Personel Kıyafeti";
  const isConsumable = !isApparel && (
    checkTrue(product.is_consumable) ||
    checkTrue(product.consumables) ||
    checkTrue(product.comsunables)
  );

  // ORİJİNAL LEGO.TR GÖSTERİM KURALI
  const showLegoLink =
    !isConsumable &&
    !isApparel &&
    Boolean(product.sku);

  const legoUrl = `https://lego.tr/arama?q=${encodeURIComponent(
    product.sku || ""
  )}`;

  return (
    <article
      className="pg-card group flex flex-col min-w-0 h-full"
    >
      {/* KARE ÜRÜN GÖRSELİ */}
      <div
        className="relative aspect-square w-full overflow-hidden"
        style={{ backgroundColor: COLORS.surface }}
      >
        {/* Hafif arka plan noktaları */}
        <div
          className="absolute inset-0 pointer-events-none opacity-30"
          style={{
            backgroundImage:
              "radial-gradient(#CBD5E1 0.7px, transparent 0.7px)",
            backgroundSize: "16px 16px",
          }}
        />

        <ProductImage
          src={product.image_url}
          name={product.name}
        />

        {/* Üst etiketler */}
        <div className="absolute top-3 left-3 right-3 z-10 flex items-start justify-between gap-2 pointer-events-none">
          <span
            className="min-w-0 max-w-[72%] px-2.5 py-1.5 rounded-[3px] text-[9px] font-black uppercase tracking-wide truncate shadow-sm"
            title={product.category || "GENEL"}
            style={{
              backgroundColor: COLORS.dark,
              color: COLORS.white,
            }}
          >
            {product.category || "GENEL"}
          </span>

          {(isConsumable || isApparel) && (
            <span
              className="shrink-0 px-2 py-1.5 rounded-[3px] text-[9px] font-black uppercase tracking-wide"
              style={{
                backgroundColor: COLORS.yellow,
                color: COLORS.dark,
              }}
            >
              {isConsumable ? "SARF" : "GİYİM"}
            </span>
          )}
        </div>
      </div>

      {/* ÜRÜN BİLGİLERİ */}
      <div className="flex flex-col flex-1 min-w-0 p-3.5 sm:p-4">

        {/* SKU */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <span
            className="min-w-0 max-w-full px-2 py-1.5 font-mono text-[11px] font-black tracking-wide truncate rounded-[3px]"
            style={{
              backgroundColor: "#F1F5F9",
              color: "#475569",
            }}
            title={product.sku || "SKU-YOK"}
          >
            {product.sku || "SKU-YOK"}
          </span>

          <span className="text-[9px] font-bold uppercase tracking-widest text-slate-400 shrink-0">
            SKU
          </span>
        </div>

        {/* ÜRÜN ADI */}
        <h3
          className="mt-3 text-[13px] sm:text-sm font-black leading-snug line-clamp-2 min-h-[40px]"
          style={{ color: COLORS.text }}
          title={product.name}
        >
          {product.name}
        </h3>

        {(isConsumable || isApparel) && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
            <span className="rounded border border-amber-200 bg-amber-50 px-2 py-1 text-amber-900">
              1 birim = {product.order_unit || "ADET"}
            </span>
            {product.units_per_unit && product.units_per_unit > 0 && (
              <span className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-slate-700">
                {product.units_per_unit} adet / {product.order_unit?.toLocaleLowerCase("tr-TR") || "birim"}
              </span>
            )}
            {product.max_order_limit && product.max_order_limit > 0 && (
              <span className="text-slate-500">En fazla {product.max_order_limit} {product.order_unit?.toLocaleLowerCase("tr-TR") || "adet"}</span>
            )}
          </div>
        )}

        {/* BARKOD */}
        <div className="mt-2 h-[18px] min-w-0 flex items-center">
          {product.barcode ? (
            <span
              className="truncate font-mono text-[10px]"
              style={{ color: "#94A3B8" }}
              title={`Barkod: ${product.barcode}`}
            >
              BARKOD: {product.barcode}
            </span>
          ) : (
            <span className="text-[10px] text-slate-300">
              &nbsp;
            </span>
          )}
        </div>

        {/* ALT AKSİYONLAR */}
        <div className="mt-auto pt-4 flex flex-col gap-2.5">

          {/* LEGO.TR BAĞLANTISI */}
          {showLegoLink ? (
            <a
              href={legoUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={`${product.sku} kodunu LEGO.TR üzerinde ara`}
              aria-label={`${product.name} ürününü LEGO.TR üzerinde ara, yeni sekmede aç`}
              className="pg-lego-link w-full h-9 flex items-center justify-between gap-2 px-3 rounded-[4px] no-underline"
              style={{
                backgroundColor: COLORS.yellow,
                color: COLORS.dark,
                border: `1px solid #EACF00`,
                textDecoration: "none",
              }}
            >
              <span className="min-w-0 flex items-center gap-2">
                <Search
                  size={14}
                  strokeWidth={2.5}
                  className="shrink-0"
                />

                <span className="text-[10px] font-black uppercase tracking-wide truncate">
                  LEGO.TR'DE AÇ
                </span>
              </span>

              <ExternalLink
                size={15}
                strokeWidth={2.5}
                className="pg-external-icon shrink-0"
              />
            </a>
          ) : (
            <div
              className="h-9 px-3 flex items-center gap-2 rounded-[4px] border border-dashed min-w-0"
              style={{
                backgroundColor: "#FAFAFA",
                borderColor: COLORS.border,
                color: "#94A3B8",
              }}
            >
              <ExternalLink
                size={14}
                className="shrink-0"
              />

              <span className="text-[9px] font-bold uppercase tracking-wide truncate">
                {isConsumable
                  ? "Sarf Malzemesi"
                  : isApparel
                  ? "Giyim Ürünü"
                  : "SKU Bulunamadı"}
              </span>
            </div>
          )}

          {/* ADET + TALEBE EKLE AYNI SATIR */}
          <div className="grid grid-cols-[98px_minmax(0,1fr)] gap-2 w-full min-w-0">

            {/* ADET SEÇİCİ */}
            <div
              className="h-10 flex items-center overflow-hidden min-w-0 rounded-[4px]"
              style={{
                border: `1px solid ${COLORS.border}`,
                backgroundColor: COLORS.white,
              }}
            >
              <button
                type="button"
                aria-label={`${product.name} adet azalt`}
                onClick={() =>
                  handleQuantityChange(
                    product.id,
                    -1
                  )
                }
                className="pg-qty-button w-[29px] h-full shrink-0 flex items-center justify-center"
                style={{
                  backgroundColor: "#F1F5F9",
                  color: COLORS.text,
                }}
              >
                <Minus
                  size={14}
                  strokeWidth={2.5}
                />
              </button>

              <input
                type="number"
                min="1"
                max={product.max_order_limit && product.max_order_limit > 0 ? product.max_order_limit : undefined}
                step="1"
                inputMode="numeric"
                aria-label={`${product.name} talep miktarı, birim ${product.order_unit || "ADET"}`}
                value={qty}
                onChange={(e) =>
                  handleManualQuantityChange(
                    product.id,
                    e.target.value
                  )
                }
                onBlur={() =>
                  handleQuantityBlur(product.id)
                }
                className="pg-quantity-input flex-1 min-w-0 w-full h-full text-center text-xs font-black outline-none border-0 p-0"
                style={{
                  color: COLORS.dark,
                  backgroundColor: COLORS.white,
                }}
              />

              <button
                type="button"
                aria-label={`${product.name} adet artır`}
                onClick={() =>
                  handleQuantityChange(
                    product.id,
                    1
                  )
                }
                className="pg-qty-button w-[29px] h-full shrink-0 flex items-center justify-center"
                style={{
                  backgroundColor: "#F1F5F9",
                  color: COLORS.text,
                }}
              >
                <Plus
                  size={14}
                  strokeWidth={2.5}
                />
              </button>
            </div>

            {/* TALEBE EKLE */}
            <button
              type="button"
              onClick={() =>
                handleAddToCart(product)
              }
              disabled={isAdded}
              aria-label={`${product.name} talebe ekle`}
              className="pg-add-button h-10 min-w-0 w-full px-2 flex items-center justify-center gap-1.5 rounded-[4px] text-white font-black uppercase tracking-wide text-[10px] disabled:cursor-default overflow-hidden"
              style={{
                backgroundColor: isAdded
                  ? COLORS.green
                  : COLORS.red,
                color: COLORS.white,
              }}
            >
              {isAdded ? (
                <Check
                  size={15}
                  strokeWidth={3}
                  className="shrink-0"
                />
              ) : (
                <ShoppingBasket
                  size={15}
                  strokeWidth={2.5}
                  className="shrink-0 hidden 2xl:block"
                />
              )}

              <span className="min-w-0 truncate">
                {isAdded
                  ? "EKLENDİ"
                  : "TALEBE EKLE"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

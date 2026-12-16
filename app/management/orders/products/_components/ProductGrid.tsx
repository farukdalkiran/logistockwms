
"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { createPortal } from "react-dom";
import { CartItem } from "@/types";
import type { Product } from "./product-grid/types";
import { PRODUCT_GRID_STYLES } from "./product-grid/helpers";
import ProductCard from "./product-grid/ProductCard";
import ProductGridFloatingActions from "./product-grid/FloatingActions";
import EmptyState from "./product-grid/EmptyState";
import CatalogHeader from "./product-grid/CatalogHeader";
import LoadMoreSection from "./product-grid/LoadMoreSection";

interface ProductGridProps {
  products: Product[];
  onAddToCart: (item: CartItem) => void;
  hasMore: boolean;
  onLoadMore: () => void;
  totalCount: number;
  cartItemCount: number;
  onOpenCart: () => void;
}

export default function ProductGrid({
  products,
  onAddToCart,
  hasMore,
  onLoadMore,
  totalCount,
  cartItemCount,
  onOpenCart,
}: ProductGridProps) {
  const [quantities, setQuantities] = useState<
    Record<string, number | "">
  >({});

  const [addedStates, setAddedStates] = useState<
    Record<string, boolean>
  >({});

  const [showScrollTop, setShowScrollTop] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  // Zamanlayıcı temizliği
  const addTimers = useRef<
    Record<string, ReturnType<typeof setTimeout>>
  >({});

  useEffect(() => {
    setIsMounted(true);

    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 400);
    };

    handleScroll();

    window.addEventListener("scroll", handleScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(addTimers.current).forEach(clearTimeout);
    };
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // ADET ARTIRMA / AZALTMA
  const handleQuantityChange = (
    productId: string,
    delta: number
  ) => {
    setQuantities((prev) => {
      const current =
        typeof prev[productId] === "number"
          ? (prev[productId] as number)
          : 1;

      const next = current + delta;

      return {
        ...prev,
        [productId]: next > 0 ? next : 1,
      };
    });
  };

  // MANUEL ADET
  const handleManualQuantityChange = (
    productId: string,
    value: string
  ) => {
    if (value === "") {
      setQuantities((prev) => ({
        ...prev,
        [productId]: "",
      }));
      return;
    }

    const parsed = parseInt(value, 10);

    if (!isNaN(parsed) && parsed >= 0) {
      setQuantities((prev) => ({
        ...prev,
        [productId]: parsed,
      }));
    }
  };

  const handleQuantityBlur = (productId: string) => {
    setQuantities((prev) => {
      const current = prev[productId];

      if (
        current === "" ||
        current === 0 ||
        isNaN(Number(current))
      ) {
        return {
          ...prev,
          [productId]: 1,
        };
      }

      return prev;
    });
  };

  // SEPETE EKLEME MOTORU KORUNDU
  const handleAddToCart = useCallback(
    (product: Product) => {
      const rawQty = quantities[product.id];

      const requestedQty =
        typeof rawQty === "number" && rawQty > 0
          ? rawQty
          : 1;
      const qty = product.max_order_limit && product.max_order_limit > 0
        ? Math.min(requestedQty, product.max_order_limit)
        : requestedQty;

      onAddToCart({
        product_id: product.id,
        sku: product.sku,
        name: product.name,
        image_url: product.image_url || null,
        quantity: qty,
      });

      setAddedStates((prev) => ({
        ...prev,
        [product.id]: true,
      }));

      // Önceki zamanlayıcıyı temizle
      if (addTimers.current[product.id]) {
        clearTimeout(addTimers.current[product.id]);
      }

      addTimers.current[product.id] = setTimeout(() => {
        setAddedStates((prev) => ({
          ...prev,
          [product.id]: false,
        }));

        setQuantities((prev) => ({
          ...prev,
          [product.id]: 1,
        }));

        delete addTimers.current[product.id];
      }, 1500);
    },
    [quantities, onAddToCart]
  );

  const cartBadgeCount =
    cartItemCount > 99 ? "99+" : cartItemCount;

  const displayedTotal =
    totalCount > 0 ? totalCount : products.length;

  const progress =
    displayedTotal > 0
      ? Math.min(
          100,
          (products.length / displayedTotal) * 100
        )
      : 0;

  // SABİT SEPET / YUKARI ÇIK BUTONLARI
  // SABİT SEPET / YUKARI ÇIK BUTONLARI
  // Not: Orijinal davranışı korumak için render içinde tanımlı bileşen olarak bırakıldı.
  const FloatingActions = () => (
    <ProductGridFloatingActions
      showScrollTop={showScrollTop}
      cartItemCount={cartItemCount}
      cartBadgeCount={cartBadgeCount}
      onOpenCart={onOpenCart}
      scrollToTop={scrollToTop}
    />
  );

  // BOŞ ÜRÜN DURUMU
  if (products.length === 0) {
    return <EmptyState />;
  }

  return (
    <section className="pg-catalog relative w-full pb-24 font-['Quicksand']">
      <style>{PRODUCT_GRID_STYLES}</style>

      {/* KATALOG BAŞLIĞI */}
      <CatalogHeader
        shownCount={products.length}
        displayedTotal={displayedTotal}
      />

      {/* ÜRÜN GRİD: MASAÜSTÜ 4 SÜTUN */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 w-full">
        {products.map((product) => {
          const qty =
            quantities[product.id] !== undefined
              ? quantities[product.id]
              : 1;

          const isAdded = Boolean(addedStates[product.id]);

          return (
            <ProductCard
              key={product.id}
              product={product}
              qty={qty}
              isAdded={isAdded}
              handleQuantityChange={handleQuantityChange}
              handleManualQuantityChange={handleManualQuantityChange}
              handleQuantityBlur={handleQuantityBlur}
              handleAddToCart={handleAddToCart}
            />
          );
        })}
      </div>

      {/* DAHA FAZLA GÖSTER */}
      {hasMore && (
        <LoadMoreSection
          shownCount={products.length}
          displayedTotal={displayedTotal}
          progress={progress}
          onLoadMore={onLoadMore}
        />
      )}

      {/* PORTAL FLOATING ACTIONS */}
      {isMounted &&
        createPortal(
          <FloatingActions />,
          document.body
        )}
    </section>
  );
}

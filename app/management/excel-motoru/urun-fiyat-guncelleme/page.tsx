import type { Metadata } from "next";
import LegoPriceUpdatePage from "../../../lego-price-update/LegoPriceUpdatePage";

export const metadata: Metadata = {
  title: "Ürün Fiyat Güncelleme | Excel Motoru | LogiStock WMS",
  description: "Excel ile LEGO ürün fiyatlarını ekle veya güncelle.",
};

export default function ProductPriceUpdateRoute() {
  return <LegoPriceUpdatePage />;
}

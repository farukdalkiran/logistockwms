import type { Metadata } from "next";
import LegoPriceUpdatePage from "./LegoPriceUpdatePage";

export const metadata: Metadata = {
  title: "LEGO Fiyat Ekle ve Güncelle | LogiStock WMS",
  description: "Excel ile LEGO net fiyatlarını ürün kartlarına ekle veya güncelle.",
};

export default function LegoPriceUpdateRoute() {
  return <LegoPriceUpdatePage />;
}

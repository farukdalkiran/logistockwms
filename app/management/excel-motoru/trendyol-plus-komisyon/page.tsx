import type { Metadata } from "next";
import TrendyolPlusPage from "../../../trendyol-plus/TrendyolPlusPage";

export const metadata: Metadata = {
  title: "Trendyol Plus Komisyon Hesaplama | Excel Motoru | LogiStock WMS",
  description: "Trendyol Plus komisyon, kargo ve hedef net tutara göre satış fiyatı hesaplama.",
};

export default function TrendyolPlusRoute() {
  return <TrendyolPlusPage />;
}

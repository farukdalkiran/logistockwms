import type { Metadata } from "next";
import TrendyolPlusPage from "./TrendyolPlusPage";

export const metadata: Metadata = {
  title: "Trendyol Plus Komisyon Tarifesi | LogiStock WMS",
  description: "Trendyol Plus komisyon ve kargo kesintilerine göre hedef net tutar odaklı fiyat hesaplama.",
};

export default function TrendyolPlusRoute() {
  return <TrendyolPlusPage />;
}

import { redirect } from "next/navigation";

export const metadata = {
  title: "Ürün Fiyat Güncelleme | LogiStock WMS",
};

export default function LegacyRouteRedirect() {
  redirect("/management/excel-motoru/urun-fiyat-guncelleme");
}

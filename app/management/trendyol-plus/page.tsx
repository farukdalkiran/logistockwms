import { redirect } from "next/navigation";

export const metadata = {
  title: "Trendyol Plus Komisyon | LogiStock WMS",
};

export default function LegacyRouteRedirect() {
  redirect("/management/excel-motoru/trendyol-plus-komisyon");
}

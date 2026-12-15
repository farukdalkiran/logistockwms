import { redirect } from "next/navigation";

export const metadata = {
  title: "HamurLabs Transfer Planlayıcı | LogiStock WMS",
};

export default function LegacyRouteRedirect() {
  redirect("/management/excel-motoru/hamurlabs-transfer");
}

import { redirect } from "next/navigation";
import { listStores } from "@/lib/marketplaces/server";
import StoreManager from "../_components/StoreManager";

export const metadata = { title: "Mağaza Yönetimi | LogiStock WMS" };

export default async function MarketplaceStoresPage() {
  let view: Awaited<ReturnType<typeof listStores>>;
  try {
    view = await listStores();
  } catch (error) {
    console.error("[MARKETPLACE_STORES]", error instanceof Error ? error.message : "unknown");
    redirect("/management/unauthorized");
  }
  return <StoreManager stores={view.stores} canEdit={view.canEdit} />;
}

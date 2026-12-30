import { redirect } from "next/navigation";
import { listReturnStores } from "@/lib/marketplaces/server";
import MarketplaceReturns from "../_components/MarketplaceReturns";

export const metadata = { title: "İade Talepleri | LogiStock WMS" };

export default async function MarketplaceReturnsPage() {
  let view: Awaited<ReturnType<typeof listReturnStores>>;
  try {
    view = await listReturnStores();
  } catch (error) {
    console.error("[MARKETPLACE_RETURNS_PAGE]", error instanceof Error ? error.message : "unknown");
    redirect("/management/unauthorized");
  }
  return <MarketplaceReturns stores={view.stores} canDecide={view.canDecide} />;
}

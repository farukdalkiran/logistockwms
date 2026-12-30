import { redirect } from "next/navigation";
import { getBoard } from "@/lib/marketplaces/server";
import type { Board } from "@/lib/marketplaces/types";
import MarketplaceOrders from "./_components/MarketplaceOrders";

export const metadata = { title: "Pazaryeri Siparişleri | LogiStock WMS" };

export default async function MarketplacesPage() {
  let board: Board;
  try {
    board = await getBoard();
  } catch (error) {
    console.error("[MARKETPLACE_PAGE]", error instanceof Error ? error.message : "unknown");
    redirect("/management/unauthorized");
  }
  return <MarketplaceOrders initial={board} />;
}

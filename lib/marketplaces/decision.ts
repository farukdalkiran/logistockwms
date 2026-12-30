import type { Marketplace, ReturnAction, ReturnLine, SyncedReturn } from "./types.ts";

/** Karar bekleyen iade onaylanır; "Teslim aldım" yalnızca Beymen'de, henüz karar beklemeyen yeni iadede vardır. */
export function allowedAction(marketplace: Marketplace, item: Pick<SyncedReturn, "stage">): ReturnAction | null {
  if (item.stage === "action") return "approve";
  return marketplace === "beymen" && item.stage === "incoming" ? "receive" : null;
}
/** Onaylanacak kalemler: yalnızca karar bekleyenler. */
export const decidable = <T extends ReturnLine>(item: { lines: T[] }) => item.lines.filter(line => line.stage === "action");

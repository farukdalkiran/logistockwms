/** Yeni sipariş bildiriminin kuralı: yalnızca site açıkken gelen sipariş bildirilir. */
export const WATCH_POLL_MS = 60_000;
/** Bu tarayıcıda son sorgudan bu kadar süre geçmediyse site açık sayılır: sayfa yenilenmiş veya sorgulayan sekme kapanmıştır. */
const OPEN_GRACE_MS = 3 * 60_000;
const MAX_SEEN = 1000;

type Store = Pick<Storage, "getItem" | "setItem">;

const readSeen = (local: Store, key: string): string[] => {
  try {
    const value: unknown = JSON.parse(local.getItem(key) ?? "[]");
    return Array.isArray(value) ? value.filter(item => typeof item === "string") : [];
  } catch { return []; }
};

/**
 * Bekleyen siparişlerden bildirilecek olanları seçer ve hepsini görülmüş sayar.
 * started: bu sekme daha önce sorguladı ve o zamandan beri açık.
 * Site yeni açıldıysa o an bekleyen siparişler sessizce görülmüş sayılır.
 */
export function takeNew<T extends { id: string }>(
  orders: T[], userId: string, started: boolean, local: Store, now = Date.now(),
): T[] {
  const seenKey = `wms:marketplaces:seen:${userId}`;
  const pollKey = `wms:marketplaces:polled:${userId}`;
  const continued = started || now - Number(local.getItem(pollKey) ?? 0) < OPEN_GRACE_MS;
  local.setItem(pollKey, String(now));
  const seen = readSeen(local, seenKey);
  const known = new Set(seen);
  const fresh = orders.filter(order => !known.has(order.id));
  if (fresh.length > 0) local.setItem(seenKey, JSON.stringify([...seen, ...fresh.map(order => order.id)].slice(-MAX_SEEN)));
  return continued ? fresh : [];
}

/** Aynı bildirimin sesi bir tarayıcıda yalnızca bir kez çalar; ilk isteyen sekme alır. */
export function claimRing(batch: string, local: Store): boolean {
  const key = "wms:marketplaces:rang";
  if (local.getItem(key) === batch) return false;
  local.setItem(key, batch);
  return true;
}

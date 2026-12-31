import type { HomeSummary, StoreView } from "./types.ts";

const DAY_MS = 86_400_000;

/** Barkodu yazdırılan sipariş "hazırlandı" sayılır; sipariş ekranındaki sekmelerle aynı kural. */
export function summarizeOrders(
  stores: StoreView[], orders: { store_id: string; ship_by: string | null; prepared_at: string | null }[], now = Date.now(),
): HomeSummary {
  const waiting = orders.filter(order => !order.prepared_at);
  const left = orders.flatMap(order => order.ship_by ? [Date.parse(order.ship_by) - now] : []);
  return {
    waiting: waiting.length, prepared: orders.length - waiting.length,
    late: left.filter(ms => ms < 0).length, soon: left.filter(ms => ms >= 0 && ms < DAY_MS).length,
    stores: stores.map(({ id, name, logo, isActive, lastError }) => {
      const own = waiting.filter(order => order.store_id === id);
      const next = own.flatMap(order => order.ship_by ? [Date.parse(order.ship_by)] : []).sort((a, b) => a - b)[0];
      return { id, name, logo, isActive, lastError, waiting: own.length, nextShipBy: next === undefined ? null : new Date(next).toISOString() };
    }).filter(store => store.isActive || store.waiting > 0),
  };
}

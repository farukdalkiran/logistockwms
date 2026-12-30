/** Sipariş tablosunun sekme, süre ve filtre kuralları. */
import type { BoardOrder } from "./types.ts";

export type Tab = "waiting" | "prepared" | "shipped" | "cancelled" | "other";
export type Filters = {
  search: string;
  storeId: string;
  cargo: string;
  deadline: "" | "late" | "soon" | "day" | "later";
  label: "" | "printed" | "unprinted";
  size: "" | "single" | "multi";
  from: string;
  to: string;
  sort: "deadline" | "newest" | "oldest" | "total";
};
export const EMPTY_FILTERS: Filters = {
  search: "", storeId: "", cargo: "", deadline: "", label: "", size: "", from: "", to: "", sort: "deadline",
};

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const SOON = 3 * 60 * MINUTE;

// Pazaryerleri aynı firmayı farklı kodlarla bildirir (Beymen: YRTICI).
const CARGO_NAMES: [prefix: string, name: string][] = [
  ["yrtici", "Yurtiçi Kargo"], ["yurtici", "Yurtiçi Kargo"], ["mng", "MNG Kargo"], ["aras", "Aras Kargo"],
  ["ptt", "PTT Kargo"], ["surat", "Sürat Kargo"], ["ups", "UPS Kargo"], ["hepsijet", "HepsiJet"],
  ["kolaygelsin", "Kolay Gelsin"], ["kolay gelsin", "Kolay Gelsin"], ["kolgel", "Kolay Gelsin"], ["ceva", "Ceva Lojistik"],
  ["horoz", "Horoz Lojistik"], ["borusan", "Borusan Lojistik"], ["bymexp", "Beymen Express"],
];
export function cargoName(value: string): string {
  const key = value.trim().replace(/[İIı]/g, "i").toLowerCase()
    .replace(/ç/g, "c").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ğ/g, "g");
  if (key === "ty") return "Trendyol Express";
  return CARGO_NAMES.find(([prefix]) => key.startsWith(prefix))?.[1] ?? value.trim();
}

export const isOpen = (order: Pick<BoardOrder, "status">) => order.status === "new" || order.status === "preparing";

/** Barkodu yazdırılan sipariş, pazaryeri "kargoda" diyene kadar "Hazırlandı" sekmesinde bekler. */
export function tabOf(order: Pick<BoardOrder, "status" | "labelPrintedAt">): Tab {
  if (isOpen(order)) return order.labelPrintedAt ? "prepared" : "waiting";
  if (order.status === "shipped" || order.status === "delivered") return "shipped";
  return order.status === "cancelled" ? "cancelled" : "other";
}

/** Son kargo anına kalan süre; saniyeler aşağı yuvarlanır ki kalan süre fazla görünmesin. */
export function remaining(shipBy: string, now: number) {
  const diff = Date.parse(shipBy) - now;
  const minutes = Math.floor(Math.abs(diff) / MINUTE);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor(minutes / 60) % 24;
  const text = [days && `${days} gün`, (days || hours) && `${hours} sa`, `${minutes % 60} dk`].filter(Boolean).join(" ");
  return { text, level: diff < 0 ? "late" as const : diff <= SOON ? "soon" as const : diff <= DAY ? "day" as const : "later" as const };
}

/** Türkiye saatine göre YYYY-AA-GG */
const istanbulDay = (iso: string) => new Date(Date.parse(iso) + 3 * 60 * MINUTE).toISOString().slice(0, 10);

export function filterOrders(orders: BoardOrder[], filters: Filters, now: number): BoardOrder[] {
  const term = filters.search.trim().toLocaleLowerCase("tr-TR");
  const found = orders.filter(order => {
    if (filters.storeId && order.storeId !== filters.storeId) return false;
    if (filters.cargo && order.cargoProvider !== filters.cargo) return false;
    if (filters.label && (filters.label === "printed") !== Boolean(order.labelPrintedAt)) return false;
    if (filters.size) {
      const pieces = order.lines.reduce((sum, line) => sum + (line.cancelled ? 0 : line.quantity), 0);
      if ((filters.size === "multi") !== pieces > 1) return false;
    }
    // Süre yalnızca hazırlanacak siparişlerde anlamlıdır.
    if (filters.deadline) {
      const level = isOpen(order) && order.shipBy ? remaining(order.shipBy, now).level : "";
      if (level !== filters.deadline && !(filters.deadline === "day" && level === "soon")) return false;
    }
    if (filters.from || filters.to) {
      const day = order.orderedAt ? istanbulDay(order.orderedAt) : "";
      if (!day || (filters.from && day < filters.from) || (filters.to && day > filters.to)) return false;
    }
    return !term || [order.orderNumber, order.customer, ...order.lines.flatMap(line => [line.barcode, line.stockCode, line.name, line.productName ?? ""])]
      .some(value => value.toLocaleLowerCase("tr-TR").includes(term));
  });
  const time = (iso: string | null, missing: number) => iso ? Date.parse(iso) : missing;
  const newest = (a: BoardOrder, b: BoardOrder) => time(b.orderedAt, 0) - time(a.orderedAt, 0);
  return found.sort((a, b) => {
    if (filters.sort === "oldest") return -newest(a, b);
    if (filters.sort === "total") return (b.total ?? 0) - (a.total ?? 0);
    // Kapanmış siparişlerde süre yerine en yenisi üstte durur.
    if (filters.sort === "newest" || !isOpen(a) || !isOpen(b)) return newest(a, b);
    return time(a.shipBy, Number.MAX_SAFE_INTEGER) - time(b.shipBy, Number.MAX_SAFE_INTEGER);
  });
}

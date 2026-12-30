/** Toplama listesi: bekleyen siparişlerdeki ürünleri tek satırda toplar. */
import type { BoardOrder } from "./types.ts";
import { isOpen } from "./board.ts";

export type PickItem = {
  key: string; name: string; code: string; imageUrl: string | null; quantity: number;
  orders: { orderNumber: string; quantity: number }[];
};

export const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);

/** Aynı ürün pazaryerlerinde farklı kodla satılsa da WMS ürün kartı aynıysa birleşir. İptal edilen ürün toplanmaz. */
export function pickList(orders: BoardOrder[]): PickItem[] {
  const items = new Map<string, PickItem>();
  for (const order of orders.filter(isOpen)) {
    for (const line of order.lines) {
      if (line.cancelled || line.quantity <= 0) continue;
      const code = line.productCode || line.barcode || line.stockCode;
      const key = (code || line.name).trim().toUpperCase();
      const item = items.get(key) ?? { key, name: line.productName ?? line.name, code, imageUrl: line.imageUrl, quantity: 0, orders: [] };
      item.quantity += line.quantity;
      const same = item.orders.find(entry => entry.orderNumber === order.orderNumber);
      if (same) same.quantity += line.quantity;
      else item.orders.push({ orderNumber: order.orderNumber, quantity: line.quantity });
      items.set(key, item);
    }
  }
  return [...items.values()].sort((a, b) => a.name.localeCompare(b.name, "tr-TR", { numeric: true }));
}

export const totalPieces = (items: PickItem[]) => items.reduce((sum, item) => sum + item.quantity, 0);

export function pickListHtml(items: PickItem[], title: string, printedAt: string): string {
  const text = escapeHtml;
  const rows = items.map(item => `<tr>
<td class="tick"><i></i></td>
<td class="photo">${item.imageUrl && /^(https:\/\/|\/)/.test(item.imageUrl) ? `<img src="${text(item.imageUrl)}" alt="">` : ""}</td>
<td><b>${text(item.name)}</b><span>${text(item.code)}</span></td>
<td class="orders">${item.orders.map(order => `${text(order.orderNumber)}${order.quantity > 1 ? ` <b>(${order.quantity})</b>` : ""}`).join("<br>")}</td>
<td class="count">${item.quantity}</td></tr>`).join("");
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>Toplama listesi</title><style>
@page{size:A4;margin:12mm}
*{box-sizing:border-box}
body{margin:0;font:13px/1.35 Arial,sans-serif;color:#000}
h1{font-size:22px;margin:0 0 2px}p{margin:0 0 10px}
table{width:100%;border-collapse:collapse}thead{display:table-header-group}
th{text-align:left;font-size:12px;border-bottom:2px solid #000;padding:4px 6px}
td{border-bottom:1px solid #999;padding:6px;vertical-align:middle}tr{break-inside:avoid}
td span{display:block;font-size:12px}
.tick{width:30px}.tick i{display:block;width:18px;height:18px;border:2px solid #000}
.photo{width:58px}.photo img{display:block;width:46px;height:46px;object-fit:contain}
.orders{width:170px;font-size:11px}.count{width:64px;text-align:center;font-size:24px;font-weight:bold}
</style></head><body><h1>Toplama listesi</h1><p>${text(title)}<br>${items.length} çeşit, toplam ${totalPieces(items)} adet. ${text(printedAt)}</p>
<table><thead><tr><th></th><th></th><th>Ürün</th><th>Sipariş</th><th style="text-align:center">Adet</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
}

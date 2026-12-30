/** Hazır etiket vermeyen pazaryerleri için kargo etiketi (Code 128 barkodlu). */
import { logoHtml } from "./logos.ts";
import type { LabelDetails, Marketplace, OrderLine, Recipient } from "./types.ts";

// Code 128 sembolleri: çubuk/boşluk genişlikleri, 0–102 veri, 103–105 başlangıç, 106 bitiş.
const PATTERNS = (
  "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 " +
  "123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 " +
  "232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 " +
  "313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 " +
  "111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 " +
  "111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 " +
  "114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112"
).split(" ");
const START_A = 103;
const START_B = 104;
const STOP = 106;
const QUIET_ZONE = 10;

/** Metni Code 128 sembol genişliklerine çevirir. Büyük harf ve rakamda Beymen etiketiyle aynı çubukları (A kümesi) üretir. */
export function code128(text: string): number[] {
  if (!/^[\x20-\x7e]{1,40}$/.test(text)) throw new Error("Kargo kodu barkoda çevrilemiyor.");
  const values = Array.from(text, char => char.charCodeAt(0) - 32);
  const start = /^[\x20-\x5f]+$/.test(text) ? START_A : START_B;
  const checksum = values.reduce((sum, value, index) => sum + value * (index + 1), start) % 103;
  return [start, ...values, checksum, STOP].flatMap(value => Array.from(PATTERNS[value], Number));
}

/** 203 dpi yazıcıda (Zebra ZD220) bir nokta 0,125 mm'dir. */
const DOT_MM = 0.125;

/** Çubuklar tam yazıcı noktasına oturur; kesirli genişlik termal yazıcıda okumayı bozar. */
export function barcodeSvg(text: string, maxWidthMm = 92): string {
  let x = QUIET_ZONE;
  let path = "";
  code128(text).forEach((width, index) => {
    if (index % 2 === 0) path += `M${x} 0h${width}v40h-${width}z`;
    x += width;
  });
  const modules = x + QUIET_ZONE;
  const dots = Math.max(1, Math.min(4, Math.floor(maxWidthMm / DOT_MM / modules)));
  return `<svg class="barcode" style="width:${modules * dots * DOT_MM}mm" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${modules} 40" preserveAspectRatio="none" shape-rendering="crispEdges"><path d="${path}"/></svg>`;
}

/** Zebra etiketinde sabit bölümlerden sonra ad, adres, gönderen ve ürün satırlarına kalan yükseklik. */
const ROOM_MM = 54;

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);

export type LabelInput = {
  format: "sticker" | "a4";
  marketplace: Marketplace;
  orderNumber: string;
  cargoProvider: string;
  cargoCode: string;
  recipient: Recipient;
  lines: OrderLine[];
  details?: LabelDetails;
};

/**
 * API'de yer almayan, panel etiketlerinden alınan kargo notları (29.12.2026).
 * Beymen Yurtiçi gönderilerinde "Beymen MP" numarası, n11'de kargo ücretini kimin ödediği yazar.
 */
function cargoNote(input: LabelInput): string {
  if (input.marketplace === "beymen" && input.cargoProvider === "Yurtiçi Kargo") return "Beymen MP: 207742";
  return input.marketplace === "n11" ? "N11 Öder" : "";
}

/** n11 ve Boyner satıcının şirket adını API'de vermez; n11 panel etiketinden alındı. */
const COMPANY_NAME = "PEERAJ BRANDS OYUNCAK PERAKENDE TİCARET LİMİTED ŞİRKETİ";

const formatDate = new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "numeric" });

/** Verilen genişliğe (mm) yazılan Arial metnin yaklaşık yüksekliği (mm); büyük harf daha geniştir. */
function textHeight(value: string, size: number, width: number): number {
  const units = Array.from(value).reduce((sum, char) => sum + (/\p{Lu}/u.test(char) ? 1.35 : 1), 0);
  return Math.ceil(units * size * 0.185 / width) * size * 0.3528 * 1.25;
}

/**
 * Bütün pazaryerleri ve iki kağıt için ortak etiket: siyah başlıkta beyaz logo; altında n11 etiketindeki
 * gibi çerçeveli bölümler: kargo ve barkod, alıcı, gönderici ve sipariş, ürünler.
 * Zebra'da (10x15 cm) ürünün yalnızca adı ve adedi yazar, sığmayanlar sayı olarak belirtilir; A4'te bütün ayrıntılar listelenir.
 * Pazaryerinden gelen her metin kaçışlanır; etikette betik çalışamaz.
 */
export function labelHtml(input: LabelInput): string {
  const text = escapeHtml;
  const sticker = input.format === "sticker";
  const { name, address, city } = input.recipient;
  const rows = input.lines
    .map((line, index) => ({ line, extra: input.details?.products[index] }))
    .filter(({ line }) => !line.cancelled);
  const pieces = rows.reduce((sum, { line }) => sum + line.quantity, 0);

  // Alıcı bilgisi kesilmez: uzun ad ve adreste yazı (çok uzunda barkodun boyu da) küçülür, ürünlere Zebra'da kalan yere sığan kadar satır ayrılır.
  const nameSize = name.length > 40 ? 11 : 13;
  const tight = address.length > 220;
  const addressSize = tight ? 8.5 : 10.5;
  const citySize = tight ? 9.5 : 11;
  const sender = input.details?.sellerName || COMPANY_NAME;
  const room = ROOM_MM - textHeight(name, nameSize, 65) - textHeight(address, addressSize, 65) - textHeight(city, citySize, 65)
    - Math.min(8, textHeight(sender, 9, 65)) - textHeight(input.orderNumber, 11, 65);
  const roomy = rows.length * 8.6 <= room;
  const visible = !sticker || roomy ? rows : rows.slice(0, Math.max(1, Math.floor(room / 5.8)));
  const hidden = rows.length - visible.length;

  const note = cargoNote(input);
  const codeTitle = input.marketplace === "n11" ? "Kampanya Kodu" : "Kargo Kodu";
  const detailed = !sticker && rows.some(({ extra }) => extra?.brand || extra?.color || extra?.size);
  const head = ["Ürün", "Barkod", ...(detailed ? ["Marka", "Renk", "Beden"] : []), "Stok Kodu", "Adet"];
  const body = visible.map(({ line, extra }) => {
    const cells = sticker
      ? [`<span class="${roomy ? "two" : "one"}">${text(line.name)}</span>`]
      : [line.name, line.barcode, ...(detailed ? [extra?.brand, extra?.color, extra?.size] : []), line.stockCode].map(value => text(value ?? ""));
    return `<tr>${[...cells, `<b>${line.quantity}</b>`].map(cell => `<td>${cell}</td>`).join("")}</tr>`;
  }).join("");

  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Etiket ${text(input.orderNumber)}</title><style>
@page{size:${sticker ? "100mm 150mm;margin:0" : "A4;margin:14mm 0"}}
${sticker ? "" : "@page:first{margin-top:0}"}
*{box-sizing:border-box;print-color-adjust:exact;-webkit-print-color-adjust:exact}
body{margin:0;font-family:Arial,Helvetica,sans-serif;font-size:10pt;line-height:1.25;color:#000;background:#fff}
main{${sticker ? "width:100mm;height:149mm;padding-bottom:5mm;display:flex;flex-direction:column;overflow:hidden" : "width:210mm"}}
header{flex:none;background:#000;color:#fff;text-align:center;padding:6mm 0 3mm;font-family:Georgia,"Times New Roman",serif;line-height:1.15}
header b{display:block;font-size:15pt;letter-spacing:1.3mm;padding-left:1.3mm}header span{display:block;font-size:8.5pt;font-weight:700}
header svg{display:block;overflow:visible;height:auto;margin:auto;width:${input.marketplace === "n11" ? 27 : 42}mm}
.frame{margin:0 ${sticker ? 5 : 15}mm;border:.375mm solid #000;border-top:0;${sticker ? "flex:1;min-height:0;display:flex;flex-direction:column" : ""}}
section{flex:none;padding:2mm 2.5mm;overflow-wrap:anywhere}section+section{border-top:.375mm solid #000}
section.items{${sticker ? "flex:1;min-height:0;overflow:hidden;" : ""}padding-bottom:0}
h1{display:flex;justify-content:space-between;gap:3mm;font-size:8.5pt;margin:0 0 1mm}p{margin:0}
.code h1{font-size:12pt}.code p{text-align:center;font-size:11pt}
.barcode{display:block;height:${!sticker ? 30 : tight ? 16 : 23}mm;margin:0 auto 1mm}
.row{display:flex;align-items:baseline;gap:2mm}.row i{flex:0 0 ${sticker ? 17 : 26}mm;font-style:normal;font-size:9pt}.row>:last-child{flex:1;min-width:0}
.name{font-size:${nameSize}pt}.address{font-size:${addressSize}pt}.city{font-size:${citySize}pt}.order{font-size:11pt}.sender{font-size:9pt}
table{width:100%;border-collapse:collapse;font-size:${sticker ? "8.5pt;table-layout:fixed" : "9.5pt;overflow-wrap:break-word"};line-height:1.2;text-align:left}
thead{display:table-header-group}tr{break-inside:avoid}tr+tr td,thead+tbody td{border-top:.25mm solid #000}
th,td{padding:${sticker ? ".6mm 1mm .6mm 0" : "1.75mm 2mm 1.75mm 0"}}th:last-child,td:last-child{text-align:right;padding-right:0}td:last-child{font-size:10pt}
${sticker ? "td:last-child{width:12mm}" : ""}
.one,.two{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;overflow:hidden}.two{-webkit-line-clamp:2}
</style></head><body><main>
<header>${logoHtml(input.marketplace, sticker)}</header><div class="frame">
<section class="code"><h1><span>${text(input.cargoProvider)}</span><span>${note}</span></h1>${barcodeSvg(input.cargoCode, 84)}<p>${codeTitle}: <b>${text(input.cargoCode)}</b></p></section>
<section><h1>Alıcı Bilgileri</h1><p class="row name"><i>Ad Soyad</i><b>${text(name)}</b></p><p class="row address"><i>Adres</i><span>${text(address)}</span></p><p class="row city"><i>İlçe / İl</i><b>${text(city)}</b></p></section>
<section><h1><span>Gönderici ve Sipariş</span><span>${formatDate.format(new Date())}</span></h1><p class="row sender"><i>Şirket</i><span class="two">${text(sender)}</span></p><p class="row order"><i>Sipariş No</i><b>${text(input.orderNumber)}</b></p></section>
<section class="items"><h1><span>Ürün Listesi</span><span>${hidden > 0 ? `+${hidden} ürün daha, ` : ""}toplam ${pieces} adet</span></h1><table>${sticker ? "" : `<thead><tr>${head.map(value => `<th>${value}</th>`).join("")}</tr></thead>`}<tbody>${body}</tbody></table></section>
</div></main></body></html>`;
}

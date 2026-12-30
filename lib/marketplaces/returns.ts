/**
 * İade talepleri: listeleme, onay ve Beymen'de teslim alma. Ret, itiraz ve erteleme yoktur;
 * istek katmanı da (clients.ts) bunları geçirmez. Boyner ve Beymen GET ile, n11 SOAP ile okunur.
 */
import {
  asList, asNumber, asObject, asText, endpoint, MarketplaceError, N11_RETURNS_PATH, send, toIsoDate, type Fetch, type Raw,
} from "./clients.ts";
import { allowedAction, decidable } from "./decision.ts";
import type { Credentials, Marketplace, ReturnAction, ReturnLine, ReturnStage, SyncedReturn } from "./types.ts";

const MAX_PAGES = 30;
const DAY_MS = 86_400_000;
/** Bekleyenler tarihsiz okunur; sonuçlananların yalnızca son 60 günü gösterilir. */
export const CLOSED_WINDOW_MS = 60 * DAY_MS;

type Status = [stage: ReturnStage, text: string];
const BEYMEN: Record<string, Status> = {
  0: ["incoming", "Yeni iade"], 1: ["action", "Aksiyon bekliyor"], 2: ["closed", "Onaylandı"],
  3: ["closed", "Reddedildi"], 4: ["review", "İhtilaflı iade"],
};
const BOYNER: Record<string, Status> = {
  WaitingInAction: ["action", "Aksiyon bekliyor"], Unresolved: ["review", "Çözüm bekliyor"], InAnalysis: ["review", "İnceleniyor"],
  Created: ["incoming", "Talep oluşturuldu"], InCargo: ["incoming", "Kargoda"],
  Accepted: ["closed", "Onaylandı"], Rejected: ["closed", "Reddedildi"], Cancelled: ["closed", "İptal edildi"],
};
const N11: Record<string, Status> = {
  APPROVAL_WAITING: ["action", "Aksiyon bekliyor"], REQUESTED: ["incoming", "Talep geldi"],
  PENDING: ["review", "Erteleme istendi"], PENDED: ["review", "Değerlendirme ertelendi"], APPROVED: ["closed", "Onaylandı"],
  DENIED: ["closed", "Reddedildi"], CANCELLED: ["closed", "İptal edildi"], MANUAL_REFUND: ["closed", "Para iadesi tamamlandı"],
};
const URGENCY: ReturnStage[] = ["action", "review", "incoming", "closed"];

/** Tanınmayan durum gizlenmez; incelensin diye ham hâliyle gösterilir. */
const statusOf = (map: Record<string, Status>, value: unknown): Status =>
  map[asText(value)] ?? ["review", `Bilinmeyen durum: ${asText(value, 40) || "boş"}`];
/** Talebin aşaması, en acil ürününün aşamasıdır. */
const urgentStage = (lines: ReturnLine[]) => URGENCY.find(stage => lines.some(line => line.stage === stage)) ?? "review";

/** "20240809T11:43:54Z" ve "07/05/2025" biçimlerini de okur. */
export function returnDate(value: unknown): string | null {
  const text = asText(value);
  const compact = /^(\d{4})(\d{2})(\d{2})T(.+)$/.exec(text);
  if (compact) return toIsoDate(`${compact[1]}-${compact[2]}-${compact[3]}T${compact[4]}`);
  const day = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  return toIsoDate(day ? `${day[3]}-${day[2]}-${day[1]}T00:00:00` : value);
}

/** Takip sayfaları http de olabilir (Aras Kargo); başka bir şema açılmaz. */
const trackingLink = (value: unknown) => /^https?:\/\//.test(asText(value, 500)) ? asText(value, 500) : null;
const safeLink = (value: unknown) => /^https:\/\//.test(asText(value, 500)) ? asText(value, 500) : null;

export function parseBeymenReturn(raw: Raw): SyncedReturn {
  const lines = asList(raw.shipmentLines).map((line): ReturnLine => {
    const product = asObject(line.product);
    const [stage, status] = statusOf(BEYMEN, line.status);
    const images = Array.isArray(product.images) ? product.images : [];
    return {
      name: asText(product.name), barcode: asText(product.barcode, 80), stockCode: asText(product.stockCode, 80),
      quantity: asNumber(line.quantity) ?? 0, imageUrl: safeLink(images[0]), stage, status,
      reason: asText(asObject(line.customerReason).description), note: "", ref: asText(line.productId || product.id, 80),
    };
  });
  return {
    id: asText(raw.id, 80), orderNumber: asText(raw.orderNumber, 80), customer: asText(raw.customerName),
    requestedAt: returnDate(raw.claimDate), stage: urgentStage(lines),
    cargoProvider: asText(raw.shipmentProvider, 80), trackingNumber: asText(raw.shipmentTrackingNumber, 80),
    trackingUrl: trackingLink(raw.shipmentTrackingUrl),
    deliveredAt: null, // Beymen'in customerDeliveryDate alanı siparişin müşteriye teslimidir, iadenin değil.
    lines,
  };
}

/** Belge örneğinde kalem durumu sayı olarak geliyor; tanınmazsa sorgulanan durum esas alınır. */
export function parseBoynerReturn(raw: Raw, asked: string): SyncedReturn {
  const lines = asList(raw.items).flatMap(item => {
    const products = asList(item.orderLine);
    return asList(item.claimItems).map((claim, index): ReturnLine => {
      const product = products.find(entry => asText(entry.id) === asText(claim.orderLineItemId)) ?? products[index] ?? products[0] ?? {};
      const name = asText(asObject(claim.claimItemStatus).name);
      const [stage, status] = statusOf(BOYNER, name in BOYNER ? name : asked);
      const reason = asText(asObject(claim.reason).description);
      const note = asText(claim.customerNote, 500);
      return {
        name: asText(product.productName), barcode: asText(product.barcode, 80), stockCode: asText(product.merchantSku, 80),
        quantity: asNumber(claim.quantity) ?? 1, imageUrl: null, stage, status, reason, note: note === reason ? "" : note, ref: asText(claim.id, 80),
      };
    });
  });
  const requestedAt = returnDate(raw.claimDate);
  // İade kargosu ürün satırında gelir. Talepten önce kargoya verilmişse siparişin gidiş kargosudur, gösterilmez.
  const cargo = [asObject(raw.rejectedPackageInfo), ...asList(raw.items).flatMap(item => asList(item.orderLine))].find(entry => {
    const shippedAt = returnDate(entry.cargoDeliveryDate) ?? returnDate(entry.deliveryDate);
    return asText(entry.cargoTrackingNumber) && !(shippedAt && requestedAt && shippedAt < requestedAt);
  }) ?? {};
  return {
    id: asText(raw.id, 80), orderNumber: asText(raw.orderNumber, 80), customer: asText(raw.customerFullName),
    requestedAt, stage: urgentStage(lines),
    cargoProvider: asText(cargo.cargoProviderName, 80), trackingNumber: asText(cargo.cargoTrackingNumber, 80),
    trackingUrl: trackingLink(cargo.cargoTrackingLink), deliveredAt: returnDate(cargo.deliveryDate), lines,
  };
}

// ---------------------------------------------------------------- n11 (SOAP)

const escapeXml = (value: string) => value.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);
const unescapeXml = (value: string) => value
  .replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1")
  .replace(/&#(x?)([0-9a-f]+);/gi, (match, hex, code) => {
    const point = parseInt(code, hex ? 16 : 10);
    return point <= 0x10ffff ? String.fromCodePoint(point) : match;
  })
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const tag = (xml: string, name: string) => unescapeXml((new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(xml)?.[1] ?? "").trim());

export function parseN11Return(xml: string, asked: string): SyncedReturn {
  // n11 "aksiyon bekliyor" durumunu yanıtta yazmaz, yalnızca o durum sorulunca listeler.
  const [stage, status] = statusOf(N11, asked === "APPROVAL_WAITING" ? asked : tag(xml, "status"));
  return {
    id: tag(xml, "claimReturnId").slice(0, 80), orderNumber: tag(xml, "orderNumber").slice(0, 80), customer: tag(xml, "buyerName").slice(0, 200),
    requestedAt: returnDate(tag(xml, "requestDate")), stage,
    cargoProvider: tag(xml, "shipmentCompany").slice(0, 80), trackingNumber: tag(xml, "trackingNumber").slice(0, 80), trackingUrl: null, deliveredAt: null,
    lines: [{
      name: tag(xml, "productName").slice(0, 200), barcode: "", stockCode: "", quantity: Number(tag(xml, "quantity")) || 1,
      imageUrl: null, stage, status, reason: tag(xml, "returnReasonType").slice(0, 200), note: tag(xml, "returnReasonDescription").slice(0, 500), ref: "",
    }],
  };
}

const n11Day = (time: number) => new Date(time + 3 * 3_600_000).toISOString().slice(0, 10).split("-").reverse().join("/");

const n11Request = (operation: string, credentials: Credentials, content: string) =>
  '<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:sch="http://www.n11.com/ws/schemas"><soapenv:Header/><soapenv:Body>'
  + `<sch:${operation}><auth><appKey>${escapeXml(credentials.apiKey)}</appKey><appSecret>${escapeXml(credentials.apiSecret)}</appSecret></auth>`
  + `${content}</sch:${operation}></soapenv:Body></soapenv:Envelope>`;
const n11Result = (xml: string) => /<result>[\s\S]*?<\/result>/.exec(xml)?.[0] ?? "";

async function readN11(credentials: Credentials, status: string, since: number | null, now: number, request: Fetch) {
  const found: SyncedReturn[] = [];
  for (let page = 0; ; page += 1) {
    if (page >= MAX_PAGES) throw new MarketplaceError("n11 çok fazla iade döndürdü; liste tamamlanmadı.");
    const period = since === null ? "" : `<period><startDate>${n11Day(since)}</startDate><endDate>${n11Day(now)}</endDate></period>`;
    const response = await send("n11", credentials, endpoint("n11", credentials, N11_RETURNS_PATH), request, {
      xml: n11Request("ClaimReturnListRequest", credentials,
        `<searchData><status>${status}</status>${period}</searchData><pagingData><currentPage>${page}</currentPage></pagingData>`),
    });
    const xml = response.ok ? await response.text() : "";
    // Beklenmeyen yanıt "iade yok" gibi yorumlanmaz.
    if (!/ClaimReturnListResponse/.test(xml) || tag(n11Result(xml), "status") !== "success") {
      throw new MarketplaceError(`n11 iadeleri vermedi (kod ${response.status}).`);
    }
    found.push(...[...xml.matchAll(/<claimReturn>([\s\S]*?)<\/claimReturn>/g)].map(match => parseN11Return(match[1], status)));
    const pages = Number(tag(/<pagingData>[\s\S]*?<\/pagingData>/.exec(xml)?.[0] ?? "", "pageCount")) || 0;
    if (page + 1 >= pages) return found;
  }
}

// ---------------------------------------------------------------- Listeleme

async function readJson(
  marketplace: "boyner" | "beymen", credentials: Credentials, path: string, params: Raw,
  parse: (raw: Raw) => SyncedReturn, request: Fetch,
) {
  const [listKey, pagesKey, label] = marketplace === "boyner" ? ["content", "totalPages", "Boyner"] : ["items", "pageCount", "Beymen"];
  const found: SyncedReturn[] = [];
  for (let page = 0; ; page += 1) {
    if (page >= MAX_PAGES) throw new MarketplaceError(`${label} çok fazla iade döndürdü; liste tamamlanmadı.`);
    const response = await send(marketplace, credentials, endpoint(marketplace, credentials, path, { ...params, page, size: 100 }), request);
    const body = response.ok ? asObject(await response.json().catch(() => null)) : {};
    if (!Array.isArray(body[listKey])) throw new MarketplaceError(`${label} iadeleri vermedi (kod ${response.status}).`);
    const items = asList(body[listKey]);
    found.push(...items.map(parse));
    if (items.length === 0 || page + 1 >= (asNumber(body[pagesKey]) ?? 0)) return found;
  }
}

/** Önce açık talepler okunur; aynı talep birden çok sorguda gelirse ilk (en acil) sonuç geçerlidir. */
export async function fetchReturns(
  marketplace: Marketplace, credentials: Credentials, request: Fetch = fetch, now = Date.now(),
): Promise<SyncedReturn[]> {
  const since = now - CLOSED_WINDOW_MS;
  const day = (time: number) => new Date(time + 3 * 3_600_000).toISOString().slice(0, 19);
  const lists = marketplace === "boyner"
    ? Object.keys(BOYNER).map(status => readJson("boyner", credentials, `/sapigw/suppliers/${credentials.sellerId}/v2/claims`,
      { claimItemStatus: status }, raw => parseBoynerReturn(raw, status), request))
    : marketplace === "beymen"
      ? [{ status: "ActionNeeded" }, { status: "Dispute" }, { status: "New" }, { startDate: day(since), endDate: day(now + DAY_MS) }]
        .map(params => readJson("beymen", credentials, "/claims", params, parseBeymenReturn, request))
      : (["APPROVAL_WAITING", "PENDING", "PENDED", "REQUESTED", "ALL"] as const)
        .map(status => readN11(credentials, status, status === "ALL" ? since : null, now, request));
  const found = new Map<string, SyncedReturn>();
  for (const item of (await Promise.all(lists)).flat()) if (item.id && !found.has(item.id)) found.set(item.id, item);
  return [...found.values()].filter(item => item.stage !== "closed" || !item.requestedAt || Date.parse(item.requestedAt) >= since);
}

// ---------------------------------------------------------------- Karar

/** Pazaryerine tek bir iade kararı iletir. Çağıran, iadenin güncel hâlini az önce okumuş olmalıdır. */
export async function sendReturnAction(
  marketplace: Marketplace, credentials: Credentials, item: SyncedReturn, action: ReturnAction, request: Fetch = fetch,
) {
  // Kimlik adresin parçası olur; "../" gibi değerler başka bir iadeye kayamaz.
  if (allowedAction(marketplace, item) !== action || !/^[\w-]+$/.test(item.id)) throw new MarketplaceError("Bu işleme izin verilmiyor.");
  const label = { boyner: "Boyner", n11: "n11", beymen: "Beymen" }[marketplace];
  const lines = decidable(item);
  if (action === "approve" && marketplace !== "n11" && (lines.length === 0 || lines.some(line => !line.ref || line.quantity < 1))) {
    throw new MarketplaceError(`${label} iade kalemlerini eksik bildirdi. İadeyi ${label} panelinden onaylayın.`);
  }
  let response: Response;
  if (marketplace === "n11") {
    if (!/^\d+$/.test(item.id)) throw new MarketplaceError("Bu işleme izin verilmiyor.");
    response = await send("n11", credentials, endpoint("n11", credentials, N11_RETURNS_PATH), request, {
      returnAction: action, xml: n11Request("ClaimReturnApproveRequest", credentials, `<claimReturnId>${item.id}</claimReturnId>`),
    });
    const result = n11Result(await response.text().catch(() => ""));
    if (!response.ok || tag(result, "status") !== "success") {
      const reason = tag(result, "errorMessage").slice(0, 160);
      throw new MarketplaceError(`n11 iadeyi onaylamadı (kod ${response.status}).${reason ? ` Yanıtı: ${reason}` : ""}`);
    }
    return;
  }
  if (marketplace === "boyner") {
    response = await send("boyner", credentials, endpoint("boyner", credentials, `/sapigw/claims/${item.id}/items/approve`), request,
      { returnAction: action, body: { claimLineItemIdList: lines.map(line => line.ref) } });
  } else {
    const pieces = new Map<string, number>();
    for (const line of lines) pieces.set(line.ref, (pieces.get(line.ref) ?? 0) + line.quantity);
    response = await send("beymen", credentials, endpoint("beymen", credentials, `/claims/${item.id}/${action}`), request, {
      returnAction: action, ...(action === "approve" ? { body: [...pieces].map(([productId, quantity]) => ({ productId, quantity })) } : {}),
    });
  }
  if (!response.ok) throw new MarketplaceError(`${label} işlemi kabul etmedi (kod ${response.status}).`);
}

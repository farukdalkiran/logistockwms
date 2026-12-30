/**
 * Boyner, n11 ve Beymen istemcileri.
 *
 * Bu anahtarlar pazaryerinde her işlemi yapabildiği için kısıt burada kurulur:
 * yalnızca sabit adreslere, yalnızca okuma isteği gider. Tek istisna Boyner'in kendi
 * kargo etiketini üretmesidir. İadede yalnızca onay ve teslim alma vardır.
 * İptal, iade reddi, fiyat ve stok uçları bilerek yoktur.
 *
 * Ortam değişkeni, veritabanı ve yetki bilmez; bkz. server.ts.
 */
import type { Credentials, LabelDetails, Marketplace, OrderLine, OrderStatus, Recipient, ReturnAction, SyncedOrder } from "./types.ts";

const ORIGINS: Record<Marketplace, string> = {
  boyner: "https://merchantapi.boyner.com.tr",
  n11: "https://api.n11.com",
  beymen: "https://partner-api.beymen.com",
};
const LABELS: Record<Marketplace, string> = { boyner: "Boyner", n11: "n11", beymen: "Beymen" };
const BOYNER_CREATE_LABEL = "/sapigw/label/create-common-label";
/** İadede yapılabilen işlemlerin tamamı: onay ve Beymen'de teslim alma. Ret, itiraz ve erteleme yoktur. */
const RETURN_WRITES: Partial<Record<Marketplace, { method: string; paths: Partial<Record<ReturnAction, RegExp>> }>> = {
  beymen: { method: "PATCH", paths: { approve: /^\/claims\/[\w-]+\/approve$/, receive: /^\/claims\/[\w-]+\/receive$/ } },
  boyner: { method: "PUT", paths: { approve: /^\/sapigw\/claims\/[\w-]+\/items\/approve$/ } },
};
/** n11'in iade servisi tek adrestedir; işlemi gövde belirler. */
export const N11_RETURNS_PATH = "/ws/returnService/";
const BEYMEN_APPROVE = /^\/orders\/[\w-]+\/status\/picking$/;

const TIMEOUT_MS = 15_000;
const MAX_PAGES = 30;
const HOUR_MS = 3_600_000;
/** Boyner ve n11 en fazla iki haftalık aralık verir; pay bırakılır. */
export const MAX_WINDOW_MS = 13 * 24 * HOUR_MS;
/** Kaçan kayıt kalmasın diye pencereler üst üste bindirilir (saat dilimi farkını da kapsar). */
export const OVERLAP_MS = 6 * HOUR_MS;

/** Mesajı kullanıcıya gösterilebilir; anahtar veya ham yanıt içermez. */
export class MarketplaceError extends Error {}

export type Raw = Record<string, unknown>;
export type Fetch = typeof fetch;
export type LiveOrder = { order: SyncedOrder; recipient: Recipient; details?: LabelDetails };

export const asObject = (value: unknown): Raw =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Raw : {};
export const asList = (value: unknown) => (Array.isArray(value) ? value : []).map(asObject);
export const asText = (value: unknown, max = 200) =>
  (typeof value === "string" || typeof value === "number" ? String(value) : "").trim().slice(0, max);
export const asNumber = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : null;
const asCurrency = (value: unknown) => /^[A-Z]{3}$/.test(asText(value)) ? asText(value) : "TRY";

/** Saniye, milisaniye veya saat dilimsiz (Türkiye saati) metin kabul eder. */
export function toIsoDate(value: unknown): string | null {
  let time: number;
  if (typeof value === "number") time = value < 100_000_000_000 ? value * 1000 : value;
  else if (typeof value === "string" && value) time = Date.parse(/(Z|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value}+03:00`);
  else return null;
  const date = new Date(time);
  return time > 0 && !Number.isNaN(date.getTime()) ? date.toISOString() : null;
}

/** Mahalle çoğu zaman adresin içinde de yazar; iki kez basılmaz. */
function joinAddress(neighborhood: unknown, address: unknown) {
  const [area, full] = [asText(neighborhood), asText(address, 500)];
  return full.toLocaleLowerCase("tr-TR").includes(area.toLocaleLowerCase("tr-TR")) ? full : `${area} ${full}`.trim();
}

const isCancelText = (value: unknown) => /cancel|iptal|unsupplied/i.test(asText(value).replace(/İ/g, "i"));

// ---------------------------------------------------------------- İstek katmanı

function authHeaders(marketplace: Marketplace, { sellerId = "", apiKey, apiSecret }: Credentials): Record<string, string> {
  if (marketplace === "n11") return { appkey: apiKey, appsecret: apiSecret };
  return {
    // Boyner dokümanı başa satıcı ID'sini de yazar, ama gerçek anahtarla yalnızca bu biçim kabul edildi (30.12.2026).
    Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString("base64")}`,
    // Boyner tiresiz User-Agent'ı "Geçersiz User-Agent" diye reddeder.
    ...(marketplace === "boyner" ? { "User-Agent": `${sellerId} - SelfIntegration` } : {}),
  };
}

/** Pazaryerinin ret açıklaması; anahtar içeriyorsa veya okunamıyorsa boştur. */
async function rejectionReason(response: Response, credentials: Credentials) {
  const body = asObject(await response.json().catch(() => null));
  const reason = asText(asList(body.errors)[0]?.message ?? body.message, 120);
  return reason && ![credentials.apiKey, credentials.apiSecret].some(secret => reason.includes(secret)) ? ` Yanıtı: ${reason}` : "";
}

export async function send(
  marketplace: Marketplace, credentials: Credentials, url: URL, request: Fetch,
  { body, approve = false, xml, returnAction }: { body?: Raw | Raw[]; approve?: boolean; xml?: string; returnAction?: ReturnAction } = {},
) {
  const label = LABELS[marketplace];
  const returnWrite = returnAction && xml === undefined ? RETURN_WRITES[marketplace] : undefined;
  if (returnAction && xml === undefined && (approve || !returnWrite?.paths[returnAction]?.test(url.pathname))) {
    throw new MarketplaceError("Bu işleme izin verilmiyor.");
  }
  // SOAP yalnızca n11 iade listesini okur ve açıkça istenirse tek bir iadeyi onaylar; ret veya erteleme geçemez.
  if (xml !== undefined) {
    const operations = [...xml.matchAll(/<\/?(?:\w+:)?(Claim\w*)/g)].map(match => match[1]);
    const allowed = returnAction === "approve" ? "ClaimReturnApproveRequest" : "ClaimReturnListRequest";
    if (body || approve || returnAction === "receive" || marketplace !== "n11" || url.pathname !== N11_RETURNS_PATH
      || operations.length !== 2 || operations.some(name => name !== allowed)) {
      throw new MarketplaceError("Bu işleme izin verilmiyor.");
    }
  }
  // Bunun dışında yazma yalnızca Beymen sipariş onayı ve Boyner etiket üretimi içindir; başka hiçbir yol değişiklik gönderemez.
  if (approve && (body || marketplace !== "beymen" || !BEYMEN_APPROVE.test(url.pathname))) {
    throw new MarketplaceError("Bu işleme izin verilmiyor.");
  }
  if (body && !returnWrite && !(marketplace === "boyner" && url.pathname === BOYNER_CREATE_LABEL)) {
    throw new MarketplaceError("Bu işleme izin verilmiyor.");
  }
  let response: Response;
  try {
    response = await request(url, {
      method: returnWrite ? returnWrite.method : approve ? "PUT" : body || xml ? "POST" : "GET",
      headers: xml ? { "Content-Type": "text/xml; charset=utf-8", SOAPAction: '""' } : {
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...authHeaders(marketplace, credentials),
      },
      ...(xml ? { body: xml } : body ? { body: JSON.stringify(body) } : {}),
      cache: "no-store",
      redirect: "error", // Anahtar başka bir adrese taşınamaz.
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    // Yanıtsız kalan işlem pazaryerine ulaşmış olabilir; "yapılmadı" denmez.
    throw new MarketplaceError(returnAction
      ? `${label} yanıt vermedi. İşlem ulaşmış olabilir; tekrar denemeden önce ${label} panelinden kontrol edin.`
      : `${label} yanıt vermedi. Biraz sonra yeniden denenecek.`);
  }
  if (response.status === 401 || response.status === 403) {
    throw new MarketplaceError(`${label} erişimi reddetti. API bilgilerini kontrol edin.${await rejectionReason(response, credentials)}`);
  }
  if (response.status === 429) throw new MarketplaceError(`${label} istek sınırına ulaşıldı. Biraz sonra yeniden denenecek.`);
  return response;
}

export function endpoint(marketplace: Marketplace, credentials: Credentials, path: string, params: Raw = {}) {
  const url = new URL(path, ORIGINS[marketplace]);
  if (marketplace === "boyner" && !/^\d{1,12}$/.test(credentials.sellerId ?? "")) {
    throw new MarketplaceError("Boyner satıcı ID yalnızca rakamlardan oluşmalı.");
  }
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
  return url;
}

// ---------------------------------------------------------------- Pazaryeri farkları

// Müşteri olarak siparişi veren değil, etikette yazan alıcı gösterilir.
type Adapter = {
  path: (credentials: Credentials) => string;
  listKey: "content" | "items";
  pagesKey: "totalPages" | "pageCount";
  pageSize: number;
  /** Bir eşitlemede atılacak sorgular: önce tüm değişiklikler, sonra iptaller. */
  windows: (since: number, now: number) => Raw[];
  parse: (raw: Raw) => LiveOrder;
};

const pickStatus = (map: Record<string, OrderStatus>, value: unknown): OrderStatus => map[asText(value)] ?? "other";

/** Beymen saat dilimsiz Türkiye saati kullanır. */
const istanbulTime = (time: number) => new Date(time + 3 * HOUR_MS).toISOString().slice(0, 19);

const ADAPTERS: Record<Marketplace, Adapter> = {
  boyner: {
    path: credentials => `/sapigw/suppliers/${credentials.sellerId}/orders`,
    listKey: "content", pagesKey: "totalPages", pageSize: 200,
    windows: (since, now) => {
      const range = { ModifiedStartDate: since, ModifiedEndDate: now + 3 * HOUR_MS };
      return [range, { ...range, shipmentPackageStatus: "Cancelled" }];
    },
    parse: raw => {
      const address = asObject(raw.shipmentAddress);
      const status = asText(raw.status) === "Awaiting" ? "awaiting" : pickStatus({
        // Bölünen paketler Boyner'de "Unpackaged" olarak yeniden oluşur ve hazırlanmayı bekler.
        Created: "new", Unpackaged: "new", Picking: "preparing", Shipped: "shipped", UnDelivered: "shipped",
        Delivered: "delivered", Cancelled: "cancelled",
      }, raw.shipmentPackageStatus);
      return {
        order: {
          external_id: asText(raw.id, 80), order_number: asText(raw.orderNumber, 80), status,
          raw_status: asText(raw.shipmentPackageStatus || raw.status, 60),
          customer: asText(address.fullName || raw.customerFullName),
          cargo_provider: asText(raw.cargoProviderName, 80),
          cargo_code: asText(raw.cargoSenderNumber || raw.cargoTrackingNumber, 80),
          ordered_at: toIsoDate(raw.orderDate), ship_by: toIsoDate(raw.agreedDeliveryDate),
          total: asNumber(raw.totalPrice), currency: asCurrency(raw.currencyCode),
          lines: asList(raw.lines).map((line): OrderLine => ({
            barcode: asText(line.barcode, 80), stockCode: asText(line.merchantSku || line.sku, 80),
            name: asText(line.productName), quantity: asNumber(line.quantity) ?? 0,
            cancelled: isCancelText(line.orderLineItemStatusName),
          })),
        },
        recipient: {
          name: asText(address.fullName || raw.customerFullName),
          address: asText(address.fullAddress || address.address1, 500),
          city: [asText(address.districtName), asText(address.cityName)].filter(Boolean).join(" / "),
        },
      };
    },
  },
  n11: {
    path: () => "/rest/delivery/v1/shipmentPackages",
    listKey: "content", pagesKey: "totalPages", pageSize: 100,
    // Bitiş tarihi verilmez: n11 başlangıçtan sonraki 15 günü döndürür.
    windows: since => {
      const range = { startDate: since, orderByField: true, orderByDirection: "ASC" };
      return [range, { ...range, status: "Cancelled" }];
    },
    parse: raw => {
      const address = asObject(raw.shippingAddress);
      return {
        order: {
          external_id: asText(raw.id, 80) || `siparis-${asText(raw.orderNumber, 60)}`,
          order_number: asText(raw.orderNumber, 80),
          status: pickStatus({
            Created: "new", Picking: "preparing", Shipped: "shipped", Delivered: "delivered",
            Cancelled: "cancelled", UnSupplied: "cancelled",
          }, raw.shipmentPackageStatus),
          raw_status: asText(raw.shipmentPackageStatus, 60),
          customer: asText(address.fullName || raw.customerfullName),
          cargo_provider: asText(raw.cargoProviderName, 80),
          cargo_code: asText(raw.cargoTrackingNumber, 80), // Dokümanda: "Kargo barkod numarası"
          ordered_at: toIsoDate(asList(raw.packageHistories)[0]?.createdDate),
          ship_by: toIsoDate(raw.agreedDeliveryDate),
          total: asNumber(raw.totalAmount), currency: "TRY",
          lines: asList(raw.lines).map((line): OrderLine => ({
            barcode: asText(line.barcode, 80), stockCode: asText(line.stockCode, 80),
            name: asText(line.productName), quantity: asNumber(line.quantity) ?? 0,
            cancelled: isCancelText(line.orderItemLineItemStatusName),
          })),
        },
        recipient: {
          name: asText(address.fullName || raw.customerfullName),
          address: joinAddress(address.neighborhood, address.address),
          city: [asText(address.district), asText(address.city)].filter(Boolean).join(" / "),
        },
      };
    },
  },
  beymen: {
    path: () => "/orders",
    listKey: "items", pagesKey: "pageCount", pageSize: 100,
    // Değişiklik tarihi filtresi yoktur; durumlar yenilensin diye tüm pencere okunur.
    windows: (_since, now) => {
      const range = { startDate: istanbulTime(now - MAX_WINDOW_MS), endDate: istanbulTime(now + 24 * HOUR_MS) };
      return [range, { ...range, shipmentStatus: "Cancelled" }];
    },
    parse: raw => {
      const address = asObject(raw.shipmentAddress);
      const status = pickStatus({ 1: "new", 2: "preparing", 4: "shipped", 8: "delivered", 16: "cancelled" }, raw.shipmentStatus);
      const unpaid = (raw.isAwaiting === true || raw.fraudCheck === true) && status === "new";
      return {
        order: {
          external_id: asText(raw.id, 80), order_number: asText(raw.orderNumber, 80),
          status: unpaid ? "awaiting" : status,
          raw_status: unpaid ? "Ödeme bekleniyor" : asText(raw.shipmentStatus) === "32" ? "Bölünmüş paket" : asText(raw.shipmentStatus, 60),
          customer: asText(address.customerName || raw.customerName),
          cargo_provider: asText(raw.shipmentProvider, 80),
          cargo_code: asText(raw.shipmentNumber, 80), // Beymen sevkiyat numarası (MP...)
          ordered_at: toIsoDate(raw.orderDate), ship_by: toIsoDate(raw.maxPermittedShippingTime),
          total: asNumber(raw.totalAmount), currency: asCurrency(raw.currencyCode),
          lines: asList(raw.shipmentLines).map((line): OrderLine => {
            const product = asObject(line.product);
            return {
              barcode: asText(product.barcode, 80), stockCode: asText(product.stockCode, 80),
              name: asText(product.name), quantity: asNumber(line.quantity) ?? 0,
              cancelled: isCancelText(line.status) || Boolean(line.cancelReasonStatus),
            };
          }),
        },
        recipient: {
          name: asText(address.customerName || raw.customerName),
          address: joinAddress(address.neighborhood, address.address),
          city: [asText(address.district), asText(address.city)].filter(Boolean).join(" / "),
        },
        details: {
          sellerName: asText(asObject(raw.sellerAddress).name),
          products: asList(raw.shipmentLines).map(line => {
            const product = asObject(line.product);
            return {
              brand: asText(asObject(product.brand).name, 60), color: asText(product.color, 60),
              size: asText(asObject(product.size).name, 60),
            };
          }),
        },
      };
    },
  },
};

// ---------------------------------------------------------------- Dışa açık işlemler

async function readPage(marketplace: Marketplace, credentials: Credentials, params: Raw, request: Fetch) {
  const adapter = ADAPTERS[marketplace];
  const response = await send(marketplace, credentials,
    endpoint(marketplace, credentials, adapter.path(credentials), params), request);
  if (!response.ok) throw new MarketplaceError(`${LABELS[marketplace]} siparişleri vermedi (kod ${response.status}).`);
  const body = asObject(await response.json().catch(() => null));
  // Beklenmeyen yanıt "sipariş yok" gibi yorumlanmaz.
  if (!Array.isArray(body[adapter.listKey])) throw new MarketplaceError(`${LABELS[marketplace]} beklenmeyen bir yanıt verdi.`);
  return { items: asList(body[adapter.listKey]), pages: asNumber(body[adapter.pagesKey]) };
}

/** Kaydetmeden önce anahtarları gerçek bir okuma isteğiyle dener. */
export async function verifyCredentials(marketplace: Marketplace, credentials: Credentials, request: Fetch = fetch) {
  await readPage(marketplace, credentials, { page: 0, size: 1 }, request);
}

export async function fetchChangedOrders(
  marketplace: Marketplace, credentials: Credentials, lastSyncedAt: string | null,
  request: Fetch = fetch, now = Date.now(),
): Promise<SyncedOrder[]> {
  const adapter = ADAPTERS[marketplace];
  const since = Math.max(now - MAX_WINDOW_MS, lastSyncedAt ? Date.parse(lastSyncedAt) - OVERLAP_MS : 0);
  const orders = new Map<string, SyncedOrder>();
  for (const params of adapter.windows(since, now)) {
    for (let page = 0; ; page += 1) {
      // Yarım liste başarılı sayılmaz; aksi halde eksik sipariş fark edilmez.
      if (page >= MAX_PAGES) throw new MarketplaceError(`${LABELS[marketplace]} çok fazla sipariş döndürdü; eşitleme tamamlanmadı.`);
      const { items, pages } = await readPage(marketplace, credentials, { ...params, page, size: adapter.pageSize }, request);
      for (const item of items) {
        const { order } = adapter.parse(item);
        if (!order.external_id || !order.order_number) continue;
        // Aynı paket iki sorguda da gelirse iptal bilgisi kaybolmaz.
        if (orders.get(order.external_id)?.status !== "cancelled") orders.set(order.external_id, order);
      }
      if (items.length === 0 || (pages === null ? items.length < adapter.pageSize : page + 1 >= pages)) break;
    }
  }
  return [...orders.values()];
}

/** Etiket basılmadan hemen önce siparişin son hâlini okur. */
export async function fetchLiveOrder(
  marketplace: Marketplace, credentials: Credentials,
  target: { externalId: string; orderNumber: string }, request: Fetch = fetch,
): Promise<LiveOrder> {
  const { items } = await readPage(marketplace, credentials,
    { orderNumber: target.orderNumber, page: 0, size: 50 }, request);
  const match = items.map(ADAPTERS[marketplace].parse).find(item => item.order.external_id === target.externalId);
  if (!match) throw new MarketplaceError(`Sipariş ${LABELS[marketplace]} üzerinde bulunamadı.`);
  return match;
}

/** Beymen'de "Yeni Sipariş" durumunu "Gönderime Hazır" yapar. Geri alma işlemi belgede yoktur. */
export async function approveBeymenOrder(credentials: Credentials, externalId: string, request: Fetch = fetch) {
  // Kimlik adresin parçası olur; "../" gibi değerler başka bir siparişe kayamaz.
  if (!/^[\w-]+$/.test(externalId)) throw new MarketplaceError("Bu işleme izin verilmiyor.");
  const response = await send("beymen", credentials,
    endpoint("beymen", credentials, `/orders/${externalId}/status/picking`), request, { approve: true });
  if (!response.ok) throw new MarketplaceError(`Beymen siparişi onaylamadı (kod ${response.status}).`);
}

export type BoynerLabel = { kind: "pdf"; base64: string } | { kind: "zpl"; text: string };

/** Yanıt ham dosya, metin, JSON metni veya base64 olabilir; içerik imzasından tanınır. */
export function parseBoynerLabel(bytes: Buffer): BoynerLabel | null {
  const detect = (data: Buffer): BoynerLabel | null => {
    if (data.subarray(0, 5).toString("latin1") === "%PDF-") return { kind: "pdf", base64: data.toString("base64") };
    const text = data.toString("utf8").trim();
    return text.startsWith("^XA") || text.startsWith("CT~~") ? { kind: "zpl", text } : null;
  };
  const direct = detect(bytes);
  if (direct) return direct;
  let value: unknown = bytes.toString("utf8").trim();
  try { value = JSON.parse(value as string); } catch { /* Düz metin olarak denenir. */ }
  const candidates = typeof value === "string" ? [value] : Object.values(asObject(value)).filter(item => typeof item === "string");
  for (const candidate of candidates as string[]) {
    const found = detect(Buffer.from(candidate)) ?? detect(Buffer.from(candidate, "base64"));
    if (found) return found;
  }
  return null;
}

/** Boyner'in kendi etiketi: önce var olan okunur, yoksa bir kez ürettirilir. */
export async function fetchBoynerLabel(
  credentials: Credentials, deliveryCode: string, kind: "pdf" | "zpl", request: Fetch = fetch,
): Promise<BoynerLabel> {
  const format = kind === "zpl" ? 1 : 0;
  const existing = await send("boyner", credentials,
    endpoint("boyner", credentials, "/sapigw/label/get", { deliveryCode, format }), request);
  if (existing.status >= 500) throw new MarketplaceError(`Boyner etiketi vermedi (kod ${existing.status}).`);
  let label = existing.ok ? parseBoynerLabel(Buffer.from(await existing.arrayBuffer())) : null;
  if (!label) {
    const created = await send("boyner", credentials,
      endpoint("boyner", credentials, BOYNER_CREATE_LABEL), request, { body: { format, pieceCount: 1, deliveryCode } });
    if (!created.ok) throw new MarketplaceError(`Boyner etiketi oluşturamadı (kod ${created.status}).`);
    label = parseBoynerLabel(Buffer.from(await created.arrayBuffer()));
  }
  if (!label || label.kind !== kind) throw new MarketplaceError("Boyner istenen biçimde etiket döndürmedi.");
  return label;
}

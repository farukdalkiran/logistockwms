import "server-only";

import { requirePageActor, type Actor } from "@/lib/auth/page-actor";
import { assertUuid, cleanText } from "@/lib/auth/rules";
import { summarizeOrders } from "./home-summary.ts";
import {
  approveBeymenOrder, fetchBoynerLabel, fetchChangedOrders, fetchLiveOrder, MarketplaceError, verifyCredentials,
} from "./clients.ts";
import { cargoName } from "./board.ts";
import { labelHtml } from "./label.ts";
import { allowedAction, decidable } from "./decision.ts";
import { fetchReturns, sendReturnAction } from "./returns.ts";
import {
  MARKETPLACES, type Approval, type Board, type BoardOrder, type Credentials, type LabelFormat, type Marketplace,
  type HomeSummary, type OrderLine, type OrderStatus, type ReturnAction, type ReturnBoard, type SyncedReturn, type PrintableLabel, type PrintedLabel, type StoreSummary, type StoreView, type WaitingOrder,
} from "./types.ts";

export const ORDERS_PATH = "/management/marketplaces";
export const STORES_PATH = "/management/marketplaces/stores";
export const RETURNS_PATH = "/management/marketplaces/returns";
/** Kaç ekran açık olursa olsun bir mağaza dakikada en fazla bir kez sorgulanır. */
const SYNC_INTERVAL_MS = 60_000;
const BOARD_LIMIT = 1000;
const STORE_COLUMNS = "id,marketplace,name,logo,is_active,last_synced_at,last_error";

type Db = Actor["db"];
type StoreRow = {
  id: string; marketplace: Marketplace; name: string; logo: string | null;
  is_active: boolean; last_synced_at: string | null; last_error: string | null;
};
type OrderRow = {
  id: string; store_id: string; external_id: string; order_number: string; status: OrderStatus; raw_status: string;
  customer: string; cargo_provider: string; ordered_at: string | null; ship_by: string | null;
  total: number | string | null; currency: string; prepared_at: string | null; lines: OrderLine[];
};

const toStoreView = (row: StoreRow): StoreView => ({
  id: row.id, marketplace: row.marketplace, name: row.name, logo: row.logo,
  isActive: row.is_active, lastSyncedAt: row.last_synced_at, lastError: row.last_error,
});

async function readStores(db: Db) {
  const { data, error } = await db.from("marketplace_stores").select(STORE_COLUMNS).order("created_at");
  if (error) throw new Error("Mağazalar okunamadı.");
  return data as StoreRow[];
}

async function readCredentials(db: Db, storeId: string) {
  const { data, error } = await db.rpc("marketplace_store_credentials", { p_store: storeId });
  if (error || !data) throw new MarketplaceError("Mağaza anahtarı okunamadı veya mağaza kapalı.");
  return data as Credentials;
}

async function writeLog(actor: Actor, action: string, description: string) {
  const { error } = await actor.db.from("transaction_logs").insert({
    employee_id: actor.employeeId, branch_id: actor.branchId, action_type: action,
    description: `Oturum: ${actor.userId}. ${description}`,
  });
  if (error) console.error("[MARKETPLACE_LOG]", error.message);
}

// ---------------------------------------------------------------- Mağaza yönetimi

export async function listStores(): Promise<{ stores: StoreSummary[]; canEdit: boolean }> {
  const actor = await requirePageActor(STORES_PATH);
  const count = async (storeId: string, statuses: OrderStatus[]) => {
    const { count: total, error } = await actor.db.from("marketplace_orders")
      .select("id", { count: "exact", head: true }).eq("store_id", storeId).in("status", statuses);
    if (error) throw new Error("Sipariş sayıları okunamadı.");
    return total ?? 0;
  };
  const stores = await Promise.all((await readStores(actor.db)).map(async (row): Promise<StoreSummary> => {
    const [waiting, shipped, cancelled] = await Promise.all([
      count(row.id, ["new", "preparing"]), count(row.id, ["shipped", "delivered"]), count(row.id, ["cancelled"]),
    ]);
    return { ...toStoreView(row), waiting, shipped, cancelled };
  }));
  return { stores, canEdit: actor.isDeveloper };
}

/** Görselin gerçekten görsel olduğunu ilk baytlarından doğrular. SVG kabul edilmez. */
function checkLogo(value: unknown): string | null {
  if (!value) return null;
  const match = typeof value === "string" && value.length <= 300_000
    ? /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+=*)$/.exec(value) : null;
  const head = match ? Buffer.from(match[2].slice(0, 32), "base64").toString("latin1") : "";
  const signature = { png: "\x89PNG", jpeg: "\xff\xd8\xff", webp: "RIFF" }[match?.[1] ?? ""];
  if (!signature || !head.startsWith(signature)) {
    throw new MarketplaceError("Logo PNG, JPEG veya WebP ve en fazla 200 KB olmalı.");
  }
  return value as string;
}

function checkName(value: unknown): string {
  const name = cleanText(value, 80);
  if (name.length < 2) throw new MarketplaceError("Firma adını girin.");
  return name;
}

function checkCredentials(marketplace: Marketplace, input: unknown): Credentials {
  const given = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  return Object.fromEntries(Object.entries(MARKETPLACES[marketplace].fields).map(([field, label]) => {
    const value = typeof given[field] === "string" ? given[field].trim() : "";
    if (!/^[\x21-\x7e]{1,300}$/.test(value)) throw new MarketplaceError(`${label} boş veya geçersiz.`);
    return [field, value];
  })) as Credentials;
}

export async function createStore(input: { marketplace?: unknown; name?: unknown; logo?: unknown; credentials?: unknown }) {
  const actor = await requirePageActor(STORES_PATH);
  // Sayfa yetkisi yanlışlıkla başka role verilse bile anahtarı yalnızca Developer girer.
  if (!actor.isDeveloper) throw new MarketplaceError("Mağaza bilgilerini yalnızca Developer girebilir.");
  const marketplace = (["boyner", "n11", "beymen"] as const).find(key => key === input.marketplace);
  if (!marketplace) throw new MarketplaceError("Pazaryeri seçin.");
  const name = checkName(input.name);
  const logo = checkLogo(input.logo);
  const credentials = checkCredentials(marketplace, input.credentials);

  // Kayıtlı anahtar panelden okunamadığı için kaydetmeden önce pazaryerinde denenir.
  await verifyCredentials(marketplace, credentials);
  const { error } = await actor.db.rpc("marketplace_store_create", {
    p_actor: actor.userId, p_marketplace: marketplace, p_name: name, p_logo: logo, p_credentials: credentials,
  });
  if (error) {
    throw new MarketplaceError(error.code === "23505" ? "Bu adla bir mağaza zaten kayıtlı." : "Mağaza kaydedilemedi.");
  }
  await writeLog(actor, "MARKETPLACE_STORE_CREATED", `${MARKETPLACES[marketplace].label} mağazası eklendi: ${name}`);
}

/** Pazaryeri değiştirilemez. `credentials` boşsa kayıtlı anahtar aynen kalır. */
export async function updateStore(input: { id?: unknown; name?: unknown; logo?: unknown; isActive?: unknown; credentials?: unknown }) {
  const actor = await requirePageActor(STORES_PATH);
  if (!actor.isDeveloper) throw new MarketplaceError("Mağaza bilgilerini yalnızca Developer değiştirebilir.");
  const id = assertUuid(input.id, "Mağaza");
  const store = (await readStores(actor.db)).find(row => row.id === id);
  if (!store) throw new MarketplaceError("Mağaza bulunamadı.");
  if (typeof input.isActive !== "boolean") throw new MarketplaceError("Mağazanın açık mı kapalı mı olacağını seçin.");
  const name = checkName(input.name);
  const logo = checkLogo(input.logo);
  const credentials = input.credentials ? checkCredentials(store.marketplace, input.credentials) : null;

  if (credentials) await verifyCredentials(store.marketplace, credentials);
  const { error } = await actor.db.rpc("marketplace_store_update", {
    p_actor: actor.userId, p_store: id, p_name: name, p_logo: logo, p_is_active: input.isActive, p_credentials: credentials,
  });
  if (error) {
    console.error("[MARKETPLACE_STORE_UPDATE]", error.code);
    throw new MarketplaceError(error.code === "23505" ? "Bu adla bir mağaza zaten kayıtlı."
      : error.code === "PGRST202" ? "Düzenleme için veritabanı güncellemesi gerekiyor: 20261230120000_marketplace_store_update.sql henüz çalıştırılmadı."
        : "Mağaza kaydedilemedi.");
  }
  const changes = [
    name !== store.name && `ad "${store.name}" yerine "${name}"`, logo !== store.logo && "logo",
    input.isActive !== store.is_active && (input.isActive ? "açıldı" : "kapatıldı"), credentials && "API bilgileri yenilendi",
  ].filter(Boolean).join(", ");
  await writeLog(actor, "MARKETPLACE_STORE_UPDATED", `${MARKETPLACES[store.marketplace].label} mağazası düzenlendi: ${changes || "değişiklik yok"}`);
}

// ---------------------------------------------------------------- Eşitleme

async function syncStore(db: Db, store: StoreRow) {
  const now = Date.now();
  // Tek UPDATE ile sahiplenilir: aynı anda gelen ikinci istek satır bulamaz.
  const { data: claimed } = await db.from("marketplace_stores")
    .update({ sync_started_at: new Date(now).toISOString() }).eq("id", store.id).eq("is_active", true)
    .or(`sync_started_at.is.null,sync_started_at.lt.${new Date(now - SYNC_INTERVAL_MS).toISOString()}`)
    .select("id");
  if (!claimed?.length) return;

  let lastError: string | null = null;
  try {
    const orders = await fetchChangedOrders(store.marketplace, await readCredentials(db, store.id), store.last_synced_at);
    const syncedAt = new Date(now).toISOString();
    for (let from = 0; from < orders.length; from += 500) {
      const { error } = await db.from("marketplace_orders").upsert(
        orders.slice(from, from + 500).map(order => ({ ...order, store_id: store.id, synced_at: syncedAt })),
        { onConflict: "store_id,external_id" },
      );
      if (error) throw new MarketplaceError("Siparişler kaydedilemedi.");
    }
  } catch (error) {
    if (!(error instanceof MarketplaceError)) console.error("[MARKETPLACE_SYNC]", error instanceof Error ? error.name : "unknown");
    lastError = error instanceof MarketplaceError ? error.message : "Eşitleme tamamlanamadı.";
  }
  // Hata olursa son başarılı zaman değişmez; sonraki deneme aradaki siparişleri de alır.
  await db.from("marketplace_stores").update({
    last_error: lastError, ...(lastError ? {} : { last_synced_at: new Date(now).toISOString() }),
  }).eq("id", store.id);
}

async function syncStores(db: Db) {
  const stores = await readStores(db);
  await Promise.all(stores.filter(store => store.is_active).map(store => syncStore(db, store)));
  return stores;
}

export async function syncBoard(): Promise<Board> {
  const actor = await requirePageActor(ORDERS_PATH);
  await syncStores(actor.db);
  return readBoard(actor.db);
}

/** Sesli bildirim için eşitler ve bekleyen siparişleri döndürür. */
export async function watchOrders(): Promise<WaitingOrder[]> {
  const actor = await requirePageActor(ORDERS_PATH);
  const names = new Map((await syncStores(actor.db)).map(store => [store.id, store.name]));
  const { data, error } = await actor.db.from("marketplace_orders").select("id,store_id,order_number")
    .in("status", ["new", "preparing"]).order("ordered_at", { ascending: false, nullsFirst: false }).limit(300);
  if (error) throw new Error("Bekleyen siparişler okunamadı.");
  return (data as Pick<OrderRow, "id" | "store_id" | "order_number">[])
    .map(row => ({ id: row.id, orderNumber: row.order_number, storeName: names.get(row.store_id) ?? "" }));
}

/** Anasayfa paneli yalnızca kayıtlı siparişleri sayar; eşitlemeyi açık olan bildirim yapar. */
export async function readHomeSummary(): Promise<HomeSummary> {
  const actor = await requirePageActor(ORDERS_PATH);
  const [stores, { data, error }] = await Promise.all([
    readStores(actor.db),
    actor.db.from("marketplace_orders").select("store_id,ship_by,prepared_at").in("status", ["new", "preparing"]).limit(BOARD_LIMIT),
  ]);
  if (error) throw new Error("Bekleyen siparişler okunamadı.");
  return summarizeOrders(stores.map(toStoreView), data as Pick<OrderRow, "store_id" | "ship_by" | "prepared_at">[]);
}

// ---------------------------------------------------------------- Sipariş ekranı

export async function getBoard(): Promise<Board> {
  const actor = await requirePageActor(ORDERS_PATH);
  return readBoard(actor.db);
}

type Product = { barcode: string | null; sku: string | null; alt_barcodes: string[] | null; name: string; image_url: string | null };
const normalizeCode = (value: unknown) => (typeof value === "string" ? value : "").trim().toUpperCase();

/** Barkod, alternatif barkod ve SKU ile ürün kartını bulur. */
async function readProducts(db: Db, lines: Pick<OrderLine, "barcode" | "stockCode">[]) {
  const codes = [...new Set(lines.flatMap(line => [normalizeCode(line.barcode), normalizeCode(line.stockCode)]))]
    .filter(code => /^[A-Z0-9._/-]{1,80}$/.test(code));
  const found = new Map<string, Product>();
  const batches: string[][] = [];
  for (let from = 0; from < codes.length; from += 100) batches.push(codes.slice(from, from + 100));
  const results = await Promise.all(batches.flatMap(batch => {
    const products = () => db.from("products").select("barcode,sku,alt_barcodes,name,image_url");
    return [products().in("barcode", batch), products().in("sku", batch), products().overlaps("alt_barcodes", batch)];
  }));
  for (const { data, error } of results) {
    if (error) { console.error("[MARKETPLACE_PRODUCTS]", error.message); continue; }
    for (const product of data as Product[]) {
      for (const code of [product.barcode, ...(product.alt_barcodes ?? []), product.sku].map(normalizeCode)) {
        if (code && !found.has(code)) found.set(code, product);
      }
    }
  }
  return (line: Pick<OrderLine, "barcode" | "stockCode">) => found.get(normalizeCode(line.barcode)) ?? found.get(normalizeCode(line.stockCode));
}

async function readBoard(db: Db): Promise<Board> {
  const [stores, { data, error }] = await Promise.all([
    readStores(db),
    db.from("marketplace_orders")
      .select("id,store_id,external_id,order_number,status,raw_status,customer,cargo_provider,ordered_at,ship_by,total,currency,prepared_at,lines")
      .order("ordered_at", { ascending: false, nullsFirst: false }).limit(BOARD_LIMIT),
  ]);
  if (error) throw new Error("Siparişler okunamadı.");
  const rows = data as OrderRow[];
  const findProduct = await readProducts(db, rows.flatMap(row => row.lines));
  return {
    stores: stores.map(toStoreView),
    orders: rows.map((row): BoardOrder => ({
      id: row.id, storeId: row.store_id, orderNumber: row.order_number, status: row.status, rawStatus: row.raw_status,
      customer: row.customer, cargoProvider: cargoName(row.cargo_provider), orderedAt: row.ordered_at, shipBy: row.ship_by,
      total: row.total === null ? null : Number(row.total), currency: row.currency,
      labelPrintedAt: row.prepared_at, // Sipariş, etiketi alınınca hazırlanmış sayılır.
      lines: row.lines.map(line => {
        const product = findProduct(line);
        return { ...line, imageUrl: product?.image_url ?? null, productName: product?.name ?? null, productCode: product?.barcode || product?.sku || null };
      }),
    })),
  };
}

// ---------------------------------------------------------------- İade talepleri

/** Onay para iadesidir: sayfa sonradan bir role açılsa bile yalnızca Developer ve kişisel yetkisi olan karar verir. */
async function canDecideReturns(actor: Actor) {
  if (actor.isDeveloper) return true;
  const { data, error } = await actor.db.from("user_module_grants")
    .select("module_id").eq("user_id", actor.userId).eq("module_id", "marketplace_returns").maybeSingle();
  return !error && Boolean(data);
}

export async function listReturnStores(): Promise<{ stores: StoreView[]; canDecide: boolean }> {
  const actor = await requirePageActor(RETURNS_PATH);
  const [stores, canDecide] = await Promise.all([readStores(actor.db), canDecideReturns(actor)]);
  return { stores: stores.map(toStoreView), canDecide };
}

/** Aynı sunucuda art arda açılan ekranlar pazaryerini yormaz. */
const returnCache = new Map<string, { at: number; returns: SyncedReturn[] }>();

export async function readReturns(): Promise<ReturnBoard> {
  const actor = await requirePageActor(RETURNS_PATH);
  const { db } = actor;
  const now = Date.now();
  const failures: ReturnBoard["failures"] = [];
  const found = (await Promise.all((await readStores(db)).filter(store => store.is_active).map(async store => {
    try {
      const cached = returnCache.get(store.id);
      const returns = cached && now - cached.at < SYNC_INTERVAL_MS / 2
        ? cached.returns : await fetchReturns(store.marketplace, await readCredentials(db, store.id));
      if (returns !== cached?.returns) returnCache.set(store.id, { at: now, returns });
      return returns.map(item => ({ ...item, storeId: store.id }));
    } catch (error) {
      if (!(error instanceof MarketplaceError)) console.error("[MARKETPLACE_RETURNS]", error instanceof Error ? error.name : "unknown");
      failures.push({ storeId: store.id, error: error instanceof MarketplaceError ? error.message : "İadeler okunamadı." });
      return [];
    }
  }))).flat();

  // n11 iadede barkod vermez; kayıtlı siparişteki aynı üründen tamamlanır.
  const missing = [...new Set(found.filter(item => item.lines.some(line => !line.barcode && !line.stockCode)).map(item => item.orderNumber))];
  const saved = new Map<string, OrderLine[]>();
  for (let from = 0; from < missing.length; from += 100) {
    const { data } = await db.from("marketplace_orders").select("store_id,order_number,lines").in("order_number", missing.slice(from, from + 100));
    for (const row of (data ?? []) as Pick<OrderRow, "store_id" | "order_number" | "lines">[]) {
      const key = `${row.store_id}/${row.order_number}`;
      saved.set(key, [...(saved.get(key) ?? []), ...row.lines]);
    }
  }
  const returns = found.map(item => ({
    ...item, cargoProvider: cargoName(item.cargoProvider),
    lines: item.lines.map(line => {
      if (line.barcode || line.stockCode) return line;
      const match = saved.get(`${item.storeId}/${item.orderNumber}`)?.find(order => order.name === line.name);
      return match ? { ...line, barcode: match.barcode, stockCode: match.stockCode } : line;
    }),
  }));
  const findProduct = await readProducts(db, returns.flatMap(item => item.lines));
  return {
    returns: returns.map(item => ({
      ...item, lines: item.lines.map(line => {
        const product = findProduct(line);
        return { ...line, imageUrl: product?.image_url ?? line.imageUrl, productName: product?.name ?? null };
      }),
    })),
    failures, readAt: new Date(now).toISOString(),
  };
}

/**
 * Tek bir iadenin kararını pazaryerine iletir. İade göndermeden hemen önce yeniden okunur:
 * başkası karar vermişse veya onaylanacak adet ekranda görülenden farklıysa istek gitmez.
 */
export async function decideReturn(input: { storeId: string; returnId: string; action: string; pieces: number }) {
  const actor = await requirePageActor(RETURNS_PATH);
  if (!await canDecideReturns(actor)) throw new MarketplaceError("İade onayı için yetkiniz yok.");
  const storeId = assertUuid(input.storeId, "Mağaza");
  const { returnId } = input;
  const action = (["approve", "receive"] as ReturnAction[]).find(item => item === input.action);
  if (!action || typeof returnId !== "string" || !/^[\w-]{1,80}$/.test(returnId)) throw new MarketplaceError("Bu işleme izin verilmiyor.");
  const store = (await readStores(actor.db)).find(item => item.id === storeId && item.is_active);
  if (!store) throw new MarketplaceError("Mağaza bulunamadı veya kapalı.");

  const credentials = await readCredentials(actor.db, store.id);
  const item = (await fetchReturns(store.marketplace, credentials)).find(entry => entry.id === returnId);
  if (!item || allowedAction(store.marketplace, item) !== action) {
    returnCache.delete(store.id);
    throw new MarketplaceError("İadenin durumu değişmiş, işlem gönderilmedi. Listeyi yenileyip tekrar bakın.");
  }
  if (action === "approve" && decidable(item).reduce((sum, line) => sum + line.quantity, 0) !== input.pieces) {
    returnCache.delete(store.id);
    throw new MarketplaceError("İadedeki adet değişmiş, işlem gönderilmedi. Listeyi yenileyip tekrar bakın.");
  }

  const text = `${MARKETPLACES[store.marketplace].label} ${item.orderNumber} iadesi (${item.id})`;
  const name = action === "approve" ? "APPROVE" : "RECEIVE";
  try {
    await sendReturnAction(store.marketplace, credentials, item, action);
  } catch (error) {
    await writeLog(actor, `MARKETPLACE_RETURN_${name}_FAILED`, `${text}: ${error instanceof MarketplaceError ? error.message : "beklenmeyen hata"}`);
    throw error;
  } finally {
    returnCache.delete(store.id);
  }
  await writeLog(actor, `MARKETPLACE_RETURN_${name}`, `${text}: ${action === "approve" ? "onay" : "teslim alındı bilgisi"} iletildi.`);
}

// ---------------------------------------------------------------- Etiket

async function readOrder(db: Db, orderId: unknown) {
  const { data } = await db.from("marketplace_orders")
    .select("id,external_id,order_number,store:marketplace_stores(id,marketplace,name)")
    .eq("id", assertUuid(orderId, "Sipariş")).maybeSingle();
  if (!data) throw new MarketplaceError("Sipariş bulunamadı.");
  return data as unknown as {
    id: string; external_id: string; order_number: string;
    store: { id: string; marketplace: Marketplace; name: string };
  };
}

export async function createLabel(orderId: unknown, requested: unknown): Promise<PrintedLabel> {
  const actor = await requirePageActor(ORDERS_PATH);
  const saved = await readOrder(actor.db, orderId);
  const { marketplace } = saved.store;
  const format = (Object.keys(MARKETPLACES[marketplace].formats) as LabelFormat[]).find(key => key === requested);
  if (!format) throw new MarketplaceError("Bu pazaryeri için geçersiz etiket biçimi.");

  // Ekrandaki bilgi eski olabilir: iptal edilmiş siparişe etiket basılmaz.
  const credentials = await readCredentials(actor.db, saved.store.id);
  const { order, recipient, details } = await fetchLiveOrder(marketplace, credentials,
    { externalId: saved.external_id, orderNumber: saved.order_number });
  await actor.db.from("marketplace_orders").update({ ...order, synced_at: new Date().toISOString() }).eq("id", saved.id);
  if (order.status === "cancelled") throw new MarketplaceError("Bu sipariş iptal edilmiş. Etiket basılmadı.");
  if (order.status === "awaiting") throw new MarketplaceError("Bu siparişin ödemesi bekleniyor. Etiket basılmadı.");
  if (order.status !== "new" && order.status !== "preparing") {
    throw new MarketplaceError("Bu sipariş artık hazırlık aşamasında değil. Etiket basılmadı.");
  }
  if (!order.cargo_code) {
    throw new MarketplaceError(`Kargo kodu henüz oluşmamış. Siparişi ${MARKETPLACES[marketplace].label} panelinde onaylayıp yeniden deneyin.`);
  }

  let label: PrintableLabel;
  if (format === "pdf" || format === "zpl") {
    const file = await fetchBoynerLabel(credentials, order.cargo_code, format);
    label = file.kind === "zpl"
      ? { ...file, fileName: `boyner-${order.order_number.replace(/[^\w-]/g, "")}.zpl` } : file;
  } else {
    label = {
      kind: "html",
      html: labelHtml({
        format, marketplace,
        orderNumber: order.order_number, cargoProvider: cargoName(order.cargo_provider), cargoCode: order.cargo_code,
        recipient, lines: order.lines, details,
      }),
    };
  }

  // Etiket hazır olmadan onay gitmez. Onay başarısızsa etiket yine verilir, ekranda uyarılır.
  let approval: Approval = "none";
  if (order.status === "new") {
    approval = "manual";
    if (marketplace === "beymen") {
      try {
        await approveBeymenOrder(credentials, order.external_id);
        approval = "approved";
      } catch (cause) {
        approval = "failed";
        console.error("[MARKETPLACE_APPROVE]", cause instanceof MarketplaceError ? cause.message : "unknown");
      }
    }
  }

  // Kayıt tutulamazsa etiket yine de verilir; kargo bu yüzden beklemez.
  const { error } = await actor.db.from("marketplace_orders")
    .update({
      prepared_at: new Date().toISOString(), prepared_by: actor.userId,
      ...(approval === "approved" ? { status: "preparing", raw_status: "2" } : {}),
    }).eq("id", saved.id);
  if (error) console.error("[MARKETPLACE_LABEL]", error.message);
  await writeLog(actor, "MARKETPLACE_LABEL_PRINTED",
    `${MARKETPLACES[marketplace].label} ${order.order_number} siparişinin etiketi alındı (${format}).`);
  if (approval === "approved" || approval === "failed") {
    await writeLog(actor, approval === "approved" ? "MARKETPLACE_ORDER_APPROVED" : "MARKETPLACE_ORDER_APPROVE_FAILED",
      `${MARKETPLACES[marketplace].label} ${order.order_number} siparişi ${approval === "approved" ? "onaylandı" : "onaylanamadı"}.`);
  }
  return { label, approval };
}

export const safeMessage = (error: unknown) => {
  if (error instanceof MarketplaceError) return error.message;
  console.error("[MARKETPLACE]", error instanceof Error ? error.message : "unknown");
  return "İşlem tamamlanamadı. Oturumunuzu ve yetkinizi kontrol edip yeniden deneyin.";
};

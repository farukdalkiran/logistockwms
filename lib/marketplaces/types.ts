/** Tarayıcı ve sunucunun paylaştığı pazaryeri tipleri. Anahtar içermez. */

export const MARKETPLACES = {
  boyner: {
    label: "Boyner",
    formats: { sticker: "10x15 Zebra", a4: "A4", pdf: "Boyner PDF", zpl: "Boyner ZPL" },
    fields: { sellerId: "Satıcı ID", apiKey: "API Key", apiSecret: "API Secret Key" },
  },
  n11: {
    label: "n11",
    formats: { sticker: "10x15 Zebra", a4: "A4" },
    fields: { apiKey: "App Key", apiSecret: "App Secret" },
  },
  beymen: {
    label: "Beymen",
    formats: { sticker: "10x15 Zebra", a4: "A4" },
    fields: { apiKey: "API Key", apiSecret: "API Password" },
  },
} as const satisfies Record<string, {
  label: string;
  formats: Partial<Record<LabelFormat, string>>;
  fields: Partial<Record<keyof Credentials, string>>;
}>;

export type Marketplace = "boyner" | "n11" | "beymen";
export type LabelFormat = "pdf" | "zpl" | "sticker" | "a4";
export type Credentials = { sellerId?: string; apiKey: string; apiSecret: string };
export type OrderStatus = "new" | "preparing" | "shipped" | "delivered" | "cancelled" | "awaiting" | "other";

export type OrderLine = { barcode: string; stockCode: string; name: string; quantity: number; cancelled: boolean };

/** Veritabanına yazılan alanlar. Alıcı adı dışında adres, telefon, e-posta ve kimlik numarası bilerek yoktur. */
export type SyncedOrder = {
  external_id: string;
  order_number: string;
  status: OrderStatus;
  raw_status: string;
  customer: string;
  cargo_provider: string;
  cargo_code: string;
  ordered_at: string | null;
  ship_by: string | null;
  total: number | null;
  currency: string;
  lines: OrderLine[];
};

/** Yalnızca etiket basılırken pazaryerinden canlı okunur; saklanmaz. */
export type Recipient = { name: string; address: string; city: string };
/** Beymen A4 etiketindeki ek alanlar; ürünler sipariş satırlarıyla aynı sıradadır. */
export type LabelDetails = { sellerName: string; products: { brand: string; color: string; size: string }[] };

export type StoreView = {
  id: string;
  marketplace: Marketplace;
  name: string;
  logo: string | null;
  isActive: boolean;
  lastSyncedAt: string | null;
  lastError: string | null;
};

/** Mağaza Yönetimi kartı; sayılar kayıtlı siparişlerden gelir. */
export type StoreSummary = StoreView & { waiting: number; shipped: number; cancelled: number };

export type BoardLine = OrderLine & { imageUrl: string | null; productName: string | null; productCode: string | null };
export type BoardOrder = {
  id: string;
  storeId: string;
  orderNumber: string;
  status: OrderStatus;
  rawStatus: string;
  customer: string;
  cargoProvider: string;
  orderedAt: string | null;
  shipBy: string | null;
  total: number | null;
  currency: string;
  labelPrintedAt: string | null;
  lines: BoardLine[];
};
/** Site genelindeki sesli bildirimin gördüğü kadarı; müşteri bilgisi içermez. */
export type WaitingOrder = { id: string; orderNumber: string; storeName: string };
export type Board = { stores: StoreView[]; orders: BoardOrder[] };

/** approved: şimdi onaylandı; failed: onay gönderilemedi; manual: panelden onaylanmalı; none: zaten onaylı. */
export type Approval = "approved" | "failed" | "manual" | "none";
export type PrintedLabel = { label: PrintableLabel; approval: Approval };

export type PrintableLabel =
  | { kind: "html"; html: string }
  | { kind: "pdf"; base64: string }
  | { kind: "zpl"; text: string; fileName: string };

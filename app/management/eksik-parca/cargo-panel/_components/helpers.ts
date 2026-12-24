import type { CargoProcessType } from "@/app/actions/aras-panel-v2";
import type { PostalPlace } from "@/lib/postal-match";
import type { Option } from "./types";

export const CARD = "rounded-lg border border-slate-200 bg-white shadow-sm";
export const LABEL =
  "block text-sm font-semibold text-slate-700";
export const INPUT =
  "h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:bg-slate-100";
export const BTN =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-md border px-3.5 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
export const BTN_OUTLINE = `${BTN} border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50`;

export const MISSING_OPTIONS: Option[] = [
  { value: "address", label: "Eksik adres" },
  { value: "neighborhood", label: "Mahalle bilgisi eksik" },
  { value: "phone", label: "Telefon numarası eksik" },
  { value: "phone_invalid", label: "Telefon numarası hatalı" },
  { value: "building", label: "Apartman / kapı numarası eksik" },
  { value: "district", label: "İl / ilçe uyuşmazlığı" },
  { value: "street", label: "Sokak bilgisi eksik" },
  { value: "postcode", label: "Posta kodu hatalı" },
  { value: "other", label: "Diğer (açıklama gerekli)" },
];
export const RETURN_OPTIONS: Option[] = [
  { value: "undelivered", label: "Teslimat yapılamadı" },
  { value: "refused", label: "Alıcı kabul etmedi" },
  { value: "cancelled", label: "Gönderi iptal edildi" },
  { value: "returned", label: "İade edildi" },
  { value: "other", label: "Diğer iade sebebi" },
];
export const MISSING_LABELS: Record<string, string> = {
  address: "EKSİK ADRES",
  neighborhood: "EKSİK MAHALLE",
  phone: "TELEFON NUMARASI EKSİK",
  phone_invalid: "TELEFON NUMARASI HATALI",
  building: "APARTMAN / KAPI NUMARASI EKSİK",
  district: "İL / İLÇE UYUŞMAZLIĞI",
  street: "SOKAK BİLGİSİ EKSİK",
  postcode: "POSTA KODU HATALI",
  other: "DİĞER EKSİK BİLGİ",
};
export const RETURN_LABELS: Record<string, string> = {
  undelivered: "TESLİMAT YAPILAMADI",
  refused: "ALICI KABUL ETMEDİ",
  cancelled: "GÖNDERİ İPTAL EDİLDİ",
  returned: "İADE EDİLDİ",
  other: "DİĞER İADE SEBEBİ",
};
export const TEXT_ISSUE =
  /(EKS[Iİ]K|ADRES|MAHALLE|TELEFON|POSTA KODU|[Iİ]L[CÇ]E|APARTMAN|YANLI[SŞ]|HATALI|İLETİŞİM)/i;
export const TRACKING_PATTERN = /^[A-Z0-9]{10,32}$/;

/** globals.css tüm düğmelere 38px yükseklik ve basınca küçülme verir; dokunma alanları için "!" gerekir. */
export const TOUCH = "min-h-11! active:scale-100!";

/** "Göztepe Mah." veya "Çukurköy Köyü, Yukarı" */
export const placeLabel = (place: PostalPlace) => (place.village ? place.name : `${place.name} Mah.`);

/** Oturum bittiğinde proxy HTML giriş sayfasına yönlendirir; bunu anlaşılır bir hataya çevirir. */
export async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error("Sunucuya ulaşılamadı. İnternet bağlantısını kontrol edip tekrar deneyin.");
  }
  if (response.redirected || !response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("Oturumunuz sona ermiş. Sayfayı yenileyip yeniden giriş yapın.");
  }
  const body = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? "İstek tamamlanamadı. Tekrar deneyin.");
  return body;
}

/** Yerel ağ adresinde (http) panoya erişim kapalıdır; o durumda seçip kopyalama kullanılır. */
export async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const active = document.activeElement as HTMLElement | null;
    const area = document.createElement("textarea");
    area.value = value;
    area.readOnly = true;
    area.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    active?.focus({ preventScroll: true });
    return copied;
  }
}

export function normalizeResult<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === "object") {
    const value =
      (res as { data?: unknown; rows?: unknown }).data ??
      (res as { rows?: unknown }).rows;
    if (Array.isArray(value)) return value as T[];
  }
  return [];
}
export function errorFrom(res: unknown, fallback = "İşlem gerçekleştirilemedi.") {
  if (!res || typeof res !== "object") return fallback;
  const e = (res as { error?: unknown }).error;
  return typeof e === "string" ? e : fallback;
}
export function hasFailure(res: unknown) {
  return Boolean(
    res &&
    typeof res === "object" &&
    (res as { success?: boolean }).success === false,
  );
}
export function fmtDate(s?: string | null) {
  if (!s) return "—";
  const d = new Date(s);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleString("tr-TR", {
        timeZone: "Europe/Istanbul",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
}
export function fullNameParts(value: string | null) {
  const parts = String(value ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return {
    first: parts.slice(0, -1).join(" ") || parts[0] || "",
    last: parts.length > 1 ? (parts.at(-1) ?? "") : "",
  };
}
export function extractNeighborhood(...addresses: Array<string | null>) {
  const address = addresses.filter(Boolean).join(" ");
  const match = address.match(
    /(?:^|[,.;])\s*([\p{L}0-9][\p{L}0-9\s'-]{1,45}?)\s+(?:mahallesi|mah\.?|mh\.?)(?=\s|,|\.|$)/iu,
  );
  return match?.[1]?.trim() ?? "";
}
export function parseReason(
  note: string | null,
  status: CargoProcessType,
): { reason: string; detail: string } {
  const raw = String(note ?? "").trim();
  const labels = status === "missing" ? MISSING_LABELS : RETURN_LABELS;
  const match = Object.entries(labels).find(([, label]) =>
    raw.toLocaleUpperCase("tr-TR").startsWith(label.toLocaleUpperCase("tr-TR")),
  );
  return match
    ? {
        reason: match[0],
        detail: raw
          .slice(match[1].length)
          .replace(/^\s*[—:-]\s*/, "")
          .trim(),
      }
    : { reason: "other", detail: raw };
}
export function csvField(v: unknown) {
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
}
export function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const csv = `\uFEFF${[headers, ...rows].map((values) => values.map(csvField).join(";")).join("\r\n")}`;
  const url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export const ORIGINAL_COLUMNS: Array<[string, string]> = [
  ["Shipment number", "shipment_number"],
  ["Customer name", "customer_name"],
  ["Email", "email"],
  ["1st Mobile number", "mobile_number"],
  ["Street", "street"],
  ["Street 2", "street_2"],
  ["City", "city"],
  ["Region", "region"],
  ["Postal Code", "postal_code"],
  ["Country Code", "country"],
  ["Customer material", "customer_material"],
  ["SD Document", "sd_document"],
  ["Delivery number", "delivery_number"],
  ["Material", "material"],
  ["Text", "description_text"],
  ["Quantity", "quantity"],
  ["UoM", "uom"],
  ["Export price", "export_price"],
  ["Export price currency", "export_price_currency"],
  ["in local currency rate 53,29", "local_currency_rate"],
  ["Country of origin", "country_of_origin"],
  ["Commodity Code from Plant", "commodity_code"],
  ["Net Weight(gm)", "net_weight_gm"],
  ["Invoice", "invoice_number"],
  ["Kargo Takip No", "aras_tracking_number"],
];

export function formatPhoneForCopy(value: string | null) {
  const digits = String(value ?? "").replace(/\D/g, "");

  // Türkiye ülke kodunu temizle
  if (digits.startsWith("90") && digits.length === 12) {
    return digits.slice(2);
  }

  // Baştaki 0'ı kaldır
  if (digits.startsWith("0") && digits.length === 11) {
    return digits.slice(1);
  }

  return digits;
}

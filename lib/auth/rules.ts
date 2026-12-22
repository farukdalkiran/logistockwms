/** Sunucu işlemlerinin paylaştığı, veritabanına bağlı olmayan güvenlik kuralları. */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isGlobalRole = (role: unknown) => role === "Developer" || role === "Admin";

export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

export function assertUuid(value: unknown, label = "Kayıt"): string {
  if (!isUuid(value)) throw new Error(`${label} kimliği geçersiz.`);
  return value;
}

/** Stok ve sipariş miktarı: yalnızca pozitif tam sayı. */
export function assertQuantity(value: unknown, max = 100_000): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1 || value > max) {
    throw new Error(`Miktar 1 ile ${max.toLocaleString("tr-TR")} arasında tam sayı olmalı.`);
  }
  return value;
}

/** Serbest metni kısaltır; metin olmayan değerleri boş sayar. */
export const cleanText = (value: unknown, max: number) =>
  (typeof value === "string" ? value : "").trim().slice(0, max);

/** PostgREST `.or()` ve `ilike` söz dizimini bozabilecek karakterleri temizler. */
export const safeSearch = (value: unknown, max = 80) =>
  cleanText(value, max).replace(/[,()"'\\%*:_]/g, " ").replace(/\s+/g, " ").trim();

const MANAGER_TITLES = ["yönetici", "müdür", "şef", "admin", "developer", "uzman", "lider"];
export function isManagerTitle(title: unknown) {
  const lower = typeof title === "string" ? title.toLocaleLowerCase("tr-TR") : "";
  return MANAGER_TITLES.some(keyword => lower.includes(keyword));
}

/** Developer dışındaki yöneticinin yönetebileceği hesap rolleri. */
const MANAGEABLE_ROLES: Record<string, readonly string[]> = {
  Admin: ["ADMNWH", "WAREHOUSE", "StoreMng", "HR", "Store", "Limited"],
  ADMNWH: ["WAREHOUSE", "Limited"],
  StoreMng: ["Store", "Limited"],
  HR: ["Limited"],
};
export const canManageRole = (actorRole: string, targetRole: string) =>
  actorRole === "Developer" || (MANAGEABLE_ROLES[actorRole] ?? []).includes(targetRole);

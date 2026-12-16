export type Revision = { qty: string; reason: string; custom: string };
export const REASONS = [
  "Yetersiz stok",
  "Hasarlı ürün",
  "Talep limiti",
  "Alternatif ürün planlandı",
  "Diğer",
];
export const reasonText = (r: Revision) =>
  r.reason === "Diğer" ? r.custom.trim() : r.reason;
export const valueOf = (r: Revision | undefined) =>
  r && /^\d+$/.test(r.qty) ? Number(r.qty) : 0;

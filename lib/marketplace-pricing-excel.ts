import * as XLSX from "xlsx";

export type TrendyolOfferRow = {
  line: number;
  productName: string;
  sku: string;
  barcode: string;
  currentCommission: number | null;
  plus3Commission: number | null;
  plus4Commission: number | null;
  commissionBasePrice: number | null;
  plusPriceUpperLimit: number | null;
  plusCommissionBasePrice: number | null;
};

export type LegoPriceRow = {
  line: number;
  sku: string;
  barcode: string;
  legoNetPrice: number;
};

export function normalizePricingText(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLocaleLowerCase("tr-TR")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/[^a-z0-9]+/g, "");
}

export function normalizePricingCode(value: unknown): string {
  let text = String(value ?? "").trim();
  if (!text) return "";
  text = text.replace(/\s+/g, "");
  if (/^\d+\.0+$/.test(text)) text = text.replace(/\.0+$/, "");
  return text;
}

export function parsePricingNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  let text = String(value ?? "").trim();
  if (!text) return null;
  text = text.replace(/[^\d,.-]/g, "");
  if (!text || !/\d/.test(text)) return null;

  const comma = text.lastIndexOf(",");
  const dot = text.lastIndexOf(".");
  if (comma >= 0 && dot >= 0) {
    text = comma > dot
      ? text.replace(/\./g, "").replace(",", ".")
      : text.replace(/,/g, "");
  } else if (comma >= 0) {
    text = text.replace(",", ".");
  } else if (dot >= 0) {
    const decimalLength = text.length - dot - 1;
    if (decimalLength === 3) text = text.replace(/\./g, "");
  }
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}

function findHeader(headers: unknown[], aliases: string[]): number {
  const wanted = new Set(aliases.map(normalizePricingText));
  return headers.findIndex((header) => wanted.has(normalizePricingText(header)));
}

function findHeaderAll(headers: unknown[], aliases: string[]): number[] {
  const wanted = new Set(aliases.map(normalizePricingText));
  return headers.flatMap((header, index) =>
    wanted.has(normalizePricingText(header)) ? [index] : []
  );
}

function readGrid(sheet: XLSX.WorkSheet): unknown[][] {
  return XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    raw: false,
  });
}

function validateFile(file: File) {
  if (!/\.(xlsx|xls)$/i.test(file.name)) {
    throw new Error("Lütfen .xlsx veya .xls uzantılı bir Excel dosyası seçin.");
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error("Excel dosyası 20 MB sınırını aşmamalı.");
  }
}

export async function parseTrendyolPlusExcel(file: File): Promise<TrendyolOfferRow[]> {
  validateFile(file);
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellText: true });
  const result: TrendyolOfferRow[] = [];
  const errors: string[] = [];

  for (const sheetName of workbook.SheetNames) {
    const grid = readGrid(workbook.Sheets[sheetName]);
    const headerAt = grid.findIndex((cells, index) => {
      if (index > 25) return false;
      const headers = cells || [];
      return findHeader(headers, ["Barkod", "Ürün Barkodu", "EAN"]) >= 0 &&
        findHeader(headers, ["Satıcı Stok Kodu", "Ürün Kodu", "SKU"]) >= 0 &&
        findHeader(headers, ["Güncel Komisyon"]) >= 0;
    });
    if (headerAt < 0) continue;

    const headers = grid[headerAt] || [];
    const skuIndex = findHeader(headers, ["Satıcı Stok Kodu", "Ürün Kodu", "SKU"]);
    const barcodeIndex = findHeader(headers, ["Barkod", "Ürün Barkodu", "EAN"]);
    const nameIndex = findHeader(headers, ["Ürün İsmi", "Ürün Adı", "Ürün"]);
    const currentIndex = findHeader(headers, ["Güncel Komisyon"]);
    const plusOfferIndices = findHeaderAll(headers, ["Plus Komisyon Teklifi"]);
    const plus3Index = findHeader(headers, ["Plus Komisyon Teklifi (3 Gün)", "Plus Komisyon Teklifi 3 Gün"]) >= 0
      ? findHeader(headers, ["Plus Komisyon Teklifi (3 Gün)", "Plus Komisyon Teklifi 3 Gün"])
      : plusOfferIndices[0] ?? -1;
    const plus4Index = findHeader(headers, ["Plus Komisyon Teklifi (4 Gün)", "Plus Komisyon Teklifi 4 Gün"]) >= 0
      ? findHeader(headers, ["Plus Komisyon Teklifi (4 Gün)", "Plus Komisyon Teklifi 4 Gün"])
      : plusOfferIndices[1] ?? -1;
    const commissionBaseIndex = findHeader(headers, ["Komisyona Esas Fiyat"]);
    const upperLimitIndex = findHeader(headers, ["Plus Fiyat Üst Limiti"]);
    const plusBaseIndex = findHeader(headers, ["Plus Komisyona Esas Fiyatı", "Plus Komisyona Esas Fiyat"]);
    const at = (cells: unknown[], index: number) => index >= 0 ? cells[index] : "";

    for (let rowIndex = headerAt + 1; rowIndex < grid.length; rowIndex++) {
      const cells = grid[rowIndex] || [];
      if (cells.every((cell) => String(cell ?? "").trim() === "")) continue;
      const sku = normalizePricingCode(at(cells, skuIndex));
      const barcode = normalizePricingCode(at(cells, barcodeIndex));
      if (!sku && !barcode) continue;

      const currentCommission = parsePricingNumber(at(cells, currentIndex));
      const plus3Commission = parsePricingNumber(at(cells, plus3Index));
      const plus4Commission = parsePricingNumber(at(cells, plus4Index));
      if (currentCommission === null && plus3Commission === null && plus4Commission === null) {
        errors.push(sheetName + " / satır " + (rowIndex + 1) + ": komisyon oranı bulunamadı.");
      }

      result.push({
        line: rowIndex + 1,
        productName: String(at(cells, nameIndex) || "").trim(),
        sku,
        barcode,
        currentCommission,
        plus3Commission,
        plus4Commission,
        commissionBasePrice: parsePricingNumber(at(cells, commissionBaseIndex)),
        plusPriceUpperLimit: parsePricingNumber(at(cells, upperLimitIndex)),
        plusCommissionBasePrice: parsePricingNumber(at(cells, plusBaseIndex)),
      });
    }
  }

  if (!result.length) {
    throw new Error("Dosyada gerekli sütunlar bulunamadı. Barkod, Satıcı Stok Kodu ve Güncel Komisyon başlıklarını kontrol edin.");
  }
  if (errors.length) {
    const message = errors.slice(0, 5).join(" ");
    throw new Error(message + (errors.length > 5 ? " (+" + (errors.length - 5) + " satır daha)" : ""));
  }
  return result;
}

export async function parseLegoPriceExcel(file: File): Promise<LegoPriceRow[]> {
  validateFile(file);
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellText: true });
  const result: LegoPriceRow[] = [];

  for (const sheetName of workbook.SheetNames) {
    const grid = readGrid(workbook.Sheets[sheetName]);
    const headerAt = grid.findIndex((cells, index) => {
      if (index > 25) return false;
      const headers = cells || [];
      return findHeader(headers, ["Barkod", "Ürün Barkodu", "EAN"]) >= 0 &&
        findHeader(headers, ["Ürün Kodu", "Satıcı Stok Kodu", "SKU", "Satıcı Kodu"]) >= 0 &&
        findHeader(headers, ["LEGO Net Fiyat", "LEGO Fiyat", "LEGO Net Tutar", "Elime Kalması Gereken", "Net Hedef Tutar"]) >= 0;
    });
    if (headerAt < 0) continue;

    const headers = grid[headerAt] || [];
    const skuIndex = findHeader(headers, ["Ürün Kodu", "Satıcı Stok Kodu", "SKU", "Satıcı Kodu"]);
    const barcodeIndex = findHeader(headers, ["Barkod", "Ürün Barkodu", "EAN"]);
    const priceIndex = findHeader(headers, ["LEGO Net Fiyat", "LEGO Fiyat", "LEGO Net Tutar", "Elime Kalması Gereken", "Net Hedef Tutar"]);
    for (let rowIndex = headerAt + 1; rowIndex < grid.length; rowIndex++) {
      const cells = grid[rowIndex] || [];
      if (cells.every((cell) => String(cell ?? "").trim() === "")) continue;
      const sku = normalizePricingCode(cells[skuIndex]);
      const barcode = normalizePricingCode(cells[barcodeIndex]);
      if (!sku && !barcode) continue;
      const price = parsePricingNumber(cells[priceIndex]);
      if (price === null || price <= 0) {
        throw new Error(sheetName + " / satır " + (rowIndex + 1) + ": LEGO net fiyatı geçersiz veya boş.");
      }
      result.push({ line: rowIndex + 1, sku, barcode, legoNetPrice: Math.round(price * 100) / 100 });
    }
  }

  if (!result.length) {
    throw new Error("Dosyada Ürün Kodu, Barkod ve LEGO Net Fiyat sütunları bulunamadı.");
  }
  const seen = new Set<string>();
  for (const row of result) {
    const key = row.sku + "|" + row.barcode;
    if (seen.has(key)) throw new Error("Excel'de yinelenen ürün kodu/barkod var: " + (row.sku || row.barcode));
    seen.add(key);
  }
  return result;
}

export function roundDownToNine(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.max(9, Math.floor((value - 9) / 10) * 10 + 9);
}

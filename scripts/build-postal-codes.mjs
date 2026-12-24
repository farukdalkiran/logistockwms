/**
 * data/postal-codes.json dosyasını üretir (veritabanına dokunmaz).
 * Kaynak: PTT Posta Kodu Sorgulama, github.com/nesetdemir/il_ilce_mahalle derlemesi (MIT).
 * Güncelleme: depodaki data/il_ilce_mahalle.csv dosyasını indirip çalıştırın:
 *   node scripts/build-postal-codes.mjs <il_ilce_mahalle.csv> <veri tarihi YYYY-AA-GG>
 */
import { readFileSync, writeFileSync } from "node:fs";

const [csvPath, date] = process.argv.slice(2);
if (!csvPath || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) {
  throw new Error("Kullanım: node scripts/build-postal-codes.mjs <csv> <YYYY-AA-GG>");
}

function parseLine(line) {
  const cells = [];
  for (const match of line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)) {
    cells.push(match[1].startsWith('"') ? match[1].slice(1, -1).replaceAll('""', '"') : match[1]);
    if (match.index + match[0].length >= line.length) break;
  }
  return cells;
}

const lines = readFileSync(csvPath, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
if (lines.shift() !== "plaka,il,ilce,mahalle,tip,posta_kodu") throw new Error("CSV sütunları beklenen biçimde değil.");

const provinces = new Map();
let count = 0;
for (const line of lines) {
  const [plate, province, district, name, kind, codes] = parseLine(line);
  if (!/^\d{5}(,\d{5})*$/.test(codes ?? "") || !province || !district || !name || !["mahalle", "koy"].includes(kind)) {
    throw new Error(`Geçersiz satır: ${line}`);
  }
  if (!provinces.has(plate)) provinces.set(plate, { province, districts: new Map() });
  const { districts } = provinces.get(plate);
  if (!districts.has(district)) districts.set(district, {});
  const byCode = districts.get(district);
  for (const code of codes.split(",")) (byCode[code] ??= []).push(name);
  count += 1;
}
if (provinces.size !== 81 || count < 70_000) throw new Error(`Eksik veri: ${provinces.size} il, ${count} mahalle.`);

// [plaka, il, [[ilçe, { posta kodu: "mahalle|mahalle" }]]]: her kod bir kez yazıldığı için dosya küçük kalır.
const output = {
  source: "PTT Posta Kodu Sorgulama (https://www.ptt.gov.tr/posta-kodu)",
  date,
  count,
  provinces: [...provinces].map(([plate, { province, districts }]) => [
    Number(plate), province,
    [...districts].map(([district, byCode]) => [
      district,
      Object.fromEntries(Object.entries(byCode).map(([code, names]) => [code, names.join("|")])),
    ]),
  ]),
};
writeFileSync(new URL("../data/postal-codes.json", import.meta.url), `${JSON.stringify(output)}\n`);
console.log(`${provinces.size} il, ${count} mahalle/köy yazıldı.`);

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildPostalIndex, foldText, matchPostal, searchPostal } from "../lib/postal-match.ts";

const dataset = JSON.parse(readFileSync(new URL("../data/postal-codes.json", import.meta.url), "utf8"));
const index = buildPostalIndex(dataset);
const match = (city, postal_code, street = "", street_2 = "") => matchPostal(index, { city, postal_code, street, street_2 });
const place = (result) => result.best && `${result.best.name}/${result.best.district}/${result.best.province} ${result.best.codes[0]}`;

test("resmî liste eksiksizdir ve her kod ilin plakasıyla başlar", () => {
  assert.equal(dataset.provinces.length, 81);
  assert.equal(dataset.provinces.reduce((sum, [, , districts]) => sum + districts.length, 0), 973);
  assert.equal(index.places.length, dataset.count);
  for (const [plate, , districts] of dataset.provinces) {
    for (const [, byCode] of districts) {
      for (const code of Object.keys(byCode)) assert.equal(Number(code.slice(0, 2)), plate);
    }
  }
});

test("Türkçe yazım farkları ve bitişik rakamlar eşitlenir", () => {
  assert.equal(foldText("IŞIKLAR Şişli İĞNE"), "isiklar sisli igne");
  assert.equal(foldText("D: 7Adatepe mah"), "d 7 adatepe mah");
});

test("mahalle, ilçe ve posta kodu birlikte doğrulanır", () => {
  const result = match("Maltepe", "34846", "Cevizli Mh., Örnek Sk. 4");
  assert.equal(place(result), "Cevizli/Maltepe/İstanbul 34846");
  assert.equal(result.confidence, "exact");
  assert.equal(result.codeStatus, "same");
});

test("şehir alanında il/ilçe karışık yazılsa da çözülür", () => {
  assert.equal(place(match("Antalya/Kepez", "07010", "Yenidoğan mah.")), "Yeni Doğan/Kepez/Antalya 07090");
  assert.equal(place(match("İZMİR/BUCA", "35400", "15/1 sok NO:17 D: 7Adatepe mah")), "Adatepe/Buca/İzmir 35400");
  assert.equal(place(match("Kırklareli", "39750", "", "kocasinan,sanayi 16.sokak")), "Kocasinan/Lüleburgaz/Kırklareli 39750");
});

test("hatalı posta kodu bildirilir, resmî kod önerilir", () => {
  const result = match("İstanbul", "00034", "Kayabaşı mahallesi örnek sok");
  assert.equal(place(result), "Kayabaşı/Başakşehir/İstanbul 34494");
  assert.equal(result.codeStatus, "unlisted");
  assert.equal(result.confidence, "likely");
});

test("aynı adlı mahallelerde tahmin yapılmaz, seçenekler listelenir", () => {
  const result = match("İstanbul", "34000", "çamlık mahallesi");
  assert.equal(result.best, null);
  assert.deepEqual(result.candidates.map((item) => item.district).sort(), ["Pendik", "Çekmeköy", "Ümraniye"]);
});

test("mahalle yazılmamışsa posta kodunun mahalleleri listelenir, sokak adı ilçe sanılmaz", () => {
  const result = match("İstanbul", "34882", "C Blok", "Fatih Sultan Mehmet Cad.");
  assert.equal(result.best, null);
  assert.equal(result.district, "Kartal");
  assert.equal(result.sameCode.total, 2);
});

test("boş kayıt hata vermez", () => {
  const result = matchPostal(index, {});
  assert.equal(result.best, null);
  assert.equal(result.codeStatus, "missing");
  assert.deepEqual(result.candidates, []);
});

test("arama: ad, posta kodu ve ilçe listesi", () => {
  assert.equal(searchPostal(index, "göztepe kadıköy").places[0].codes[0], "34730");
  assert.equal(searchPostal(index, "KADIKOY goztepe mah").total, 1);
  assert.ok(searchPostal(index, "34730").places.every((item) => item.codes.includes("34730")));
  assert.equal(searchPostal(index, "", { province: "İstanbul", district: "Kadıköy" }).total, 21);
  assert.equal(searchPostal(index, "").total, 0);
});

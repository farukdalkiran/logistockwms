import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  approveBeymenOrder, fetchBoynerLabel, fetchChangedOrders, fetchLiveOrder, MarketplaceError, MAX_WINDOW_MS, parseBoynerLabel,
  toIsoDate, verifyCredentials,
} from "../lib/marketplaces/clients.ts";
import { cargoName, EMPTY_FILTERS, filterOrders, remaining, tabOf } from "../lib/marketplaces/board.ts";
import { pickList, pickListHtml, totalPieces } from "../lib/marketplaces/picklist.ts";
import { barcodeSvg, code128, labelHtml } from "../lib/marketplaces/label.ts";

const credentials = { sellerId: "42", apiKey: "test-key", apiSecret: "test-secret" };
const now = Date.UTC(2026, 11, 29);
const address = {
  fullName: "Ayşe Yılmaz", customerName: "Ayşe Yılmaz", address: "Gizli Sokak 5", fullAddress: "Gizli Sokak 5",
  phone: "5550001122", gsm: "5550001122", email: "kisi@example.com", tcId: "11111111110",
  city: "İstanbul", cityName: "İstanbul", district: "Kadıköy", districtName: "Kadıköy",
};
const samples = {
  boyner: {
    list: "content", pages: "totalPages",
    order: (status = "Created", line = "Created") => ({
      id: 41, orderNumber: "B1", shipmentPackageStatus: status, customerFullName: "Siparişi Veren", customerEmail: "kisi@example.com",
      tcIdentityNumber: "11111111110", shipmentAddress: address, invoiceAddress: address, cargoSenderNumber: "CRG1", orderDate: 1690749870,
      totalPrice: 10.5, currencyCode: "TRY",
      lines: [{ barcode: "570", merchantSku: "S1", productName: "LEGO", quantity: 2, orderLineItemStatusName: line }],
    }),
  },
  n11: {
    list: "content", pages: "totalPages",
    order: (status = "Created", line = "Created") => ({
      id: "77", orderNumber: "N1", shipmentPackageStatus: status, customerfullName: "Siparişi Veren", customerEmail: "kisi@example.com",
      tcIdentityNumber: "11111111110", shippingAddress: address, billingAddress: address, cargoTrackingNumber: "CRG1", totalAmount: 10.5,
      packageHistories: [{ createdDate: 1690749870000, status: "Created" }],
      lines: [{ barcode: null, stockCode: "S1", productName: "LEGO", quantity: 2, orderItemLineItemStatusName: line }],
    }),
  },
  beymen: {
    list: "items", pages: "pageCount",
    order: (status = 1, line = "Yeni Sipariş") => ({
      id: "guid", orderNumber: "BEY-1", shipmentStatus: status, customerName: "Siparişi Veren", shipmentNumber: "CRG1",
      shipmentAddress: address, invoiceAddress: { ...address, tcIdentityNumber: "11111111110" }, orderDate: "2023-07-30T23:44:30", totalAmount: 10.5,
      shipmentLines: [{ status: line, quantity: 2, cancelReasonStatus: null, product: { name: "LEGO", barcode: "570", stockCode: "S1" } }],
    }),
  },
};
const names = Object.keys(samples);
const page = (name, orders, pages = 1) => new Response(JSON.stringify({ [samples[name].list]: orders, [samples[name].pages]: pages }));

test("siparişler yalnızca bilinen adreslere GET ile sorulur", async () => {
  const origins = { boyner: "https://merchantapi.boyner.com.tr", n11: "https://api.n11.com", beymen: "https://partner-api.beymen.com" };
  for (const name of names) {
    const calls = [];
    await fetchChangedOrders(name, credentials, null, async (url, init) => { calls.push({ url, init }); return page(name, []); }, now);
    assert.equal(calls.length, 2, name);
    for (const { url, init } of calls) {
      assert.equal(url.origin, origins[name]);
      assert.equal(init.method, "GET");
      assert.equal(init.body, undefined);
      assert.equal(init.redirect, "error");
      assert.ok(!/test-key|test-secret/.test(url.href));
    }
    assert.match(calls[1].url.search, /=Cancelled/);
  }
});

test("üç pazaryeri aynı biçime çevrilir; addan başka kişisel bilgi saklanmaz", async () => {
  for (const name of names) {
    const [order] = await fetchChangedOrders(name, credentials, null,
      async url => page(name, /Cancelled/.test(url.search) ? [] : [samples[name].order()]), now);
    assert.equal(order.status, "new", name);
    assert.equal(order.customer, "Ayşe Yılmaz");
    assert.equal(order.cargo_code, "CRG1");
    assert.equal(order.total, 10.5);
    assert.equal(order.ordered_at.slice(0, 10), "2023-07-30");
    assert.deepEqual([order.lines[0].stockCode, order.lines[0].quantity, order.lines[0].cancelled], ["S1", 2, false]);
    const json = JSON.stringify(order);
    for (const secret of ["Gizli Sokak", "5550001122", "kisi@example.com", "11111111110"]) assert.ok(!json.includes(secret), `${name}: ${secret}`);
  }
});

test("sipariş ve ürün iptali yansır, eski kayıt iptali ezemez", async () => {
  const cancelled = { boyner: "Cancelled", n11: "Cancelled", beymen: 16 };
  const cancelledLine = { boyner: "Cancelled", n11: "Cancelled", beymen: "Müşteri İptali" };
  for (const name of names) {
    const responses = [page(name, [samples[name].order(cancelled[name])]), page(name, [samples[name].order()])];
    const [order] = await fetchChangedOrders(name, credentials, null, async () => responses.shift(), now);
    assert.equal(order.status, "cancelled", name);
    const partial = [page(name, [samples[name].order(undefined, cancelledLine[name])]), page(name, [])];
    const [other] = await fetchChangedOrders(name, credentials, null, async () => partial.shift(), now);
    assert.equal(other.status, "new", name);
    assert.equal(other.lines[0].cancelled, true, name);
  }
});

test("ödeme bekleyen Beymen siparişi hazırlanacaklara düşmez", async () => {
  const [order] = await fetchChangedOrders("beymen", credentials, null, async url =>
    page("beymen", /Cancelled/.test(url.search) ? [] : [{ ...samples.beymen.order(), isAwaiting: true }]), now);
  assert.equal(order.status, "awaiting");
});

test("tüm sayfalar okunur, sınır aşılırsa eksik liste başarılı sayılmaz", async () => {
  const seen = [];
  const orders = await fetchChangedOrders("n11", credentials, null, async url => {
    if (/Cancelled/.test(url.search)) return page("n11", []);
    const index = Number(url.searchParams.get("page"));
    seen.push(index);
    return page("n11", [{ ...samples.n11.order(), id: String(index) }], 3);
  }, now);
  assert.deepEqual(seen, [0, 1, 2]);
  assert.equal(orders.length, 3);
  await assert.rejects(fetchChangedOrders("n11", credentials, null, async () => page("n11", [samples.n11.order()], 999), now), MarketplaceError);
});

test("sorgu aralığı son eşitlemeden biraz öncesine bakar ve sınırı aşmaz", async () => {
  const start = async last => {
    let value;
    await fetchChangedOrders("n11", credentials, last, async url => { value = Number(url.searchParams.get("startDate")); return page("n11", []); }, now);
    return value;
  };
  assert.equal(await start(null), now - MAX_WINDOW_MS);
  assert.equal(await start("2020-01-01T00:00:00Z"), now - MAX_WINDOW_MS);
  const recent = await start(new Date(now - 60_000).toISOString());
  assert.ok(recent < now - 3 * 3_600_000 && recent > now - 24 * 3_600_000);
});

test("hatalar anahtarı veya ham yanıtı sızdırmaz", async () => {
  const leak = JSON.stringify({ detail: "test-secret test-key" });
  for (const name of names) {
    for (const request of [401, 403, 429, 500, 200].map(status => async () => new Response(leak, { status }))
      .concat(async () => { throw new Error("test-secret"); })) {
      await assert.rejects(verifyCredentials(name, credentials, request), error => {
        assert.ok(error instanceof MarketplaceError);
        assert.ok(!/test-secret|test-key/.test(`${error.message}${error.stack}${error.cause ?? ""}`));
        return true;
      });
    }
  }
  await assert.rejects(verifyCredentials("boyner", { ...credentials, sellerId: "42/cancelOrder" }, () => assert.fail()), MarketplaceError);
});

test("etiket için doğru paket seçilir", async () => {
  const request = async () => page("n11", [{ ...samples.n11.order(), id: "1" }, samples.n11.order()]);
  const live = await fetchLiveOrder("n11", credentials, { externalId: "77", orderNumber: "N1" }, request);
  assert.equal(live.order.external_id, "77");
  assert.equal(live.recipient.name, "Ayşe Yılmaz");
  await assert.rejects(fetchLiveOrder("n11", credentials, { externalId: "0", orderNumber: "N1" }, request), MarketplaceError);
});

test("Beymen onayı yalnızca işleme alma adresine gövdesiz gider", async () => {
  const calls = [];
  await approveBeymenOrder(credentials, "ab-12", async (url, init) => { calls.push([init.method, url.href, init.body]); return new Response(null, { status: 202 }); });
  assert.deepEqual(calls, [["PUT", "https://partner-api.beymen.com/orders/ab-12/status/picking", undefined]]);
  const never = async () => { throw new Error("istek gitmemeliydi"); };
  for (const id of ["", "a/../b", "x/status/cancel?", "../stock"]) {
    await assert.rejects(approveBeymenOrder(credentials, id, never), { message: "Bu işleme izin verilmiyor." });
  }
  await assert.rejects(approveBeymenOrder(credentials, "ab", async () => new Response("", { status: 400 })), MarketplaceError);
});

test("toplama listesi aynı ürünü birleştirir, iptali ve kapanan siparişi saymaz", () => {
  const line = (change = {}) => ({ barcode: "570", stockCode: "S1", name: "LEGO", productName: "Çanta", productCode: "570", imageUrl: null, quantity: 1, cancelled: false, ...change });
  const order = (orderNumber, lines, status = "new") => ({ orderNumber, status, lines });
  const items = pickList([
    order("A", [line({ quantity: 2 }), line({ cancelled: true, quantity: 5 })]),
    order("B", [line({ barcode: "MAGAZA-570" }), line({ barcode: "9", productCode: null, productName: null, name: "<b>Yeni</b>" })], "preparing"),
    order("C", [line({ quantity: 9 })], "shipped"),
    order("D", [line({ quantity: 9 })], "cancelled"),
  ]);
  assert.deepEqual(items.map(item => [item.code, item.quantity]).sort(), [["570", 3], ["9", 1]]);
  assert.deepEqual(items.find(item => item.code === "570").orders, [{ orderNumber: "A", quantity: 2 }, { orderNumber: "B", quantity: 1 }]);
  assert.equal(totalPieces(items), 4);
  const html = pickListHtml(items, "<script>x</script>", "bugün");
  assert.doesNotMatch(html, /<script|<b>Yeni/);
  assert.match(html, /2 çeşit, toplam 4 adet/);
});

test("Boyner etiketi önce okunur, yalnızca yoksa ürettirilir", async () => {
  const pdf = Buffer.from("%PDF-1.4 deneme");
  assert.equal(parseBoynerLabel(pdf).kind, "pdf");
  assert.equal(parseBoynerLabel(Buffer.from(JSON.stringify(pdf.toString("base64")))).kind, "pdf");
  assert.equal(parseBoynerLabel(Buffer.from('"^XA^FS^XZ"')).text, "^XA^FS^XZ");
  assert.equal(parseBoynerLabel(Buffer.from("<html>")), null);

  const methods = [];
  await fetchBoynerLabel(credentials, "CRG1", "pdf", async (_url, init) => { methods.push(init.method); return new Response(pdf); });
  assert.deepEqual(methods, ["GET"]);
  const calls = [];
  await fetchBoynerLabel(credentials, "CRG1", "zpl", async (url, init) => {
    calls.push(`${init.method} ${url.pathname}`);
    return init.method === "GET" ? new Response("", { status: 404 }) : new Response("^XA^XZ");
  });
  assert.deepEqual(calls, ["GET /sapigw/label/get", "POST /sapigw/label/create-common-label"]);
});

test("Boyner'e tireli User-Agent gider, ret nedeni gösterilir, anahtar sızmaz", async () => {
  const reject = message => new Response(JSON.stringify({ errors: [{ message }] }), { status: 401 });
  const sent = [];
  await verifyCredentials("boyner", credentials, async (_url, { headers }) => {
    sent.push([headers["User-Agent"], Buffer.from(headers.Authorization.slice(6), "base64").toString()]);
    return page("boyner", []);
  });
  assert.deepEqual(sent, [["42 - SelfIntegration", "test-key:test-secret"]]);
  await assert.rejects(verifyCredentials("boyner", credentials, async () => reject("Kimlik bilgileri doğrulanmadı")), /Yanıtı: Kimlik bilgileri doğrulanmadı/);
  await assert.rejects(verifyCredentials("boyner", credentials, async () => reject("test-secret hatalı")), error => !error.message.includes("test-secret"));
});

test("Code 128 sembolleri geçerlidir", () => {
  for (const text of ["112000000000001", "MP000001002433", "~ !"]) {
    const widths = code128(text);
    assert.equal(widths.reduce((sum, width) => sum + width, 0), 11 * (text.length + 2) + 13);
    assert.equal(widths.length, 6 * (text.length + 2) + 7);
  }
  // "PJJ123C" için bilinen Code 128-A denetim sembolü 54'tür: 311123
  assert.equal(code128("PJJ123C").slice(-13, -7).join(""), "311123");
  // Üretilen çubuklar gerçek bir panel etiketiyle karşılaştırıldı; bu, uydurma bir kodun doğrulanmış çıktısıdır.
  const expected = "2114121131233131211232211231222232111231222211321231222212311231221221322331112".split("").map(Number);
  assert.deepEqual(code128("MP10203040"), expected);
  assert.throws(() => code128("ğ"));
  assert.throws(() => code128(""));
  assert.match(barcodeSvg("A1"), /^<svg/);
});

test("etikete betik enjekte edilemez, iptal edilen ürün yazılmaz", () => {
  const evil = "<img src=x onerror=alert(1)>";
  const line = { barcode: evil, stockCode: "", name: evil, quantity: 1, cancelled: false };
  const html = labelHtml({
    format: "sticker", marketplace: "n11", orderNumber: evil, cargoProvider: evil, cargoCode: "CRG1",
    recipient: { name: evil, address: evil, city: evil }, lines: [line, { ...line, name: "İPTALURUN", cancelled: true }],
  });
  assert.ok(!html.includes("<img"));
  assert.ok(!html.includes("İPTALURUN"));
  assert.ok(html.includes("100mm 150mm"));
});

test("tarih biçimleri", () => {
  assert.equal(toIsoDate(1690749870), toIsoDate(1690749870000));
  assert.equal(toIsoDate("2023-07-30T23:44:30"), "2023-07-30T20:44:30.000Z");
  assert.equal(toIsoDate("bozuk"), null);
  assert.equal(toIsoDate(null), null);
});

test("iptal, iade, stok ve fiyat uçları kodda yoktur; anahtar istemciye açılmaz", () => {
  const root = new URL("../lib/marketplaces/", import.meta.url);
  for (const file of readdirSync(root)) {
    const source = readFileSync(new URL(file, root), "utf8");
    assert.doesNotMatch(source, /cancelOrder|status\/cancel|\/claims|price-and-inventory|price-stock|delete-products|["'`](PATCH|DELETE)["'`]/, file);
    if (file !== "clients.ts") assert.doesNotMatch(source, /["'`]PUT["'`]/, file);
    assert.doesNotMatch(source, /NEXT_PUBLIC_|["']use (client|server)["']/, file);
  }
  for (const method of ['"POST"', '"PUT"']) assert.equal(readFileSync(new URL("clients.ts", root), "utf8").split(method).length, 2);
  const server = readFileSync(new URL("server.ts", root), "utf8");
  assert.match(server, /^import "server-only";/);
  for (const [, name, body] of server.matchAll(/^export async function (\w+)[^\n]*\n([\s\S]*?)^}/gm)) {
    assert.match(body.trimStart().split("\n")[0], /await requirePageActor\(/, name);
  }
});

test("sunucu işlemi girdileri günlüğe yazılmaz", () => {
  assert.match(readFileSync(new URL("../next.config.ts", import.meta.url), "utf8"), /logging: \{ serverFunctions: false \}/);
});

test("veritabanı anahtarı ve siparişleri tarayıcıya kapatır", () => {
  const sql = readFileSync(new URL("../supabase/migrations/20261229120000_marketplaces.sql", import.meta.url), "utf8");
  for (const table of ["marketplace_stores", "marketplace_orders"]) assert.match(sql, new RegExp(`${table} ENABLE ROW LEVEL SECURITY`));
  assert.match(sql, /REVOKE ALL ON public\.marketplace_stores, public\.marketplace_orders FROM PUBLIC, anon, authenticated, service_role/);
  for (const grant of sql.match(/^GRANT[\s\S]*?;/gm)) assert.match(grant, /TO service_role;$/);
  assert.doesNotMatch(sql, /CREATE POLICY/);
});

test("mağaza düzenleme yalnızca sunucuya ve Developer'a açıktır, anahtarı geri vermez", () => {
  const sql = readFileSync(new URL("../supabase/migrations/20261230120000_marketplace_store_update.sql", import.meta.url), "utf8");
  assert.match(sql, /p\.role::text = 'Developer'/);
  assert.match(sql, /REVOKE ALL ON FUNCTION[^;]+FROM PUBLIC, anon, authenticated;/);
  for (const grant of sql.match(/^GRANT[\s\S]*?;/gm)) assert.match(grant, /TO service_role;$/);
  assert.match(sql, /RETURNS void/);
  assert.doesNotMatch(sql, /decrypted_secret|DELETE FROM|DROP |ALTER TABLE/);
  const server = readFileSync(new URL("../lib/marketplaces/server.ts", import.meta.url), "utf8");
  const update = server.slice(server.indexOf("export async function updateStore"));
  assert.ok(update.indexOf("actor.isDeveloper") < update.indexOf("verifyCredentials"));
  assert.ok(update.indexOf("verifyCredentials") < update.indexOf('rpc("marketplace_store_update"'));
});

test("kargo kodları okunur firma adına çevrilir", () => {
  for (const code of ["YRTICI", "YRTICIPartner", "YURTİÇİ KARGO", "Yurtiçi Kargo"]) assert.equal(cargoName(code), "Yurtiçi Kargo");
  assert.equal(cargoName("Sürat"), "Sürat Kargo");
  assert.equal(cargoName("Bilinmeyen Firma"), "Bilinmeyen Firma");
});

test("kalan süre dakikasıyla ve doğru aciliyetle hesaplanır", () => {
  const at = minutes => remaining(new Date(now + minutes * 60_000).toISOString(), now);
  assert.deepEqual(at(43 * 60 + 12), { text: "1 gün 19 sa 12 dk", level: "later" });
  assert.deepEqual(at(24 * 60), { text: "1 gün 0 sa 0 dk", level: "day" });
  assert.deepEqual(at(7), { text: "7 dk", level: "soon" });
  assert.deepEqual(at(180).level, "soon");
  assert.deepEqual(at(181).level, "day");
  assert.deepEqual(at(-125), { text: "2 sa 5 dk", level: "late" });
});

test("filtreler ve sıralama", () => {
  const order = (id, change = {}) => ({
    id, storeId: "s1", orderNumber: `NO-${id}`, status: "new", cargoProvider: "Yurtiçi Kargo", customer: "Ayşe Yılmaz", labelPrintedAt: null, total: 1,
    orderedAt: "2026-12-28T22:30:00Z", shipBy: new Date(now + 48 * 3_600_000).toISOString(),
    lines: [{ barcode: "570", stockCode: "S1", name: "LEGO Işık", productName: null, quantity: 1, cancelled: false }], ...change,
  });
  const orders = [
    order("a"), order("b", { shipBy: new Date(now - 60_000).toISOString(), labelPrintedAt: "2026-12-29T00:00:00Z" }),
    order("c", { status: "shipped", shipBy: new Date(now - 60_000).toISOString(), cargoProvider: "MNG Kargo" }),
    order("d", { shipBy: null, orderedAt: "2026-12-20T10:00:00Z", lines: [{ ...order("x").lines[0], quantity: 3 }] }),
  ];
  const ids = filters => filterOrders(orders, { ...EMPTY_FILTERS, ...filters }, now).map(item => item.id).sort().join("");
  assert.equal(ids({}), "abcd");
  assert.equal(ids({ deadline: "late" }), "b"); // Kargolanan sipariş gecikmiş sayılmaz.
  assert.equal(ids({ label: "unprinted" }), "acd");
  assert.equal(ids({ cargo: "MNG Kargo" }), "c");
  assert.equal(ids({ size: "multi" }), "d");
  assert.equal(ids({ from: "2026-12-29" }), "abc"); // 22.30 UTC, Türkiye'de ertesi gündür.
  assert.equal(ids({ search: "ışık" }), "abcd");
  assert.equal(ids({ search: "no-a" }), "a");
  assert.equal(ids({ search: "yılmaz" }), "abcd");
  assert.deepEqual(filterOrders(orders.filter(item => item.status === "new"), EMPTY_FILTERS, now).map(item => item.id), ["b", "a", "d"]);
  assert.equal(tabOf(order("a", { labelPrintedAt: "x" })), "waiting");
  assert.equal(tabOf(order("a", { status: "shipped" })), "shipped");
});

test("Zebra etiketinde barkod çubukları tam yazıcı noktasına oturur", () => {
  for (const code of ["MP10203040", "112000000000001"]) {
    const svg = barcodeSvg(code);
    const width = Number(/width:([\d.]+)mm/.exec(svg)[1]);
    const modules = Number(/viewBox="0 0 (\d+)/.exec(svg)[1]);
    assert.equal(width / modules / 0.125 % 1, 0);
    assert.ok(width / modules >= 0.25 && width <= 92, code);
  }
});

test("Zebra etiketi ortak bölümleri taşır; sığmayan ürün sayısı yazılır", () => {
  const line = { barcode: "8690000000001", stockCode: "S1", name: "Kazak", quantity: 1, cancelled: false };
  const input = {
    format: "sticker", marketplace: "beymen", orderNumber: "BEY-1", cargoProvider: "Yurtiçi Kargo", cargoCode: "MP10203040",
    recipient: { name: "Ayşe Yılmaz", address: "Deneme Sokak 5", city: "Kadıköy / İstanbul" },
    lines: [{ ...line, name: "İPTALURUN", cancelled: true }, line],
    details: { sellerName: "TEST SATICI A.Ş.", products: [{ brand: "YANLIŞ", color: "", size: "" }, { brand: "MARKA", color: "Siyah", size: "M" }] },
  };
  const html = labelHtml(input);
  for (const value of ["BEYMEN.COM", "PARTNER", "Beymen MP: 207742", "MP10203040", "Alıcı Bilgileri", "Deneme Sokak 5", "Kadıköy / İstanbul", "Gönderici ve Sipariş", "TEST SATICI A.Ş.", "BEY-1", "Ürün Listesi", "Kazak", "toplam 1 adet"]) assert.ok(html.includes(value), value);
  assert.ok(!html.includes("İPTALURUN") && !html.includes("8690000000001") && !html.includes("ürün daha"));
  const n11 = labelHtml({ ...input, marketplace: "n11", details: undefined });
  assert.ok(n11.includes("N11 Öder") && n11.includes("Kampanya Kodu") && !n11.includes("Beymen"));
  const a4 = labelHtml({ ...input, format: "a4" });
  assert.ok(a4.includes("MARKA") && !a4.includes("YANLIŞ"));
  const crowded = labelHtml({ ...input, recipient: { ...input.recipient, address: "Uzun Sokak ".repeat(25) }, lines: Array(30).fill(line) });
  const shown = crowded.match(/Kazak/g).length;
  assert.ok(shown >= 1 && shown < 30);
  assert.ok(crowded.includes(`+${30 - shown} ürün daha, toplam 30 adet`));
});

test("A4 etiketi Beymen panelindeki alanları taşır", async () => {
  const raw = samples.beymen.order();
  raw.sellerAddress = { name: "TEST SATICI A.Ş." };
  raw.shipmentAddress = { ...address, neighborhood: "gizli sokak" };
  Object.assign(raw.shipmentLines[0].product, { brand: { name: "MARKA" }, color: "Çok Renkli", size: { name: "Standart" } });
  const live = await fetchLiveOrder("beymen", credentials, { externalId: "guid", orderNumber: "BEY-1" }, async () => page("beymen", [raw]));
  assert.equal(live.recipient.address, "Gizli Sokak 5"); // Mahalle adreste zaten geçiyorsa yinelenmez.
  const html = labelHtml({
    format: "a4", marketplace: "beymen", orderNumber: "BEY-1", cargoProvider: "Yurtiçi Kargo", cargoCode: "CRG1", ...live, lines: live.order.lines,
  });
  for (const value of ["Yurtiçi Kargo", "Beymen MP: 207742", "CRG1", "Ayşe Yılmaz", "Gizli Sokak 5", "Kadıköy / İstanbul", "TEST SATICI A.Ş.", "MARKA", "Çok Renkli", "Standart", "S1"]) assert.ok(html.includes(value), value);
  assert.ok(!JSON.stringify(live.order).includes("SATICI"));
});

// Kargo panelindeki kaydetme işleminin sorgulama tablosuna (cargo_records) ne yazdığını denetler.
// Gerçek sunucu kodu, bellekteki sahte bir veritabanıyla çalışır; Supabase'e bağlanmaz.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const ts = require("typescript");
process.env.NEXT_PUBLIC_SUPABASE_URL = "http://sahte.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sahte";
process.env.SUPABASE_SERVICE_ROLE_KEY = "sahte";

function load(path, modules = {}) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  new Function("exports", "require", outputText)(exports, (name) => {
    if (!(name in modules)) throw new Error(`Testte tanımlı olmayan modül: ${name}`);
    return modules[name];
  });
  return exports;
}

/** Supabase sorgu zincirinin bu işlemde kullanılan kısmı. */
function fakeDatabase(tables, failUpdate = "") {
  const from = (name) => {
    const filters = [];
    let action = "select", values, order, limit, single = false;
    const run = () => {
      const rows = tables[name].filter((row) => filters.every((check) => check(row)));
      if (action === "update") {
        if (failUpdate === name) return { data: null, error: { message: "deneme hatası" } };
        rows.forEach((row) => Object.assign(row, values));
        return { data: null, error: null };
      }
      if (action === "insert") {
        const row = { id: `yeni-${tables[name].length + 1}`, created_at: "2026-12-24T09:00:00Z", ...values };
        tables[name].push(row);
        return { data: row, error: null };
      }
      if (action === "delete") {
        tables[name] = tables[name].filter((row) => !rows.includes(row));
        return { data: null, error: null };
      }
      const found = rows.map((row) => ({ ...row }));
      if (order) found.sort((a, b) => (a[order.key] < b[order.key] ? -1 : 1) * (order.ascending ? 1 : -1));
      const data = limit ? found.slice(0, limit) : found;
      return { data: single ? data[0] ?? null : data, error: null };
    };
    const query = {
      select: () => query,
      insert: (next) => { action = "insert"; values = next; return query; },
      update: (next) => { action = "update"; values = next; return query; },
      delete: () => { action = "delete"; return query; },
      eq: (key, value) => { filters.push((row) => row[key] === value); return query; },
      in: (key, list) => { filters.push((row) => list.includes(row[key])); return query; },
      order: (key, { ascending }) => { order = { key, ascending }; return query; },
      limit: (count) => { limit = count; return query; },
      single: () => { single = true; return query; },
      maybeSingle: () => { single = true; return query; },
      then: (resolve, reject) => Promise.resolve().then(run).then(resolve, reject),
    };
    return query;
  };
  return { from };
}

const FILE = "11111111-1111-4111-8111-111111111111";
const OTHER_FILE = "22222222-2222-4222-8222-222222222222";
const DELIVERY = "8001234567";
const CONTACT = {
  email: "alici@example.com", street: "Göztepe Mah. Örnek Cad. No:12", street_2: "D:4",
  city: "İstanbul", region: "Kadıköy", postal_code: "34730", country: "TR",
};
const shipment = (changes = {}) => ({
  id: "s1", file_id: FILE, delivery_number: DELIVERY, sd_document: "T700123451", customer_name: "Deneme Alıcı",
  mobile_number: "+905551112233", ...CONTACT, is_processed_aras: false, aras_tracking_number: null,
  processed_at: null, created_at: "2026-12-01T08:00:00Z", ...changes,
});
const stored = (changes = {}) => ({
  id: "k1", ...CONTACT, customer_name: "Deneme Alıcı", mobile_number: "+905551112233", delivery_number: DELIVERY,
  sd_document: "T700123451", aras_shipment_number: null, aras_tracking_number: "CPR111111111111", missing_address: false,
  is_returned: false, is_cancelled: false, note: null, item_count: 1, file_name: "Aralık",
  created_at: "2026-12-02T08:00:00Z", oneposta_opened_at: "2026-12-03T08:00:00Z", ...changes,
});

async function save(input, { shipments = [shipment()], records = [], role = "WAREHOUSE", failUpdate } = {}) {
  const tables = {
    erp_raw_shipments: shipments, cargo_records: records, profiles: [{ id: "u1", role }],
    aras_files: [{ id: FILE, filename: "Aralık" }, { id: OTHER_FILE, filename: "Kasım" }],
  };
  const { saveCargoPanelRecord } = load("../app/actions/aras-panel-v2.ts", {
    "next/headers": { cookies: async () => ({ getAll: () => [], set() {} }) },
    "@supabase/ssr": { createServerClient: () => ({ auth: { getUser: async () => ({ data: { user: { id: "u1" } }, error: null }) } }) },
    "@supabase/supabase-js": { createClient: () => fakeDatabase(tables, failUpdate) },
    "@/lib/cargo-contact": load("../lib/cargo-contact.ts"),
  });
  const result = await saveCargoPanelRecord({ deliveryNumber: DELIVERY, fileId: FILE, extraNote: "", ...input });
  return { result, tables };
}

/** Sorgulama sayfasındaki durum filtreleri (eksik-parca/search/page.tsx) ile aynı koşullar. */
const listedUnder = (row) => [
  !row.is_returned && !row.is_cancelled && !row.missing_address && "normal",
  row.missing_address && !row.is_cancelled && "eksik",
  row.is_returned && !row.is_cancelled && "iade",
  row.is_cancelled && "iptal",
].filter(Boolean);

const BASE = {
  ...CONTACT, customer_name: "Deneme Alıcı", mobile_number: "+905551112233", delivery_number: DELIVERY,
  sd_document: "T700123451", aras_shipment_number: null, is_cancelled: false, item_count: 1, file_name: "Aralık",
};
const withoutMeta = ({ id: _id, created_at: _created, ...row }) => row;

test("başarılı gönderi: takip numarası ve alıcının tüm bilgileri tabloya aktarılır", async () => {
  const { result, tables } = await save({ status: "success", trackingNumber: "cpr123456789012" });
  assert.equal(result.success, true, result.error);
  assert.equal(tables.cargo_records.length, 1);
  const [row] = tables.cargo_records;
  assert.deepEqual(withoutMeta(row), {
    ...BASE, aras_tracking_number: "CPR123456789012", missing_address: false, is_returned: false, note: null,
  });
  assert.deepEqual(listedUnder(row), ["normal"]);
  assert.equal(tables.erp_raw_shipments[0].aras_tracking_number, "CPR123456789012");
  assert.equal(tables.erp_raw_shipments[0].is_processed_aras, true);
  assert.ok(tables.erp_raw_shipments[0].processed_at);
});

const REASONS = {
  missing: {
    address: "EKSİK ADRES", neighborhood: "EKSİK MAHALLE", phone: "TELEFON NUMARASI EKSİK",
    phone_invalid: "TELEFON NUMARASI HATALI", building: "APARTMAN / KAPI NUMARASI EKSİK",
    district: "İL / İLÇE UYUŞMAZLIĞI", street: "SOKAK BİLGİSİ EKSİK", postcode: "POSTA KODU HATALI", other: "DİĞER EKSİK BİLGİ",
  },
  returned: {
    undelivered: "TESLİMAT YAPILAMADI", refused: "ALICI KABUL ETMEDİ", cancelled: "GÖNDERİ İPTAL EDİLDİ",
    returned: "İADE EDİLDİ", other: "DİĞER İADE SEBEBİ",
  },
};
for (const [status, reasons] of Object.entries(REASONS)) {
  test(`${status === "missing" ? "eksik bilgi" : "iade"}: her gerekçe doğru not ve durumla aktarılır`, async () => {
    for (const [reason, label] of Object.entries(reasons)) {
      const { result, tables } = await save({ status, reason, extraNote: "alıcı aranacak" });
      assert.equal(result.success, true, result.error);
      const [row] = tables.cargo_records;
      assert.deepEqual(withoutMeta(row), {
        ...BASE, aras_tracking_number: null, missing_address: status === "missing", is_returned: status === "returned",
        note: `${label} — alıcı aranacak`,
      });
      assert.deepEqual(listedUnder(row), [status === "missing" ? "eksik" : "iade"]);
      assert.equal(tables.erp_raw_shipments[0].aras_tracking_number, null);
      assert.equal(tables.erp_raw_shipments[0].is_processed_aras, true);
    }
  });
}

test("ikinci kayıt yeni satır açmaz, var olanı günceller ve dolu bilgiyi silmez", async () => {
  const { result, tables } = await save(
    { status: "missing", reason: "phone" },
    { shipments: [shipment({ email: null, street_2: "" })], records: [stored()] },
  );
  assert.equal(result.success, true, result.error);
  assert.equal(result.updated, true);
  assert.equal(tables.cargo_records.length, 1);
  const [row] = tables.cargo_records;
  assert.equal(row.id, "k1");
  assert.equal(row.email, CONTACT.email);
  assert.equal(row.street_2, CONTACT.street_2);
  assert.equal(row.oneposta_opened_at, "2026-12-03T08:00:00Z");
  assert.deepEqual(listedUnder(row), ["eksik"]);
});

test("yalnızca seçilen profil ve gönderi etkilenir", async () => {
  const others = [
    shipment({ id: "s2", sd_document: "T700123452" }),
    shipment({ id: "s3", file_id: OTHER_FILE }),
    shipment({ id: "s4", delivery_number: "8009999999" }),
  ];
  const stranger = stored({ id: "k2", customer_name: "Başka Alıcı" });
  const { result, tables } = await save(
    { status: "success", trackingNumber: "CPR123456789012" },
    { shipments: [shipment(), ...others], records: [structuredClone(stranger)] },
  );
  assert.equal(result.itemCount, 2);
  assert.deepEqual(tables.erp_raw_shipments.map((row) => row.is_processed_aras), [true, true, false, false]);
  assert.deepEqual(tables.cargo_records[0], stranger);
  assert.equal(tables.cargo_records.length, 2);
});

test("hatalı barkod, eksik açıklama veya yetkisiz rol hiçbir şey yazmaz", async () => {
  const cases = [
    [{ status: "success", trackingNumber: "12345" }],
    [{ status: "success", trackingNumber: "TELEFONEKSIK" }],
    [{ status: "missing", reason: "other", extraNote: "x" }],
    [{ status: "returned", reason: "address" }],
    [{ status: "success", trackingNumber: "CPR123456789012" }, { role: "STOREMNG" }],
  ];
  for (const [input, options] of cases) {
    const { result, tables } = await save(input, options);
    assert.equal(result.success, false);
    assert.equal(tables.cargo_records.length, 0);
    assert.equal(tables.erp_raw_shipments[0].is_processed_aras, false);
  }
});

test("ERP güncellemesi başarısız olursa kayıt eski haline döner", async () => {
  const created = await save({ status: "success", trackingNumber: "CPR123456789012" }, { failUpdate: "erp_raw_shipments" });
  assert.equal(created.result.success, false);
  assert.equal(created.tables.cargo_records.length, 0);

  const previous = stored();
  const updated = await save(
    { status: "returned", reason: "refused" },
    { records: [structuredClone(previous)], failUpdate: "erp_raw_shipments" },
  );
  assert.equal(updated.result.success, false);
  assert.deepEqual(updated.tables.cargo_records, [previous]);
});

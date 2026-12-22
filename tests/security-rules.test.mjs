import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { assertQuantity, assertUuid, canManageRole, isGlobalRole, isManagerTitle, safeSearch } from "../lib/auth/rules.ts";

const root = new URL("../app/actions/", import.meta.url);

test("sunucu işlemi dosyalarındaki her export kimlik doğrular", () => {
  // Doğrulama ya doğrudan ya da aynı dosyadaki bir yardımcı üzerinden yapılır.
  const guard = /\b(requireActor|requirePageActor|requireTerminalSession|readTerminalSession|getHRActor|getLeaveActor|loadAttendanceBoard|getInventorySnapshotServer|getInventoryProductDetailServer)\(|auth\.getUser\(|auth\.getClaims\(/;
  // Yalnızca çerezi siler / RLS'li oturumla ortak kataloğu okur.
  const exempt = new Set(["endTerminalSession", "getCatalogByClass"]);
  const missing = [];
  for (const file of readdirSync(root).filter(name => name.endsWith(".ts"))) {
    const source = readFileSync(new URL(file, root), "utf8");
    if (!/^(\/\/[^\n]*\n|\s)*["']use server["']/.test(source)) continue;
    const parts = source.split(/^(?=(?:export )?(?:async )?function )/m).slice(1).map(body => ({
      name: body.match(/function (\w+)/)[1], exported: body.startsWith("export"), body,
    }));
    const safe = new Set(parts.filter(part => guard.test(part.body)).map(part => part.name));
    for (let changed = true; changed;) {
      changed = false;
      for (const part of parts) {
        if (!safe.has(part.name) && [...safe].some(name => new RegExp(`\\b${name}\\(`).test(part.body))) {
          safe.add(part.name);
          changed = true;
        }
      }
    }
    for (const part of parts) if (part.exported && !safe.has(part.name) && !exempt.has(part.name)) missing.push(`${file}: ${part.name}`);
  }
  assert.deepEqual(missing, []);
});

test("yönetici kendi atayamayacağı roldeki hesabı yönetemez", () => {
  assert.equal(canManageRole("HR", "StoreMng"), false);
  assert.equal(canManageRole("HR", "ADMNWH"), false);
  assert.equal(canManageRole("ADMNWH", "ADMNWH"), false);
  assert.equal(canManageRole("Admin", "Admin"), false);
  assert.equal(canManageRole("Admin", "Developer"), false);
  assert.equal(canManageRole("Bilinmeyen", "Limited"), false);
  assert.equal(canManageRole("StoreMng", "Store"), true);
  assert.equal(canManageRole("Developer", "Admin"), true);
});

test("miktar yalnızca pozitif tam sayıdır", () => {
  for (const bad of [-5, 0, 1.5, NaN, Infinity, "5", null, 100_001]) assert.throws(() => assertQuantity(bad));
  assert.equal(assertQuantity(12), 12);
});

test("kimlik, arama ve unvan kuralları", () => {
  assert.throws(() => assertUuid("1 or 1=1"));
  assert.equal(safeSearch("a%,id.neq.0)"), "a id.neq.0");
  assert.equal(isGlobalRole(null), false);
  assert.equal(isManagerTitle("Mağaza MÜDÜRÜ"), true);
  assert.equal(isManagerTitle("Depo Personeli"), false);
});

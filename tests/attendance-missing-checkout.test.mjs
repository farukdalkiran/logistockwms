import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../app/actions/attendance.ts", import.meta.url), "utf8")
  .replace("import { createClient } from '@/lib/supabase/server';", "")
  .replace("export async function processAttendanceScan", "async function processAttendanceScan");
const script = stripTypeScriptTypes(source) + "\nprocessAttendanceScan;";
const fixed = "2026-11-16T05:00:00.000Z";
class FixedDate extends Date {
  constructor(...args) { super(...(args.length ? args : [fixed])); }
}
const old = () => ({ id: "old", employee_id: "58204", status: "PRESENT",
  check_in_time: "2026-11-13T05:00:00.000Z",
  rounded_check_in: "2026-11-13T05:00:00.000Z", check_out_time: null });
const today = () => ({ id: "today", employee_id: "58204", status: "ON_TIME",
  check_in_time: "2026-11-16T04:00:00.000Z",
  rounded_check_in: "2026-11-16T04:00:00.000Z", check_out_time: null });

function setup(rows) {
  const writes = [];
  const employee = { id: "58204", full_name: "Test Personel", branch_id: "branch", is_active: true };
  const db = { from(table) {
    let filters = [], operation = "select", payload, max = Infinity, descending = false;
    const query = {
      select() { return query; },
      eq(key, val) { filters.push(r => r[key] === val); return query; },
      is(key, val) { return query.eq(key, val); },
      gte(key, val) { filters.push(r => Date.parse(r[key]) >= Date.parse(val)); return query; },
      lt(key, val) { filters.push(r => Date.parse(r[key]) < Date.parse(val)); return query; },
      not(key, op, val) { assert.equal(op, "like"); assert.equal(val, "LEAVE_%"); filters.push(r => !r[key]?.startsWith("LEAVE_")); return query; },
      order() { descending = true; return query; },
      limit(n) { max = n; return query; },
      insert(value) { operation = "insert"; payload = value; return query; },
      update(value) { operation = "update"; payload = value; return query; },
      single() { return Promise.resolve({ data: employee, error: null }); },
      maybeSingle() { return Promise.resolve({ data: matches()[0] ?? null, error: null }); },
      then(resolve, reject) { return Promise.resolve(execute()).then(resolve, reject); },
    };
    function matches() {
      const found = (table === "employees" ? [employee] : rows).filter(r => filters.every(f => f(r)));
      if (descending) found.sort((a,b) => Date.parse(b.check_in_time) - Date.parse(a.check_in_time));
      return found.slice(0,max);
    }
    function execute() {
      if (operation === "insert") { writes.push({ operation, payload }); rows.push({ ...payload, id: "new", check_out_time: null }); }
      if (operation === "update") { for (const r of matches()) { writes.push({ operation, id: r.id, payload }); Object.assign(r,payload); } }
      return { error: null, data: null };
    }
    return query;
  }};
  const scan = runInNewContext(script, { createClient: async () => db, Date: FixedDate });
  return { scan, writes };
}

test("new day check-in leaves an earlier missing exit untouched", async () => {
  const rows = [old()];
  const { scan, writes } = setup(rows);
  assert.equal((await scan("58204", "IN", "branch")).success, true);
  assert.equal(rows[0].check_out_time, null);
  assert.equal(rows[0].status, "PRESENT");
  assert.equal(writes.length, 1);
  assert.equal(writes[0].operation, "insert");
});

test("same-day duplicate check-in is rejected without writes", async () => {
  const { scan, writes } = setup([old(), today()]);
  assert.equal((await scan("58204", "IN", "branch")).success, false);
  assert.equal(writes.length, 0);
});

test("same-day checkout updates only today's open attendance", async () => {
  const rows = [old(), today()];
  const { scan, writes } = setup(rows);
  assert.equal((await scan("58204", "OUT", "branch")).success, true);
  assert.equal(rows[0].check_out_time, null);
  assert.equal(rows[1].check_out_time, fixed);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].id, "today");
});

test("checkout with only an older open record never changes it", async () => {
  const rows = [old()];
  const { scan, writes } = setup(rows);
  assert.equal((await scan("58204", "OUT", "branch")).success, false);
  assert.equal(rows[0].check_out_time, null);
  assert.equal(writes.length, 0);
});

test("approved leave does not prevent a real check-in", async () => {
  const rows = [old(), { ...today(), status: "LEAVE_YILLIK_IZIN" }];
  const { scan, writes } = setup(rows);
  assert.equal((await scan("58204", "IN", "branch")).success, true);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].operation, "insert");
});

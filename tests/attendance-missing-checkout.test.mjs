import test from "node:test";
import assert from "node:assert/strict";
import { runAttendanceScan } from "../lib/attendance/scan-core.ts";

const fixed = new Date("2026-11-16T05:00:00.000Z"); // 08:00 İstanbul
const old = () => ({ id: "old", employee_id: "58204", status: "PRESENT",
  check_in_time: "2026-11-13T05:00:00.000Z",
  rounded_check_in: "2026-11-13T05:00:00.000Z", check_out_time: null });
const today = () => ({ id: "today", employee_id: "58204", status: "ON_TIME",
  check_in_time: "2026-11-16T04:00:00.000Z",
  rounded_check_in: "2026-11-16T04:00:00.000Z", check_out_time: null });

function setup(rows, employee = { id: "58204", full_name: "Test Personel", branch_id: "branch", is_active: true }) {
  const writes = [];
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
      maybeSingle() { return Promise.resolve({ data: matches()[0] ?? null, error: null }); },
      then(resolve, reject) { return Promise.resolve(execute()).then(resolve, reject); },
    };
    function matches() {
      const source = table === "employees" ? (employee ? [employee] : []) : rows;
      const found = source.filter(r => filters.every(f => f(r)));
      if (descending) found.sort((a, b) => Date.parse(b.check_in_time) - Date.parse(a.check_in_time));
      return found.slice(0, max);
    }
    function execute() {
      if (operation === "insert") { writes.push({ operation, payload }); rows.push({ ...payload, id: "new", check_out_time: null }); }
      if (operation === "update") { for (const r of matches()) { writes.push({ operation, id: r.id, payload }); Object.assign(r, payload); } }
      return { error: null, data: null };
    }
    return query;
  }};
  const scan = (employeeId, action, scopeBranchId = "branch", now = fixed) =>
    runAttendanceScan({ db, employeeId, action, scopeBranchId, now });
  return { scan, writes };
}

test("new day check-in leaves an earlier missing exit untouched", async () => {
  const rows = [old()];
  const { scan, writes } = setup(rows);
  assert.equal((await scan("58204", "IN")).success, true);
  assert.equal(rows[0].check_out_time, null);
  assert.equal(rows[0].status, "PRESENT");
  assert.equal(writes.length, 1);
  assert.equal(writes[0].operation, "insert");
});

test("same-day duplicate check-in is rejected without writes", async () => {
  const { scan, writes } = setup([old(), today()]);
  const result = await scan("58204", "IN");
  assert.equal(result.success, false);
  assert.equal(result.code, "ALREADY_CHECKED_IN");
  assert.equal(writes.length, 0);
});

test("same-day checkout updates only today's open attendance", async () => {
  const rows = [old(), today()];
  const { scan, writes } = setup(rows);
  const result = await scan("58204", "OUT");
  assert.equal(result.success, true);
  assert.equal(rows[0].check_out_time, null);
  assert.equal(rows[1].check_out_time, fixed.toISOString());
  assert.equal(writes.length, 1);
  assert.equal(writes[0].id, "today");
});

test("checkout with only an older open record never changes it", async () => {
  const rows = [old()];
  const { scan, writes } = setup(rows);
  const result = await scan("58204", "OUT");
  assert.equal(result.success, false);
  assert.equal(result.code, "NO_OPEN_SHIFT");
  assert.equal(rows[0].check_out_time, null);
  assert.equal(writes.length, 0);
});

test("approved leave does not prevent a real check-in", async () => {
  const rows = [old(), { ...today(), status: "LEAVE_YILLIK_IZIN" }];
  const { scan, writes } = setup(rows);
  assert.equal((await scan("58204", "IN")).success, true);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].operation, "insert");
});

test("check-in stores actual and quarter-rounded times", async () => {
  const rows = [];
  const { scan, writes } = setup(rows);
  await scan("58204", "IN", "branch", new Date("2026-11-16T05:01:40.000Z"));
  assert.equal(writes[0].payload.check_in_time, "2026-11-16T05:01:40.000Z");
  assert.equal(writes[0].payload.rounded_check_in, "2026-11-16T05:15:00.000Z");
  assert.equal(writes[0].payload.branch_id, "branch");
});

test("checkout deducts the lunch break only for 5h+ shifts", async () => {
  const long = [{ ...today(), rounded_check_in: "2026-11-16T05:00:00.000Z" }];
  const a = setup(long);
  const longResult = await a.scan("58204", "OUT", "branch", new Date("2026-11-16T14:00:00.000Z"));
  assert.equal(longResult.breakHours, 1);
  assert.equal(longResult.netHours, 8);
  assert.equal(a.writes[0].payload.working_hours, 8);

  const short = [{ ...today(), rounded_check_in: "2026-11-16T05:00:00.000Z" }];
  const b = setup(short);
  const shortResult = await b.scan("58204", "OUT", "branch", new Date("2026-11-16T09:00:00.000Z"));
  assert.equal(shortResult.breakHours, 0);
  assert.equal(shortResult.netHours, 4);
});

test("branch-scoped terminal rejects another branch's employee", async () => {
  const { scan, writes } = setup([], { id: "58204", full_name: "Test", branch_id: "other", is_active: true });
  const result = await scan("58204", "IN", "branch");
  assert.equal(result.code, "BRANCH_MISMATCH");
  assert.equal(writes.length, 0);
});

test("global scope records the employee's own branch", async () => {
  const { scan, writes } = setup([], { id: "58204", full_name: "Test", branch_id: "other", is_active: true });
  assert.equal((await scan("58204", "IN", null)).success, true);
  assert.equal(writes[0].payload.branch_id, "other");
});

test("unknown or malformed ids never touch the database", async () => {
  const { scan, writes } = setup([], null);
  assert.equal((await scan("1234", "IN")).code, "INVALID_ID");
  assert.equal((await scan("99999", "IN")).code, "UNKNOWN_EMPLOYEE");
  assert.equal(writes.length, 0);
});

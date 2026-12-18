import test from "node:test";
import assert from "node:assert/strict";
import {
  attendanceWindows,
  classifyCheckIn,
  computeShiftHours,
  roundUpToQuarterHour,
} from "../lib/attendance/shift-rules.ts";
import { boardStats, buildBoardRows, deviceOf, monthlySummary } from "../lib/attendance/board.ts";

test("Istanbul day and month windows", () => {
  const w = attendanceWindows(new Date("2026-11-30T21:30:00Z")); // 1 Aralık 00:30 İstanbul
  assert.equal(w.dayKey, "2026-12-01");
  assert.equal(w.todayStart, "2026-11-30T21:00:00.000Z");
  assert.equal(w.tomorrowStart, "2026-12-01T21:00:00.000Z");
  assert.equal(w.monthStart, "2026-11-30T21:00:00.000Z");
  assert.equal(w.nextMonthStart, "2026-12-31T21:00:00.000Z");
  const dec = attendanceWindows(new Date("2026-12-31T12:00:00Z"));
  assert.equal(dec.nextMonthStart, "2026-12-31T21:00:00.000Z");
});

test("quarter-hour rounding ignores seconds and rounds minutes up", () => {
  assert.equal(roundUpToQuarterHour(new Date("2026-11-16T05:00:45Z")).toISOString(), "2026-11-16T05:00:00.000Z");
  assert.equal(roundUpToQuarterHour(new Date("2026-11-16T05:01:00Z")).toISOString(), "2026-11-16T05:15:00.000Z");
  assert.equal(roundUpToQuarterHour(new Date("2026-11-16T05:15:00Z")).toISOString(), "2026-11-16T05:15:00.000Z");
  assert.equal(roundUpToQuarterHour(new Date("2026-11-16T05:46:00Z")).toISOString(), "2026-11-16T06:00:00.000Z");
});

test("break rule: exactly 5h loses the lunch hour", () => {
  const at = h => new Date(Date.UTC(2026, 10, 16, h));
  assert.deepEqual(computeShiftHours(at(5), at(10)), { grossHours: 5, breakHours: 1, netHours: 4 });
  assert.deepEqual(computeShiftHours(at(5), at(9)), { grossHours: 4, breakHours: 0, netHours: 4 });
  assert.equal(computeShiftHours(at(9), at(5)).netHours, 0);
});

test("punctuality follows 08:10 / 08:15 thresholds and personal shifts", () => {
  assert.equal(classifyCheckIn("11111", "2026-12-14T05:10:00Z"), "on_time");
  assert.equal(classifyCheckIn("11111", "2026-12-14T05:11:00Z"), "tolerance");
  assert.equal(classifyCheckIn("11111", "2026-12-14T05:15:00Z"), "tolerance");
  assert.equal(classifyCheckIn("11111", "2026-12-14T05:16:00Z"), "late");
  assert.equal(classifyCheckIn("46959", "2026-12-14T05:30:00Z"), "on_time"); // 09:00 vardiyası
  assert.equal(classifyCheckIn("38310", "2026-12-14T04:16:00Z"), "late"); // 07:00 vardiyası
  assert.equal(classifyCheckIn("11111", null), null);
});

test("monthly summary counts late entries but never leave rows", () => {
  const rows = [
    { employee_id: "1", check_in_time: "2026-12-14T05:20:00Z", check_out_time: "2026-12-14T14:00:00Z", working_hours: 8, status: "ON_TIME" },
    { employee_id: "1", check_in_time: "2026-12-15T05:20:00Z", check_out_time: "2026-12-15T14:00:00Z", working_hours: 8, status: "LEAVE_YILLIK_IZIN" },
    { employee_id: "1", check_in_time: "2026-12-16T05:00:00Z", check_out_time: "2026-12-16T14:00:00Z", working_hours: 8, status: "ON_TIME" },
  ];
  const summary = monthlySummary(rows, []);
  assert.equal(summary.lates["1"], 1);
  assert.equal(summary.hours["1"], 24);
});

test("device label prefers the latest punch and maps mobile to Anatolium", () => {
  const base = { id: "a", employee_id: "1", check_in_time: "x", check_out_time: null, break_hours: null, working_hours: null, status: "ON_TIME" };
  assert.deepEqual(deviceOf({ ...base, check_in_device_code: "AX" }), { label: "Maltepe", kind: "desktop", lastPunch: "IN" });
  assert.deepEqual(deviceOf({ ...base, check_out_time: "y", check_in_device_code: "AX", check_out_device: [{ device_type: "mobile" }] }), { label: "Anatolium", kind: "mobile", lastPunch: "OUT" });
  assert.equal(deviceOf(base), null);
});

test("board rows: workers first, leaves last, stats aggregated", () => {
  const employees = { full_name: "Ada", position_title: "Depo Şefi", employment_date: null, is_active: true };
  const daily = [
    { id: "l", employee_id: "3", check_in_time: "2026-12-14T05:00:00Z", check_out_time: "2026-12-14T14:00:00Z", break_hours: 0, working_hours: 8, status: "LEAVE_SAGLIK_RAPORU", employees },
    { id: "b", employee_id: "2", check_in_time: "2026-12-14T05:30:00Z", check_out_time: null, break_hours: null, working_hours: null, status: "ON_TIME", employees: [employees] },
    { id: "a", employee_id: "1", check_in_time: "2026-12-14T05:00:00Z", check_out_time: "2026-12-14T14:00:00Z", break_hours: "1", working_hours: "8", status: "ON_TIME", employees },
  ];
  const rows = buildBoardRows(daily, { hours: { "1": 40 }, lates: { "2": 3 } }, { "2": { missingDays: ["2026-12-01"], missingExits: [] } });
  assert.deepEqual(rows.map(r => r.id), ["b", "a", "l"]);
  assert.equal(rows[0].state, "inside");
  assert.equal(rows[0].punctuality, "late");
  assert.equal(rows[0].roleType, "MANAGER");
  assert.equal(rows[1].workingHours, 8);
  assert.equal(rows[1].monthlyHours, 40);
  assert.equal(rows[2].leaveLabel, "SAĞLIK RAPORU");
  assert.equal(rows[2].leaveTone, "medical");
  assert.equal(rows[2].punctuality, null);
  assert.deepEqual(boardStats(rows), { total: 3, inside: 1, completed: 1, leaves: 1, lateToday: 1, gapPeople: 1 });
});

import test from "node:test";
import assert from "node:assert/strict";
import { getEmployeeFunTitle, getIstanbulToday, getUpcomingEmployeeEvents, isLateAttendanceEntry } from "../lib/hr/upcoming-events.ts";

function person(id, birthday = null, birthday_month_day = null, employment_date = null) {
  return { id, full_name: `Personel ${id}`, birthday, birthday_month_day, employment_date };
}

test("Istanbul date accounts for UTC+3 midnight", () => {
  assert.equal(getIstanbulToday(new Date("2026-10-29T22:00:00Z")), "2026-10-30");
});

test("birthday reminders sort by next calendar occurrence", () => {
  const events = getUpcomingEmployeeEvents([
    person("10001", "1998-11-17"),
    person("10002", "1993-11-21"),
    person("10003", "1994-11-26"),
  ], "2026-10-30");
  assert.deepEqual(events.map(e => e.daysUntil), [18, 22, 27]);
  assert.ok(events.every(e => e.kind === "birthday"));
});

test("unknown birth year remains absent and still gets annual reminders", () => {
  const [event] = getUpcomingEmployeeEvents([person("10001", null, "01-01")], "2026-12-31");
  assert.equal(event.daysUntil, 1);
  assert.equal(event.kind, "birthday");
  assert.equal("years" in event, false);
});

test("work anniversary shows completed years, not employee age", () => {
  const [event] = getUpcomingEmployeeEvents([person("10001", null, null, "2020-11-02")], "2026-10-30");
  assert.equal(event.years, 6);
  assert.equal(event.daysUntil, 3);
  assert.equal(event.kind, "anniversary");
});

test("future hires are not shown as work anniversaries", () => {
  assert.deepEqual(getUpcomingEmployeeEvents([person("10001", null, null, "2026-11-03")], "2026-10-30"), []);
});

test("year crossover, today labels and invalid month days", () => {
  const list = getUpcomingEmployeeEvents([
    person("10001", "2000-01-01"),
    person("10002", null, "02-31"),
    person("10003", "2000-12-30"),
  ], "2026-12-30");
  assert.deepEqual(list.map(e => e.daysUntil), [0, 2]);
});

test("90-day lookahead prevents distant events from filling the panel", () => {
  assert.equal(getUpcomingEmployeeEvents([person("10001", "1990-08-03")], "2026-10-30", 90).length, 0);
});

test("leap-day dates are only shown on real calendar dates", () => {
  const e = getUpcomingEmployeeEvents([person("10001", "2000-02-29")], "2027-12-31", 120);
  assert.equal(e.length, 1);
  assert.equal(e[0].date, "2028-02-29");
});


test("recent cargo leader earns the Kargo Üstadı title", () => {
  const title = getEmployeeFunTitle("Kıdemli Depo Personeli", {
    cargoSessions: 20, cargoPackages: 1276, attendanceEntries: 45, lateEntries: 0,
  }, true);
  assert.equal(title.title, "Kargo Üstadı");
  assert.match(title.detail, /1\.276 paket/);
});

test("frequent late entries earn the Mr. Geç Giriş title", () => {
  const title = getEmployeeFunTitle("Depo Personeli", {
    cargoSessions: 2, cargoPackages: 60, attendanceEntries: 20, lateEntries: 7,
  });
  assert.equal(title.title, "Mr. Geç Giriş");
  assert.match(title.detail, /7 geç giriş/);
});

test("insufficient activity uses a playful role-based title", () => {
  const title = getEmployeeFunTitle("Kıdemli Depo Personeli", undefined);
  assert.equal(title.title, "Depo Ustası");
  assert.equal(title.detail, "Kıdemli Depo Personeli");
});

test("a strong on-time record earns the Dakiklik Efsanesi title", () => {
  const title = getEmployeeFunTitle("Müşteri Hizmetleri", {
    cargoSessions: 0, cargoPackages: 0, attendanceEntries: 35, lateEntries: 0,
  });
  assert.equal(title.title, "Dakiklik Efsanesi");
});


test("Faruk receives the Boss title and Emre Yorulmaz receives the LEGO intelligence title", () => {
  assert.equal(getEmployeeFunTitle("Developer", undefined, false, "39760").title, "Boss");
  const title = getEmployeeFunTitle("Depo Personeli", undefined, false, "10294");
  assert.equal(title.title, "LEGO İstihbarat Teşkilatı");
  assert.match(title.detail, /ajanlık faaliyetleri/);
});

test("selected team members keep their official title without an extra playful title", () => {
  for (const employeeId of ["46429", "90324", "10372"]) {
    assert.equal(getEmployeeFunTitle("Görev Ünvanı", undefined, false, employeeId), null);
  }
});

test("inventory leader and counting activity receive operation-based titles", () => {
  const inventoryTitle = getEmployeeFunTitle("Depo Personeli", {
    cargoSessions: 0, cargoPackages: 0, attendanceEntries: 0, lateEntries: 0,
    putawayEvents: 310, pickingEvents: 4,
  }, false, "65761", true);
  assert.equal(inventoryTitle.title, "Raflama Üstadı");
  assert.match(inventoryTitle.detail, /310 raflama/);

  const countTitle = getEmployeeFunTitle("Depo Personeli", {
    cargoSessions: 12, cargoPackages: 944, attendanceEntries: 52, lateEntries: 16,
    countExports: 4, manualScanCompleted: 6,
  });
  assert.equal(countTitle.title, "Sayım Operatörü");
  assert.match(countTitle.detail, /4 sayım Excel çıktısı/);
});

test("late-entry title uses known individual shift start times", () => {
  // 09:00 başlangıçlı Emre Eroğlu: 09:15 tolerans süresi.
  assert.equal(isLateAttendanceEntry("46959", "2026-12-14T06:15:00Z"), false);
  assert.equal(isLateAttendanceEntry("46959", "2026-12-14T06:16:00Z"), true);
  // Oğuz Yılmaz için Çarşamba/Perşembe 09:00; diğer günler 08:00.
  assert.equal(isLateAttendanceEntry("10300", "2026-12-16T06:10:00Z"), false);
  assert.equal(isLateAttendanceEntry("10300", "2026-12-16T06:16:00Z"), true);
  assert.equal(isLateAttendanceEntry("10300", "2026-12-14T05:16:00Z"), true);
  // Ayşe Yiğitoğlu 07:00 başlar.
  assert.equal(isLateAttendanceEntry("38310", "2026-12-14T04:15:00Z"), false);
  assert.equal(isLateAttendanceEntry("38310", "2026-12-14T04:16:00Z"), true);
});

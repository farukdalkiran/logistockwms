/**
 * Mesai panosu görünüm modeli. Ham Supabase satırlarını istemcinin doğrudan
 * çizebileceği düz, tipli satırlara dönüştürür. Saf modül; testlerde
 * doğrudan çalıştırılır.
 */
import { monthlyCreditedHours, type PublicHoliday } from "./day-coverage.ts";
import { gapCount, type GapResult } from "./monthly-gaps.ts";
import { classifyCheckIn, isLeaveStatus, isLateCheckIn, scheduledStartLabel, type Punctuality } from "./shift-rules.ts";

type Relation<T> = T | T[] | null | undefined;

export type RawDailyAttendance = {
  id: string;
  employee_id: string;
  check_in_time: string | null;
  check_out_time: string | null;
  check_in_device_code?: string | null;
  check_out_device_code?: string | null;
  check_in_device?: Relation<{ device_type: string | null }>;
  check_out_device?: Relation<{ device_type: string | null }>;
  check_in_scan_branch?: Relation<{ name: string | null }>;
  check_out_scan_branch?: Relation<{ name: string | null }>;
  break_hours: number | string | null;
  working_hours: number | string | null;
  status: string | null;
  employees?: Relation<{
    full_name: string | null;
    position_title: string | null;
    employment_date: string | null;
    is_active: boolean | null;
  }>;
};

export type RawMonthlyAttendance = {
  employee_id: string;
  working_hours: number | string | null;
  check_in_time: string | null;
  check_out_time: string | null;
  status: string | null;
};

export type RoleType = "DEVELOPER" | "MANAGER" | "PERSONNEL";
export type DeviceKind = "mobile" | "tablet" | "desktop";
export type BoardRowState = "inside" | "completed" | "leave";

export type BoardRow = {
  id: string;
  employeeId: string;
  name: string;
  positionTitle: string;
  roleType: RoleType;
  state: BoardRowState;
  leaveLabel: string | null;
  leaveTone: "holiday" | "medical" | "leave" | null;
  checkIn: string | null;
  checkOut: string | null;
  breakHours: number | null;
  workingHours: number | null;
  punctuality: Punctuality | null;
  shiftStart: string;
  device: { label: string; kind: DeviceKind; lastPunch: "IN" | "OUT" } | null;
  monthlyHours: number;
  monthlyLates: number;
  gaps: GapResult | null;
  employmentDate: string | null;
  isActive: boolean;
};

export type BoardStats = { total: number; inside: number; completed: number; leaves: number; lateToday: number; gapPeople: number };

export type BoardSnapshot = {
  ok: boolean;
  error: string | null;
  generatedAt: string;
  dayKey: string;
  rows: BoardRow[];
  stats: BoardStats;
  holidayToday: Pick<PublicHoliday, "title" | "start_time" | "end_time" | "credited_hours"> | null;
};

export const EMPTY_STATS: BoardStats = { total: 0, inside: 0, completed: 0, leaves: 0, lateToday: 0, gapPeople: 0 };

const one = <T,>(value: Relation<T>): T | null => (Array.isArray(value) ? value[0] ?? null : value ?? null);

const toNumber = (value: number | string | null | undefined) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

export function workstationName(code?: string | null) {
  if (code === "AX") return "Maltepe";
  if (code === "BN") return "Anatolium";
  return null;
}

export function roleTypeOf(title?: string | null): RoleType {
  if (!title) return "PERSONNEL";
  const lower = title.toLocaleLowerCase("tr-TR");
  if (lower.includes("developer") || lower.includes("geliştirici")) return "DEVELOPER";
  if (["yönetici", "müdür", "şef", "admin", "lider", "uzman"].some(role => lower.includes(role))) return "MANAGER";
  return "PERSONNEL";
}

export function leaveLabelOf(status: string | null) {
  if (!status) return "İZİN";
  const value = status.replace(/^LEAVE_/, "").replace(/_/g, " ").toLocaleUpperCase("tr-TR");
  if (value === "SAGLIK RAPORU") return "SAĞLIK RAPORU";
  if (value === "RESMI TATIL") return "RESMÎ TATİL";
  return value;
}

/** Son okutmanın (çıkış varsa çıkış) cihaz/konum etiketi. */
export function deviceOf(row: RawDailyAttendance): BoardRow["device"] {
  const isOut = !!row.check_out_time;
  const branch = isOut
    ? one(row.check_out_scan_branch)?.name || one(row.check_in_scan_branch)?.name
    : one(row.check_in_scan_branch)?.name;
  const code = isOut ? row.check_out_device_code || row.check_in_device_code : row.check_in_device_code;
  const type = isOut
    ? one(row.check_out_device)?.device_type || one(row.check_in_device)?.device_type
    : one(row.check_in_device)?.device_type;
  // Mobil cihaz kayıtları Anatolium deposu kapsamında gösterilir.
  const label = type === "mobile" ? "Anatolium" : type === "tablet" ? "Tablet" : workstationName(code) || branch || (code ? `PC ${code}` : null);
  if (!label) return null;
  const kind: DeviceKind = type === "mobile" ? "mobile" : type === "tablet" ? "tablet" : "desktop";
  return { label, kind, lastPunch: isOut ? "OUT" : "IN" };
}

/** Aylık kredilendirilmiş saat ve geç giriş sayıları (izin satırları geç sayılmaz). */
export function monthlySummary(monthly: RawMonthlyAttendance[], holidays: PublicHoliday[]) {
  const byEmployee = new Map<string, RawMonthlyAttendance[]>();
  const lates: Record<string, number> = {};
  for (const row of monthly) {
    if (!row.employee_id) continue;
    if (!byEmployee.has(row.employee_id)) byEmployee.set(row.employee_id, []);
    byEmployee.get(row.employee_id)!.push(row);
    lates[row.employee_id] ??= 0;
    if (row.check_in_time && !isLeaveStatus(row.status) && isLateCheckIn(row.employee_id, row.check_in_time)) {
      lates[row.employee_id] += 1;
    }
  }
  const hours: Record<string, number> = {};
  for (const [id, entries] of byEmployee) hours[id] = Math.round(monthlyCreditedHours(holidays, entries) * 100) / 100;
  return { hours, lates };
}

export function buildBoardRows(
  daily: RawDailyAttendance[],
  monthly: { hours: Record<string, number>; lates: Record<string, number> },
  gaps: Record<string, GapResult>,
): BoardRow[] {
  const rows = daily.map((row): BoardRow => {
    const employee = one(row.employees);
    const leave = isLeaveStatus(row.status);
    const leaveLabel = leave ? leaveLabelOf(row.status) : null;
    return {
      id: row.id,
      employeeId: row.employee_id,
      name: employee?.full_name || "Bilinmeyen personel",
      positionTitle: employee?.position_title || "Personel",
      roleType: roleTypeOf(employee?.position_title),
      state: leave ? "leave" : row.check_out_time ? "completed" : "inside",
      leaveLabel,
      leaveTone: !leave ? null : leaveLabel === "RESMÎ TATİL" ? "holiday" : leaveLabel === "SAĞLIK RAPORU" ? "medical" : "leave",
      checkIn: row.check_in_time,
      checkOut: row.check_out_time,
      breakHours: toNumber(row.break_hours),
      workingHours: toNumber(row.working_hours),
      punctuality: leave ? null : classifyCheckIn(row.employee_id, row.check_in_time),
      shiftStart: scheduledStartLabel(row.employee_id, row.check_in_time ? new Date(row.check_in_time) : new Date()),
      device: leave ? null : deviceOf(row),
      monthlyHours: monthly.hours[row.employee_id] ?? 0,
      monthlyLates: monthly.lates[row.employee_id] ?? 0,
      gaps: gaps[row.employee_id] ?? null,
      employmentDate: employee?.employment_date ?? null,
      isActive: employee?.is_active ?? true,
    };
  });
  // Çalışanlar önce (en son giriş en üstte), izin/tatil satırları sonda.
  const order: Record<BoardRowState, number> = { inside: 0, completed: 0, leave: 1 };
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => order[a.row.state] - order[b.row.state] || a.index - b.index)
    .map(({ row }) => row);
}

export function boardStats(rows: BoardRow[]): BoardStats {
  const people = new Set<string>();
  for (const row of rows) if (row.gaps && gapCount(row.gaps)) people.add(row.employeeId);
  return {
    total: rows.length,
    inside: rows.filter(r => r.state === "inside").length,
    completed: rows.filter(r => r.state === "completed").length,
    leaves: rows.filter(r => r.state === "leave").length,
    lateToday: rows.filter(r => r.punctuality === "late").length,
    gapPeople: people.size,
  };
}

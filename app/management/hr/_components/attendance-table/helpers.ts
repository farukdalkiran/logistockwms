import type { AttendanceRecord, RoleType } from "./types";

export function workstationName(code?: string | null) {
  if (code === "AX") return "Maltepe";
  if (code === "BN") return "Anatolium";
  return null;
}

export function relationDeviceType(
  value: AttendanceRecord["check_in_device"],
) {
  if (Array.isArray(value)) return value[0]?.device_type || null;
  return value?.device_type || null;
}

export function relationBranchName(value: AttendanceRecord["check_in_scan_branch"]) {
  if (Array.isArray(value)) return value[0]?.name || null;
  return value?.name || null;
}

export function formatGapDate(value: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric", month: "long", timeZone: "UTC",
  }).format(new Date(`${value}T12:00:00Z`));
}

export const TIMEZONE = "Europe/Istanbul";
export const PRIMARY = "#dc3545";
export const PAGE_SIZE = 1000;

/* =============================================
   DATE & FORMAT HELPERS
============================================= */

export function getIstanbulParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
  };
}

export function istanbulMidnightToUTC(year: number, month: number, day: number) {
  // Türkiye UTC+3 saat diliminde.
  return new Date(Date.UTC(year, month - 1, day, -3, 0, 0)).toISOString();
}

export function getDateRanges() {
  const now = getIstanbulParts(new Date());

  const todayStart = istanbulMidnightToUTC(now.year, now.month, now.day);

  const tomorrowStart = istanbulMidnightToUTC(now.year, now.month, now.day + 1);

  const monthStart = istanbulMidnightToUTC(now.year, now.month, 1);

  const nextMonthStart = istanbulMidnightToUTC(now.year, now.month + 1, 1);

  return {
    todayStart,
    tomorrowStart,
    monthStart,
    nextMonthStart,
  };
}

export function formatTime(value: string | null) {
  if (!value) return "--:--";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "--:--";

  return date.toLocaleTimeString("tr-TR", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatHours(value: number | string | null | undefined) {
  if (value === null || value === undefined) return "--";

  const number = Number(value);

  if (!Number.isFinite(number)) return "--";

  const totalMinutes = Math.round(number * 60);

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) return `${minutes}dk`;
  if (minutes === 0) return `${hours}s`;

  return `${hours}s ${minutes}dk`;
}

export function formatDate(date: Date) {
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: TIMEZONE,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function isLeaveStatus(status: string | null) {
  return status?.startsWith("LEAVE_") ?? false;
}

export function getLateMinutes(value: string | null) {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  const { hour, minute } = getIstanbulParts(date);

  return hour * 60 + minute;
}

export function getRoleType(title?: string | null): RoleType {
  if (!title) return "PERSONNEL";

  const lower = title.toLocaleLowerCase("tr-TR");

  if (lower.includes("developer") || lower.includes("geliştirici")) {
    return "DEVELOPER";
  }

  if (
    ["yönetici", "müdür", "şef", "admin", "lider", "uzman"].some((role) =>
      lower.includes(role),
    )
  ) {
    return "MANAGER";
  }

  return "PERSONNEL";
}

export function getLeaveName(status: string | null) {
  if (!status) return "İZİN";

  const value = status
    .replace(/^LEAVE_/, "")
    .replace(/_/g, " ")
    .toLocaleUpperCase("tr-TR");

  if (value === "SAGLIK RAPORU") return "SAĞLIK RAPORU";
  if (value === "RESMI TATIL") return "RESMÎ TATİL";

  return value;
}

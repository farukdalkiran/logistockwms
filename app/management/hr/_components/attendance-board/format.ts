import { ATTENDANCE_TIMEZONE } from "@/lib/attendance/shift-rules";

const timeFormatter = new Intl.DateTimeFormat("tr-TR", {
  timeZone: ATTENDANCE_TIMEZONE,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const gapDateFormatter = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", timeZone: "UTC" });

export function formatTime(value: string | null | undefined) {
  if (!value) return "--:--";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "--:--" : timeFormatter.format(date);
}

/** 7.5 → "7s 30dk" */
export function formatHours(value: number | null | undefined) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "--";
  const total = Math.round(value * 60);
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours === 0) return `${minutes}dk`;
  if (minutes === 0) return `${hours}s`;
  return `${hours}s ${minutes}dk`;
}

/** İçeride geçen süre (ham saat; mola düşülmez). */
export function formatElapsed(fromIso: string | null, now: number) {
  if (!fromIso) return null;
  const start = Date.parse(fromIso);
  if (!Number.isFinite(start) || now < start) return null;
  return formatHours((now - start) / 3_600_000);
}

export function formatGapDate(value: string) {
  return gapDateFormatter.format(new Date(`${value}T12:00:00Z`));
}

export function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toLocaleUpperCase("tr-TR") || "?";
}

/** Türkçe harf duyarsız arama anahtarı. */
export function searchKey(value: string) {
  return value.toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ı/g, "i");
}

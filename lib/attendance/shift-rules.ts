/**
 * Mesai kuralları: tek kaynak.
 *
 * Terminal (sunucu), mesai panosu, raporlar ve özel gün kartları aynı
 * saat dilimi, yuvarlama, mola ve geç kalma kurallarını buradan kullanır.
 * Bu modül bilerek bağımlılıksızdır; Node test runner doğrudan çalıştırır.
 */

export const ATTENDANCE_TIMEZONE = "Europe/Istanbul";
/** Türkiye 2016'dan beri sabit UTC+3 kullanır (yaz saati yok). */
const ISTANBUL_OFFSET_HOURS = 3;
const MINUTE_MS = 60_000;
const QUARTER_MS = 15 * MINUTE_MS;

/** Vardiya başlangıcından sonra bu dakikaya kadar "zamanında" sayılır. */
export const ON_TIME_GRACE_MINUTES = 10;
/** Bu dakikayı aşan giriş "geç giriş" ihlalidir. */
export const LATE_AFTER_MINUTES = 15;
/** Bu süre ve üzerindeki vardiyadan 1 saat öğle molası düşülür. */
export const BREAK_THRESHOLD_HOURS = 5;
export const BREAK_HOURS = 1;
/** Eksik gün hesabından muaf tutulan sistem/test hesabı. */
export const SYSTEM_TEST_EMPLOYEE_ID = "00005";

export type IstanbulParts = { year: number; month: number; day: number; hour: number; minute: number; weekday: number };

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: ATTENDANCE_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  weekday: "short",
  hourCycle: "h23",
});
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function istanbulParts(date: Date): IstanbulParts {
  const parts = partsFormatter.formatToParts(date);
  const get = (type: string) => parts.find(part => part.type === type)?.value ?? "0";
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour: Number(get("hour")),
    minute: Number(get("minute")),
    weekday: WEEKDAYS.indexOf(get("weekday")),
  };
}

/** İstanbul takvim gününün 00:00'ını UTC ISO olarak verir; gün/ay taşmaları desteklenir. */
export function istanbulMidnightIso(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month - 1, day, -ISTANBUL_OFFSET_HOURS, 0, 0)).toISOString();
}

export function istanbulDayKey(date: Date): string {
  const { year, month, day } = istanbulParts(date);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export type AttendanceWindows = {
  dayKey: string;
  monthKey: string;
  todayStart: string;
  tomorrowStart: string;
  monthStart: string;
  nextMonthStart: string;
};

/** Günlük ve aylık sorgu sınırları (İstanbul gece yarısına göre). */
export function attendanceWindows(now: Date = new Date()): AttendanceWindows {
  const { year, month, day } = istanbulParts(now);
  const dayKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return {
    dayKey,
    monthKey: dayKey.slice(0, 7),
    todayStart: istanbulMidnightIso(year, month, day),
    tomorrowStart: istanbulMidnightIso(year, month, day + 1),
    monthStart: istanbulMidnightIso(year, month, 1),
    nextMonthStart: istanbulMidnightIso(year, month + 1, 1),
  };
}

/**
 * Saniyeler atılır, dakika bir sonraki 15'lik dilime yukarı yuvarlanır.
 * 08:00:45 → 08:00, 08:01 → 08:15. (UTC+3 tam saat olduğundan UTC'de hesaplanabilir.)
 */
export function roundUpToQuarterHour(date: Date): Date {
  const minuteFloor = Math.floor(date.getTime() / MINUTE_MS) * MINUTE_MS;
  return new Date(Math.ceil(minuteFloor / QUARTER_MS) * QUARTER_MS);
}

/** Yuvarlanmış giriş/çıkıştan mola ve net çalışma saatini hesaplar. */
export function computeShiftHours(roundedCheckIn: Date, roundedCheckOut: Date) {
  const grossHours = (roundedCheckOut.getTime() - roundedCheckIn.getTime()) / 3_600_000;
  const breakHours = grossHours >= BREAK_THRESHOLD_HOURS ? BREAK_HOURS : 0;
  const netHours = Math.max(0, grossHours - breakHours);
  return { grossHours, breakHours, netHours: Math.round(netHours * 100) / 100 };
}

/** Bilinen kişiye özel vardiya başlangıçları (employee_shifts tablosu dolana kadar). */
export function scheduledStartMinutes(employeeId: string, checkIn: Date): number {
  if (employeeId === "38310") return 7 * 60; // 07:00
  if (employeeId === "46959") return 9 * 60; // 09:00
  if (employeeId === "10300") {
    const weekday = istanbulParts(checkIn).weekday;
    if (weekday === 3 || weekday === 4) return 9 * 60; // Çarşamba/Perşembe 09:00
  }
  return 8 * 60;
}

export type Punctuality = "on_time" | "tolerance" | "late";

/** Giriş saatini kişinin vardiyasına göre sınıflandırır. */
export function classifyCheckIn(employeeId: string, checkInIso: string | null | undefined): Punctuality | null {
  if (!checkInIso) return null;
  const date = new Date(checkInIso);
  if (Number.isNaN(date.getTime())) return null;
  const { hour, minute } = istanbulParts(date);
  const delay = hour * 60 + minute - scheduledStartMinutes(employeeId, date);
  if (delay > LATE_AFTER_MINUTES) return "late";
  if (delay > ON_TIME_GRACE_MINUTES) return "tolerance";
  return "on_time";
}

export function isLateCheckIn(employeeId: string, checkInIso: string | null | undefined): boolean {
  return classifyCheckIn(employeeId, checkInIso) === "late";
}

/** Vardiya başlangıcını "08:00" biçiminde verir (bilgi etiketleri için). */
export function scheduledStartLabel(employeeId: string, checkIn: Date = new Date()): string {
  const minutes = scheduledStartMinutes(employeeId, checkIn);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export const isLeaveStatus = (status?: string | null) => status?.startsWith("LEAVE_") ?? false;

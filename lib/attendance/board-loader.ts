import "server-only";

import { createClient } from "@/lib/supabase/server";
import { loadMonthlyGaps } from "@/lib/attendance/load-monthly-gaps";
import type { PublicHoliday } from "@/lib/attendance/day-coverage";
import type { GapResult } from "@/lib/attendance/monthly-gaps";
import { attendanceWindows } from "@/lib/attendance/shift-rules";
import {
  EMPTY_STATS,
  boardStats,
  buildBoardRows,
  monthlySummary,
  type BoardSnapshot,
  type RawDailyAttendance,
  type RawMonthlyAttendance,
} from "@/lib/attendance/board";

const PAGE_SIZE = 1000;
const MAX_MONTHLY_ROWS = 50_000;
const GLOBAL_ROLES = new Set(["Developer", "Admin"]);

const DAILY_SELECT = `
  id, employee_id, check_in_time, check_out_time,
  check_in_device_code, check_out_device_code,
  check_in_device:wms_devices!attendance_check_in_device_id_fkey(device_type),
  check_out_device:wms_devices!attendance_check_out_device_id_fkey(device_type),
  check_in_scan_branch:branches!attendance_check_in_scan_branch_id_fkey(name),
  check_out_scan_branch:branches!attendance_check_out_scan_branch_id_fkey(name),
  break_hours, working_hours, status,
  employees!attendance_employee_id_fkey(full_name, position_title, employment_date, is_active)
`;

export type BoardScope = { canFetch: boolean; branchFilter: string | null };

/** Panonun şube kapsamı: şubeli hesap kendi şubesini, Developer/Admin tümünü görür. */
export function boardScopeFor(role: string | null | undefined, branchId: string | null | undefined): BoardScope {
  const branchFilter = branchId && branchId !== "GLOBAL" ? branchId : null;
  return { canFetch: GLOBAL_ROLES.has(String(role)) || !!branchFilter, branchFilter };
}

function emptySnapshot(dayKey: string, error: string | null): BoardSnapshot {
  return { ok: !error, error, generatedAt: new Date().toISOString(), dayKey, rows: [], stats: EMPTY_STATS, holidayToday: null };
}

/**
 * Günlük mesai panosu verisini sunucuda tek seferde hazırlar. Kullanıcının
 * kendi oturumu (RLS) ile okunur; şube kapsamı profilden türetilir.
 */
export async function loadAttendanceBoard(): Promise<BoardSnapshot> {
  const now = new Date();
  const windows = attendanceWindows(now);
  const supabase = await createClient();

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return emptySnapshot(windows.dayKey, "Oturum doğrulanamadı. Lütfen yeniden giriş yapın.");

  const { data: profile } = await supabase.from("profiles").select("role, branch_id").eq("id", user.id).maybeSingle();
  const scope = boardScopeFor(profile?.role, profile?.branch_id);
  if (!scope.canFetch) return emptySnapshot(windows.dayKey, null);

  try {
    let dailyQuery = supabase.from("attendance").select(DAILY_SELECT)
      .gte("check_in_time", windows.todayStart)
      .lt("check_in_time", windows.tomorrowStart)
      .order("check_in_time", { ascending: false });
    if (scope.branchFilter) dailyQuery = dailyQuery.eq("branch_id", scope.branchFilter);

    const loadMonthly = async () => {
      const rows: RawMonthlyAttendance[] = [];
      // Supabase satır limitine takılmamak için aylık kayıtlar sayfalı okunur.
      for (let from = 0; from < MAX_MONTHLY_ROWS; from += PAGE_SIZE) {
        let query = supabase.from("attendance")
          .select("employee_id, working_hours, check_in_time, check_out_time, status")
          .gte("check_in_time", windows.monthStart)
          .lt("check_in_time", windows.nextMonthStart)
          // Önceden girilmiş gelecek tatil/izinler bugünkü aylık toplamı şişirmesin.
          .lte("check_in_time", now.toISOString())
          .order("check_in_time", { ascending: true })
          .order("id", { ascending: true })
          .range(from, from + PAGE_SIZE - 1);
        if (scope.branchFilter) query = query.eq("branch_id", scope.branchFilter);
        const { data, error } = await query;
        if (error) throw error;
        const page = (data ?? []) as RawMonthlyAttendance[];
        rows.push(...page);
        if (page.length < PAGE_SIZE) break;
      }
      return rows;
    };

    const [dailyResult, monthly, holidayResult] = await Promise.all([
      dailyQuery,
      loadMonthly(),
      supabase.from("wms_public_holidays")
        .select("id, holiday_date, title, period, start_time, end_time, credited_hours")
        .gte("holiday_date", `${windows.monthKey}-01`)
        .lte("holiday_date", windows.dayKey),
    ]);
    if (dailyResult.error) throw dailyResult.error;
    if (holidayResult.error) throw holidayResult.error;

    const daily = (dailyResult.data ?? []) as unknown as RawDailyAttendance[];
    const holidays = (holidayResult.data ?? []) as PublicHoliday[];

    let gaps: Record<string, GapResult> = {};
    try {
      const staff = new Map<string, { id: string; employment_date: string | null; is_active: boolean }>();
      for (const row of daily) {
        const employee = Array.isArray(row.employees) ? row.employees[0] : row.employees;
        if (employee) staff.set(row.employee_id, { id: row.employee_id, employment_date: employee.employment_date, is_active: employee.is_active ?? true });
      }
      gaps = await loadMonthlyGaps(supabase, [...staff.values()], windows.dayKey, monthly);
    } catch (gapError) {
      // Eksik gün hesabı panonun geri kalanını engellemez.
      console.error("[WMS_ATTENDANCE_GAPS]", gapError);
    }

    const rows = buildBoardRows(daily, monthlySummary(monthly, holidays), gaps);
    const today = holidays.find(holiday => holiday.holiday_date === windows.dayKey);
    return {
      ok: true,
      error: null,
      generatedAt: new Date().toISOString(),
      dayKey: windows.dayKey,
      rows,
      stats: boardStats(rows),
      holidayToday: today ? { title: today.title, start_time: today.start_time, end_time: today.end_time, credited_hours: today.credited_hours } : null,
    };
  } catch (error) {
    console.error("[WMS_ATTENDANCE_BOARD]", error);
    return emptySnapshot(windows.dayKey, "Mesai kayıtları alınırken bir sorun oluştu. Lütfen tekrar deneyin.");
  }
}

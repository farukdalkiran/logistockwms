import "server-only";

import { createClient } from "@/lib/supabase/server";
import UpcomingSpecialDays from "@/app/management/hr/_components/UpcomingSpecialDays";
import {
  getIstanbulToday,
  getUpcomingEmployeeEvents,
  type EmployeeCelebrationSource,
  type EmployeeHighlightStats,
} from "@/lib/hr/upcoming-events";
import { isLateCheckIn, isLeaveStatus } from "@/lib/attendance/shift-rules";

type CargoStatRow = { employee_id: string; total_items: number | null; status: string | null };
type AttendanceStatRow = { employee_id: string; check_in_time: string | null; status: string | null };

const ninetyDaysAgoIso = () => new Date(Date.now() - 90 * 86_400_000).toISOString();

async function fetchAllRows<T>(createQuery: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message?: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; from < 20_000; from += 1_000) {
    const { data, error } = await createQuery(from, from + 999);
    if (error) throw new Error(error.message || "Personel istatistiği alınamadı.");
    const page = (data || []) as T[];
    rows.push(...page);
    if (page.length < 1_000) return rows;
  }
  return rows;
}

/**
 * Özel günler ve 90 günlük operasyon özeti. Ağır sorgular içerdiği için
 * sayfadan ayrı akar (Suspense); terminal ve pano bunu beklemez.
 */
export default async function SpecialDaysSection({ branchFilter }: { branchFilter: string | null }) {
  const supabase = await createClient();
  let employeesQuery = supabase.from("employees")
    .select("id, full_name, birthday, birthday_month_day, employment_date, position_title, photo_url")
    .eq("is_active", true)
    .order("full_name", { ascending: true });
  if (branchFilter) employeesQuery = employeesQuery.eq("branch_id", branchFilter);
  const { data: employees, error: employeesError } = await employeesQuery;

  const personnel = (employees || []) as EmployeeCelebrationSource[];
  const events = getUpcomingEmployeeEvents(personnel, getIstanbulToday(), 90);
  const performance: Record<string, EmployeeHighlightStats> = {};
  const employeeIds = personnel.map(person => person.id);

  if (employeeIds.length) {
    const recentSince = ninetyDaysAgoIso();
    try {
      const [cargoRows, attendanceRows] = await Promise.all([
        fetchAllRows<CargoStatRow>((from, to) => supabase.from("cargo_sessions")
          .select("employee_id,total_items,status")
          .in("employee_id", employeeIds)
          .eq("status", "COMPLETED")
          .gte("started_at", recentSince)
          .order("started_at", { ascending: false })
          .range(from, to)),
        fetchAllRows<AttendanceStatRow>((from, to) => supabase.from("attendance")
          .select("employee_id,check_in_time,status")
          .in("employee_id", employeeIds)
          .gte("check_in_time", recentSince)
          .not("check_in_time", "is", "null")
          .order("check_in_time", { ascending: false })
          .range(from, to)),
      ]);
      for (const id of employeeIds) performance[id] = { cargoSessions: 0, cargoPackages: 0, attendanceEntries: 0, lateEntries: 0 };
      for (const row of cargoRows) {
        const value = row.employee_id && row.status === "COMPLETED" ? performance[row.employee_id] : undefined;
        if (!value) continue;
        value.cargoSessions += 1;
        value.cargoPackages += Math.max(0, Number(row.total_items) || 0);
      }
      for (const row of attendanceRows) {
        if (!row.employee_id || !row.check_in_time || isLeaveStatus(row.status)) continue;
        const value = performance[row.employee_id];
        if (!value) continue;
        value.attendanceEntries += 1;
        // Mesai panosuyla aynı geç giriş kuralı (kişisel vardiya +15 dk).
        if (isLateCheckIn(row.employee_id, row.check_in_time)) value.lateEntries += 1;
      }
    } catch (statsError) {
      console.error("[HR_SPECIAL_DAY_STATS]", statsError);
    }
  }

  return (
    <UpcomingSpecialDays
      events={events}
      birthdays={events.filter(event => event.kind === "birthday").length}
      anniversaries={events.filter(event => event.kind === "anniversary").length}
      performance={performance}
      hasError={!!employeesError}
    />
  );
}

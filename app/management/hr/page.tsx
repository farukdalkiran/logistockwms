import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import BarcodeScanner from "@/app/management/hr/_components/BarcodeScanner";
import AttendanceTable from "@/app/management/hr/_components/AttendanceTable";
import UpcomingSpecialDays from "@/app/management/hr/_components/UpcomingSpecialDays";
import {
  getIstanbulToday,
  getUpcomingEmployeeEvents,
  type EmployeeCelebrationSource,
  type EmployeeHighlightStats,
} from "@/lib/hr/upcoming-events";
import { AlertCircle, ArrowUpRight, Clock3, Fingerprint, UsersRound } from "lucide-react";

export const metadata = { title: "Mesai Yönetimi | LogiStock WMS" };

type CargoStatRow = { employee_id: string; total_items: number | null; status: string | null };
type AttendanceStatRow = { employee_id: string; check_in_time: string | null; status: string | null };

async function fetchAllRows<T>(createQuery: (from: number, to: number) => any): Promise<T[]> {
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

function istanbulMinutes(value: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Istanbul",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const hour = Number(parts.find(part => part.type === "hour")?.value ?? 0);
  const minute = Number(parts.find(part => part.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

export default async function HRManagementPage() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data: profile } = await supabase.from("profiles")
    .select("role, branch_id, branches(name)")
    .eq("id", user.id).single();

  if (!profile) {
    return <div className="m-6 rounded-[5px] border border-red-200 bg-red-50 p-6 text-sm font-bold text-red-700">Profiliniz bulunamadı. Sistem yöneticisiyle iletişime geçin.</div>;
  }

  // Page-editor is the single source of truth for the HR navigation links.
  const { data: rolePermissions } = profile.role === "Developer"
    ? { data: null }
    : await supabase.from("roles").select("permissions").eq("role_code", profile.role).maybeSingle();
  const permissions = Array.isArray(rolePermissions?.permissions) ? rolePermissions.permissions : [];
  const canSeeInsights = profile.role === "Developer" || permissions.includes("hr_insights");
  const canSeeReports = profile.role === "Developer" || permissions.includes("hr_reports");

  const branchId: string | null = profile.branch_id ?? null;
  const isDeveloper = profile.role === "Developer" || profile.role === "Admin";
  if (!branchId && !isDeveloper) redirect("/management/unauthorized");

  const branchData = profile.branches as unknown as { name: string } | { name: string }[] | null;
  const branchName = (Array.isArray(branchData) ? branchData[0]?.name : branchData?.name) || "TÜM ŞUBELER";

  // Aynı terminal kapsamı: şubeli oturum yalnızca kendi deposunu, şubesiz global hesap tümünü görür.
  let employeesQuery = supabase.from("employees")
    .select("id, full_name, birthday, birthday_month_day, employment_date, position_title, photo_url")
    .eq("is_active", true)
    .order("full_name", { ascending: true });
  if (branchId && branchId !== "GLOBAL") employeesQuery = employeesQuery.eq("branch_id", branchId);
  const { data: employees, error: employeesError } = await employeesQuery;

  const today = getIstanbulToday();
  const personnel = (employees || []) as EmployeeCelebrationSource[];
  const events = getUpcomingEmployeeEvents(personnel, today, 90);
  const performance: Record<string, EmployeeHighlightStats> = {};
  const employeeIds = personnel.map(person => person.id);
  if (employeeIds.length) {
    const recentSince = new Date(Date.now() - 90 * 86_400_000).toISOString();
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
      for (const id of employeeIds) {
        performance[id] = { cargoSessions: 0, cargoPackages: 0, attendanceEntries: 0, lateEntries: 0 };
      }
      for (const row of cargoRows) {
        if (!row.employee_id || row.status !== "COMPLETED") continue;
        const value = performance[row.employee_id];
        if (!value) continue;
        value.cargoSessions += 1;
        value.cargoPackages += Math.max(0, Number(row.total_items) || 0);
      }
      for (const row of attendanceRows) {
        if (!row.employee_id || !row.check_in_time || (row.status || "").startsWith("LEAVE_")) continue;
        const value = performance[row.employee_id];
        if (!value) continue;
        value.attendanceEntries += 1;
        // Match the attendance table's current 08:15 Istanbul late-entry rule.
        if (istanbulMinutes(row.check_in_time) > 8 * 60 + 15) value.lateEntries += 1;
      }
    } catch (statsError) {
      console.error("[HR_SPECIAL_DAY_STATS]", statsError);
    }
  }
  const releaseLabel = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || "LOCAL";
  const upcomingBirthdays = events.filter(event => event.kind === "birthday").length;
  const upcomingAnniversaries = events.filter(event => event.kind === "anniversary").length;

  return (
    <main className="space-y-4 pb-12">
      <section className="relative isolate overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-[#fff9f6] via-white to-[#f2f7ff] shadow-[0_16px_40px_-32px_rgba(15,23,42,.5)]">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-amber-200/35 blur-3xl motion-safe:animate-pulse"/>
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-52 w-52 rounded-full bg-sky-200/30 blur-3xl motion-safe:animate-pulse [animation-delay:1.2s]"/>
        <div className="relative p-4 sm:p-5 lg:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-[9px] font-extrabold uppercase tracking-[.12em] text-rose-700">
                  <Fingerprint size={12}/> İnsan kaynakları · ekip takvimi
                </span>
                <span className="rounded-full border border-slate-200 bg-white/85 px-3 py-1 text-[9px] font-bold text-slate-600">{branchName}</span>
                <span title="Yayınlanan sürüm" className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[9px] font-extrabold tracking-wide text-emerald-700">
                  <span className="relative flex h-1.5 w-1.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70"/><span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500"/></span>
                  YAYINDA · {releaseLabel}
                </span>
              </div>
              <h1 className="text-[24px] font-black tracking-tight text-[#0B1120] sm:text-[29px]">Mesai Yönetim Merkezi</h1>
              <p className="mt-1.5 max-w-2xl text-[11px] leading-5 text-slate-600">
                Günlük mesai hareketlerini takip edin, ekipteki özel günleri kaçırmayın. Terminalde <strong className="font-bold text-slate-800">5 haneli personel ID</strong> ile giriş ve çıkış yapılır.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-white bg-white/85 px-3 py-2 text-[10px] font-bold text-slate-700 shadow-sm"><UsersRound size={13} className="text-rose-500"/> {personnel.length} aktif personel</span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-white bg-white/85 px-3 py-2 text-[10px] font-bold text-slate-700 shadow-sm"><Clock3 size={13} className="text-sky-600"/> Türkiye saati · UTC+3</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canSeeInsights && (
                <Link href="/management/hr/insights" className="inline-flex items-center gap-2 rounded-lg bg-[#0B1120] px-3.5 py-2.5 text-[10px] font-extrabold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-slate-700 hover:shadow-md">
                  Personel 360 & Analiz <ArrowUpRight size={13}/>
                </Link>
              )}
              {canSeeReports && (
                <Link href="/management/hr/reports" className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white/90 px-3.5 py-2.5 text-[10px] font-extrabold text-slate-700 shadow-sm transition-all hover:-translate-y-0.5 hover:border-sky-200 hover:bg-sky-50">
                  Mesai Raporları <ArrowUpRight size={13}/>
                </Link>
              )}
            </div>
          </div>
        </div>
        <div className="relative border-t border-slate-200/70 bg-white/55 px-4 py-4 sm:px-5 sm:py-5 lg:px-6">
          <UpcomingSpecialDays
            events={events}
            birthdays={upcomingBirthdays}
            anniversaries={upcomingAnniversaries}
            performance={performance}
            hasError={!!employeesError}
          />
        </div>
      </section>

      {!branchId && isDeveloper && (
        <div className="flex items-start gap-2.5 rounded-[5px] border border-amber-200 bg-amber-50 px-4 py-2.5 text-[11px] font-semibold text-amber-800">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          Developer / Admin genel görünümündesiniz. Mesai terminalinden işlem yaparken personel ve şube eşleşmesini kontrol edin.
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[5px] border border-slate-200 bg-white px-4 py-2.5 text-[11px] text-slate-600">
        <span className="font-bold text-slate-800">Terminal kullanımı</span>
        <span><strong>1.</strong> Giriş veya çıkış seçin</span>
        <span><strong>2.</strong> 5 haneli ID girin</span>
        <span><strong>3.</strong> İşlemi onaylayın</span>
        <span className="ml-auto text-slate-500">Kayıtlar canlı mesai tablosuna yansır.</span>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[310px_minmax(0,1fr)]">
        <aside className="min-w-0 xl:sticky xl:top-6 xl:self-start">
          <BarcodeScanner branchId={branchId} branchName={branchName} />
        </aside>
        <div className="min-w-0">
          <AttendanceTable branchId={branchId} isDeveloper={isDeveloper} />
        </div>
      </div>
    </main>
  );
}

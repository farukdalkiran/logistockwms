import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import BarcodeScanner from "@/app/management/hr/_components/BarcodeScanner";
import AttendanceTable from "@/app/management/hr/_components/AttendanceTable";
import UpcomingSpecialDays from "@/app/management/hr/_components/UpcomingSpecialDays";
import { getIstanbulToday, getUpcomingEmployeeEvents, type EmployeeCelebrationSource } from "@/lib/hr/upcoming-events";
import { AlertCircle, ArrowUpRight, Clock3, Fingerprint, UsersRound } from "lucide-react";

export const metadata = { title: "Mesai Yönetimi | LogiStock WMS" };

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
    .select("id, full_name, birthday, birthday_month_day, employment_date")
    .eq("is_active", true)
    .order("full_name", { ascending: true });
  if (branchId && branchId !== "GLOBAL") employeesQuery = employeesQuery.eq("branch_id", branchId);
  const { data: employees, error: employeesError } = await employeesQuery;

  const today = getIstanbulToday();
  const personnel = (employees || []) as EmployeeCelebrationSource[];
  const events = getUpcomingEmployeeEvents(personnel, today, 90);
  const releaseLabel = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || "LOCAL";
  const upcomingBirthdays = events.filter(event => event.kind === "birthday").length;
  const upcomingAnniversaries = events.filter(event => event.kind === "anniversary").length;

  return (
    <main className="space-y-4 pb-12">
      <section className="overflow-hidden rounded-[5px] border border-slate-200 bg-white shadow-sm">
        <div className="h-1 w-full bg-[#dc3545]" />
        <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
          <div className="flex flex-col justify-between gap-5 bg-[radial-gradient(ellipse_at_top_left,rgba(173,70,255,.06),transparent_50%)] p-5 sm:p-6 lg:p-7">
            <div>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-red-100 bg-red-50 px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-[.12em] text-[#b91c1c]">
                  <Fingerprint size={13} /> İNSAN KAYNAKLARI · CANLI OPERASYON
                </span>
                <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[9px] font-bold text-slate-600 shadow-sm">{branchName}</span>
                <span title="Yayınlanan sürüm" className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[9px] font-extrabold tracking-wide text-emerald-700">
                  <span className="relative flex h-1.5 w-1.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70"/><span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500"/></span>
                  YAYINDA · {releaseLabel}
                </span>
              </div>
              <h1 className="bg-gradient-to-r from-[#0B1120] via-[#263a5e] to-[#AD46FF] bg-clip-text text-[25px] font-black tracking-tight text-transparent sm:text-[30px]">Mesai Yönetim Merkezi</h1>
              <p className="mt-2 max-w-[520px] text-[13px] leading-6 text-slate-600">
                Günlük giriş ve çıkışları, aylık çalışma sürelerini ve personel hareketlerini tek ekrandan takip edin.
                Terminalde <strong className="font-semibold text-slate-800">5 haneli personel ID</strong> ile mesai işlemi yapılır.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[10px] font-bold text-slate-700 shadow-sm"><UsersRound size={14} className="text-[#dc3545]" /> {personnel.length} aktif personel</span>
                <span className="inline-flex items-center gap-1.5 rounded-[5px] border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700"><Clock3 size={14} className="text-[#dc3545]" /> Türkiye saati (UTC+3)</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canSeeInsights && (
              <Link href="/management/hr/insights" className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#DC3545] to-[#b91c1c] px-4 py-2.5 text-[10px] font-extrabold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
                Personel 360 & Analiz <ArrowUpRight size={14} />
              </Link>
              )}
              {canSeeReports && (
              <Link href="/management/hr/reports" className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-[10px] font-extrabold text-slate-700 transition-all hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50/40">
                Mesai Raporları <ArrowUpRight size={14} />
              </Link>
              )}
            </div>
          </div>

          <div className="border-t border-slate-200 p-3 sm:p-4 lg:border-l lg:border-t-0">
            <UpcomingSpecialDays
              events={events}
              birthdays={upcomingBirthdays}
              anniversaries={upcomingAnniversaries}
              hasError={!!employeesError}
            />
          </div>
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

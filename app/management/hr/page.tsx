import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { AlertCircle, ArrowUpRight, BarChart3, FileSpreadsheet, Fingerprint, UsersRound } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { boardScopeFor } from "@/lib/attendance/board-loader";
import ScanTerminal from "@/app/management/hr/_components/scan-terminal/ScanTerminal";
import AttendanceBoardSection from "@/app/management/hr/_components/AttendanceBoardSection";
import SpecialDaysSection from "@/app/management/hr/_components/SpecialDaysSection";
import LiveClock from "@/app/management/hr/_components/LiveClock";
import { BoardSkeleton, SpecialDaysSkeleton } from "@/app/management/hr/_components/skeletons";

export const metadata = { title: "Mesai Yönetimi | LogiStock WMS" };

export default async function HRManagementPage() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data: profile } = await supabase.from("profiles")
    .select("role, branch_id, branches(name)")
    .eq("id", user.id).single();

  if (!profile) {
    return <div className="m-6 rounded-xl border border-red-200 bg-red-50 p-6 text-sm font-bold text-red-700">Profiliniz bulunamadı. Sistem yöneticisiyle iletişime geçin.</div>;
  }

  const isGlobalRole = profile.role === "Developer" || profile.role === "Admin";
  const branchId: string | null = profile.branch_id ?? null;
  if (!branchId && !isGlobalRole) redirect("/management/unauthorized");

  // Page-editor, İK gezinme bağlantılarının tek kaynağıdır.
  const [{ data: rolePermissions }, { count: activeCount }] = await Promise.all([
    profile.role === "Developer"
      ? Promise.resolve({ data: null })
      : supabase.from("roles").select("permissions").eq("role_code", profile.role).maybeSingle(),
    (() => {
      let query = supabase.from("employees").select("id", { count: "exact", head: true }).eq("is_active", true);
      if (branchId && branchId !== "GLOBAL") query = query.eq("branch_id", branchId);
      return query;
    })(),
  ]);
  const permissions: unknown[] = Array.isArray(rolePermissions?.permissions) ? rolePermissions.permissions : [];
  const canSeeInsights = profile.role === "Developer" || permissions.includes("hr_insights");
  const canSeeReports = profile.role === "Developer" || permissions.includes("hr_reports");

  const branchData = profile.branches as unknown as { name: string } | { name: string }[] | null;
  const branchName = (Array.isArray(branchData) ? branchData[0]?.name : branchData?.name) || "TÜM ŞUBELER";
  const scope = boardScopeFor(profile.role, branchId);
  const releaseLabel = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || "LOCAL";

  return (
    <main className="space-y-4 pb-12">
      {/* Başlık */}
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,.04)]">
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[.12em] text-rose-700 ring-1 ring-rose-200">
              <Fingerprint size={12} /> İnsan kaynakları
            </span>
            <span className="rounded-full bg-slate-50 px-2.5 py-1 text-[9px] font-bold text-slate-600 ring-1 ring-slate-200">{branchName}</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-2.5 py-1 text-[9px] font-bold text-slate-600 ring-1 ring-slate-200">
              <UsersRound size={11} /> {activeCount ?? 0} aktif personel
            </span>
            <span title="Yayınlanan sürüm" className="rounded-full bg-emerald-50 px-2.5 py-1 font-mono text-[9px] font-bold text-emerald-700 ring-1 ring-emerald-200">{releaseLabel}</span>
          </div>
          <h1 className="text-[24px] font-black tracking-tight text-[#0B1120] sm:text-[28px]">Mesai Yönetim Merkezi</h1>
          <p className="mt-1 max-w-2xl text-[11px] leading-5 text-slate-500">
            Terminalden <strong className="font-bold text-slate-700">5 haneli personel ID</strong> ile giriş ve çıkış yapılır; kayıtlar panoya canlı yansır.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {canSeeInsights && (
            <Link href="/management/hr/insights" className="inline-flex items-center gap-2 rounded-lg bg-[#0B1120] px-3.5 py-2.5 text-[11px] font-bold text-white shadow-sm transition hover:bg-slate-700">
              <BarChart3 size={14} /> Personel 360 <ArrowUpRight size={13} />
            </Link>
          )}
          {canSeeReports && (
            <Link href="/management/hr/reports" className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-[11px] font-bold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50">
              <FileSpreadsheet size={14} /> Mesai raporları <ArrowUpRight size={13} />
            </Link>
          )}
          <div className="hidden border-l border-slate-200 pl-4 sm:block">
            <LiveClock />
          </div>
        </div>
      </header>

      {!branchId && isGlobalRole && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-[11px] font-semibold text-amber-800">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          Developer / Admin genel görünümündesiniz. Terminal, okutulan personeli kendi şubesine kaydeder.
        </div>
      )}

      {/* Terminal + canlı pano */}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[330px_minmax(0,1fr)]">
        <aside className="min-w-0 xl:sticky xl:top-6">
          <ScanTerminal branchName={branchName} />
        </aside>
        <div className="min-w-0">
          <Suspense fallback={<BoardSkeleton />}>
            <AttendanceBoardSection branchFilter={scope.branchFilter} canFetch={scope.canFetch} />
          </Suspense>
        </div>
      </div>

      {/* Ekip takvimi */}
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-[#fff8f1] via-white to-[#f8f5ff] p-4 sm:p-5">
        <Suspense fallback={<SpecialDaysSkeleton />}>
          <SpecialDaysSection branchFilter={scope.branchFilter} />
        </Suspense>
      </div>
    </main>
  );
}

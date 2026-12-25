// app/page.tsx · Depo Kontrol Merkezi (WMS anasayfa)
"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/shared/Navbar";
import { Footer } from "@/components/shared/Footer";
import { useAuth } from "@/components/providers/AuthProvider";
import { getDashboardDataServer } from "@/app/actions/dashboard";
import { Building2, CalendarDays, Clock3, RefreshCw, ShieldAlert } from "lucide-react";

import {
  TransferCenterSection,
  TransferData,
} from "./_components/TransferCenterSection";
import type {
  CargoDistributionItem,
  CargoSessionData,
} from "./_components/CargoDistributionSection";
import {
  WarehouseLogsSection,
  PutawayLogData,
} from "./_components/WarehouseLogsSection";
import type { LeaveLogData } from "./_components/LeaveMovementsSection";
import { CargoOverviewSection } from "./_components/CargoOverviewSection";
import { MissingPartsSummarySection } from "./_components/MissingPartsSummarySection";
import { KpiStrip } from "./_components/control-tower/KpiStrip";
import { ThroughputPanel } from "./_components/control-tower/ThroughputPanel";
import { ExceptionsPanel, buildExceptions } from "./_components/control-tower/ExceptionsPanel";
import { InventoryPanel } from "./_components/control-tower/InventoryPanel";
import { TransferPerformancePanel } from "./_components/control-tower/TransferPerformancePanel";
import type { ControlTowerMetrics } from "@/lib/dashboard/control-tower";
import { useWms } from "@/components/providers/WmsSessionProvider";
import { useNewYearTheme } from "@/components/season/SeasonProvider";
import { NewYearHero } from "./_components/NewYearHero";

interface DashboardData {
  kpis: {
    branches: number;
    employees: number;
    stockVolume: number;
    pendingTotal: number;
    pendingLeaveCount: number;
    pendingAttendanceCount: number;
    boxesTotal: number;
    productsTotal: number;
  };
  missingPartsSummary: { totalParts: number; successful: number; missingAddress: number; unclassified: number };
  cargoDistribution: CargoDistributionItem[];
  recentTransfers: TransferData[];
  recentPutawayLogs: PutawayLogData[];
  recentLeaveLogs: LeaveLogData[];
  recentCargoSessions: CargoSessionData[];
  controlTower: ControlTowerMetrics;
}

export default function ManagementDashboard() {
  const { userProfile, isLoading: isAuthLoading } = useAuth();
  const { branchName } = useWms();
  // Yılbaşı temasında yalnızca Transfer Merkezi ve kargo paneli görünür.
  const newYear = useNewYearTheme();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [data, setData] = useState<DashboardData | null>(null);
  const [refreshError, setRefreshError] = useState("");
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const fetchedUserIdRef = useRef<string | null>(null);
  const userId = userProfile?.id;

  const fetchData = useCallback(
    async (force = false) => {
      if (!userId || inFlightRef.current) return;
      inFlightRef.current = true;
      if (force) setIsRefreshing(true);
      else setLoading(true);
      setRefreshError("");

      try {
        const result = await getDashboardDataServer(userId, force);
        if (result.success && result.data) {
          const freshData = result.data as DashboardData;
          setData(freshData);
          setLastUpdatedAt(result.fetchedAt || new Date().toISOString());
        } else {
          setRefreshError(result.error || "Veriler güncellenemedi.");
        }
      } catch {
        setRefreshError("Sunucu bağlantısı kurulamadı. Son veriler korunuyor.");
      } finally {
        setLoading(false);
        setIsRefreshing(false);
        inFlightRef.current = false;
      }
    },
    [userId]
  );

  useEffect(() => {
    if (isAuthLoading) return;
    if (!userId) {
      router.replace("/login");
      return;
    }
    if (fetchedUserIdRef.current !== userId) {
      fetchedUserIdRef.current = userId;
      void fetchData(false);
    }
  }, [userId, isAuthLoading, fetchData, router]);

  const getStatusStyle = (status: string) => {
    const s = status?.toUpperCase().replace("İ", "I") || "";
    if (s === "TAMAMLANDI" || s === "COMPLETED" || s === "APPROVED")
      return "bg-emerald-50 text-emerald-700 border-emerald-300";
    if (s === "YOLDA" || s === "ACTIVE")
      return "bg-blue-50 text-blue-700 border-blue-300";
    if (s === "BEKLIYOR" || s === "PENDING")
      return "bg-orange-50 text-orange-700 border-orange-300";
    if (s === "TOPLANIYOR")
      return "bg-purple-50 text-purple-700 border-purple-300";
    if (s === "REJECTED" || s === "IPTAL")
      return "bg-red-50 text-[#dc3545] border-red-300";
    return "bg-slate-50 text-slate-600 border-slate-300";
  };

  const getStatusText = (status: string) => {
    const s = status?.toUpperCase().replace("İ", "I") || "";
    if (s === "APPROVED") return "ONAYLANDI";
    if (s === "PENDING") return "BEKLİYOR";
    if (s === "REJECTED") return "REDDEDİLDİ";
    if (s === "COMPLETED") return "TAMAMLANDI";
    if (s === "ACTIVE") return "DEVAM EDİYOR";
    return status || "DURUM YOK";
  };

  if (isAuthLoading || (loading && !data)) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50 font-['Quicksand'] overflow-x-hidden">
        <Navbar />
        <main className="flex-1 w-full flex flex-col items-center justify-center min-h-[80vh] p-4">
          <div className="flex flex-col items-center justify-center animate-in fade-in duration-500">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></div>
              <div className="w-2 h-2 bg-[#dc3545] rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></div>
              <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></div>
            </div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] font-mono">
              Sistem Yükleniyor...
            </p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const profileSafe = userProfile as Record<string, unknown> | null;
  const isGlobal = profileSafe?.isGlobalAdmin === true;
  const scopeLabel = isGlobal ? "Tüm şubeler" : (profileSafe?.branch_name as string | undefined) || branchName || "Şube görünümü";
  const ct = data?.controlTower;
  const exceptions = ct
    ? buildExceptions({
        pendingLeave: data?.kpis.pendingLeaveCount ?? 0,
        pendingAttendance: data?.kpis.pendingAttendanceCount ?? 0,
        ...ct.exceptions,
      })
    : [];
  const openExceptions = exceptions.filter((e) => e.count > 0).length;
  const trTime = (value: string | Date, opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", ...opts }).format(new Date(value));

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6f9] font-['Quicksand'] text-slate-800 selection:bg-[#dc3545] selection:text-white overflow-x-hidden">
      <Navbar />

      {newYear && (
        <NewYearHero
          scopeLabel={scopeLabel}
          updatedAt={lastUpdatedAt && trTime(lastUpdatedAt, { hour: "2-digit", minute: "2-digit" })}
          isRefreshing={isRefreshing}
          onRefresh={() => void fetchData(true)}
        />
      )}

      <main className="flex-1 w-full max-w-[1480px] mx-auto px-4 md:px-6 lg:px-8 py-5 flex flex-col gap-4 pb-16">
        {/* Kontrol merkezi başlığı: kapsam, tarih, veri tazeliği ve yenileme */}
        {!newYear && <header className="flex flex-col gap-3 rounded-md border border-slate-800 border-l-4 border-l-[#dc3545] bg-[#0f172a] px-4 py-3.5 text-white shadow-sm sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <nav aria-label="Konum" className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
              <span>LogiStock WMS</span>
              <span aria-hidden="true">/</span>
              <span className="text-rose-300">Operasyon</span>
            </nav>
            <h1 className="mt-0.5 text-xl font-extrabold tracking-tight sm:text-[22px]">Depo Kontrol Merkezi</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-white/5 px-2.5 py-1.5 text-slate-200">
              <Building2 size={13} className="text-slate-400" /> {scopeLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-white/5 px-2.5 py-1.5 text-slate-200">
              <CalendarDays size={13} className="text-slate-400" />
              {trTime(new Date(), { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 ${
                openExceptions ? "border-amber-400/40 bg-amber-400/10 text-amber-200" : "border-emerald-400/40 bg-emerald-400/10 text-emerald-200"
              }`}
            >
              <ShieldAlert size={13} /> {openExceptions ? `${openExceptions} istisna` : "İstisna yok"}
            </span>
            {lastUpdatedAt && (
              <span className="inline-flex items-center gap-1.5 px-1 text-slate-300">
                <Clock3 size={13} className="text-slate-400" />
                <time dateTime={lastUpdatedAt} className="font-mono font-bold tabular-nums text-white">
                  {trTime(lastUpdatedAt, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                </time>
              </span>
            )}
            <button
              type="button"
              onClick={() => void fetchData(true)}
              disabled={isRefreshing}
              className="inline-flex !min-h-0 items-center gap-1.5 rounded bg-[#dc3545] px-3.5 py-2 text-[11px] font-extrabold text-white hover:bg-[#c32b3b] disabled:opacity-60"
            >
              <RefreshCw size={13} className={isRefreshing ? "animate-spin" : ""} /> {isRefreshing ? "Güncelleniyor" : "Yenile"}
            </button>
          </div>
        </header>}

        {refreshError && (
          <div role="alert" className="rounded-md border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-800">
            {refreshError}
          </div>
        )}

        {!newYear && ct && (
          <>
            <KpiStrip m={ct} activeEmployees={data?.kpis.employees ?? 0} />

            <div className="grid w-full grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
              <ThroughputPanel days={ct.throughput} />
              <ExceptionsPanel items={exceptions} />
            </div>

            <div className="grid w-full grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
              <InventoryPanel inventory={ct.inventory} />
              <TransferPerformancePanel t={ct.transfers30} />
            </div>
          </>
        )}

        <div id="operasyon" className="grid w-full scroll-mt-32 grid-cols-1 items-start gap-4 lg:grid-cols-12">
          <TransferCenterSection
            recentTransfers={data?.recentTransfers || []}
            getStatusStyle={getStatusStyle}
            getStatusText={getStatusText}
          />
          <CargoOverviewSection
            cargoDistribution={data?.cargoDistribution || []}
            recentCargoSessions={data?.recentCargoSessions || []}
          />
        </div>

        {!newYear && <div className="grid w-full grid-cols-1 items-start gap-4 lg:grid-cols-12">
          <WarehouseLogsSection recentPutawayLogs={data?.recentPutawayLogs || []} />
          <MissingPartsSummarySection summary={data?.missingPartsSummary} />
        </div>}
      </main>
      <Footer />
    </div>
  );
}

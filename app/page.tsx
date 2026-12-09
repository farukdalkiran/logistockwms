// app/management/page.tsx
"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/shared/Navbar";
import { Footer } from "@/components/shared/Footer";
import { useAuth } from "@/components/providers/AuthProvider";
import { getDashboardDataServer } from "@/app/actions/dashboard";
import {
  Building2,
  UserCheck,
  RefreshCw,
  Truck,
  CalendarDays,
  Clock3,
  ArrowUpRight,
} from "lucide-react";

import {
  TransferCenterSection,
  TransferData,
} from "./_components/TransferCenterSection";
import type {
  CargoDistributionItem,
  CargoSessionData,
} from "./_components/CargoDistributionSection";
import { CatalogActivitySection } from "./_components/CatalogActivitySection";
import { OperationsPulseSection } from "./_components/OperationsPulseSection";
import {
  WarehouseLogsSection,
  PutawayLogData,
} from "./_components/WarehouseLogsSection";
import type { LeaveLogData } from "./_components/LeaveMovementsSection";
import { CargoOverviewSection } from "./_components/CargoOverviewSection";
import { MissingPartsSummarySection } from "./_components/MissingPartsSummarySection";
import { useWms } from "@/components/providers/WmsSessionProvider";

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
  dbSizeMB: number;
  systemLoad: number;
}

export default function ManagementDashboard() {
  const { userProfile, isLoading: isAuthLoading } = useAuth();
  const { branchName } = useWms();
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

  const profileSafe = userProfile as Record<string, any> | null;
  const isGlobal = profileSafe?.isGlobalAdmin === true;
  const pendingLeaveCount = data?.kpis?.pendingLeaveCount ?? 0;
  const pendingAttendanceCount = data?.kpis?.pendingAttendanceCount ?? 0;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 font-['Quicksand'] text-slate-800 selection:bg-[#dc3545] selection:text-white overflow-x-hidden">
      <Navbar />

      <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 md:px-6 lg:px-8 py-6 flex flex-col gap-6 overflow-hidden pb-16">
        
        {/* Yenilenen ana başlık: iş akışı ve güncelleme bilgisi */}
        <div className="overflow-hidden rounded-md shadow-xl shadow-slate-300/70">
        <section className="relative overflow-hidden border border-slate-800 border-l-[6px] border-l-[#dc3545] bg-[#101a2c] text-white">
          <div className="pointer-events-none absolute -right-24 -top-36 h-96 w-96 rounded-full bg-[#dc3545]/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-40 left-1/3 h-72 w-72 rounded-full bg-indigo-500/10 blur-3xl" />
          <div className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:linear-gradient(90deg,white_1px,transparent_1px),linear-gradient(white_1px,transparent_1px)] [background-size:40px_40px]" />
          <div className="relative grid grid-cols-1 lg:grid-cols-12">
            <div className="px-5 py-5 sm:px-6 sm:py-6 lg:col-span-8">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-200">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" /> OPERASYON MERKEZİ
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-slate-200">
                  <Building2 size={13} /> {isGlobal ? "Tüm şubeler" : profileSafe?.branch_name || branchName || "Şube görünümü"}
                </span>
              </div>
              <p className="mt-3 text-[11px] font-black tracking-[0.16em] text-rose-300">LOGISTOCK / WMS</p>
              <h1 className="mt-1 max-w-2xl text-2xl font-black leading-tight tracking-tight sm:text-3xl">
                Operasyonun tüm akışı <span className="text-rose-400">tek ekranda.</span>
              </h1>
              <p className="mt-2 max-w-xl text-xs font-medium leading-5 text-slate-300">
                Kargo adetlerini izleyin, transferleri takip edin ve güncel ürün-koli kayıtlarında hızlıca arama yapın.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void fetchData(true)}
                  disabled={isRefreshing}
                  className="inline-flex min-h-9 items-center gap-2 rounded-md bg-[#dc3545] px-5 text-xs font-extrabold text-white shadow-lg shadow-red-950/20 transition hover:bg-[#c32b3b] disabled:opacity-50"
                >
                  <RefreshCw size={16} className={isRefreshing ? "animate-spin" : ""} /> {isRefreshing ? "Güncelleniyor..." : "Paneli yenile"}
                </button>
                {lastUpdatedAt && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                    <Clock3 size={13} className="text-rose-300" />
                    Son güncelleme:
                    <time dateTime={lastUpdatedAt} className="font-mono font-bold tabular-nums text-white">
                      {new Intl.DateTimeFormat("tr-TR", {
                        timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", second: "2-digit",
                      }).format(new Date(lastUpdatedAt))}
                    </time>
                    <span className="text-[10px] text-slate-400">(TR)</span>
                  </span>
                )}
              </div>
            </div>
            <div className="flex flex-col justify-center border-t border-white/10 bg-white/[0.04] p-4 sm:p-5 lg:col-span-4 lg:border-l lg:border-t-0">
              <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-slate-400"><CalendarDays size={15} /> Güncel görünüm</div>
              <p className="mt-1.5 text-base font-black text-white">
                {new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "long", year: "numeric" }).format(new Date())}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="rounded-md border border-white/10 bg-white/5 p-3">
                  <Truck size={19} className="text-rose-300" />
                  <strong className="mt-1.5 block font-mono text-xl font-black">
                    {(data?.cargoDistribution || []).reduce((total, item) => total + item.count, 0).toLocaleString("tr-TR")}
                  </strong>
                  <span className="text-[11px] font-medium text-slate-400">Bugünkü kargo</span>
                </div>
                <div className="rounded-md border border-white/10 bg-white/5 p-3">
                  <ArrowUpRight size={19} className="text-emerald-300" />
                  <strong className="mt-1.5 block font-mono text-xl font-black">{data?.recentTransfers.length || 0}</strong>
                  <span className="text-[11px] font-medium text-slate-400">Son transferler</span>
                </div>
              </div>
            </div>
          </div>
        </section>
        </div>
        {refreshError && (
          <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-3 text-xs font-semibold text-amber-800">
            {refreshError}
          </div>
        )}

        {/* Onay Merkezi bildirimleri: yalnızca bekleyen talep türlerini göster. */}
        {(pendingLeaveCount > 0 || pendingAttendanceCount > 0) && (
          <div className={`grid gap-3 mt-1 ${pendingLeaveCount > 0 && pendingAttendanceCount > 0 ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"}`}>
            {pendingLeaveCount > 0 && (
              <div className="min-w-0 bg-purple-50 border border-purple-200 border-l-[4px] border-l-purple-500 rounded-sm shadow-md p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-2 text-purple-800">
                    <CalendarDays className="w-5 h-5 shrink-0" />
                    <h2 className="text-sm font-black uppercase tracking-wide">Bekleyen İzin Onayları</h2>
                  </div>
                  <p className="text-purple-700 font-semibold text-xs sm:text-sm mt-1">
                    Onayınızı bekleyen <span className="inline-block bg-purple-200 px-2 py-0.5 rounded font-black border border-purple-300">{pendingLeaveCount}</span> adet izin talebi bulunmaktadır.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => router.push("/management/hr/approvals?tab=leaves")}
                  className="bg-purple-700 hover:bg-purple-800 text-white font-black text-xs uppercase tracking-wide px-4 py-3 rounded-md transition-colors shadow-sm flex items-center justify-center gap-2 shrink-0 w-full sm:w-auto"
                >
                  <UserCheck size={16} /> İZİNLERİ İNCELE
                </button>
              </div>
            )}
            {pendingAttendanceCount > 0 && (
              <div className="min-w-0 bg-orange-50 border border-orange-200 border-l-[4px] border-l-orange-500 rounded-sm shadow-md p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-2 text-orange-800">
                    <Clock3 className="w-5 h-5 shrink-0" />
                    <h2 className="text-sm font-black uppercase tracking-wide">Bekleyen Mesai Onayları</h2>
                  </div>
                  <p className="text-orange-700 font-semibold text-xs sm:text-sm mt-1">
                    Onayınızı bekleyen <span className="inline-block bg-orange-200 px-2 py-0.5 rounded font-black border border-orange-300">{pendingAttendanceCount}</span> adet mesai düzeltme talebi bulunmaktadır.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => router.push("/management/hr/approvals?tab=attendance")}
                  className="bg-orange-700 hover:bg-orange-800 text-white font-black text-xs uppercase tracking-wide px-4 py-3 rounded-md transition-colors shadow-sm flex items-center justify-center gap-2 shrink-0 w-full sm:w-auto"
                >
                  <UserCheck size={16} /> MESAİLERİ İNCELE
                </button>
              </div>
            )}
          </div>
        )}

        {/* ÜST SATIR: SOL DEPO LOG (8) / SAĞ GÜNLÜK EKSİK PARÇA (4) */}
        <div className="grid w-full grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <WarehouseLogsSection recentPutawayLogs={data?.recentPutawayLogs || []} />
          <MissingPartsSummarySection summary={data?.missingPartsSummary} />
        </div>

        {/* ALT SATIR: SOL KARGO (4) / SAĞ TRANSFER (8) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full items-start mt-2">
          <CargoOverviewSection
            cargoDistribution={data?.cargoDistribution || []}
            recentCargoSessions={data?.recentCargoSessions || []}
          />
          <TransferCenterSection
            recentTransfers={data?.recentTransfers || []}
            getStatusStyle={getStatusStyle}
            getStatusText={getStatusText}
          />
        </div>

        {/* 2. SATIR: SOL ÜRÜN/KOLİ (7) / SAĞ OPERASYON ÖZETİ (5) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full items-start mt-2">
          <CatalogActivitySection />
          <OperationsPulseSection recentPutawayLogs={data?.recentPutawayLogs || []} />
        </div>
      </main>
      <Footer />
    </div>
  );
}
"use client";

import {
  RefreshCw,
  Clock3,
  CalendarDays,
  CheckCircle2,
  LogIn,
  UsersRound,
  Activity,
  Wifi,
} from "lucide-react";

import { HeaderStat } from "./AttendanceBadges";

interface AttendanceHeaderProps {
  currentDate: string;
  currentTime: string;
  loading: boolean;
  isRefreshing: boolean;
  canFetch: boolean;
  stats: {
    total: number;
    inside: number;
    completed: number;
    leaves: number;
  };
  fetchRecords: (showRefreshAnim?: boolean) => Promise<void>;
}

export default function AttendanceHeader({
  currentDate,
  currentTime,
  loading,
  isRefreshing,
  canFetch,
  stats,
  fetchRecords,
}: AttendanceHeaderProps) {
  return (
    <div className="relative shrink-0 overflow-hidden bg-[#0F172B]">
      <div className="absolute inset-x-0 top-0 h-[2px] bg-[#dc3545]" />

      <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-[#dc3545]/[0.055] blur-3xl" />

      <div className="relative px-4 py-4 sm:px-5 lg:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* HEADER TITLE */}

          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.07]">
              <Activity
                size={21}
                strokeWidth={2.1}
                className="text-[#ff6075]"
              />
            </div>

            <div className="min-w-0">
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <span className="text-[9px] font-extrabold uppercase tracking-[0.17em] text-slate-400">
                  PERSONEL TAKİP SİSTEMİ
                </span>

                <span className="inline-flex items-center gap-1.5 rounded border border-emerald-500/20 bg-emerald-500/10 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-emerald-400">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                  CANLI
                </span>
              </div>

              <h2 className="truncate text-[15px] font-black uppercase tracking-[0.025em] text-white sm:text-[16px]">
                Günlük Mesai Hareketleri
              </h2>

              <div className="mt-1 flex items-center gap-1.5 text-[10px] font-medium text-slate-400">
                <CalendarDays size={11} />
                <span>{currentDate}</span>
              </div>
            </div>
          </div>

          {/* HEADER RIGHT */}

          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden xl:flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.05] px-3 py-2">
              <Wifi size={13} className="text-emerald-400" />

              <div>
                <div className="text-[8px] font-bold uppercase tracking-wider text-slate-500">
                  SİSTEM
                </div>

                <div className="text-[10px] font-extrabold text-slate-200">
                  ANLIK TAKİP
                </div>
              </div>
            </div>

            <div className="flex min-w-[84px] items-center gap-2.5 rounded-lg border border-white/10 bg-white/[0.05] px-3 py-2">
              <Clock3 size={15} className="text-slate-400" />

              <div>
                <div className="text-[8px] font-bold uppercase tracking-wider text-slate-500">
                  SAAT
                </div>

                <div className="text-[14px] font-black leading-tight text-white tabular-nums">
                  {currentTime}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void fetchRecords(true)}
              disabled={loading || isRefreshing || !canFetch}
              title="Mesai kayıtlarını yenile"
              aria-label="Mesai kayıtlarını yenile"
              className="group flex h-[42px] w-[42px] items-center justify-center rounded-lg border border-white/15 bg-white/[0.07] text-slate-300 transition-all duration-200 hover:border-[#dc3545] hover:bg-[#dc3545] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw
                size={17}
                strokeWidth={2.3}
                className={`transition-transform duration-300 ${
                  loading || isRefreshing
                    ? "animate-spin"
                    : "group-hover:rotate-90"
                }`}
              />
            </button>
          </div>
        </div>

        {/* HEADER STATS */}

        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/10 pt-3 sm:grid-cols-4">
          <HeaderStat
            label="Toplam Kayıt"
            value={stats.total}
            icon={UsersRound}
          />

          <HeaderStat
            label="İçeride"
            value={stats.inside}
            icon={LogIn}
            accent
          />

          <HeaderStat
            label="Tamamlandı"
            value={stats.completed}
            icon={CheckCircle2}
          />

          <HeaderStat
            label="İzinli"
            value={stats.leaves}
            icon={CalendarDays}
          />
        </div>
      </div>
    </div>
  );
}

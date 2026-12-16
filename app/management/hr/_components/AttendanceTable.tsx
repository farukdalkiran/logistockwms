"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";

import { supabase } from "@/lib/supabase";

import {type GapResult} from "@/lib/attendance/monthly-gaps";
import {loadMonthlyGaps} from "@/lib/attendance/load-monthly-gaps";
import {monthlyCreditedHours,istanbulDate,type PublicHoliday} from "@/lib/attendance/day-coverage";

import type { AttendanceRecord, MonthlyRecord } from "@/app/management/hr/_components/attendance-table/types";
import {
  PAGE_SIZE,
  getDateRanges,
  formatTime,
  formatDate,
  isLeaveStatus,
  getLateMinutes,
} from "@/app/management/hr/_components/attendance-table/helpers";
import AttendanceHeader from "@/app/management/hr/_components/attendance-table/AttendanceHeader";
import {
  AttendanceLegendBar,
  AttendanceErrorBar,
  AttendanceFooter,
} from "@/app/management/hr/_components/attendance-table/AttendanceBars";
import AttendanceGrid from "@/app/management/hr/_components/attendance-table/AttendanceGrid";
import GapDetailModal from "@/app/management/hr/_components/attendance-table/GapDetailModal";

/* =============================================
   TYPES
============================================= */

interface AttendanceTableProps {
  branchId: string | null;
  isDeveloper?: boolean;
}

/* =============================================
   MAIN COMPONENT
============================================= */

export default function AttendanceTable({
  branchId,
  isDeveloper = false,
}: AttendanceTableProps) {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);

  const [monthlyTotals, setMonthlyTotals] = useState<Record<string, number>>(
    {},
  );

  const [monthlyLates, setMonthlyLates] = useState<Record<string, number>>({});
  const [monthlyGaps,setMonthlyGaps]=useState<Record<string,GapResult>>({});
  const [selectedGap, setSelectedGap] = useState<{ name: string; gaps: GapResult } | null>(null);

  const [holidays,setHolidays]=useState<PublicHoliday[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const requestIdRef = useRef(0);
  // Holidays change rarely; cache per month to avoid extra Supabase calls for
  // every attendance Realtime event. Refresh page to see newly saved holidays.
  const holidayCacheRef=useRef<{month:string;fetchedAt:number;data:PublicHoliday[]} | null>(null);

  const canFetch = isDeveloper || (!!branchId && branchId !== "GLOBAL");
  /* ===========================================
     CLOCK
  =========================================== */

  useEffect(() => {
    setNow(new Date());

    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => window.clearInterval(interval);
  }, []);

  /* ===========================================
     DATA FETCH
  =========================================== */

  const fetchRecords = useCallback(
    async (showRefreshAnim = false) => {
      const requestId = ++requestIdRef.current;

      if (!canFetch) {
        setRecords([]);
        setHolidays([]);
        setMonthlyTotals({});
        setMonthlyLates({});
        setMonthlyGaps({});
        setError(null);
        setLoading(false);
        setIsRefreshing(false);
        return;
      }

      if (showRefreshAnim) {
        setIsRefreshing(true);
      } else {
        setLoading(true);
      }

      setError(null);

      const { todayStart, tomorrowStart, monthStart, nextMonthStart } =
        getDateRanges();

      try {
        let dailyQuery = supabase
          .from("attendance")
          .select(
            `
            id,
            employee_id,
            check_in_time,
            check_out_time,
            check_in_device_code,
            check_out_device_code,
            check_in_device:wms_devices!attendance_check_in_device_id_fkey(device_type),
            check_out_device:wms_devices!attendance_check_out_device_id_fkey(device_type),
            check_in_scan_branch_id,
            check_out_scan_branch_id,
            check_in_scan_branch:branches!attendance_check_in_scan_branch_id_fkey(name),
            check_out_scan_branch:branches!attendance_check_out_scan_branch_id_fkey(name),
            break_hours,
            working_hours,
            status,
            employees!attendance_employee_id_fkey (
              full_name,
              position_title,
              device_token,
              employment_date,
              is_active
            )
          `,
          )
          .gte("check_in_time", todayStart)
          .lt("check_in_time", tomorrowStart)
          .order("check_in_time", { ascending: false });

        if (branchId && branchId !== "GLOBAL") {
          dailyQuery = dailyQuery.eq("branch_id", branchId);
        }

        const { data: dailyData, error: dailyError } = await dailyQuery;

        if (dailyError) throw dailyError;

        const monthlyData: MonthlyRecord[] = [];

        // Supabase varsayılan satır limitinden
        // etkilenmemek için aylık kayıtları
        // parçalar halinde topluyoruz.
        for (let from = 0; ; from += PAGE_SIZE) {
          let monthlyQuery = supabase
            .from("attendance")
            .select("employee_id, working_hours, check_in_time, check_out_time, status")
            .gte("check_in_time", monthStart)
            .lt("check_in_time", nextMonthStart)
            // Pre-entered future public holidays must not inflate today's
            // accumulated monthly hours before the holiday has started.
            .lte("check_in_time", new Date().toISOString())
            .order("check_in_time", { ascending: true })
            .order("id", { ascending: true })
            .range(from, from + PAGE_SIZE - 1);

          if (branchId && branchId !== "GLOBAL") {
            monthlyQuery = monthlyQuery.eq("branch_id", branchId);
          }

          const { data: monthlyPage, error: monthlyError } = await monthlyQuery;

          if (monthlyError) throw monthlyError;

          const page = (monthlyPage ?? []) as MonthlyRecord[];

          monthlyData.push(...page);

          if (page.length < PAGE_SIZE) break;

          if (requestId !== requestIdRef.current) return;
        }

        const monthKey=istanbulDate(monthStart).slice(0,7);
        let currentHolidays:PublicHoliday[]=[];
        const cached=holidayCacheRef.current;
        if(cached && cached.month===monthKey && Date.now()-cached.fetchedAt<30*60*1000){
          currentHolidays=cached.data;
        } else {
          const {data:holidayData,error:holidayError}=await supabase.from("wms_public_holidays")
            .select("id,holiday_date,title,period,start_time,end_time,credited_hours")
            .gte("holiday_date",istanbulDate(monthStart))
            .lt("holiday_date",istanbulDate(nextMonthStart))
            .lte("holiday_date",istanbulDate(new Date().toISOString()));
          if(holidayError)throw holidayError;
          currentHolidays=(holidayData??[]) as PublicHoliday[];
          holidayCacheRef.current={month:monthKey,fetchedAt:Date.now(),data:currentHolidays};
        }
        const totals: Record<string, number> = {};
        const lates: Record<string, number> = {};

        for (const row of monthlyData) {
          const id = row.employee_id;

          if (!id) continue;

          if (!(id in totals)) totals[id] = 0;
          if (!(id in lates)) lates[id] = 0;

          const hours = Number(row.working_hours ?? 0);

          if (Number.isFinite(hours)) {
            totals[id] += hours;
          }

          if (row.check_in_time && !isLeaveStatus(row.status)) {
            const minutes = getLateMinutes(row.check_in_time);

            if (minutes !== null && minutes > 495) {
              lates[id] += 1;
            }
          }
        }

        const byEmployee=new Map<string,MonthlyRecord[]>();
        for(const entry of monthlyData){
          if(!byEmployee.has(entry.employee_id))byEmployee.set(entry.employee_id,[]);
          byEmployee.get(entry.employee_id)!.push(entry);
        }
        for(const [employeeId,entries] of byEmployee) {
          totals[employeeId]=monthlyCreditedHours(currentHolidays,entries);
          totals[employeeId]=Math.round(totals[employeeId]*100)/100;
        }
        if (requestId !== requestIdRef.current) return;

        const dailyRecords=(dailyData??[]) as unknown as AttendanceRecord[];
        const staff=[...new Map(dailyRecords.filter(r=>r.employees).map(r=>[r.employee_id,{id:r.employee_id,employment_date:r.employees!.employment_date,is_active:r.employees!.is_active}] as const)).values()];
        let gaps:Record<string,GapResult>={};
        try {
          gaps=await loadMonthlyGaps(supabase,staff,istanbulDate(todayStart),monthlyData);
        } catch(gapError) {console.error("[WMS_ATTENDANCE_GAPS]",gapError);}
        if(requestId!==requestIdRef.current)return;
        setMonthlyGaps(gaps);
        setHolidays(currentHolidays);
        setRecords(dailyRecords);
        setMonthlyTotals(totals);
        setMonthlyLates(lates);
      } catch (err) {
        if (requestId !== requestIdRef.current) return;
        setMonthlyGaps({});

        console.error("[WMS_ATTENDANCE_ERROR]", err);

        setError(
          "Mesai kayıtları alınırken bir sorun oluştu. Lütfen tekrar deneyin.",
        );
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [branchId, canFetch],
  );

  /* ===========================================
     REALTIME
  =========================================== */

  useEffect(() => {
    void fetchRecords();

    const handleRefresh = () => {
      void fetchRecords(true);
    };

    window.addEventListener("refresh-wms-attendance", handleRefresh);

    if (!canFetch) {
      return () => {
        window.removeEventListener("refresh-wms-attendance", handleRefresh);
        requestIdRef.current++;
      };
    }

    const realtimeFilter =
      branchId && branchId !== "GLOBAL"
        ? `branch_id=eq.${branchId}`
        : undefined;

    let realtimeRefreshTimer: number | null = null;
    const scheduleRealtimeRefresh = () => {
      if (realtimeRefreshTimer !== null || document.visibilityState !== "visible") return;
      // Batch multi-employee holiday / leave writes into a single read.
      realtimeRefreshTimer = window.setTimeout(() => {
        realtimeRefreshTimer = null;
        void fetchRecords(true);
      }, 2500);
    };
    const channel = supabase
      .channel(`attendance_realtime_${branchId ?? "GLOBAL"}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "attendance",
          ...(realtimeFilter ? { filter: realtimeFilter } : {}),
        },
        () => {
          scheduleRealtimeRefresh();
        },
      )
      .subscribe();

    return () => {
      window.removeEventListener("refresh-wms-attendance", handleRefresh);
      if (realtimeRefreshTimer !== null) window.clearTimeout(realtimeRefreshTimer);
      requestIdRef.current++;
      void supabase.removeChannel(channel);
    };
  }, [fetchRecords, branchId, canFetch]);

  /* ===========================================
     SORTING & STATS
  =========================================== */

  const sortedRecords = useMemo(() => {
    const regular = records.filter((record) => !isLeaveStatus(record.status));

    const leaves = records.filter((record) => isLeaveStatus(record.status));

    return [...regular, ...leaves];
  }, [records]);

  const stats = useMemo(() => {
    const regular = records.filter((record) => !isLeaveStatus(record.status));

    return {
      total: records.length,
      inside: regular.filter((record) => !record.check_out_time).length,
      completed: regular.filter((record) => !!record.check_out_time).length,
      leaves: records.filter((record) => isLeaveStatus(record.status)).length,
    };
  }, [records]);

  const todayHoliday=holidays.find(h=>h.holiday_date===istanbulDate(new Date().toISOString()));
  const currentTime = now ? formatTime(now.toISOString()) : "--:--";

  const currentDate = now ? formatDate(now) : "Tarih yükleniyor";

  /* ===========================================
     RENDER
  =========================================== */

  return (
    <section className="flex w-full min-w-0 flex-col rounded-[5px] border border-slate-200 bg-white shadow-sm">
      {todayHoliday && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-[11px] font-semibold text-amber-900">
          <span>Resmî tatil: <strong>{todayHoliday.title}</strong> · {todayHoliday.start_time.slice(0,5)}–{todayHoliday.end_time.slice(0,5)}</span>
          <span className="rounded border border-amber-300 bg-white px-2 py-1 font-bold">{todayHoliday.credited_hours} saat · gerçek girişler korunur</span>
        </div>
      )}

      {/* =====================================
          DARK HEADER
      ===================================== */}

      <AttendanceHeader
        currentDate={currentDate}
        currentTime={currentTime}
        loading={loading}
        isRefreshing={isRefreshing}
        canFetch={canFetch}
        stats={stats}
        fetchRecords={fetchRecords}
      />

      {/* =====================================
          INFO & LEGEND
      ===================================== */}

      <AttendanceLegendBar recordCount={records.length} />

      {/* =====================================
          ERROR
      ===================================== */}

      {error && (
        <AttendanceErrorBar error={error} fetchRecords={fetchRecords} />
      )}

      {/* =====================================
          TABLE
      ===================================== */}

      <AttendanceGrid
        loading={loading}
        error={error}
        records={records}
        sortedRecords={sortedRecords}
        monthlyTotals={monthlyTotals}
        monthlyLates={monthlyLates}
        monthlyGaps={monthlyGaps}
        setSelectedGap={setSelectedGap}
      />

      {/* =====================================
          FOOTER
      ===================================== */}

      {selectedGap && (
        <GapDetailModal
          selectedGap={selectedGap}
          setSelectedGap={setSelectedGap}
        />
      )}

      <AttendanceFooter recordCount={records.length} />

          </section>
  );
}
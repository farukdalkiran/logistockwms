"use client";

import { CalendarDays } from "lucide-react";

import { gapCount, type GapResult } from "@/lib/attendance/monthly-gaps";

import type { AttendanceRecord, SelectedGap } from "./types";
import {
  formatTime,
  formatHours,
  isLeaveStatus,
  getRoleType,
  getLeaveName,
} from "./helpers";
import {
  AttendanceDeviceCell,
  EntryIndicator,
  LateBadge,
  RoleAvatar,
} from "./AttendanceBadges";

interface AttendanceRowProps {
  record: AttendanceRecord;
  index: number;
  monthlyTotals: Record<string, number>;
  monthlyLates: Record<string, number>;
  monthlyGaps: Record<string, GapResult>;
  setSelectedGap: (value: SelectedGap | null) => void;
}

export default function AttendanceRow({
  record,
  index,
  monthlyTotals,
  monthlyLates,
  monthlyGaps,
  setSelectedGap,
}: AttendanceRowProps) {
  const roleType = getRoleType(record.employees?.position_title);

  const employeeId = record.employee_id;

  const monthlyTotal = monthlyTotals[employeeId] ?? 0;

  const monthlyLate = monthlyLates[employeeId] ?? 0;
  const gaps=monthlyGaps[employeeId];

  const isLeave = isLeaveStatus(record.status);

  const leaveText = getLeaveName(record.status);

  const isMedicalLeave = leaveText === "SAĞLIK RAPORU";

  return (
    <tr
      className={`group transition-colors duration-150 hover:bg-[#f1f5f9] ${
        index % 2 === 0 ? "bg-white" : "bg-[#fafbfd]"
      }`}
    >
      {/* PERSONNEL */}

      <td className="border-b border-r border-slate-100 px-2 py-1.5">
        <div className="flex items-center gap-2">
          <RoleAvatar role={roleType} />

          <div className="min-w-0">
            <div
              title={record.employees?.full_name ?? "Bilinmeyen Personel"}
              className="max-w-[175px] truncate text-[11px] font-extrabold uppercase tracking-[0.015em] text-[#0F172B]"
            >
              {record.employees?.full_name || "BİLİNMEYEN PERSONEL"}
            </div>

            <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
              {roleType === "DEVELOPER" && (
                <span className="h-1.5 w-1.5 rounded-full bg-violet-500" />
              )}

              <span
                className={`min-w-0 max-w-[170px] truncate text-[9px] font-bold uppercase tracking-wide ${
                  roleType === "DEVELOPER"
                    ? "text-violet-600"
                    : roleType === "MANAGER"
                      ? "text-red-600"
                      : "text-slate-400"
                }`}
              >
                {record.employees?.position_title || "PERSONEL"}
              </span>
            </div>
          </div>
        </div>
      </td>

      {/* LEAVE OR WORKING RECORD */}

      {isLeave ? (
        <td
          colSpan={5}
          className="border-b border-r border-slate-100 px-1 py-2 text-center"
        >
          <div
            className={`mx-auto flex max-w-[340px] items-center justify-center gap-2 rounded-[5px] border px-2 py-1.5 ${
              leaveText === "RESMÎ TATİL"
                ? "border-amber-200 bg-amber-50 text-amber-800"
                : isMedicalLeave
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-blue-200 bg-blue-50 text-blue-700"
            }`}
          >
            <CalendarDays size={15} strokeWidth={2.1} />

            <span className="text-[10px] font-extrabold uppercase tracking-wider">
              {leaveText} · {formatTime(record.check_in_time)}–{formatTime(record.check_out_time)}
              <span className="ml-2 rounded-[5px] border border-current/20 bg-white/70 px-1.5 py-0.5 font-mono">{formatHours(record.working_hours)}</span>
            </span>
          </div>
        </td>
      ) : (
        <>
          {/* CHECK IN */}

          <td className="border-b border-r border-slate-100 px-1 py-2 text-center">
            <div className="inline-flex min-w-0 items-center justify-center gap-1">
              <EntryIndicator time={record.check_in_time} />
              <span className="text-[12px] font-extrabold text-slate-800 tabular-nums">
                {formatTime(record.check_in_time)}
              </span>
            </div>
          </td>

          {/* CHECK OUT */}

          <td className="border-b border-r border-slate-100 px-1 py-2 text-center">
            {record.check_out_time ? (
              <span className="text-[12px] font-bold text-slate-700 tabular-nums">{formatTime(record.check_out_time)}</span>
            ) : (
              <span className="text-[12px] font-bold text-slate-300">--:--</span>
            )}
          </td>

          {/* BREAK */}

          <td className="border-b border-r border-slate-100 px-1 py-2 text-center">
            <span className="text-[11px] font-bold text-amber-700 tabular-nums">
              {formatHours(record.break_hours ?? 0)}
            </span>
          </td>

          {/* DAILY HOURS */}

          <td className="border-b border-r border-slate-100 px-1 py-2 text-center">
            <span className="inline-flex min-w-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 px-1 py-1 text-[11px] font-extrabold text-slate-700 tabular-nums">
              {record.working_hours !== null &&
              record.working_hours !== undefined
                ? formatHours(record.working_hours)
                : "--"}
            </span>
          </td>

          {/* LATE VIOLATIONS */}

          <td className="border-b border-r border-slate-100 px-1 py-2 text-center">
            <LateBadge count={monthlyLate} />
          </td>
        </>
      )}

      {/* MONTHLY HOURS */}

      <td className="border-b border-r border-[#e2e8f0] bg-[#f1f5f9]/70 px-1 py-2 text-center group-hover:bg-[#e7edf5]">
        <div className="inline-flex items-center justify-center gap-1.5">
          <span className="text-[12px] font-black text-[#0F172B] tabular-nums">
            {formatHours(monthlyTotal)}
          </span>
        </div>
      </td>

      <td className="border-b border-r border-slate-100 px-0.5 py-1 text-center">
        {gaps ? (
          <button
            type="button"
            disabled={!gapCount(gaps)}
            onClick={() => setSelectedGap({ name: record.employees?.full_name || "Bilinmeyen personel", gaps })}
            title={gapCount(gaps) ? "Eksik gün ve çıkış detaylarını görüntüle" : "Eksik kayıt yok"}
            aria-label={`${record.employees?.full_name || "Personel"} · ${gapCount(gaps)} eksik kayıt ayrıntısı`}
            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[10px] font-black tabular-nums transition-all ${gapCount(gaps) ? "cursor-pointer border-red-300 bg-red-50 text-red-700 shadow-sm ring-2 ring-red-100 hover:scale-110 hover:border-red-400 hover:bg-red-100 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-200" : "cursor-default border-slate-200 bg-slate-50 text-slate-400"}`}
          >
            {gapCount(gaps)}
          </button>
        ) : <span title="Kapsam dışı veya veri alınamadı" className="text-[10px] text-slate-400">—</span>}
      </td>
      {/* DEVICE */}

      <td className="border-b border-slate-100 px-1.5 py-1.5 text-center">
        <AttendanceDeviceCell record={record} />
      </td>
    </tr>
  );
}

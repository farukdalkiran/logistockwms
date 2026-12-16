"use client";

import {
  RefreshCw,
  Coffee,
  CalendarDays,
  AlertTriangle,
  LogIn,
  LogOut,
  Timer,
  SearchX,
  Monitor,
} from "lucide-react";

import type { GapResult } from "@/lib/attendance/monthly-gaps";

import type { AttendanceRecord, SelectedGap } from "./types";
import AttendanceRow from "./AttendanceRow";

interface AttendanceGridProps {
  loading: boolean;
  error: string | null;
  records: AttendanceRecord[];
  sortedRecords: AttendanceRecord[];
  monthlyTotals: Record<string, number>;
  monthlyLates: Record<string, number>;
  monthlyGaps: Record<string, GapResult>;
  setSelectedGap: (value: SelectedGap | null) => void;
}

export default function AttendanceGrid({
  loading,
  error,
  records,
  sortedRecords,
  monthlyTotals,
  monthlyLates,
  monthlyGaps,
  setSelectedGap,
}: AttendanceGridProps) {
  return (
    <div className="w-full min-w-0 overflow-x-auto bg-white">
      <table className="w-full min-w-[690px] table-fixed border-separate border-spacing-0 text-left">
        {/* TABLE HEADER */}

        <thead>
          <tr className="bg-slate-100">
            <th className="w-[24%] border-b border-r border-slate-200 bg-slate-100 px-2 py-2 text-left">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                Personel Bilgisi
              </span>
            </th>

            <th className="w-[9%] border-b border-r border-slate-200 bg-slate-100 px-1 py-2 text-center">
              <span className="inline-flex items-center justify-center gap-0.5 whitespace-nowrap text-[9px] font-extrabold uppercase tracking-wider text-slate-600">
                <LogIn size={12} className="hidden 2xl:inline" />
                Giriş
              </span>
            </th>

            <th className="w-[9%] border-b border-r border-slate-200 bg-slate-100 px-1 py-2 text-center">
              <span className="inline-flex items-center justify-center gap-0.5 whitespace-nowrap text-[9px] font-extrabold uppercase tracking-wider text-slate-600">
                <LogOut size={12} className="hidden 2xl:inline" />
                Çıkış
              </span>
            </th>

            <th className="w-[7%] border-b border-r border-slate-200 bg-slate-100 px-1 py-2 text-center">
              <span className="inline-flex items-center justify-center gap-0.5 whitespace-nowrap text-[9px] font-extrabold uppercase tracking-wider text-amber-700">
                <Coffee size={12} className="hidden 2xl:inline" />
                Mola
              </span>
            </th>

            <th className="w-[9%] border-b border-r border-slate-200 bg-slate-100 px-1 py-2 text-center">
              <span className="inline-flex items-center justify-center gap-0.5 whitespace-nowrap text-[9px] font-extrabold uppercase tracking-wider text-slate-600">
                <Timer size={12} className="hidden 2xl:inline" />
                Günlük
              </span>
            </th>

            <th className="w-[7%] border-b border-r border-slate-200 bg-slate-100 px-1 py-2 text-center">
              <span className="inline-flex items-center justify-center gap-0.5 whitespace-nowrap text-[9px] font-extrabold uppercase tracking-wider text-slate-600">
                <AlertTriangle size={12} className="hidden text-[#dc3545] 2xl:inline" />
                İhlal
              </span>
            </th>

            <th className="w-[10%] border-b border-r border-[#cdd5e1] bg-[#e7ecf3] px-1 py-2 text-center">
              <span className="inline-flex items-center justify-center gap-0.5 whitespace-nowrap text-[9px] font-black uppercase tracking-wider text-[#0F172B]">
                <CalendarDays size={12} className="hidden 2xl:inline" />
                Aylık
              </span>
            </th>

            <th title="Geçmiş hafta içi eksik gün ve çıkışlar" className="w-[6%] border-b border-r border-slate-200 bg-slate-100 px-0.5 py-2 text-center">
              <span className="text-[9px] font-extrabold uppercase text-slate-600">Eksik Gün</span>
            </th>
            <th className="w-[19%] border-b border-slate-200 bg-slate-100 px-1 py-2 text-center">
              <span className="inline-flex items-center justify-center gap-1 text-[9px] font-extrabold uppercase tracking-wider text-violet-700">
                <Monitor size={11} />
                Cihaz
              </span>
            </th>
          </tr>
        </thead>

        {/* TABLE BODY */}

        <tbody>
          {loading && records.length === 0 ? (
            <tr>
              <td colSpan={9} className="px-5 py-24 text-center">
                <div className="flex flex-col items-center justify-center gap-4">
                  <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-slate-200 bg-slate-50">
                    <RefreshCw
                      size={23}
                      className="animate-spin text-[#dc3545]"
                    />
                  </div>

                  <div>
                    <div className="text-[12px] font-extrabold uppercase tracking-wide text-slate-700">
                      Mesai kayıtları yükleniyor
                    </div>

                    <div className="mt-1.5 text-[11px] text-slate-400">
                      Personel verileri hazırlanıyor...
                    </div>
                  </div>
                </div>
              </td>
            </tr>
          ) : !error && sortedRecords.length === 0 ? (
            <tr>
              <td colSpan={9} className="px-5 py-24 text-center">
                <div className="flex flex-col items-center justify-center gap-3">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-300">
                    <SearchX size={28} strokeWidth={1.6} />
                  </div>

                  <div>
                    <div className="text-[12px] font-extrabold uppercase tracking-wide text-slate-700">
                      Henüz Mesai Kaydı Bulunmuyor
                    </div>

                    <p className="mt-1.5 text-[11px] font-medium text-slate-400">
                      Bugün için personel hareketi kaydedilmedi.
                    </p>
                  </div>
                </div>
              </td>
            </tr>
          ) : (
            sortedRecords.map((record, index) => (
              <AttendanceRow
                key={record.id}
                record={record}
                index={index}
                monthlyTotals={monthlyTotals}
                monthlyLates={monthlyLates}
                monthlyGaps={monthlyGaps}
                setSelectedGap={setSelectedGap}
              />
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

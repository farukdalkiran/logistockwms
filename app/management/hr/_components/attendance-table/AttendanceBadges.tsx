import {
  UserRound,
  ShieldCheck,
  Code2,
  Monitor,
  Smartphone,
} from "lucide-react";

import type { AttendanceRecord, RoleType } from "./types";
import {
  workstationName,
  relationDeviceType,
  relationBranchName,
  getLateMinutes,
} from "./helpers";

export function AttendanceDeviceCell({ record }: { record: AttendanceRecord }) {
  // The most recent punch decides which workstation branch is shown.
  const isCheckOut = !!record.check_out_time;
  const branch = isCheckOut
    ? relationBranchName(record.check_out_scan_branch) || relationBranchName(record.check_in_scan_branch)
    : relationBranchName(record.check_in_scan_branch);
  const code = isCheckOut
    ? record.check_out_device_code || record.check_in_device_code
    : record.check_in_device_code;
  const deviceType = isCheckOut
    ? relationDeviceType(record.check_out_device) || relationDeviceType(record.check_in_device)
    : relationDeviceType(record.check_in_device);
  // Mobil cihaz kayıtları Anatolium deposu kapsamında gösterilir.
  const label =
    deviceType === "mobile"
      ? "Anatolium"
      : deviceType === "tablet"
        ? "Tablet"
        : workstationName(code) || branch || (code ? `PC ${code}` : null);
  if (!label) return <span className="text-[10px] text-slate-300">—</span>;

  return (
    <span
      title={`${isCheckOut ? "Son çıkış" : "Son giriş"} · ${label}`}
      className="inline-flex h-[22px] max-w-full min-w-0 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 text-[9px] font-bold text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,.04)]"
    >
      {deviceType === "mobile" ? (
        <Smartphone size={11} className="shrink-0 text-slate-500" />
      ) : (
        <Monitor size={11} className="shrink-0 text-slate-500" />
      )}
      <span className="truncate">{label}</span>
    </span>
  );
}

/* =============================================
   REUSABLE COMPONENTS
============================================= */

export function EntryIndicator({ time }: { time: string | null }) {
  const minutes = getLateMinutes(time);

  if (minutes === null) {
    return <span className="h-2 w-2 shrink-0 rounded-full bg-slate-300" />;
  }

  let color = "bg-emerald-500";
  let label = "Zamanında giriş";

  if (minutes > 495) {
    color = "bg-[#dc3545]";
    label = "Geç giriş - 08:15 sonrası";
  } else if (minutes >= 491) {
    color = "bg-amber-500";
    label = "Tolerans sınırı - 08:11 / 08:15";
  }

  return (
    <span
      title={label}
      aria-label={label}
      className={`h-2 w-2 shrink-0 rounded-full ring-4 ring-slate-100 ${color}`}
    />
  );
}

export function LateBadge({ count }: { count: number }) {
  if (count === 0) {
    return (
      <span className="inline-flex min-w-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-400 tabular-nums">
        0
      </span>
    );
  }

  let style = "border-emerald-200 bg-emerald-50 text-emerald-700";
  let dot = "bg-emerald-500";

  if (count === 4) {
    style = "border-amber-200 bg-amber-50 text-amber-700";
    dot = "bg-amber-500";
  }

  if (count >= 5) {
    style = "border-red-200 bg-red-50 text-red-700";
    dot = "bg-red-500";
  }

  return (
    <span
      title={`${count} geç giriş kaydı`}
      className={`inline-flex min-w-0 items-center justify-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-extrabold tabular-nums ${style}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {count}
    </span>
  );
}

export function RoleAvatar({ role }: { role: RoleType }) {
  if (role === "DEVELOPER") {
    return (
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-violet-200 bg-violet-50 text-violet-700">
        <Code2 size={17} strokeWidth={2.2} />
      </div>
    );
  }

  if (role === "MANAGER") {
    return (
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-[#b91c1c]">
        <ShieldCheck size={17} strokeWidth={2.2} />
      </div>
    );
  }

  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-600">
      <UserRound size={17} strokeWidth={2.1} />
    </div>
  );
}

export function HeaderStat({
  label,
  value,
  icon: Icon,
  accent = false,
}: {
  label: string;
  value: string | number;
  icon: React.ElementType;
  accent?: boolean;
}) {
  return (
    <div className="flex min-w-[94px] items-center gap-2.5 rounded-lg border border-white/10 bg-white/[0.055] px-3 py-2">
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
          accent
            ? "bg-[#dc3545]/15 text-[#ff697b]"
            : "bg-white/10 text-slate-300"
        }`}
      >
        <Icon size={15} strokeWidth={2} />
      </div>

      <div className="min-w-0">
        <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
          {label}
        </div>

        <div className="mt-0.5 text-[13px] font-extrabold leading-none text-white tabular-nums">
          {value}
        </div>
      </div>
    </div>
  );
}

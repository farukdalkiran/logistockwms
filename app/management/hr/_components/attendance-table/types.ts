import type { GapResult } from "@/lib/attendance/monthly-gaps";

export interface Employee {
  full_name: string | null;
  position_title: string | null;
  device_token?: string | null;
  employment_date: string | null;
  is_active: boolean;
}

export interface AttendanceRecord {
  id: string;
  employee_id: string;
  check_in_time: string | null;
  check_out_time: string | null;
  check_in_device_code?: string | null;
  check_out_device_code?: string | null;
  check_in_device?: { device_type: string | null } | { device_type: string | null }[] | null;
  check_out_device?: { device_type: string | null } | { device_type: string | null }[] | null;
  check_in_scan_branch_id?: string | null;
  check_out_scan_branch_id?: string | null;
  check_in_scan_branch?: { name: string } | { name: string }[] | null;
  check_out_scan_branch?: { name: string } | { name: string }[] | null;
  break_hours: number | string | null;
  working_hours: number | string | null;
  status: string | null;
  employees: Employee | null;
}

export interface MonthlyRecord {
  employee_id: string;
  working_hours: number | string | null;
  check_in_time: string | null;
  check_out_time: string | null;
  status: string | null;
}

export type RoleType = "DEVELOPER" | "MANAGER" | "PERSONNEL";

export type SelectedGap = { name: string; gaps: GapResult };

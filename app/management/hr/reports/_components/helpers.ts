export type ProfileData = {
  id: string;
  full_name: string;
  branch_id: string;
  role: string;
  branch_name?: string;
};

export type ReportTab = "MONTHLY" | "DAILY";

export type KpiData = {
  totalHours: number;
  totalLeaves: number;
  employeeCount: number;
};

export const months = [
  "OCAK",
  "ŞUBAT",
  "MART",
  "NİSAN",
  "MAYIS",
  "HAZİRAN",
  "TEMMUZ",
  "AĞUSTOS",
  "EYLÜL",
  "EKİM",
  "KASIM",
  "ARALIK",
];

export const formatTime = (iso: string) =>
  iso
    ? new Date(iso).toLocaleTimeString("tr-TR", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "--:--";
export const formatDateStr = (iso: string) =>
  iso
    ? new Date(iso).toLocaleDateString("tr-TR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : "-";

export type EmployeeData = { id: string; full_name: string; branch_id: string; leave_balance: number; position_title: string; employment_date: string };
export type FeedbackData = { type: "success" | "error"; msg: string };

export type LeaveStep = "LOGIN" | "DASHBOARD" | "REQUEST_FORM";
export type LeaveCategory = "YILLIK" | "SAGLIK" | "MAZERET" | "UCRETSIZ" | "DIGER";
export type HalfDayPeriod = "MORNING" | "AFTERNOON";

export type LeaveStats = { seniority: number; totalEarned: number; totalUsed: number; usagePercentage: number };

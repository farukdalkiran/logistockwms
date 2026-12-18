/**
 * Mesai terminali çekirdeği (giriş/çıkış). Saf ve bağımlılıkları enjekte
 * edilir: veritabanı, cihaz çözümleyici ve saat dışarıdan verilir; böylece
 * kurallar gerçek Supabase olmadan test edilebilir.
 */
import { attendanceWindows, computeShiftHours, roundUpToQuarterHour } from "./shift-rules.ts";

export type ScanAction = "IN" | "OUT";

export type ScanDevice = { deviceId: string | null; deviceCode: string | null; branchId: string | null } | null;

export type ScanResult = {
  success: boolean;
  message: string;
  code:
    | "OK"
    | "INVALID_ID"
    | "INVALID_ACTION"
    | "UNKNOWN_EMPLOYEE"
    | "BRANCH_MISMATCH"
    | "ALREADY_CHECKED_IN"
    | "NO_OPEN_SHIFT"
    | "SYSTEM_ERROR";
  action?: ScanAction;
  employee?: { id: string; name: string; branchId: string | null };
  /** Gerçek okutma zamanı (ISO). */
  at?: string;
  netHours?: number;
  breakHours?: number;
};

export type ScanContext = {
  // Supabase sorgu zinciri; testlerde sahte istemci verilir.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Supabase ve test sahtesi aynı zincir API'sini paylaşır
  db: any;
  employeeId: string;
  action: ScanAction;
  /** Oturumun şube kapsamı. null = tüm şubeler (Developer/Admin/GLOBAL). */
  scopeBranchId: string | null;
  now?: Date;
  resolveDevice?: (branchId: string | null) => Promise<ScanDevice>;
};

const fail = (code: ScanResult["code"], message: string): ScanResult => ({ success: false, code, message });

export async function runAttendanceScan(ctx: ScanContext): Promise<ScanResult> {
  const { db, action, scopeBranchId } = ctx;
  const employeeId = String(ctx.employeeId ?? "").trim();
  if (!/^\d{5}$/.test(employeeId)) return fail("INVALID_ID", "LÜTFEN 5 HANELİ KİMLİK NUMARANIZI GİRİNİZ!");
  if (action !== "IN" && action !== "OUT") return fail("INVALID_ACTION", "GEÇERSİZ İŞLEM TİPİ");

  const { data: employee, error: employeeError } = await db
    .from("employees")
    .select("id, full_name, branch_id, is_active")
    .eq("id", employeeId)
    .eq("is_active", true)
    .maybeSingle();
  if (employeeError) throw employeeError;
  if (!employee) return fail("UNKNOWN_EMPLOYEE", "GEÇERSİZ VEYA PASİF PERSONEL KİMLİĞİ");

  if (scopeBranchId && employee.branch_id !== scopeBranchId) {
    return fail("BRANCH_MISMATCH", "GÜVENLİK İHLALİ: PERSONEL BU ŞUBEYE KAYITLI DEĞİL!");
  }

  const name = String(employee.full_name || "Personel");
  const upperName = name.toLocaleUpperCase("tr-TR");
  const branchId: string | null = scopeBranchId || employee.branch_id || null;
  const now = ctx.now ?? new Date();
  const { todayStart, tomorrowStart } = attendanceWindows(now);
  const actualIso = now.toISOString();
  const rounded = roundUpToQuarterHour(now);
  const identity = { id: String(employee.id), name, branchId };

  if (action === "IN") {
    // Günde tek gerçek giriş. İzin satırları (LEAVE_*) okutma sayılmaz; yarım gün
    // izinle aynı gün çalışılabilir. Geçmiş günlerin açık kayıtlarına dokunulmaz.
    const { data: existing, error: existingError } = await db
      .from("attendance")
      .select("id")
      .eq("employee_id", identity.id)
      .gte("check_in_time", todayStart)
      .lt("check_in_time", tomorrowStart)
      .not("status", "like", "LEAVE_%")
      .limit(1)
      .maybeSingle();
    if (existingError) throw existingError;
    if (existing) return { ...fail("ALREADY_CHECKED_IN", `HATA: ${upperName} BUGÜN ZATEN BİR KAYIT OLUŞTURMUŞ`), employee: identity, action };

    const device = ctx.resolveDevice ? await ctx.resolveDevice(branchId) : null;
    const { error: insertError } = await db.from("attendance").insert({
      employee_id: identity.id,
      branch_id: branchId,
      check_in_time: actualIso,
      rounded_check_in: rounded.toISOString(),
      check_in_device_id: device?.deviceId ?? null,
      check_in_device_code: device?.deviceCode ?? null,
      check_in_scan_branch_id: device?.branchId ?? branchId,
      status: "ON_TIME",
    });
    if (insertError) throw insertError;

    return { success: true, code: "OK", action, employee: identity, at: actualIso, message: `GİRİŞ BAŞARILI: ${upperName}` };
  }

  // Çıkış yalnızca bugünün açık gerçek kaydını kapatır; eski eksik çıkışlar yöneticiye kalır.
  const { data: open, error: openError } = await db
    .from("attendance")
    .select("id, check_in_time, rounded_check_in")
    .eq("employee_id", identity.id)
    .is("check_out_time", null)
    .gte("check_in_time", todayStart)
    .lt("check_in_time", tomorrowStart)
    .not("status", "like", "LEAVE_%")
    .order("check_in_time", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (openError) throw openError;
  if (!open) return { ...fail("NO_OPEN_SHIFT", `HATA: ${upperName} İÇİN AÇIK MESAİ KAYDI BULUNAMADI`), employee: identity, action };

  const roundedIn = new Date(open.rounded_check_in || open.check_in_time);
  const { breakHours, netHours } = computeShiftHours(roundedIn, rounded);
  const device = ctx.resolveDevice ? await ctx.resolveDevice(branchId) : null;
  const { error: updateError } = await db
    .from("attendance")
    .update({
      check_out_time: actualIso,
      rounded_check_out: rounded.toISOString(),
      check_out_device_id: device?.deviceId ?? null,
      check_out_device_code: device?.deviceCode ?? null,
      check_out_scan_branch_id: device?.branchId ?? branchId,
      break_hours: breakHours,
      working_hours: netHours,
    })
    .eq("id", open.id)
    // Eşzamanlı ikinci çıkış okutması kaydı ezmesin.
    .is("check_out_time", null);
  if (updateError) throw updateError;

  return {
    success: true,
    code: "OK",
    action,
    employee: identity,
    at: actualIso,
    netHours,
    breakHours,
    message: `ÇIKIŞ BAŞARILI: ${upperName} (${netHours.toFixed(1)} Saat Net Çalışma)`,
  };
}

"use server";

import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import {
  TERMINAL_SESSION_COOKIE,
  createTerminalSessionToken,
  terminalSessionCookieOptions,
} from "@/lib/terminal-session-token";
import { readTerminalSession } from "@/lib/terminal-employee-access";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

export type TerminalSessionInfo = {
  empId: string;
  empName: string;
  branchId: string | null;
  branchName: string;
};

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

type BranchRelation = { name: string | null } | { name: string | null }[] | null;
const relationName = (rel: BranchRelation) => (Array.isArray(rel) ? rel[0]?.name : rel?.name) ?? null;

/**
 * Personel kartı okutulduğunda terminal oturumunu SUNUCUDA başlatır.
 * Cihazdaki yönetici oturumu, personelin aktifliği ve şube eşleşmesi burada doğrulanır.
 */
export async function startTerminalSession(employeeId: string): Promise<Result<TerminalSessionInfo>> {
  try {
    const cleanId = typeof employeeId === "string" ? employeeId.trim() : "";
    if (!/^\d{5}$/.test(cleanId)) return { ok: false, error: "Lütfen 5 haneli Personel ID okutunuz." };

    const supabase = await createServerSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "CİHAZ YETKİSİZ: Lütfen önce Web Yöneticisi girişi yapın." };

    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("branch_id, role")
      .eq("id", user.id)
      .maybeSingle();

    const isGlobalDevice = !profile?.branch_id && (profile?.role === "Developer" || profile?.role === "Admin");
    if (!profile?.branch_id && !isGlobalDevice) return { ok: false, error: "Şube yetkisi bulunamadı." };

    const { data: employee, error } = await supabaseAdmin
      .from("employees")
      .select("id, full_name, branch_id, is_active, branches(name)")
      .eq("id", cleanId)
      .maybeSingle();

    if (error || !employee) return { ok: false, error: "Hatalı Personel ID girdiniz." };
    if (employee.is_active !== true) return { ok: false, error: "Bu personel hesabı pasif durumdadır." };
    if (!isGlobalDevice && employee.branch_id !== profile?.branch_id) {
      return { ok: false, error: "Erişim Engellendi: Bu şubeye kayıtlı değilsiniz!" };
    }

    const token = createTerminalSessionToken({
      employeeId: employee.id,
      branchId: employee.branch_id ?? null,
      userId: user.id,
    });
    const cookieStore = await cookies();
    cookieStore.set(TERMINAL_SESSION_COOKIE, token, terminalSessionCookieOptions);

    return {
      ok: true,
      data: {
        empId: employee.id,
        empName: employee.full_name,
        branchId: employee.branch_id ?? null,
        branchName: relationName(employee.branches as BranchRelation) || "Bilinmeyen Şube",
      },
    };
  } catch (e) {
    console.error("Terminal oturumu başlatılamadı:", e);
    return { ok: false, error: "Bağlantı hatası oluştu." };
  }
}

/** Açık terminal oturumunu doğrular (imza, süre, cihaz kullanıcısı, personel aktifliği). */
export async function getTerminalSessionInfo(): Promise<Result<TerminalSessionInfo>> {
  try {
    const session = await readTerminalSession();
    if (!session) return { ok: false, error: "Terminal oturumu bulunamadı." };

    const { data: employee, error } = await supabaseAdmin
      .from("employees")
      .select("id, full_name, branch_id, is_active, branches(name)")
      .eq("id", session.eid)
      .maybeSingle();

    if (error || !employee || employee.is_active !== true) {
      return { ok: false, error: "Personel hesabı pasif veya bulunamadı." };
    }

    return {
      ok: true,
      data: {
        empId: employee.id,
        empName: employee.full_name,
        branchId: employee.branch_id ?? null,
        branchName: relationName(employee.branches as BranchRelation) || "Bilinmeyen Şube",
      },
    };
  } catch (e) {
    console.error("Terminal oturumu doğrulanamadı:", e);
    return { ok: false, error: "Terminal oturumu doğrulanamadı." };
  }
}

export async function endTerminalSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(TERMINAL_SESSION_COOKIE);
}

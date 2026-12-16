import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import {
  TERMINAL_SESSION_COOKIE,
  verifyTerminalSessionToken,
  type TerminalSessionPayload,
} from "@/lib/terminal-session-token";

/**
 * Terminal işlemi başlatmadan hemen önce personeli sunucuda doğrula.
 * URL, localStorage ve tarayıcı tarafından gönderilen kimlik bilgilerine güvenme.
 */
export async function assertActiveTerminalEmployee(
  admin: SupabaseClient,
  employeeId: string,
  expectedBranchId?: string | null,
) {
  if (!/^\d{5}$/.test(employeeId)) {
    throw new Error("Geçersiz personel kimliği.");
  }

  const { data, error } = await admin
    .from("employees")
    .select("id, full_name, branch_id, is_active")
    .eq("id", employeeId)
    .maybeSingle();

  if (error || !data) {
    throw new Error("Personel kaydı bulunamadı.");
  }
  if (data.is_active !== true) {
    throw new Error("Personel hesabı pasif. Bu kimlikle işlem yapılamaz.");
  }
  if (expectedBranchId && data.branch_id !== expectedBranchId) {
    throw new Error("Personelin işlem yaptığı şube eşleşmiyor.");
  }
  return data;
}

/**
 * İmzalı terminal oturum çerezini okur ve doğrular: imza + süre + cihazdaki
 * Supabase kullanıcısı ile eşleşme. Personelin aktifliği burada kontrol edilmez.
 */
export async function readTerminalSession(): Promise<TerminalSessionPayload | null> {
  const cookieStore = await cookies();
  const payload = verifyTerminalSessionToken(cookieStore.get(TERMINAL_SESSION_COOKIE)?.value);
  if (!payload) return null;

  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.id !== payload.uid) return null;

  return payload;
}

/**
 * Terminalden gelen her yazma işleminde kullanılır: geçerli bir terminal oturumu
 * olmalı, istemcinin gönderdiği personel/şube bu oturumla eşleşmeli ve personel
 * hâlâ aktif olmalı.
 */
export async function requireTerminalSession(
  admin: SupabaseClient,
  expected: { employeeId?: string | null; branchId?: string | null } = {},
) {
  const session = await readTerminalSession();
  if (!session) {
    throw new Error("Terminal oturumu geçersiz veya süresi dolmuş. Yeniden giriş yapın.");
  }
  if (expected.employeeId != null && expected.employeeId !== session.eid) {
    throw new Error("Terminal oturumu bu personele ait değil.");
  }
  if (expected.branchId != null && session.bid !== null && expected.branchId !== session.bid) {
    throw new Error("Terminal oturumu bu şubeye ait değil.");
  }
  const employee = await assertActiveTerminalEmployee(admin, session.eid);
  return { session, employee };
}

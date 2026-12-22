import "server-only";

import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createClient as createSessionClient } from "@/lib/supabase/server";
import { isGlobalRole } from "@/lib/auth/rules";

/**
 * service_role kullanan her sunucu işleminin ortak giriş kapısı.
 *
 * Sunucu işlemleri sayfadan bağımsız, doğrudan POST ile çağrılabilir. Bu yüzden
 * sayfadaki yetki kontrolü yetmez; kimlik, rol ve şube her çağrıda burada
 * yeniden doğrulanır. İstemciden gelen rol/şube/yönetici bilgisine güvenilmez.
 */
export async function requireActor() {
  const session = await createSessionClient();
  // getUser(): silinen/kapatılan oturumları da yakalamak için Auth sunucusuna sorar.
  const { data: { user }, error } = await session.auth.getUser();
  if (error || !user) throw new Error("Oturum doğrulanamadı. Yeniden giriş yapın.");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secret) throw new Error("Sunucu bağlantı ayarları eksik.");
  const db = createAdminClient(url, secret, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: profile, error: profileError } = await db.from("profiles")
    .select("role,branch_id,employee_id").eq("id", user.id).maybeSingle();
  if (profileError || !profile?.role) throw new Error("Yetkili kullanıcı profili bulunamadı.");

  const role = String(profile.role);
  const isGlobal = isGlobalRole(role);
  const branchId = (profile.branch_id as string | null) ?? null;
  if (!isGlobal && !branchId) throw new Error("Bu işlem için hesabınıza şube tanımlanmalı.");

  return {
    session, db, role, isGlobal, branchId,
    userId: user.id,
    employeeId: (profile.employee_id as string | null) ?? null,
    isDeveloper: role === "Developer",
  };
}

export type Actor = Awaited<ReturnType<typeof requireActor>>;

/** Verilen yönetim sayfalarından en az birine erişimi olan kullanıcıyı döndürür. */
export async function requirePageActor(...paths: string[]): Promise<Actor> {
  const actor = await requireActor();
  // Proxy ile aynı veritabanı kuralı: sayfa yetkisi tek yerden yönetilir.
  const checks = await Promise.all(paths.map(path =>
    actor.session.rpc("wms_can_access_management_route", { requested_path: path })));
  if (!checks.some(check => !check.error && check.data === true)) {
    throw new Error("Bu işlem için yetkiniz bulunmuyor.");
  }
  return actor;
}

export function assertActorBranch(actor: Pick<Actor, "isGlobal" | "branchId">, branchId: string | null) {
  if (!actor.isGlobal && (!branchId || branchId !== actor.branchId)) {
    throw new Error("Başka bir şubenin kaydına işlem yapamazsınız.");
  }
}

"use server";

import { createClient } from "@supabase/supabase-js";
import { assertActorBranch, requirePageActor } from "@/lib/auth/page-actor";
import { assertUuid } from "@/lib/auth/rules";

const DEVICES_PAGE = "/management/devices";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// 1. Şubedeki Cihazlı/Cihazsız Çalışanları Çek (Hata Düzeltildi)
export async function getBranchDevices(branchId: string) {
  try {
    const actor = await requirePageActor(DEVICES_PAGE);
    assertUuid(branchId, "Şube");
    assertActorBranch(actor, branchId);
    // DİKKAT: Veritabanında olmayan 'last_device_sync' sütunu sorgudan çıkarıldı, çökme engellendi.
    const { data, error } = await supabaseAdmin
      .from("employees")
      .select("id, full_name, position_title, device_token")
      .eq("branch_id", branchId)
      .eq("is_active", true)
      .order("full_name", { ascending: true });

    if (error) throw error;
    
    // Cihaz jetonu gizlidir: tarayıcıya yalnızca eşleşme durumu gider.
    return {
      success: true,
      data: (data || []).map(({ device_token, ...employee }) => ({ ...employee, is_paired: Boolean(device_token) })),
    };
  } catch (error: any) {
    console.error("[GET_DEVICES_ERROR]", error);
    return { success: false, message: "Çalışan listesi çekilemedi." };
  }
}

// 2. Developer/Admin İçin Tüm Şubeleri Çek
export async function getAllBranches() {
  try {
    const actor = await requirePageActor(DEVICES_PAGE);
    let query = supabaseAdmin.from("branches").select("id, name").order("name", { ascending: true });
    if (!actor.isGlobal) query = query.eq("id", actor.branchId!);
    const { data, error } = await query;

    if (error) throw error;
    return { success: true, data: data || [] };
  } catch (error: any) {
    console.error("[GET_BRANCHES_ERROR]", error);
    return { success: false, message: "Şubeler çekilemedi." };
  }
}

// 3. Cihaz Kilidini Kır (Revoke Token)
export async function revokeDeviceToken(employeeId: string, _legacyManagerId?: string) {
  try {
    const actor = await requirePageActor(DEVICES_PAGE);
    const { data: employee } = await supabaseAdmin.from("employees")
      .select("id, branch_id").eq("id", String(employeeId)).maybeSingle();
    if (!employee) throw new Error("Personel bulunamadı.");
    assertActorBranch(actor, employee.branch_id);
    // Sadece device_token'i null yap
    const { error: updateError } = await supabaseAdmin
      .from("employees")
      .update({ device_token: null })
      .eq("id", employeeId);

    if (updateError) throw updateError;

    // İşlemi Logla
    await supabaseAdmin.from("transaction_logs").insert([{
      employee_id: actor.employeeId,
      branch_id: employee.branch_id,
      action_type: "DEVICE_REVOKE",
      description: `Oturum: ${actor.userId}. Personel ID (${employeeId}) cihaz erişim kilidi yönetici tarafından sıfırlandı.`
    }]);

    return { success: true, message: "Cihaz bağlantısı başarıyla kesildi." };
  } catch (error: any) {
    console.error("[REVOKE_DEVICE_ERROR]", error);
    return { success: false, message: "Cihaz sıfırlanırken bir hata oluştu." };
  }
}
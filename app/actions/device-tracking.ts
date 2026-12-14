"use server";

import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createClient as createSessionClient } from "@/lib/supabase/server";
import type { DeviceClientInfo, DeviceType } from "@/lib/device-identity";
import { persistDeviceEvent } from "@/lib/device-tracking-server";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type DeviceSession = {
  id: string;
  session_id: string | null;
  user_id: string;
  full_name: string;
  email: string;
  role: string;
  branch_id: string | null;
  branch_name: string;
  device_id: string;
  assigned_branch_id: string | null;
  assigned_branch_name: string;
  device_type: DeviceType;
  device_label: string;
  browser_name: string;
  os_name: string;
  login_at: string;
  logout_at: string | null;
};
export type DeviceBranchOption = { id: string; name: string };
type DeviceSessionsData = { sessions: DeviceSession[]; branches: DeviceBranchOption[] };

function adminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase sunucu ayarları eksik.");
  return createAdminClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}
async function actor() {
  const session = await createSessionClient();
  const { data: auth, error: authError } = await session.auth.getUser();
  if (authError || !auth.user) throw new Error("Oturum doğrulanamadı.");
  const db = adminDb();
  const { data: profile, error } = await db.from("profiles")
    .select("id,full_name,email,role,branch_id")
    .eq("id", auth.user.id).single();
  if (error || !profile) throw new Error("Kullanıcı profili bulunamadı.");
  return {
    id: auth.user.id,
    db,
    branchId: profile.branch_id as string | null,
    developer: String(profile.role || "").toLocaleUpperCase("tr-TR") === "DEVELOPER",
  };
}
function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Cihaz işlemi tamamlanamadı.";
}

export async function registerDeviceLogin(deviceInfo: DeviceClientInfo): Promise<Result<true>> {
  try {
    const ctx = await actor();
    await persistDeviceEvent({ db: ctx.db, userId: ctx.id, branchId: ctx.branchId, deviceInfo, eventType: "LOGIN" });
    return { ok: true, data: true };
  } catch (error) { return { ok: false, error: errorMessage(error) }; }
}

export async function registerDeviceLogout(deviceInfo: DeviceClientInfo): Promise<Result<true>> {
  try {
    const ctx = await actor();
    await persistDeviceEvent({ db: ctx.db, userId: ctx.id, branchId: ctx.branchId, deviceInfo, eventType: "LOGOUT" });
    return { ok: true, data: true };
  } catch (error) { return { ok: false, error: errorMessage(error) }; }
}

export async function setDeviceBranchAssignment(deviceId: string, branchId: string | null, forDate?: string): Promise<Result<true>> {
  try {
    const ctx = await actor();
    if (!ctx.developer) throw new Error("Cihaz şubesi yalnızca Developer tarafından değiştirilebilir.");
    if (!UUID.test(deviceId)) throw new Error("Cihaz kimliği geçersiz.");
    if (branchId !== null && !UUID.test(branchId)) throw new Error("Şube kimliği geçersiz.");
    if (branchId) {
      const { data: branch, error } = await ctx.db.from("branches").select("id").eq("id", branchId).maybeSingle();
      if (error || !branch) throw new Error("Şube bulunamadı.");
    }
    const { data, error } = await ctx.db.from("wms_devices")
      .update({ assigned_branch_id: branchId, updated_at: new Date().toISOString() })
      .eq("id", deviceId).select("id").maybeSingle();
    if (error || !data) throw new Error("Cihaz şube eşlemesi güncellenemedi.");
    // A manual branch assignment also corrects this selected day's events for the workstation.
    // Older dates are left untouched so historical branch snapshots remain auditable.
    if (branchId && forDate) {
      if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(forDate)) throw new Error("Tarih biçimi geçersiz.");
      const [year, month, day] = forDate.split("-").map(Number);
      const dateCheck = new Date(Date.UTC(year, month - 1, day));
      if (dateCheck.getUTCFullYear() !== year || dateCheck.getUTCMonth() + 1 !== month || dateCheck.getUTCDate() !== day) {
        throw new Error("Tarih geçersiz.");
      }
      const start = new Date(forDate + "T00:00:00+03:00");
      const finish = new Date(start.getTime() + 24 * 60 * 60 * 1000);
      const { error: eventsError } = await ctx.db.from("wms_device_events")
        .update({ branch_id: branchId })
        .eq("device_id", deviceId)
        .gte("created_at", start.toISOString()).lt("created_at", finish.toISOString());
      if (eventsError) throw new Error("Cihazın seçilen güne ait şube kayıtları düzeltilemedi.");
    }
    return { ok: true, data: true };
  } catch (error) { return { ok: false, error: errorMessage(error) }; }
}

export async function getDeviceSessionsForDate(date: string, requestedBranchId: string | null = null): Promise<Result<DeviceSessionsData>> {
  try {
    const ctx = await actor();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Tarih biçimi geçersiz.");
    const [year, month, day] = date.split("-").map(Number);
    const dateCheck = new Date(Date.UTC(year, month - 1, day));
    if (dateCheck.getUTCFullYear() !== year || dateCheck.getUTCMonth() + 1 !== month || dateCheck.getUTCDate() !== day) {
      throw new Error("Tarih geçersiz.");
    }
    const dayStartDate = new Date(date + "T00:00:00+03:00");
    const dayEndDate = new Date(dayStartDate.getTime() + 24 * 60 * 60 * 1000);
    const dayStart = dayStartDate.toISOString();
    const dayEnd = dayEndDate.toISOString();

    let branchFilter = ctx.branchId;
    if (ctx.developer) {
      if (requestedBranchId && requestedBranchId !== "GLOBAL") {
        if (!UUID.test(requestedBranchId)) throw new Error("Şube kimliği geçersiz.");
        branchFilter = requestedBranchId;
      } else branchFilter = null;
    } else if (!branchFilter) {
      return { ok: true, data: { sessions: [], branches: [] } };
    }

    let loginQuery = ctx.db.from("wms_device_events")
      .select("id,user_id,device_id,branch_id,session_id,created_at")
      .eq("event_type", "LOGIN")
      .gte("created_at", dayStart).lt("created_at", dayEnd)
      .order("created_at", { ascending: false }).limit(1500);
    if (branchFilter) loginQuery = loginQuery.eq("branch_id", branchFilter);
    const { data: loginEvents, error: loginError } = await loginQuery;
    if (loginError) throw new Error("Günlük cihaz girişleri alınamadı.");
    const events = loginEvents || [];
    if (!events.length) {
      const branchRows = ctx.developer
        ? await ctx.db.from("branches").select("id,name").order("name").limit(200)
        : { data: [], error: null };
      if (branchRows.error) throw new Error("Şube listesi alınamadı.");
      return { ok: true, data: { sessions: [], branches: (branchRows.data || []) as DeviceBranchOption[] } };
    }

    const sessionIds = [...new Set(events.map((event: any) => event.session_id).filter(Boolean))];
    const userIds = [...new Set(events.map((event: any) => event.user_id))];
    const deviceIds = [...new Set(events.map((event: any) => event.device_id))];
    const branchIds = [...new Set(events.map((event: any) => event.branch_id).filter(Boolean))];
    const [logoutResult, profilesResult, devicesResult, eventBranchesResult, allBranchesResult] = await Promise.all([
      sessionIds.length
        ? ctx.db.from("wms_device_events").select("session_id,created_at")
            .eq("event_type", "LOGOUT").in("session_id", sessionIds).order("created_at", { ascending: true }).limit(2000)
        : Promise.resolve({ data: [], error: null }),
      ctx.db.from("profiles").select("id,full_name,email,role").in("id", userIds).limit(1500),
      ctx.db.from("wms_devices").select("id,assigned_branch_id,device_type,device_label,browser_name,os_name").in("id", deviceIds).limit(1500),
      branchIds.length ? ctx.db.from("branches").select("id,name").in("id", branchIds).limit(200) : Promise.resolve({ data: [], error: null }),
      ctx.developer ? ctx.db.from("branches").select("id,name").order("name").limit(200) : Promise.resolve({ data: [], error: null }),
    ]);
    if (logoutResult.error || profilesResult.error || devicesResult.error || eventBranchesResult.error || allBranchesResult.error) {
      throw new Error("Cihaz oturum detayları alınamadı.");
    }
    const profiles = new Map((profilesResult.data || []).map((p: any) => [p.id, p]));
    const devices = new Map((devicesResult.data || []).map((d: any) => [d.id, d]));
    const branches = new Map((eventBranchesResult.data || []).map((b: any) => [b.id, b.name]));
    const assignedBranches = new Map((allBranchesResult.data || []).map((b: any) => [b.id, b.name]));
    const logouts = new Map<string, string>();
    for (const event of (logoutResult.data || []) as any[]) {
      if (!event.session_id || logouts.has(event.session_id)) continue;
      logouts.set(event.session_id, event.created_at);
    }

    const sessions: DeviceSession[] = [];
    for (const event of events as any[]) {
      const profile: any = profiles.get(event.user_id);
      const device: any = devices.get(event.device_id);
      if (!profile || !device) continue;
      const logoutAt = event.session_id ? logouts.get(event.session_id) || null : null;
      sessions.push({
        id: event.session_id || event.id,
        session_id: event.session_id || null,
        user_id: event.user_id,
        full_name: profile.full_name || profile.email || "WMS Kullanıcısı",
        email: profile.email || "",
        role: profile.role || "",
        branch_id: event.branch_id || null,
        branch_name: branches.get(event.branch_id || "") || "Şube tanımsız",
        device_id: event.device_id,
        assigned_branch_id: device.assigned_branch_id || null,
        assigned_branch_name: assignedBranches.get(device.assigned_branch_id || "") || "Şube eşlemesi yok",
        device_type: device.device_type || "unknown",
        device_label: device.device_label || "Bilinmeyen cihaz",
        browser_name: device.browser_name || "Bilinmiyor",
        os_name: device.os_name || "Bilinmiyor",
        login_at: event.created_at,
        logout_at: logoutAt && Date.parse(logoutAt) >= Date.parse(event.created_at) ? logoutAt : null,
      });
    }
    const branchOptions = ctx.developer ? (allBranchesResult.data || []) as DeviceBranchOption[] : [];
    return { ok: true, data: { sessions, branches: branchOptions } };
  } catch (error) { return { ok: false, error: errorMessage(error) }; }
}

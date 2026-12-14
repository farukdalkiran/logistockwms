"use server";

import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createClient as createSessionClient } from "@/lib/supabase/server";
import type { DeviceClientInfo, DeviceType } from "@/lib/device-identity";
import { persistDeviceEvent } from "@/lib/device-tracking-server";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type DeviceLogin = {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  role: string;
  branch_name: string;
  device_id: string;
  device_type: DeviceType;
  device_label: string;
  browser_name: string;
  os_name: string;
  last_login_at: string;
};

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
    if (!deviceInfo || typeof deviceInfo !== "object") throw new Error("Cihaz bilgisi alınamadı.");
    await persistDeviceEvent({
      db: ctx.db,
      userId: ctx.id,
      branchId: ctx.branchId,
      deviceInfo,
      eventType: "LOGIN",
    });
    return { ok: true, data: true };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

export async function getRecentDeviceLogins(requestedBranchId: string | null = null): Promise<Result<DeviceLogin[]>> {
  try {
    const ctx = await actor();
    let branchFilter: string | null = ctx.branchId;
    if (ctx.developer) {
      if (requestedBranchId && requestedBranchId !== "GLOBAL") {
        if (!UUID.test(requestedBranchId)) throw new Error("Şube kimliği geçersiz.");
        branchFilter = requestedBranchId;
      } else {
        branchFilter = null;
      }
    } else if (!ctx.branchId) {
      // A non-developer without an assigned branch must never gain global visibility.
      return { ok: true, data: [] };
    }

    let eventsQuery = ctx.db.from("wms_device_events")
      .select("user_id,device_id,branch_id,created_at")
      .eq("event_type", "LOGIN")
      .order("created_at", { ascending: false })
      .limit(1200);
    eventsQuery = branchFilter
      ? eventsQuery.eq("branch_id", branchFilter)
      : eventsQuery.is("branch_id", "null").limit(1200);
    // Developers may see every branch when no branch filter is selected.
    if (ctx.developer && !requestedBranchId) {
      eventsQuery = ctx.db.from("wms_device_events")
        .select("user_id,device_id,branch_id,created_at")
        .eq("event_type", "LOGIN")
        .order("created_at", { ascending: false })
        .limit(1200);
    }

    const { data: rawEvents, error: eventsError } = await eventsQuery;
    if (eventsError) throw new Error("Cihaz giriş kayıtları alınamadı.");
    const events = rawEvents || [];
    if (!events.length) return { ok: true, data: [] };

    const userIds = [...new Set(events.map((event: any) => event.user_id))];
    const deviceIds = [...new Set(events.map((event: any) => event.device_id))];
    const branchIds = [...new Set(events.map((event: any) => event.branch_id).filter(Boolean))];
    const [profilesResult, devicesResult, branchesResult] = await Promise.all([
      ctx.db.from("profiles").select("id,full_name,email,role").in("id", userIds).limit(1500),
      ctx.db.from("wms_devices").select("id,device_type,device_label,browser_name,os_name").in("id", deviceIds).limit(1500),
      branchIds.length
        ? ctx.db.from("branches").select("id,name").in("id", branchIds).limit(200)
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (profilesResult.error || devicesResult.error || branchesResult.error) {
      throw new Error("Cihaz kullanıcı veya şube eşleşmeleri alınamadı.");
    }

    const profiles = new Map((profilesResult.data || []).map((p: any) => [p.id, p]));
    const devices = new Map((devicesResult.data || []).map((d: any) => [d.id, d]));
    const branches = new Map((branchesResult.data || []).map((b: any) => [b.id, b.name]));
    const latestByAccountDevice = new Map<string, any>();
    for (const event of events) {
      const key = event.user_id + ":" + event.device_id;
      const previous = latestByAccountDevice.get(key);
      if (!previous || Date.parse(event.created_at) > Date.parse(previous.created_at)) {
        latestByAccountDevice.set(key, event);
      }
    }

    const result: DeviceLogin[] = [];
    for (const event of latestByAccountDevice.values()) {
      const profile: any = profiles.get(event.user_id);
      const device: any = devices.get(event.device_id);
      if (!profile || !device) continue;
      result.push({
        id: event.user_id + ":" + event.device_id,
        user_id: event.user_id,
        full_name: profile.full_name || profile.email || "WMS Kullanıcısı",
        email: profile.email || "",
        role: profile.role || "",
        branch_name: branches.get(event.branch_id || "") || "Şube bilgisi yok",
        device_id: event.device_id,
        device_type: device.device_type || "unknown",
        device_label: device.device_label || "Bilinmeyen cihaz",
        browser_name: device.browser_name || "Bilinmiyor",
        os_name: device.os_name || "Bilinmiyor",
        last_login_at: event.created_at,
      });
    }
    result.sort((a, b) => Date.parse(b.last_login_at) - Date.parse(a.last_login_at));
    return { ok: true, data: result.slice(0, 100) };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

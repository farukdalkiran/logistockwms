import type { DeviceClientInfo, DeviceType } from "@/lib/device-identity";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type DeviceEventType = "LOGIN" | "LOGOUT" | "ANNOUNCEMENT_READ";
type DeviceEventInput = {
  db: any;
  userId: string;
  branchId: string | null;
  deviceInfo: DeviceClientInfo;
  eventType: DeviceEventType;
  announcementId?: string;
  announcementRevision?: number;
};

const DEVICE_TYPES: DeviceType[] = ["desktop", "mobile", "tablet", "unknown"];

export async function ensureDeviceIdentity(db: any, branchId: string | null, deviceInfo: DeviceClientInfo) {
  if (!deviceInfo || !UUID.test(deviceInfo.deviceKey)) throw new Error("Cihaz kimliği geçersiz.");
  const now = new Date().toISOString();
  const deviceType: DeviceType = DEVICE_TYPES.includes(deviceInfo.deviceType) ? deviceInfo.deviceType : "unknown";
  const deviceLabel = String(deviceInfo.deviceLabel || "Bilinmeyen cihaz").trim().slice(0, 100) || "Bilinmeyen cihaz";
  const browserName = String(deviceInfo.browserName || "Bilinmiyor").trim().slice(0, 50) || "Bilinmiyor";
  const osName = String(deviceInfo.osName || "Bilinmiyor").trim().slice(0, 50) || "Bilinmiyor";

  const { data: device, error } = await db.from("wms_devices").upsert({
    device_key: deviceInfo.deviceKey,
    device_type: deviceType,
    device_label: deviceLabel,
    browser_name: browserName,
    os_name: osName,
    last_seen_at: now,
    updated_at: now,
  }, { onConflict: "device_key" }).select("id,assigned_branch_id,device_code").single();
  if (error || !device?.id) throw new Error("Cihaz kaydı güncellenemedi.");

  let assignedBranchId = device.assigned_branch_id as string | null;
  if (!assignedBranchId && branchId) {
    const { data: updated, error: branchError } = await db.from("wms_devices")
      .update({ assigned_branch_id: branchId, updated_at: now })
      .eq("id", device.id).is("assigned_branch_id", null)
      .select("assigned_branch_id").maybeSingle();
    if (branchError) throw new Error("Cihazın ilk şube eşlemesi yapılamadı.");
    assignedBranchId = updated?.assigned_branch_id || branchId;
  }
  return { deviceId: device.id as string, deviceCode: device.device_code as string, branchId: assignedBranchId || branchId };
}

export async function persistDeviceEvent(input: DeviceEventInput) {
  const { db, userId, branchId, deviceInfo, eventType } = input;
  if (!UUID.test(userId) || !UUID.test(deviceInfo.sessionId)) throw new Error("Oturum veya kullanıcı kimliği geçersiz.");
  if (eventType === "ANNOUNCEMENT_READ" &&
    (!input.announcementId || !UUID.test(input.announcementId) || !Number.isInteger(input.announcementRevision))) {
    throw new Error("Duyuru cihaz olayı eksik.");
  }
  const device = await ensureDeviceIdentity(db, branchId, deviceInfo);
  const { error } = await db.from("wms_device_events").insert({
    user_id: userId,
    device_id: device.deviceId,
    branch_id: device.branchId,
    session_id: deviceInfo.sessionId,
    event_type: eventType,
    announcement_id: eventType === "ANNOUNCEMENT_READ" ? input.announcementId : null,
    announcement_revision: eventType === "ANNOUNCEMENT_READ" ? input.announcementRevision : null,
  });
  if (error) throw new Error("Cihaz hareketi kaydedilemedi.");
  return device.deviceId;
}

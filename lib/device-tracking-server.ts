import type { DeviceClientInfo, DeviceType } from "@/lib/device-identity";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type DeviceEventInput = {
  db: any;
  userId: string;
  branchId: string | null;
  deviceInfo: DeviceClientInfo;
  eventType: "LOGIN" | "ANNOUNCEMENT_READ";
  announcementId?: string;
  announcementRevision?: number;
};

const DEVICE_TYPES: DeviceType[] = ["desktop", "mobile", "tablet", "unknown"];

export async function persistDeviceEvent(input: DeviceEventInput) {
  const { db, userId, branchId, deviceInfo, eventType } = input;
  if (!UUID.test(userId) || !UUID.test(deviceInfo.deviceKey)) {
    throw new Error("Cihaz veya kullanıcı kimliği geçersiz.");
  }
  if (eventType === "ANNOUNCEMENT_READ" &&
    (!input.announcementId || !UUID.test(input.announcementId) || !Number.isInteger(input.announcementRevision))) {
    throw new Error("Duyuru cihaz olayı eksik.");
  }

  const now = new Date().toISOString();
  const deviceType: DeviceType = DEVICE_TYPES.includes(deviceInfo.deviceType) ? deviceInfo.deviceType : "unknown";
  const deviceLabel = String(deviceInfo.deviceLabel || "Bilinmeyen cihaz").trim().slice(0, 100) || "Bilinmeyen cihaz";
  const browserName = String(deviceInfo.browserName || "Bilinmiyor").trim().slice(0, 50) || "Bilinmiyor";
  const osName = String(deviceInfo.osName || "Bilinmiyor").trim().slice(0, 50) || "Bilinmiyor";

  const { data: device, error: deviceError } = await db.from("wms_devices").upsert({
    device_key: deviceInfo.deviceKey,
    device_type: deviceType,
    device_label: deviceLabel,
    browser_name: browserName,
    os_name: osName,
    last_seen_at: now,
    updated_at: now,
  }, { onConflict: "device_key" }).select("id").single();

  if (deviceError || !device?.id) {
    throw new Error("Cihaz kaydı güncellenemedi.");
  }

  const { error: eventError } = await db.from("wms_device_events").insert({
    user_id: userId,
    device_id: device.id,
    branch_id: branchId,
    event_type: eventType,
    announcement_id: eventType === "ANNOUNCEMENT_READ" ? input.announcementId : null,
    announcement_revision: eventType === "ANNOUNCEMENT_READ" ? input.announcementRevision : null,
  });
  if (eventError) throw new Error("Cihaz hareketi kaydedilemedi.");
  return device.id as string;
}

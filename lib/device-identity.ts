"use client";

export type DeviceType = "desktop" | "mobile" | "tablet" | "unknown";
export type DeviceClientInfo = {
  deviceKey: string;
  sessionId: string;
  deviceType: DeviceType;
  deviceLabel: string;
  browserName: string;
  osName: string;
};

const STORAGE_KEY = "logistock:wms-device:v1";
const SESSION_PREFIX = "logistock:wms-session:v1:";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const sessionFallbacks = new Map<string, string>();

function createDeviceKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, value => value.toString(16).padStart(2, "0"));
    return `${hex.slice(0,4).join("")}-${hex.slice(4,6).join("")}-${hex.slice(6,8).join("")}-${hex.slice(8,10).join("")}-${hex.slice(10,16).join("")}`;
  }
  throw new Error("Cihaz kimliği oluşturmak için güvenli tarayıcı desteği gerekli.");
}
function getDeviceKey() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && UUID.test(saved)) return saved;
    const next = createDeviceKey();
    window.localStorage.setItem(STORAGE_KEY, next);
    return next;
  } catch {
    try {
      const saved = window.sessionStorage.getItem(STORAGE_KEY);
      if (saved && UUID.test(saved)) return saved;
      const next = createDeviceKey();
      window.sessionStorage.setItem(STORAGE_KEY, next);
      return next;
    } catch { return createDeviceKey(); }
  }
}
function getSessionId(userId: string) {
  const scope = String(userId || "guest");
  const key = SESSION_PREFIX + scope;
  try {
    const saved = window.sessionStorage.getItem(key);
    if (saved && UUID.test(saved)) return saved;
    const next = createDeviceKey();
    window.sessionStorage.setItem(key, next);
    return next;
  } catch {
    const saved = sessionFallbacks.get(scope);
    if (saved) return saved;
    const next = createDeviceKey();
    sessionFallbacks.set(scope, next);
    return next;
  }
}
export function clearDeviceSession(userId: string) {
  const scope = String(userId || "guest");
  try { window.sessionStorage.removeItem(SESSION_PREFIX + scope); } catch {}
  sessionFallbacks.delete(scope);
}

function browserFrom(ua: string) {
  if (/EdgA?\//i.test(ua) || /EdgiOS\//i.test(ua)) return "Edge";
  if (/OPR\//i.test(ua)) return "Opera";
  if (/SamsungBrowser\//i.test(ua)) return "Samsung Internet";
  if (/Firefox\//i.test(ua)) return "Firefox";
  if (/CriOS\//i.test(ua)) return "Chrome iOS";
  if (/Chrome\//i.test(ua)) return "Chrome";
  if (/Safari\//i.test(ua)) return "Safari";
  return "Tarayıcı";
}
function operatingSystemFrom(ua: string) {
  if (/iPhone|iPad|iPod/i.test(ua)) return "iOS";
  if (/Android/i.test(ua)) return "Android";
  if (/Windows NT/i.test(ua)) return "Windows";
  if (/Mac OS X|Macintosh/i.test(ua)) return "macOS";
  if (/CrOS/i.test(ua)) return "ChromeOS";
  if (/Linux/i.test(ua)) return "Linux";
  return "Bilinmeyen işletim sistemi";
}
export function getClientDeviceInfo(userId: string): DeviceClientInfo {
  const ua = navigator.userAgent || "";
  const isIPad = /iPad/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isTablet = isIPad || (/Android/i.test(ua) && !/Mobile/i.test(ua));
  const isMobile = !isTablet && /Mobile|iPhone|iPod|Android/i.test(ua);
  const deviceType: DeviceType = isTablet ? "tablet" : isMobile ? "mobile" : ua ? "desktop" : "unknown";
  const browserName = browserFrom(ua);
  const osName = operatingSystemFrom(ua);
  const typeLabel = deviceType === "mobile" ? "Mobil" : deviceType === "tablet" ? "Tablet" : deviceType === "desktop" ? "Masaüstü" : "Cihaz";
  return {
    deviceKey: getDeviceKey(),
    sessionId: getSessionId(userId),
    deviceType,
    deviceLabel: `${typeLabel} · ${osName} · ${browserName}`.slice(0, 100),
    browserName: browserName.slice(0, 50),
    osName: osName.slice(0, 50),
  };
}

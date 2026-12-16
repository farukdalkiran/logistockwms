import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Terminal personel oturumu: sunucunun imzaladığı, httpOnly çerezde taşınan,
 * süreli ve cihazdaki yönetici (Supabase) oturumuna bağlı bir jeton.
 *
 * URL parametresi veya localStorage artık kimlik kaynağı değildir; yalnızca
 * bu jetonla eşleştiği sürece kabul edilir (bkz. proxy.ts ve server action'lar).
 * Bu dosya Node.js runtime'ında (proxy + server action) çalışır.
 */

export const TERMINAL_SESSION_COOKIE = "wms_terminal_session";
export const TERMINAL_SESSION_TTL_SECONDS = 12 * 60 * 60; // Bir vardiya

export type TerminalSessionPayload = {
  v: 1;
  /** Personel ID (5 hane) */
  eid: string;
  /** Personelin şubesi */
  bid: string | null;
  /** Terminal cihazında açık olan Supabase kullanıcısı */
  uid: string;
  /** Oluşturulma ve bitiş zamanı (unix saniye) */
  iat: number;
  exp: number;
};

function signingKey(): Buffer | null {
  const secret = process.env.TERMINAL_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) return null;
  // Ana sırrı doğrudan kullanmak yerine amaca özel bir anahtar türet.
  return createHmac("sha256", secret).update("logistock-terminal-session-v1").digest();
}

function sign(data: string, key: Buffer) {
  return createHmac("sha256", key).update(data).digest("base64url");
}

export function createTerminalSessionToken(
  input: { employeeId: string; branchId: string | null; userId: string },
  now = Date.now(),
): string {
  const key = signingKey();
  if (!key) throw new Error("Terminal oturum anahtarı yapılandırılmamış.");
  const iat = Math.floor(now / 1000);
  const payload: TerminalSessionPayload = {
    v: 1,
    eid: input.employeeId,
    bid: input.branchId,
    uid: input.userId,
    iat,
    exp: iat + TERMINAL_SESSION_TTL_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body, key)}`;
}

/** İmza, süre ve şema doğrulaması. Geçersizse null döner (fail-closed). */
export function verifyTerminalSessionToken(
  token: string | undefined | null,
  now = Date.now(),
): TerminalSessionPayload | null {
  if (!token) return null;
  const key = signingKey();
  if (!key) return null;

  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra !== undefined) return null;

  const expected = Buffer.from(sign(body, key));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<TerminalSessionPayload>;
    if (
      payload.v !== 1 ||
      typeof payload.eid !== "string" ||
      !/^\d{5}$/.test(payload.eid) ||
      typeof payload.uid !== "string" ||
      !payload.uid ||
      (payload.bid !== null && typeof payload.bid !== "string") ||
      typeof payload.iat !== "number" ||
      typeof payload.exp !== "number" ||
      payload.exp <= Math.floor(now / 1000)
    ) {
      return null;
    }
    return payload as TerminalSessionPayload;
  } catch {
    return null;
  }
}

export const terminalSessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: TERMINAL_SESSION_TTL_SECONDS,
};

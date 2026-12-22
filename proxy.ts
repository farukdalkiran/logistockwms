import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { TERMINAL_SESSION_COOKIE, verifyTerminalSessionToken } from "@/lib/terminal-session-token";

export async function proxy(req: NextRequest) {
  let res = NextResponse.next({
    request: {
      headers: req.headers,
    },
  });

  const path = req.nextUrl.pathname;

  // 1. STATİK DOSYALAR VE API İSTİSNALARI (Performans)
  // İstisna yalnızca dosya okuma içindir: sunucu işlemleri herhangi bir adrese
  // POST edilebildiğinden, ".png" ile biten bir yol oturum kontrolünü atlatamaz.
  const isServerAction = req.headers.has("next-action");
  const isRead = (req.method === "GET" || req.method === "HEAD") && !isServerAction;
  if (
    isRead && (
      path === "/robots.txt" ||
      path === "/sitemap.xml" ||
      path.startsWith("/_next") ||
      path.startsWith("/favicon.ico") ||
      path.match(/\.(png|jpg|jpeg|gif|svg)$/)
    )
  ) {
    return res;
  }

  // ==========================================
  // 2. YÖNETİCİ / MERKEZ KADRO SUPABASE ZIRHI
  // ==========================================
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return req.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({
            request: {
              headers: req.headers,
            },
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            res.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Our Supabase JWTs are ES256-signed: getClaims verifies with cached JWKS.
  // getUser() issues a network request to /auth/v1/user on every middleware hit.
  // Privileged Server Actions must still check the live session with getUser().
  const { data: verifiedClaims, error: claimsError } = await supabase.auth.getClaims();
  const user = !claimsError && verifiedClaims?.claims?.sub
    ? { id: verifiedClaims.claims.sub }
    : null;

  // A. HİÇ OTURUM YOKSA VEYA TOKEN GEÇERSİZ KALMIŞSA (!user)
  if (!user) {
    // Giriş ekranı sunucu işlemi kullanmaz; oturumsuz çağrı buradan geçemez.
    if (isServerAction) {
      return new NextResponse(null, { status: 401, headers: { "Cache-Control": "no-store" } });
    }
    if (path !== "/login") {
      const loginUrl = new URL("/login", req.url);
      // A fresh visit to the public entry point should resolve to the canonical login URL.
      if (path !== "/" || req.cookies.getAll().some(cookie => cookie.name.startsWith("sb-"))) {
        loginUrl.searchParams.set("reason", "session_expired");
      } 
      return NextResponse.redirect(loginUrl);
    }
    return res;
  }

  // B. YÖNETİCİ OTURUMU VARSA VE GEÇERLİYSE (user)
  if (user) {
    const authTimeCookie = req.cookies.get("wms_session_timestamp");
    const MAX_SESSION_AGE = 72 * 60 * 60 * 1000; // 3 Gün (Milisaniye)

    if (authTimeCookie) {
      const sessionAge = Date.now() - parseInt(authTimeCookie.value);
      if (sessionAge > MAX_SESSION_AGE) {
        await supabase.auth.signOut();
        res.cookies.delete("wms_session_timestamp");
        return NextResponse.redirect(new URL("/login?reason=timeout", req.url));
      }
    }

    // Avoid setting Set-Cookie on *every* middleware request (cache busting).
    // Keep the original 72-hour sliding inactivity window with 10-minute writes.
    const lastActivity = Number(authTimeCookie?.value || 0);
    if (!Number.isFinite(lastActivity) || lastActivity <= 0 || Date.now() - lastActivity >= 10 * 60 * 1000) {
      res.cookies.set("wms_session_timestamp", Date.now().toString(), {
        maxAge: 72 * 60 * 60,
        path: "/",
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
      });
    }

    // Giriş yapmış cihaz manuel olarak /login rotasına giderse onu içeri it
    if (path === "/login") {
      return NextResponse.redirect(new URL("/", req.url));
    }

    // /management is protected before either HTML or RSC data is rendered.
    // Page-editor permissions are resolved in the database from auth.uid().
    // No cached role claims or client-side CSS guards are trusted.
    if ((path === "/management" || path.startsWith("/management/")) && path !== "/management/unauthorized") {
      const { data: hasAccess, error: accessError } = await supabase.rpc(
        "wms_can_access_management_route",
        { requested_path: path }
      );

      // Fail closed when permissions cannot be verified.
      if (accessError || hasAccess !== true) {
        if (accessError) console.error("Management authorization failed:", accessError.message);
        const denied = NextResponse.redirect(new URL("/management/unauthorized", req.url));
        // Preserve cookies refreshed by the Supabase SSR client on this request.
        res.cookies.getAll().forEach((cookie) => denied.cookies.set(cookie));
        denied.headers.set("Cache-Control", "private, no-store");
        return denied;
      }
    }

    // C. TERMİNAL ZIRHI
    // Personel kimliği yalnızca sunucunun imzaladığı httpOnly çerezden gelir.
    // URL'deki empId sadece görüntüleme/geri uyumluluk içindir ve çerezle eşleşmek zorundadır.
    if (path === "/terminal" || path.startsWith("/terminal/")) {
      if (path === "/terminal/login") {
        return res;
      }

      const terminalSession = verifyTerminalSessionToken(
        req.cookies.get(TERMINAL_SESSION_COOKIE)?.value
      );
      const urlEmpId = req.nextUrl.searchParams.get("empId");
      const valid =
        terminalSession !== null &&
        terminalSession.uid === user.id &&
        urlEmpId === terminalSession.eid;

      if (!valid) {
        const loginUrl = new URL("/terminal/login", req.url);
        // Çerezi olan ama geçersiz/uyuşmayan oturumlara açıklama göster.
        if (req.cookies.has(TERMINAL_SESSION_COOKIE) || urlEmpId) loginUrl.searchParams.set("blocked", "1");
        const denied = NextResponse.redirect(loginUrl);
        res.cookies.getAll().forEach((cookie) => denied.cookies.set(cookie));
        if (terminalSession === null || terminalSession.uid !== user.id) {
          denied.cookies.delete(TERMINAL_SESSION_COOKIE);
        }
        denied.headers.set("Cache-Control", "private, no-store");
        return denied;
      }
    }
  }

  return res;
}

// ZIRH MATRİSİ
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
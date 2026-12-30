import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseSources = supabaseUrl ? `${supabaseUrl} ${supabaseUrl.replace(/^http/, "ws")}` : "";

// Tarayıcı yalnızca bu kaynaklarla konuşabilir; sızan bir betik veriyi başka yere gönderemez.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:", // Ürün görselleri farklı sitelerden gelir.
  "media-src 'self' data: blob:",
  "worker-src 'self' blob:",
  `connect-src 'self' ${supabaseSources}${isDev ? " ws:" : ""}`.trim(),
  "object-src 'none'",
  "frame-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Geliştirme modu sunucu işlemlerinin girdilerini (parola, API anahtarı) günlüğe açık yazar.
  logging: { serverFunctions: false },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: contentSecurityPolicy },
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        // Kamera terminal barkod okuma için gerekli.
        { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
      ],
    }];
  },
  // Keep the development bundler scoped to this repository, not the parent
  // Windows user folder when another package-lock.json exists there.
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;

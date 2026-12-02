import type { Metadata } from "next";
import type { ReactNode } from "react";

const title = "LogiStock WMS | Depo Yönetim Sistemi";
const description = "LogiStock WMS resmi giriş sayfası. Stok, depo, sevkiyat ve transfer operasyonları için kurumsal depo yönetim sistemi (Warehouse Management System).";
const url = "https://www.logistockwms.site/login";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  robots: { index: true, follow: true },
  openGraph: { title, description, url, siteName: "LogiStock WMS", locale: "tr_TR", type: "website" },
  twitter: { card: "summary", title, description },
};

export default function LoginLayout({ children }: { children: ReactNode }) {
  return children;
}

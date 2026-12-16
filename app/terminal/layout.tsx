"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getTerminalSessionInfo } from "@/app/actions/terminal-session";

/**
 * Terminal login kontrolü mevcut oturumun süresinde de geçerli olmalı.
 * Kimlik, sunucunun imzaladığı httpOnly çerezden doğrulanır (bkz. app/actions/terminal-session.ts);
 * URL parametresi veya yerel depolama tek başına bir kanıt değildir.
 */
export default function TerminalLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLogin = pathname === "/terminal/login";
  const [validatedPath, setValidatedPath] = useState<string | null>(null);

  useEffect(() => {
    if (isLogin) return;

    let disposed = false;
    let validatedOnce = false;
    const deny = () => {
      if (disposed) return;
      localStorage.removeItem("terminal_employee_id");
      localStorage.removeItem("terminal_employee_name");
      setValidatedPath(null);
      router.replace("/terminal/login?blocked=1");
    };

    const validate = async () => {
      if (disposed) return;
      const urlId = new URLSearchParams(window.location.search).get("empId");

      // Kimlik kaynağı sunucunun imzaladığı httpOnly çerez; URL yalnızca onunla eşleşebilir.
      let result: Awaited<ReturnType<typeof getTerminalSessionInfo>>;
      try {
        result = await getTerminalSessionInfo();
      } catch {
        // Ağ kesintisi: açık ekranı düşürme, ilk doğrulamada ise içeri alma.
        if (!validatedOnce) deny();
        return;
      }

      if (disposed) return;
      if (!result.ok || (urlId && result.data.empId !== urlId)) {
        deny();
        return;
      }
      validatedOnce = true;
      setValidatedPath(pathname);
    };

    const checkIfVisible = () => {
      if (document.visibilityState === "visible") void validate();
    };

    void validate();
    // Halihazırda açık terminal ekranında pasif yapılma durumunu da yakala.
    const interval = window.setInterval(checkIfVisible, 60 * 1000);
    document.addEventListener("visibilitychange", checkIfVisible);
    return () => {
      disposed = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", checkIfVisible);
    };
  }, [pathname, router, isLogin]);

  if (!isLogin && validatedPath !== pathname) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900 p-5 text-center text-sm font-semibold text-slate-200">
        Terminal personel yetkisi doğrulanıyor…
      </div>
    );
  }

  return <>{children}</>;
}

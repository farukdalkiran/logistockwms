"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { NEW_YEAR_THEME } from "@/lib/season";
import { Snowfall } from "./Snowfall";

const SeasonContext = createContext(false);

/** Yılbaşı teması açık mı? */
export const useNewYearTheme = () => useContext(SeasonContext);

export function SeasonProvider({ initialActive, children }: { initialActive: boolean; children: React.ReactNode }) {
  const [active, setActive] = useState(initialActive);
  const pathname = usePathname();

  // Gün boyu açık kalan ekranlarda tema, sayfa yenilenmeden de kapanır.
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setActive(false), Math.max(0, NEW_YEAR_THEME.endsAt - Date.now()));
    return () => clearTimeout(timer);
  }, [active]);

  // El terminallerinde kar yok: zayıf cihazlarda barkod okutmayı yavaşlatmasın.
  const showSnow = active && !pathname.startsWith("/terminal");
  const isShowcase = pathname === "/" || pathname === "/login";

  return (
    <SeasonContext.Provider value={active}>
      {children}
      {showSnow && <Snowfall dense={isShowcase} />}
    </SeasonContext.Provider>
  );
}

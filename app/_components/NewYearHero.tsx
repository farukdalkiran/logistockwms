"use client";

import { useEffect, useState } from "react";
import { Building2, RefreshCw } from "lucide-react";
import { getTreeOrnaments, type TreeOrnament } from "@/app/actions/season";
import { NewYearTree } from "@/components/season/NewYearTree";
import { NEW_YEAR_THEME } from "@/lib/season";

interface Props {
  scopeLabel: string;
  updatedAt: string | null;
  isRefreshing: boolean;
  onRefresh: () => void;
}

function headline(now: number): [string, string] {
  const { midnight, year } = NEW_YEAR_THEME;
  const left = midnight - now;
  if (left <= 0) return ["Hoş geldin", `${year}`];
  const minutes = Math.ceil(left / 60_000);
  if (minutes < 60) return [`${year}’ye`, `${minutes} dakika kaldı`];
  const hours = Math.ceil(left / 3_600_000);
  if (hours < 24) return [`${year}’ye`, `${hours} saat kaldı`];
  return [`${year}’ye`, `${Math.ceil(left / 86_400_000)} gün kaldı`];
}

/** Yılbaşı döneminde anasayfanın başlığı: geri sayım, isimli ağaç ve veri yenileme. */
export function NewYearHero({ scopeLabel, updatedAt, isRefreshing, onRefresh }: Props) {
  const [people, setPeople] = useState<TreeOrnament[]>([]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let mounted = true;
    getTreeOrnaments().then((list) => { if (mounted) setPeople(list); }).catch(() => undefined);
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => { mounted = false; clearInterval(timer); };
  }, []);

  const [firstLine, secondLine] = headline(now);
  const hasOwnOrnament = people.some((person) => person.isMe);

  return (
    <header className="ny-hero relative overflow-hidden text-[#fff3e4]">
      <div className="relative z-10 mx-auto grid w-full max-w-[1480px] items-center gap-x-8 px-4 pt-12 md:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:px-8">
        <div className="lg:pb-24">
          <h1 className="font-paytone text-[clamp(2.500rem,5.200vw,4.750rem)] leading-[1.02] tracking-tight">
            {firstLine} <span className="block">{secondLine}</span>
          </h1>
          <p className="mt-6 max-w-[32ch] text-xl font-bold leading-snug text-[#ffe2a6] sm:text-2xl">
            LogiStock WMS ailesi olarak yeni yılınızı en içten dileklerimizle kutlarız.
          </p>
          <div className="mt-4 max-w-[54ch] space-y-3 text-base font-medium leading-relaxed text-[#f8dbd3]">
            <p>
              Mal kabulden rafa, toplamadan sevkiyata kadar yola çıkan her kolide sizin emeğiniz var. Gösterdiğiniz özen,
              sabır ve ekip ruhu için hepinize teşekkür ederiz.
            </p>
            <p>
              2027 size ve sevdiklerinize sağlık, huzur ve bereket getirsin. Evinizden neşe, sofranızdan bolluk,
              yüzünüzden gülümseme eksik olmasın.
            </p>
            <p>İşleriniz kolay, sayımlarınız tam, kolileriniz eksiksiz olsun. Hep birlikte nice mutlu yıllara!</p>
            {hasOwnOrnament && <p>Ağaçta senin süsün altın renkli olan.</p>}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a href="#operasyon" className="inline-flex items-center rounded-md bg-[#fff3e4] px-5 py-2.5 text-sm font-bold text-[#6b0f1d] hover:bg-white">
              Transfer ve kargoya geç
            </a>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 rounded-md border border-[#fff3e4]/35 px-4 py-2.5 text-sm font-bold hover:bg-white/10 disabled:opacity-60"
            >
              <RefreshCw size={15} className={isRefreshing ? "animate-spin" : ""} />
              {isRefreshing ? "Güncelleniyor" : "Verileri yenile"}
            </button>
          </div>
          <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-semibold text-[#e9b7ad]">
            <span className="inline-flex items-center gap-1.5"><Building2 size={14} /> {scopeLabel}</span>
            {updatedAt && <span className="tabular-nums">Son güncelleme {updatedAt}</span>}
          </p>
        </div>

        <div className="mx-auto mt-6 w-full max-w-[820px] lg:mt-0">
          <NewYearTree people={people} />
        </div>
      </div>

      <svg className="absolute inset-x-0 -bottom-px h-[92px] w-full" viewBox="0 0 1440 92" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 44C180 8 330 20 520 40s330 26 520 0 280-34 400-8v60H0Z" fill="#dfe6ef" />
        <path d="M0 62c210-30 400-14 610 2s420 14 830-20v48H0Z" fill="#f4f6f9" />
      </svg>
    </header>
  );
}

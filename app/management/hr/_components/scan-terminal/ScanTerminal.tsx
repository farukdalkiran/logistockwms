"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AlertCircle, Check, Delete, Info, LogIn, LogOut, Volume2, VolumeX } from "lucide-react";
import { processAttendanceScan, type AttendanceScanResponse } from "@/app/actions/attendance";
import { getClientDeviceInfo } from "@/lib/device-identity";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { ATTENDANCE_REFRESH_EVENT } from "../attendance-board/useAttendanceBoard";
import { formatTime } from "../attendance-board/format";

type Action = "IN" | "OUT";
type Feedback = AttendanceScanResponse & { localAt: string };
type RecentScan = { key: string; name: string; action: Action; at: string; ok: boolean };

const ID_LENGTH = 5;
const SOUND_KEY = "logistock:hr-terminal-sound";
const INTERACTIVE = "input, textarea, select, button, a, [role='button'], dialog, [data-keep-focus], [contenteditable='true']";

const ACTION_STYLE: Record<Action, { label: string; accent: string; soft: string; ring: string; text: string; icon: typeof LogIn }> = {
  IN: { label: "Mesai giriş", accent: "bg-[#3d870c]", soft: "bg-emerald-50", ring: "focus:border-[#3d870c] focus:ring-emerald-100", text: "text-[#3d870c]", icon: LogIn },
  OUT: { label: "Mesai çıkış", accent: "bg-[#dc3545]", soft: "bg-red-50", ring: "focus:border-[#dc3545] focus:ring-red-100", text: "text-[#dc3545]", icon: LogOut },
};

// Ses tercihi (localStorage) ve dokunmatik algılama, tarayıcı durumuna abone olunarak okunur.
const soundListeners = new Set<() => void>();
const soundStore = {
  subscribe(listener: () => void) {
    soundListeners.add(listener);
    window.addEventListener("storage", listener);
    return () => {
      soundListeners.delete(listener);
      window.removeEventListener("storage", listener);
    };
  },
  get: () => window.localStorage.getItem(SOUND_KEY) !== "off",
  set(on: boolean) {
    window.localStorage.setItem(SOUND_KEY, on ? "on" : "off");
    soundListeners.forEach(listener => listener());
  },
};
const coarsePointer = {
  subscribe(listener: () => void) {
    const query = window.matchMedia("(pointer: coarse)");
    query.addEventListener("change", listener);
    return () => query.removeEventListener("change", listener);
  },
  get: () => window.matchMedia("(pointer: coarse)").matches,
};

function beep(ok: boolean) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = ok ? 880 : 220;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (ok ? 0.18 : 0.4));
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (ok ? 0.18 : 0.4));
    osc.onended = () => void ctx.close();
  } catch {
    // Ses desteklenmiyorsa sessizce devam et.
  }
}

export default function ScanTerminal({ branchName }: { branchName: string }) {
  const [action, setAction] = useState<Action>("IN");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [recent, setRecent] = useState<RecentScan[]>([]);
  const sound = useSyncExternalStore(soundStore.subscribe, soundStore.get, () => true);
  // Dokunmatik cihazda ekran klavyesi yerine dahili tuş takımı kullanılır.
  const touch = useSyncExternalStore(coarsePointer.subscribe, coarsePointer.get, () => false);
  const inputRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const dismissRef = useRef<number | null>(null);

  const focusInput = useCallback(() => {
    window.requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
  }, []);

  useEffect(() => {
    focusInput();
    // Kiosk: boş alana tıklanınca odak ID alanına döner; diğer form alanları ve pencereler etkilenmez.
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!target?.closest(INTERACTIVE) && !window.getSelection()?.toString()) focusInput();
    };
    window.addEventListener("pointerup", onPointer);
    return () => {
      window.removeEventListener("pointerup", onPointer);
      if (dismissRef.current) window.clearTimeout(dismissRef.current);
    };
  }, [focusInput]);

  const toggleSound = () => soundStore.set(!sound);

  const show = useCallback((next: Feedback) => {
    setFeedback(next);
    if (dismissRef.current) window.clearTimeout(dismissRef.current);
    dismissRef.current = window.setTimeout(() => setFeedback(null), next.warning ? 10_000 : next.success ? 4_000 : 6_000);
  }, []);

  const chooseAction = (next: Action) => {
    setAction(next);
    focusInput();
  };

  const submit = async () => {
    if (busyRef.current) return;
    const id = code.trim();
    setCode("");
    if (id.length !== ID_LENGTH) {
      show({ success: false, code: "INVALID_ID", message: "LÜTFEN 5 HANELİ KİMLİK NUMARANIZI GİRİNİZ!", localAt: new Date().toISOString() });
      if (sound) beep(false);
      focusInput();
      return;
    }

    busyRef.current = true;
    setBusy(true);
    setFeedback(null);
    const scanAction = action;
    try {
      // Bu okutmayı yapan tarayıcı profili/cihaz kayda işlenir.
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error || !user) throw new Error("Mesai terminali oturumu doğrulanamadı.");
      const result = await processAttendanceScan(id, scanAction, null, getClientDeviceInfo(user.id));
      const at = new Date().toISOString();
      show({ ...result, localAt: at });
      if (sound) beep(result.success);
      if (result.employee) {
        setRecent(list => [
          { key: `${at}-${id}`, name: result.employee!.name, action: scanAction, at, ok: result.success },
          ...list,
        ].slice(0, 5));
      }
      if (result.success) window.dispatchEvent(new CustomEvent(ATTENDANCE_REFRESH_EVENT));
    } catch (scanError) {
      console.error("[WMS_SCAN]", scanError);
      show({ success: false, code: "SYSTEM_ERROR", message: "SİSTEM HATASI OLUŞTU, TEKRAR DENEYİN", localAt: new Date().toISOString() });
      if (sound) beep(false);
    } finally {
      busyRef.current = false;
      setBusy(false);
      focusInput();
    }
  };

  const press = (key: string) => {
    if (key === "del") setCode(value => value.slice(0, -1));
    else if (key === "ok") void submit();
    else setCode(value => (value + key).slice(0, ID_LENGTH));
    focusInput();
  };

  const style = ACTION_STYLE[action];
  const ready = code.length === ID_LENGTH && !busy;

  return (
    <section aria-labelledby="scan-terminal-title" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,.04)]">
      <header className="flex items-center justify-between gap-3 bg-[#0F172B] px-4 py-3.5 text-white">
        <div className="min-w-0">
          <p className="text-[9px] font-extrabold uppercase tracking-[.16em] text-slate-400">Mesai terminali</p>
          <h2 id="scan-terminal-title" className="mt-0.5 flex items-center gap-2 truncate text-[13px] font-black uppercase tracking-wide">
            <span className={cn("h-2 w-2 shrink-0 rounded-sm", style.accent, action === "IN" && "animate-pulse")} />
            {branchName}
          </h2>
        </div>
        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={sound}
          title={sound ? "Sesli bildirimi kapat" : "Sesli bildirimi aç"}
          className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
        </button>
      </header>
      <div className={cn("h-1 transition-colors duration-300", style.accent)} />

      <div className="space-y-4 p-4">
        {/* İşlem tipi */}
        <div role="radiogroup" aria-label="İşlem tipi" className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1.5">
          {(["IN", "OUT"] as const).map(key => {
            const item = ACTION_STYLE[key];
            const Icon = item.icon;
            const active = action === key;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => chooseAction(key)}
                className={cn(
                  "flex min-h-12 items-center justify-center gap-2 rounded-lg text-[12px] font-black uppercase tracking-wider transition active:scale-[.98]",
                  active ? cn(item.accent, "text-white shadow-md") : "text-slate-500 hover:bg-white hover:text-slate-700",
                )}
              >
                <Icon size={16} />
                {item.label}
                <kbd className={cn("hidden rounded px-1 font-mono text-[10px] sm:inline", active ? "bg-white/20" : "bg-slate-200 text-slate-500")}>{key === "IN" ? "+" : "−"}</kbd>
              </button>
            );
          })}
        </div>

        {/* ID girişi */}
        <form
          onSubmit={event => {
            event.preventDefault();
            void submit();
          }}
        >
          <label htmlFor="terminal-input" className="mb-1.5 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
            <span>5 haneli personel ID</span>
            <span className="font-mono text-slate-400">{code.length}/{ID_LENGTH}</span>
          </label>
          <div className="relative">
            <input
              id="terminal-input"
              ref={inputRef}
              type="password"
              inputMode={touch ? "none" : "numeric"}
              autoComplete="off"
              enterKeyHint="go"
              maxLength={ID_LENGTH}
              value={code}
              aria-describedby="terminal-hint"
              onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, ID_LENGTH))}
              onKeyDown={event => {
                // Sayısal tuş takımı: + giriş, - çıkış.
                if (event.key === "+") { event.preventDefault(); setAction("IN"); }
                if (event.key === "-") { event.preventDefault(); setAction("OUT"); }
              }}
              className={cn(
                "h-16 w-full rounded-xl border-2 border-slate-200 bg-white pl-4 pr-16 text-center font-mono text-2xl font-black tracking-[.4em] outline-none transition focus:ring-4",
                style.ring,
                style.text,
              )}
            />
            <button
              type="submit"
              disabled={!ready}
              aria-label={`${style.label} işlemini onayla`}
              className={cn(
                "absolute right-2 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-lg text-white transition active:scale-95",
                style.accent,
                ready ? "shadow-md hover:brightness-110" : "cursor-not-allowed opacity-40 grayscale",
              )}
            >
              {busy ? <span className="h-5 w-5 animate-spin rounded-full border-[3px] border-white border-t-transparent" /> : <Check size={22} strokeWidth={3} />}
            </button>
          </div>
          <div className="mt-2 flex justify-center gap-2" aria-hidden>
            {Array.from({ length: ID_LENGTH }, (_, index) => (
              <span key={index} className={cn("h-1.5 w-6 rounded-full transition-colors", index < code.length ? style.accent : "bg-slate-200")} />
            ))}
          </div>
        </form>

        {/* Dokunmatik cihazlar için tuş takımı */}
        <div className="hidden grid-cols-3 gap-2 pointer-coarse:grid">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "del", "0", "ok"].map(key => (
            <button
              key={key}
              type="button"
              onClick={() => press(key)}
              disabled={busy || (key === "ok" && !ready)}
              aria-label={key === "del" ? "Sil" : key === "ok" ? "Onayla" : key}
              className={cn(
                "flex h-14 items-center justify-center rounded-xl text-xl font-black transition active:scale-95 disabled:opacity-40",
                key === "ok" ? cn(style.accent, "text-white") : "bg-slate-100 text-slate-800 active:bg-slate-200",
              )}
            >
              {key === "del" ? <Delete size={20} /> : key === "ok" ? <Check size={22} strokeWidth={3} /> : key}
            </button>
          ))}
        </div>

        {/* Sonuç */}
        <div aria-live="assertive" className="min-h-[76px]">
          {feedback && (
            <div
              className={cn(
                "flex overflow-hidden rounded-xl border-2 motion-safe:animate-[wms-pop_.2s_ease-out]",
                feedback.success ? "border-emerald-500" : "border-[#dc3545]",
              )}
            >
              <div className={cn("flex shrink-0 items-center px-3.5 text-white", feedback.success ? "bg-[#3d870c]" : "bg-[#dc3545]")}>
                {feedback.success ? <Check size={26} strokeWidth={3} /> : <AlertCircle size={26} />}
              </div>
              <div className="min-w-0 flex-1 bg-white px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className={cn("text-[10px] font-black uppercase tracking-widest", feedback.success ? "text-[#3d870c]" : "text-[#dc3545]")}>
                    {feedback.success ? "İşlem onaylandı" : "İşlem reddedildi"}
                  </span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">{formatTime(feedback.at ?? feedback.localAt)}</span>
                </div>
                <p className="mt-1 break-words font-mono text-[13px] font-black uppercase leading-tight text-slate-800">{feedback.message}</p>
                {feedback.warning && (
                  <p role="status" className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 p-2 text-[11px] font-semibold leading-relaxed text-amber-900 ring-1 ring-amber-200">
                    <AlertCircle size={14} className="mt-0.5 shrink-0" />
                    <span className="min-w-0 break-words">{feedback.warning}</span>
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Son işlemler (bu cihazda, sayfa açıkken) */}
        {recent.length > 0 && (
          <div>
            <p className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Son işlemler</p>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
              {recent.map(item => (
                <li key={item.key} className="flex items-center gap-2 px-3 py-2 text-[11px]">
                  <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", item.ok ? (item.action === "IN" ? "bg-[#3d870c]" : "bg-[#dc3545]") : "bg-slate-300")} />
                  <span className="min-w-0 flex-1 truncate font-bold text-slate-700">{item.name}</span>
                  <span className={cn("shrink-0 text-[10px] font-bold", item.ok ? "text-slate-500" : "text-red-500")}>
                    {item.ok ? (item.action === "IN" ? "Giriş" : "Çıkış") : "Reddedildi"}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-slate-400">{formatTime(item.at)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <p id="terminal-hint" className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-[10px] font-semibold leading-relaxed text-slate-500">
          <Info size={14} className="mt-0.5 shrink-0 text-slate-400" />
          <span>
            İşlemi seçin, ID&apos;yi yazıp <strong className="text-slate-700">Enter</strong>&apos;a basın. Dinamik QR geçici olarak kapalı; giriş yalnızca ID ile yapılır.
          </span>
        </p>
      </div>
    </section>
  );
}

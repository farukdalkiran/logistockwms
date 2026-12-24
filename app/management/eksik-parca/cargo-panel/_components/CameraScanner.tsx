"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Html5Qrcode } from "html5-qrcode";

type CameraScannerProps = {
  onScan: (value: string) => void;
  onClose: () => void;
};

const ELEMENT_ID = "cargo-panel-camera";

export default function CameraScanner({ onScan, onClose }: CameraScannerProps) {
  const [error, setError] = useState("");
  const onScanRef = useRef(onScan);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onScanRef.current = onScan; onCloseRef.current = onClose; });

  useEffect(() => {
    const scanner = new Html5Qrcode(ELEMENT_ID);
    let done = false;
    const started = scanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: (width, height) => ({ width: Math.floor(width * 0.85), height: Math.floor(Math.min(height * 0.5, 180)) }) },
      (text) => {
        if (done) return;
        done = true;
        navigator.vibrate?.(60);
        onScanRef.current(text);
      },
      () => {},
    ).catch(() => setError("Kamera açılamadı. Tarayıcıda bu site için kamera iznini verin veya numarayı elle yazın."));
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onCloseRef.current(); };
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      done = true;
      document.removeEventListener("keydown", closeOnEscape);
      // Kamera hâlâ açılıyorsa önce açılması beklenir; yoksa ışığı açık kalır.
      void started.then(() => { if (scanner.isScanning) return scanner.stop().then(() => scanner.clear()); }).catch(() => {});
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[9000] flex items-center justify-center bg-slate-950/80 p-3">
      <div role="dialog" aria-modal="true" aria-label="Kamerayla barkod okut" className="w-full max-w-lg overflow-hidden rounded-lg bg-white">
        <div className="flex items-center justify-between gap-3 py-2 pl-4 pr-2">
          <h2 className="text-base font-bold text-slate-900">Barkodu çerçeveye getirin</h2>
          <button type="button" autoFocus onClick={onClose} aria-label="Kamerayı kapat" className="flex h-11 w-11 items-center justify-center rounded text-slate-600 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        {error && <p role="alert" className="px-4 pb-4 text-sm font-medium leading-6 text-rose-700">{error}</p>}
        <div id={ELEMENT_ID} className={error ? "hidden" : "min-h-[260px] bg-slate-900"} />
      </div>
    </div>
  );
}

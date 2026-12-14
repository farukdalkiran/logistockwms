"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { processAttendanceScan } from "@/app/actions/attendance";
import { getClientDeviceInfo } from "@/lib/device-identity";
import { supabase } from "@/lib/supabase";
import {gapCount,gapDescription,gapToday} from "@/lib/attendance/monthly-gaps";
import {loadMonthlyGaps} from "@/lib/attendance/load-monthly-gaps";
import { Check, AlertCircle, ShieldAlert, User } from "lucide-react";

interface BarcodeScannerProps {
  branchId: string | null;
  branchName: string;
}

export default function BarcodeScanner({
  branchId,
  branchName,
}: BarcodeScannerProps) {
  const router = useRouter();
  const [actionType, setActionType] = useState<"IN" | "OUT">("IN");
  const [terminalId, setTerminalId] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    msg: string;
    warning?: string;
  } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    inputRef.current?.focus();

    // WMS Kiosk Lojiği: Ekranda nereye tıklanırsa tıklansın odak inputta kalsın
    const handleGlobalClick = () => inputRef.current?.focus();
    window.addEventListener("click", handleGlobalClick);

    const realtimeChannel = supabase
      .channel("attendance_realtime_sync")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "attendance",
          filter: branchId ? `branch_id=eq.${branchId}` : undefined,
        },
        () => {
          router.refresh();
        }
      )
      .subscribe();

    return () => {
      window.removeEventListener("click", handleGlobalClick);
      supabase.removeChannel(realtimeChannel);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [branchId, router]);

  const triggerFeedback = (type: "success" | "error", msg: string, warning?: string) => {
    setFeedback({ type, msg, warning });
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    
    timeoutRef.current = setTimeout(() => {
      setFeedback(null);
    }, warning ? 10000 : 3500);

    setTimeout(() => {
      inputRef.current?.focus();
    }, 10);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if(loading)return;
    if(timeoutRef.current)clearTimeout(timeoutRef.current);
    setFeedback(null);
    
    const currentId = terminalId.trim();

    // 🛡️ GEÇİCİ MOD: QR iptal edildi, standart 5 haneli manuel giriş aktif.
    if (currentId.length !== 5) {
      triggerFeedback("error", "LÜTFEN 5 HANELİ KİMLİK NUMARANIZI GİRİNİZ!");
      setTerminalId("");
      return;
    }

    setTerminalId("");
    setLoading(true);

    try {
      // Capture the browser-profile workstation that performs this exact punch.
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Mesai terminali oturumu doğrulanamadı.");
      const deviceInfo = getClientDeviceInfo(user.id);
      const result = await processAttendanceScan(
        currentId,
        actionType,
        branchId,
        deviceInfo
      );

      let warning:string|undefined;
      if(result.success && currentId!=="00005"){
        try {
          const {data:employee,error}=await supabase.from("employees").select("id,employment_date,is_active").eq("id",currentId).maybeSingle();
          if(error||!employee)throw error??new Error("Personel bulunamadı");
          const gaps=(await loadMonthlyGaps(supabase,[employee],gapToday()))[currentId];
          if(gaps&&gapCount(gaps))warning=`${gapCount(gaps)} eksik kayıt · ${gapDescription(gaps)}. Yöneticinize bildiriniz.`;
        }catch(gapError){
          console.error("[WMS_SCAN_GAPS]",gapError);
          warning="Eksik mesai kontrolü şu an yapılamadı.";
        }
      }
      triggerFeedback(result.success ? "success" : "error", result.message || "İŞLEM SONUCU ALINAMADI",warning);

      if (result.success) {
        window.dispatchEvent(new CustomEvent("refresh-wms-attendance"));
        router.refresh();
      }
    } catch (err) {
      console.error(err);
      triggerFeedback("error", "SİSTEM HATASI OLUŞTU");
    } finally {
      setLoading(false);
    }
  };

  const isOut = actionType === "OUT";
  const activeColor = isOut ? "#dc3545" : "#3d870c";

  return (
    <div className="bg-white border border-slate-300 w-full max-w-md flex flex-col shadow-2xl rounded-md overflow-hidden select-none">
      {/* Üst Komuta Paneli */}
      <div
        className="bg-[#0F172B] p-5 flex justify-between items-center border-b-4 transition-colors duration-300"
        style={{ borderBottomColor: activeColor }}
      >
        <div className="flex flex-col justify-center">
          <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1">
            MESAİ KOMUTA MERKEZİ
          </span>
          <span className="text-sm font-black text-white flex items-center gap-2 uppercase tracking-wide">
            <span
              className={`w-2.5 h-2.5 rounded-sm shadow-[0_0_8px_currentColor] transition-colors duration-300 ${
                isOut ? "bg-[#dc3545] text-[#dc3545]" : "bg-[#3d870c] text-[#3d870c] animate-pulse"
              }`}
            ></span>
            {branchName}
          </span>
        </div>
      </div>

      <div className="p-6 flex flex-col items-center bg-slate-50">
        
        {/* Endüstriyel Manuel Giriş Görsel Alanı */}
        <div className="w-48 h-48 border-2 border-slate-200 bg-white relative mb-4 flex items-center justify-center shadow-sm rounded-md overflow-hidden group">
          <div className="absolute top-4 left-4 w-8 h-8 border-t-[4px] border-l-[4px] transition-colors duration-500 rounded-tl-[3px] z-10" style={{ borderColor: activeColor }}></div>
          <div className="absolute top-4 right-4 w-8 h-8 border-t-[4px] border-r-[4px] transition-colors duration-500 rounded-tr-[3px] z-10" style={{ borderColor: activeColor }}></div>
          <div className="absolute bottom-4 left-4 w-8 h-8 border-b-[4px] border-l-[4px] transition-colors duration-500 rounded-bl-[3px] z-10" style={{ borderColor: activeColor }}></div>
          <div className="absolute bottom-4 right-4 w-8 h-8 border-b-[4px] border-r-[4px] transition-colors duration-500 rounded-br-[3px] z-10" style={{ borderColor: activeColor }}></div>

          <div
            className="absolute inset-5 border-2 border-dashed transition-colors duration-500 pointer-events-none z-0"
            style={{ borderColor: `${activeColor}40` }}
          ></div>

          {/* QR İkonu yerine Personel İkonuna geçildi */}
          <User
            size={140}
            className="z-10 transition-all duration-300 drop-shadow-md group-hover:scale-105"
            color={activeColor}
            strokeWidth={1.5}
          />
        </div>

        {/* GEÇİCİ UYARI BANDI (QR İPTAL BİLDİRİMİ) */}
        <div className="w-full flex items-start gap-2 text-amber-800 bg-amber-50 py-3 px-3 rounded-md mb-6 border border-amber-200 shadow-sm">
          <ShieldAlert size={18} className="text-amber-600 shrink-0 mt-0.5" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 leading-relaxed">
            Barkod okuyucuda dinamik QR sistemi stabil çalışmadığı için geçici olarak elle giriş aktif edilmiştir. Lütfen 5 haneli ID numaranızı tuşlayınız.
          </span>
        </div>

        {/* İşlem Tipi Seçici */}
        <div className="bg-slate-200/80 p-1.5 rounded-md flex w-full mb-6 border border-slate-300 shadow-inner">
          <button
            type="button"
            onClick={() => {
              setActionType("IN");
              inputRef.current?.focus();
            }}
            className={`flex-1 py-3.5 text-xs font-black rounded-sm transition-all duration-200 uppercase tracking-widest min-h-[44px] active:scale-[0.98] ${
              !isOut
                ? "bg-[#3d870c] text-white shadow-md ring-1 ring-[#3d870c]/30"
                : "text-slate-400 hover:text-slate-600 hover:bg-slate-300/50"
            }`}
          >
            MESAİ GİRİŞ
          </button>
          <button
            type="button"
            onClick={() => {
              setActionType("OUT");
              inputRef.current?.focus();
            }}
            className={`flex-1 py-3.5 text-xs font-black rounded-sm transition-all duration-200 uppercase tracking-widest min-h-[44px] active:scale-[0.98] ${
              isOut
                ? "bg-[#dc3545] text-white shadow-md ring-1 ring-[#dc3545]/30"
                : "text-slate-400 hover:text-slate-600 hover:bg-slate-300/50"
            }`}
          >
            MESAİ ÇIKIŞ
          </button>
        </div>

        {/* ID Giriş Formu */}
        <div className="w-full flex flex-col gap-2 group">
          <label
            className="text-[11px] font-black text-slate-500 uppercase tracking-wider transition-colors group-focus-within:text-slate-800"
            htmlFor="terminal-input"
          >
            5 HANELİ KİMLİK NUMARANIZ (ID)
          </label>
          <form
            onSubmit={handleSubmit}
            className="relative w-full flex items-center shadow-sm"
          >
            <input
              id="terminal-input"
              ref={inputRef}
              type="password"
              inputMode="numeric"
              value={terminalId}
              // Sadece rakam girilmesine izin verir (Harf/Boşluk engellenir)
              onChange={(e) => setTerminalId(e.target.value.replace(/\D/g, ""))} 
              maxLength={5} // 5 hane ile sınırlandırıldı
              disabled={false} 
              className={`h-16 w-full bg-white border-2 rounded-md pl-4 pr-16 font-mono text-center text-2xl font-black tracking-[0.3em] outline-none transition-all focus:bg-slate-50 focus:shadow-[0_0_0_4px_rgba(0,0,0,0.04)] ${
                isOut
                  ? "border-slate-300 focus:border-[#dc3545] text-[#dc3545]"
                  : "border-slate-300 focus:border-[#3d870c] text-[#3d870c]"
              }`}
              autoComplete="off"
            />
            <button
              type="submit"
              disabled={loading || terminalId.length !== 5}
              className={`absolute right-2 h-12 w-12 flex items-center justify-center rounded-md transition-all duration-200 active:scale-[0.92] ${
                loading || terminalId.length !== 5
                  ? "opacity-40 cursor-not-allowed grayscale"
                  : "hover:scale-105 shadow-md"
              } ${isOut ? "bg-[#dc3545] text-white" : "bg-[#3d870c] text-white"}`}
            >
              {loading ? (
                <div className="w-5 h-5 border-[3px] border-t-transparent border-white animate-spin rounded-full"></div>
              ) : (
                <Check strokeWidth={3} className="w-6 h-6" />
              )}
            </button>
          </form>
        </div>

        {/* ENDÜSTRİYEL BİLGİ KARTI */}
        <div className="w-full min-h-[84px] mt-6 transition-all duration-300">
          {feedback && (
            <div
              className={`w-full relative overflow-hidden rounded-md border-2 text-left shadow-xl flex items-stretch animate-in fade-in slide-in-from-bottom-2 zoom-in-95 duration-200 ${
                feedback.type === "success"
                  ? "bg-emerald-50 border-emerald-500"
                  : "bg-[#fff0f0] border-[#dc3545]"
              }`}
            >
              <div
                className={`flex items-center justify-center px-4 shrink-0 relative overflow-hidden ${
                  feedback.type === "success"
                    ? "bg-[#3d870c] text-white"
                    : "bg-[#dc3545] text-white"
                }`}
              >
                <div className="absolute inset-0 opacity-10 bg-[repeating-linear-gradient(45deg,transparent,transparent_10px,#000_10px,#000_20px)] pointer-events-none"></div>
                {feedback.type === "success" ? (
                  <Check strokeWidth={3} className="w-8 h-8 relative z-10" />
                ) : (
                  <AlertCircle strokeWidth={2.5} className="w-8 h-8 relative z-10" />
                )}
              </div>

              <div className="flex flex-col justify-center py-2.5 px-4 w-full bg-white">
                <div className="flex justify-between items-center mb-1">
                  <span
                    className={`text-[10px] font-black uppercase tracking-widest opacity-90 ${
                      feedback.type === "success"
                        ? "text-[#3d870c]"
                        : "text-[#dc3545]"
                    }`}
                  >
                    {feedback.type === "success" ? "SİSTEM ONAYI" : "KRİTİK UYARI"}
                  </span>
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-sm font-mono tracking-widest ${
                      feedback.type === "success" ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                  }`}>
                      {new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute:'2-digit', second:'2-digit' })}
                  </span>
                </div>
                <span className="text-[13px] font-black tracking-wide leading-tight uppercase text-slate-800 font-mono">
                  {feedback.msg}
                </span>
                {feedback.warning && <div role="status" className="mt-2 flex items-start gap-1.5 rounded border border-amber-200 bg-amber-50 p-2 text-[11px] font-semibold leading-relaxed text-amber-900"><AlertCircle size={14} className="mt-0.5 shrink-0" /><div className="min-w-0 break-words">{feedback.warning}</div></div>}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
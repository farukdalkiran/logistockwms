"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Bell, ChevronRight, Megaphone, RefreshCw, Settings, Square, Volume2, X } from "lucide-react";
import Link from "next/link";
import { useWms } from "@/components/providers/WmsSessionProvider";
import CommunicationCenter from "@/components/providers/CommunicationCenter";
import { acknowledgeWmsAnnouncement, getNoticeCenterSnapshot, type WmsAnnouncement } from "@/app/actions/notice-center";
import { registerDeviceLogin } from "@/app/actions/device-tracking";
import { getClientDeviceInfo } from "@/lib/device-identity";

type NoticeCtx = { isDeveloper: boolean; ticketCount: number; unreadCount: number; openSupport: () => void; openAnnouncements: () => void; };
const Context = createContext<NoticeCtx | null>(null);
const dateText = (value: string) => new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "short", timeStyle: "short" }).format(new Date(value));
const noticeKey = (a: WmsAnnouncement) => a.id+":"+(a.revision??1);
const voiceKey = (a: WmsAnnouncement) => "wms-notice-voice:"+noticeKey(a);
const voicePlayed = (a: WmsAnnouncement) => { try { return localStorage.getItem(voiceKey(a)) !== null; } catch { return false; } };
export function useNoticeCenter() {
  const value = useContext(Context);
  if (!value) throw new Error("Bildirim merkezi başlatılmadı.");
  return value;
}
export function NoticeCenterProvider({ children }: { children: ReactNode }) {
  const { userId } = useWms();
  const [developer,setDeveloper] = useState(false);
  const [announcements,setAnnouncements] = useState<WmsAnnouncement[]>([]);
  const [unreadIds,setUnreadIds] = useState<string[]>([]);
  const [ticketCount,setTicketCount] = useState(0);
  const [open,setOpen] = useState(false);
  const [support,setSupport] = useState(false);
  const [popup,setPopup] = useState<WmsAnnouncement|null>(null);
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState("");
  const [sound,setSound] = useState(true);
  const [imageFailed,setImageFailed] = useState(false);
  const lastFetch = useRef(0);
  const running = useRef(false);
  const account = useRef(userId);
  const loginMarker = useRef<string | null>(null);
  const seen = useRef(new Set<string>());
  const audio = useRef<AudioContext|null>(null);
  const pendingSound = useRef(false);
  const pendingVoice = useRef<WmsAnnouncement|null>(null);
  const voice = useRef<AudioBufferSourceNode|null>(null);
  const voiceRequest = useRef(0);
  const [playing,setPlaying] = useState<string|null>(null);
  const soundRef = useRef(true);
  account.current = userId;

  // Persist one login event per account + browser installation + tab session.
  // The browser ID is first-party localStorage data, not a hardware fingerprint.
  useEffect(() => {
    if (!userId) {
      if (loginMarker.current) {
        try { sessionStorage.removeItem(loginMarker.current); } catch {}
        loginMarker.current = null;
      }
      return;
    }
    let cancelled = false;
    try {
      const info = getClientDeviceInfo(userId);
      const marker = `wms:device-login:${userId}:${info.deviceKey}:${info.sessionId}`;
      loginMarker.current = marker;
      if (sessionStorage.getItem(marker) === "1") return;
      void registerDeviceLogin(info).then((result) => {
        if (cancelled) return;
        if (result.ok) {
          try { sessionStorage.setItem(marker, "1"); } catch {}
        } else {
          console.warn("[WMS_DEVICE_LOGIN]", result.error);
        }
      });
    } catch (error) {
      console.warn("[WMS_DEVICE_LOGIN]", error);
    }
    return () => { cancelled = true; };
  }, [userId]);

  const chime = useCallback(() => {
    if (!soundRef.current) return;
    const ctx = audio.current;
    if (!ctx || ctx.state !== "running") { pendingSound.current = true; return; }
    pendingSound.current = false;
    [740, 1050].forEach((hz,i) => {
      const t = ctx.currentTime + i * 0.105, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = hz;
      g.gain.setValueAtTime(0.001,t); g.gain.exponentialRampToValueAtTime(0.11,t+0.018);
      g.gain.exponentialRampToValueAtTime(0.001,t+0.16);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t+0.17);
    });
  },[]);
  const stopVoice = useCallback(() => {
    voiceRequest.current += 1;
    pendingVoice.current = null;
    try { voice.current?.stop(); } catch {}
    voice.current = null; setPlaying(null);
  },[]);
  const playVoice = useCallback(async (a: WmsAnnouncement) => {
    const ctx = audio.current;
    if (!ctx || !a.audio_url) return false;
    stopVoice();
    const request = voiceRequest.current;
    setPlaying(a.id);
    try {
      const response = await fetch(a.audio_url);
      if (!response.ok) throw new Error("Duyuru sesi alınamadı.");
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      if (request !== voiceRequest.current) return true;
      const source = ctx.createBufferSource();
      source.buffer = buffer; source.connect(ctx.destination);
      source.onended = () => { if (voice.current === source) { voice.current = null; setPlaying(null); } };
      voice.current = source; source.start();
      return true;
    } catch { if (request === voiceRequest.current) setPlaying(null); return false; }
  },[stopVoice]);
  /** Sesli duyuru her tarayıcıda bir kez kendiliğinden çalar; izin yoksa ilk tıklamayı bekler. */
  const announce = useCallback((a: WmsAnnouncement) => {
    if (!soundRef.current) return;
    if (audio.current?.state !== "running") { pendingVoice.current = a; return; }
    pendingVoice.current = null;
    const key = voiceKey(a);
    try { if (localStorage.getItem(key)) return; localStorage.setItem(key,"1"); } catch {}
    void playVoice(a).then(ok => { if (!ok) { try { localStorage.removeItem(key); } catch {} chime(); } });
  },[playVoice,chime]);
  useEffect(() => {
    if (!userId) return;
    const unlock = () => {
      try {
        if (!audio.current) audio.current = new AudioContext();
        void audio.current.resume().then(() => { if (pendingVoice.current) announce(pendingVoice.current); if (pendingSound.current) chime(); }).catch(()=>{});
      } catch {}
    };
    window.addEventListener("pointerdown",unlock,{passive:true});
    window.addEventListener("keydown",unlock);
    return () => { window.removeEventListener("pointerdown",unlock); window.removeEventListener("keydown",unlock); stopVoice(); const ctx=audio.current; audio.current=null; if(ctx) void ctx.close().catch(()=>{}); };
  },[userId,chime,announce,stopVoice]);

  const load = useCallback(async (force = false) => {
    if (!userId || running.current || (!force && Date.now()-lastFetch.current<5*60*1000)) return;
    running.current=true; lastFetch.current=Date.now(); setLoading(true);
    try {
      const result=await getNoticeCenterSnapshot();
      if(account.current!==userId) return;
      if(!result.ok){setError(result.error);return;}
      const d=result.data, now=Date.now();
      const current=d.announcements.filter(a=>a.is_active&&!a.deleted_at&&Date.parse(a.published_at)<=now&&(!a.expires_at||Date.parse(a.expires_at)>now)&&(d.developer||!a.target_user_id||a.target_user_id===userId));
      const fresh=current.filter(a=>d.unreadIds.includes(a.id)&&!seen.current.has(noticeKey(a)));
      const spoken=fresh.find(a=>a.audio_url&&!voicePlayed(a));
      if(spoken) announce(spoken); else if(fresh.length) chime();
      fresh.forEach(a=>seen.current.add(noticeKey(a)));
      setDeveloper(d.developer);setAnnouncements(current);setUnreadIds(d.unreadIds);setTicketCount(d.openTicketCount);setError("");
    } catch { if(account.current===userId)setError("Bildirimler yüklenemedi."); }
    finally {running.current=false;setLoading(false);}
  },[userId,chime,announce]);
  useEffect(()=>{
    lastFetch.current=0;seen.current.clear();pendingSound.current=false;
    setAnnouncements([]);setUnreadIds([]);setTicketCount(0);setDeveloper(false);setOpen(false);setPopup(null);setSupport(false);
    if(!userId)return;
    try{const enabled=localStorage.getItem("wms-notice-sound")!=="off";soundRef.current=enabled;setSound(enabled);}catch{}
    void load(true);
    const refresh=()=>{if(document.visibilityState==="visible")void load();};
    const timer=window.setInterval(refresh,5*60*1000);
    document.addEventListener("visibilitychange",refresh);
    const changed=()=>{void load(true);};
    window.addEventListener("wms-notices-changed",changed);
    return()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",refresh);window.removeEventListener("wms-notices-changed",changed);};
  },[userId,load]);
  const openSupport=useCallback(()=>{setOpen(false);setPopup(null);setSupport(true);},[]);
  const openAnnouncements=useCallback(()=>{setSupport(false);setOpen(true);void load(true);},[load]);
  const toggleSound=()=>{const next=!sound;soundRef.current=next;setSound(next);if(!next){pendingSound.current=false;stopVoice();}try{localStorage.setItem("wms-notice-sound",next?"on":"off");}catch{}};
  const mark=async()=>{
    if(!popup || !userId)return;
    const id=popup.id;
    const wasUnread=unreadIds.includes(id);
    try {
      const r=await acknowledgeWmsAnnouncement(id);
      if(!r.ok){setError(r.error);return;}
      if(wasUnread)setUnreadIds(old=>old.filter(x=>x!==id));
      setPopup(null);
    } catch {
      setError("Duyuru okundu bilgisi kaydedilemedi.");
    }
  };
  const count=announcements.filter(a=>unreadIds.includes(a.id)).length;
  useEffect(()=>{if(!open&&!popup)return;const key=(e:KeyboardEvent)=>{if(e.key==="Escape"){if(popup)setPopup(null);else setOpen(false);}};window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);},[open,popup]);
  return <Context.Provider value={{isDeveloper:developer,ticketCount,unreadCount:count,openSupport,openAnnouncements}}>
    {children}
    {userId&&<>
      <style>{`@keyframes wms-notice-hop{0%,82%,100%{transform:translateY(0)}86%{transform:translateY(-10px)}90%{transform:translateY(0)}94%{transform:translateY(-5px)}} @media(prefers-reduced-motion:reduce){.wms-notice-hop{animation:none!important}}`}</style>
      <button type="button" aria-label={`Bildirim merkezi, ${count} okunmamış`} aria-expanded={open} onClick={()=>open?setOpen(false):openAnnouncements()} className={`fixed bottom-5 right-5 z-[9000] hidden h-[76px] w-[76px] items-center justify-center rounded-full border border-slate-200 bg-white shadow-xl transition hover:shadow-2xl md:flex ${count&&!open?"wms-notice-hop":""}`} style={count&&!open?{animation:"wms-notice-hop 8s ease-in-out infinite"}:undefined}>
        {imageFailed?<Bell size={32} className="text-[#dc3545]"/>:<img src="/api/notice-icon" alt="" onError={()=>setImageFailed(true)} className="h-full w-full rounded-full object-contain p-1"/>}
        {count>0&&<span className="absolute -right-1 -top-1 min-w-7 rounded-[5px] border-2 border-[#dc3545] bg-white px-1.5 py-0.5 text-center text-sm font-black leading-5 text-[#dc3545] shadow">{count>99?"99+":count}</span>}
      </button>
      {open&&!support&&<section role="dialog" aria-label="Bildirimler" className="fixed inset-x-3 bottom-3 z-[11000] flex max-h-[75dvh] flex-col overflow-hidden rounded-md border border-slate-300 bg-white shadow-2xl md:inset-x-auto md:bottom-28 md:right-5 md:w-[360px]">
        <header className="flex items-center gap-2 border-l-4 border-[#dc3545] bg-[#101b2f] px-3 py-3 text-white"><Megaphone size={18}/><div className="flex-1"><h2 className="text-sm font-black">LogiStock Bildirim Merkezi</h2><p className="text-[11px] text-slate-300">{count} okunmamış duyuru</p></div><button type="button" aria-label="Yenile" onClick={()=>void load(true)} className="p-1"><RefreshCw size={15} className={loading?"animate-spin":""}/></button><button type="button" aria-label="Kapat" onClick={()=>setOpen(false)} className="p-1"><X size={19}/></button></header>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {error&&<p className="p-3 text-xs text-red-700">{error}</p>}
          {!announcements.length&&<p className="p-5 text-center text-sm text-slate-500">{loading?"Yükleniyor...":"Yeni duyuru bulunmuyor."}</p>}
          {announcements.map(a=><button type="button" key={a.id} onClick={()=>{setError("");setPopup(a);}} className={`flex w-full items-center gap-2 border-b border-slate-100 px-3 py-3 text-left hover:bg-slate-100 ${unreadIds.includes(a.id)?"bg-red-50":"bg-white"}`}><span className={`h-2 w-2 shrink-0 rounded-full ${unreadIds.includes(a.id)?"bg-[#dc3545]":"bg-slate-300"}`}/><span className="min-w-0 flex-1"><span className="block break-words text-xs font-bold text-slate-900">{a.title}</span><span className="mt-1 block text-[10px] text-slate-500">{dateText(a.published_at)}</span></span><ChevronRight size={15} className="shrink-0 text-slate-400"/></button>)}
        </div>
        <footer className="flex items-center justify-between gap-2 border-t bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-600"><button type="button" onClick={toggleSound} aria-pressed={sound}>Ses: {sound?"Açık":"Kapalı"}</button>{developer&&<Link href="/management/announcements" onClick={()=>setOpen(false)} className="flex items-center gap-1 text-[#dc3545]"><Settings size={13}/> Duyuru yönetimi</Link>}</footer>
      </section>}
      {popup&&<div className="fixed inset-0 z-[12000] flex items-center justify-center bg-slate-950/70 p-3" onClick={()=>setPopup(null)}><section role="dialog" aria-modal="true" aria-label={popup.title} onClick={e=>e.stopPropagation()} className="w-full max-w-2xl overflow-hidden rounded-md border border-slate-700 bg-white shadow-2xl"><header className="flex items-center justify-between border-l-4 border-[#dc3545] bg-[#101b2f] px-5 py-4 text-white"><span className="flex items-center gap-2 text-sm font-bold"><Megaphone size={18}/> LogiStock Duyuru</span><button type="button" aria-label="Kapat" onClick={()=>setPopup(null)}><X size={20}/></button></header><div className="max-h-[65dvh] overflow-y-auto p-5"><h2 className="text-lg font-black text-slate-900">{popup.title}</h2><p className="mt-1 text-xs text-slate-500">{dateText(popup.published_at)}</p>{popup.image_url&&<img src={popup.image_url} alt="Duyuru görseli" className="mt-4 h-64 sm:h-80 w-full object-cover object-center"/>}{popup.audio_url&&<button type="button" onClick={()=>{if(playing===popup.id)stopVoice();else void playVoice(popup).then(ok=>{if(!ok)setError("Duyuru sesi çalınamadı.");});}} className="mt-4 inline-flex items-center gap-2 rounded border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">{playing===popup.id?<><Square size={14}/> Sesi durdur</>:<><Volume2 size={14}/> Sesli dinle</>}</button>}<p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{popup.body}</p>{error&&<p className="mt-3 text-xs text-red-700">{error}</p>}</div><footer className="flex justify-end border-t bg-slate-50 p-3"><button type="button" onClick={()=>void mark()} className="rounded bg-[#dc3545] px-4 py-2 text-xs font-bold text-white">{unreadIds.includes(popup.id)?"Okudum":"Kapat"}</button></footer></section></div>}
      {support&&<CommunicationCenter initialTab="support" onClose={()=>setSupport(false)} onChanged={()=>void load(true)}/>}
    </>}
  </Context.Provider>;
}

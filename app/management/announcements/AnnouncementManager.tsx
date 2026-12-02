"use client";
import { useEffect,useState } from "react";
import { AnnouncementView } from "@/components/providers/CommunicationCenter";
import { getAttendanceNoticeAutomation,setAttendanceNoticeAutomation } from "@/app/actions/notice-center-advanced";
export default function AnnouncementManager(){
  const [enabled,setEnabled]=useState<boolean|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  useEffect(()=>{let alive=true;void getAttendanceNoticeAutomation().then(r=>{if(!alive)return;if(r.ok)setEnabled(r.data);else setError(r.error);}).catch(()=>{if(alive)setError("Otomasyon ayarı yüklenemedi.");});return()=>{alive=false;};},[]);
  async function toggle(){
    if(enabled===null||busy)return;
    setBusy(true);setError("");
    try{const r=await setAttendanceNoticeAutomation(!enabled);if(r.ok)setEnabled(r.data);else setError(r.error);}catch{setError("Ayar kaydedilemedi.");}finally{setBusy(false);}
  }
  return <div className="space-y-4"><header className="border-l-[6px] border-[#dc3545] bg-[#101b2f] px-5 py-4 text-white shadow"><p className="text-xs font-bold uppercase tracking-wider text-slate-300">LogiStock / Bildirim Merkezi</p><h1 className="text-xl font-black">Duyuru ve Otomasyon Yönetimi</h1></header><section className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-white p-4 shadow-sm"><div className="max-w-3xl"><h2 className="font-bold text-slate-900">Eksik mesai hatırlatması</h2><p className="mt-1 text-xs leading-5 text-slate-600">Her cuma ve ayın son üç takvim günü 09:00'da (Türkiye saati). Onaylı izinler, resmi tatiller ve hafta sonları hariç. Personel kendi kaydını, Developer tüm eksiklerin özetini görür.</p>{error&&<p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}</div><button type="button" disabled={enabled===null||busy} aria-pressed={enabled??false} onClick={()=>void toggle()} className={`rounded border px-4 py-2 text-sm font-bold disabled:opacity-50 ${enabled?"border-emerald-300 bg-emerald-50 text-emerald-800":"border-slate-300 bg-slate-100 text-slate-700"}`}>{busy?"Kaydediliyor...":enabled===null?"Yükleniyor...":enabled?"Otomasyon açık":"Otomasyon kapalı"}</button></section><AnnouncementView onChanged={()=>window.dispatchEvent(new Event("wms-notices-changed"))}/></div>;
}

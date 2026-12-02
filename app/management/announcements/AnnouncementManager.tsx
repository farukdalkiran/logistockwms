"use client";
import { AnnouncementView } from "@/components/providers/CommunicationCenter";
export default function AnnouncementManager(){
  return <div className="space-y-4"><header className="border-l-[6px] border-[#dc3545] bg-[#101b2f] px-5 py-4 text-white shadow"><p className="text-xs font-bold uppercase tracking-wider text-slate-300">LogiStock / Bildirim Merkezi</p><h1 className="text-xl font-black">Duyuru ve Otomasyon Yönetimi</h1></header><AnnouncementView onChanged={()=>window.dispatchEvent(new Event("wms-notices-changed"))}/></div>;
}

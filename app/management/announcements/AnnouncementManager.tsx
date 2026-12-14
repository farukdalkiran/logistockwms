"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Archive, ArrowUpRight, Bell, CalendarClock, CheckCircle2, ChevronLeft, ChevronRight, Clock3, Download, Eye, FileImage, Filter, Megaphone, Pencil, Plus, RefreshCw, Search, Send, Settings, Trash2, Users, X, Zap, Monitor, Smartphone, Tablet, Code2 } from "lucide-react";
import { getAdvancedAnnouncements, getAnnouncementInsights, getAttendanceNoticeAutomation, setAttendanceNoticeAutomation, saveManagedAnnouncement, manageAnnouncement, type Announcement, type AnnouncementPriority, type AnnouncementMetric, type Branch } from "@/app/actions/notice-center-advanced";
import { useAuth } from "@/components/providers/AuthProvider";
import { getClientDeviceInfo } from "@/lib/device-identity";

type Status = "LIVE" | "SCHEDULED" | "EXPIRED" | "ARCHIVED" | "DELETED";
type Tab = "ALL" | "LIVE" | "SCHEDULED" | "ARCHIVED" | "AUTOMATION";
type Editor = { id?: string; title: string; body: string; priority: AnnouncementPriority; targets: string[]; published: string; expiry: string; mode: "NOW" | "SCHEDULE" | "DRAFT"; image: File | null; previousImage: string | null; removeImage: boolean };
const dt = new Intl.DateTimeFormat("tr-TR", {timeZone:"Europe/Istanbul", dateStyle:"short", timeStyle:"short"});
const fmt = (v?: string | null) => v ? dt.format(new Date(v)) : "—";
const dateLocal = (v?: string|null) => {
  if (!v) return "";
  const p = new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(v));
  const get=(k:string)=>p.find(x=>x.type===k)?.value??"";
  return get("year")+"-"+get("month")+"-"+get("day")+"T"+get("hour")+":"+get("minute");
};
function status(a:Announcement,now:number):Status {
  if(a.deleted_at)return "DELETED";
  if(!a.is_active)return "ARCHIVED";
  if(Date.parse(a.published_at)>now)return "SCHEDULED";
  if(a.expires_at&&Date.parse(a.expires_at)<=now)return "EXPIRED";
  return "LIVE";
}
const STATUS:Record<Status,{label:string;tone:string}> = {
  LIVE:{label:"Yayında",tone:"bg-emerald-50 text-emerald-700 border-emerald-200"},
  SCHEDULED:{label:"Planlandı",tone:"bg-blue-50 text-blue-700 border-blue-200"},
  EXPIRED:{label:"Süresi doldu",tone:"bg-amber-50 text-amber-700 border-amber-200"},
  ARCHIVED:{label:"Pasif / taslak",tone:"bg-slate-100 text-slate-600 border-slate-200"},
  DELETED:{label:"Kaldırıldı",tone:"bg-rose-50 text-rose-700 border-rose-200"},
};
const PRIORITY:Record<AnnouncementPriority,string>={NORMAL:"Normal",IMPORTANT:"Önemli",URGENT:"Acil"};
const panel="rounded-md border border-slate-200 bg-white shadow-sm";
const button="inline-flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 disabled:opacity-50";
const primary="inline-flex items-center justify-center gap-2 rounded-md bg-[#dc3545] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#b92c3b] disabled:opacity-50";
const input="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-[#dc3545] focus:ring-2 focus:ring-rose-100";
const field="block text-xs font-bold text-slate-700";
function Chip({value,now}:{value:Announcement;now:number}) {
  const s=STATUS[status(value,now)];
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded border px-2 py-1 text-[10px] font-bold ${s.tone}`}><span className="h-1.5 w-1.5 rounded-full bg-current"/>{s.label}</span>;
}
function Progress({metric}:{metric?:AnnouncementMetric}) {
  return metric?<div className="min-w-24 max-w-36"><div className="mb-1 flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-600"><span>{metric.seen}/{metric.target}</span><span>%{metric.percent}</span></div><div className="h-1.5 rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{width:metric.percent+"%"}}/></div></div>:<span className="text-xs text-slate-400">—</span>;
}
function emptyEditor(a?:Announcement):Editor {
  return {id:a?.id,title:a?.title??"",body:a?.body??"",priority:a?.priority??"NORMAL",targets:a?.target_branch_ids??(a?.target_branch_id?[a.target_branch_id]:[]),published:dateLocal(a?.published_at),expiry:dateLocal(a?.expires_at),mode:a?(a.is_active?(Date.parse(a.published_at)>Date.now()?"SCHEDULE":"NOW"):"DRAFT"):"NOW",image:null,previousImage:a?.image_url??null,removeImage:false};
}
function audience(a:Announcement,branches:Branch[]) {
  if(a.target_user_id)return "Kişiye özel";
  const ids=a.target_branch_ids??(a.target_branch_id?[a.target_branch_id]:[]);
  return ids.length?ids.map(id=>branches.find(b=>b.id===id)?.name??"Şube").join(", "):"Tüm şubeler";
}
function downloadCsv(name:string,rows:(string|number)[][]) {
  const cell=(v:string|number)=>{let s=String(v??"");if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  const url=URL.createObjectURL(new Blob(["\uFEFF"+rows.map(r=>r.map(cell).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"}));
  const el=document.createElement("a");el.href=url;el.download=name;el.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function SidePanel({title,subtitle,onClose,children}:{title:string;subtitle:string;onClose:()=>void;children:ReactNode}) {
  const closeRef=useRef<HTMLButtonElement>(null);
  const dialogRef=useRef<HTMLElement>(null);
  useEffect(()=>{const old=document.activeElement as HTMLElement|null;const overflow=document.body.style.overflow;document.body.style.overflow="hidden";closeRef.current?.focus();return()=>{document.body.style.overflow=overflow;old?.focus();};},[]);
  return <div className="fixed inset-0 z-[11500] flex justify-end bg-slate-950/55 backdrop-blur-[2px]" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><section ref={dialogRef} role="dialog" aria-modal="true" aria-label={title} onKeyDown={e=>{if(e.key==="Escape"){e.stopPropagation();onClose();}if(e.key==="Tab"){const nodes=Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href]')??[]);const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}} className="flex h-[100dvh] w-full max-w-[720px] flex-col bg-white shadow-2xl">
    <header className="flex items-start justify-between gap-3 border-l-[5px] border-[#dc3545] bg-[#0b1120] px-5 py-4 text-white"><div><p className="text-[10px] font-bold uppercase tracking-[.17em] text-slate-400">{subtitle}</p><h2 className="mt-1 text-lg font-black">{title}</h2></div><button ref={closeRef} type="button" onClick={onClose} aria-label="Kapat" className="rounded p-2 hover:bg-white/10"><X size={20}/></button></header>
    {children}
  </section></div>;
}

export default function AnnouncementManager(){
  const { userProfile, isLoading: authLoading } = useAuth();
  const [rows,setRows]=useState<Announcement[]>([]);
  const [branches,setBranches]=useState<Branch[]>([]);
  const [metrics,setMetrics]=useState<Record<string,AnnouncementMetric>>({});
  const [enabled,setEnabled]=useState<boolean|null>(null);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [now,setNow]=useState(0);
  const [lastSync,setLastSync]=useState("");
  const [tab,setTab]=useState<Tab>("ALL");
  const [query,setQuery]=useState("");
  const [priorityFilter,setPriorityFilter]=useState("ALL");
  const [branchFilter,setBranchFilter]=useState("ALL");
  const [page,setPage]=useState(1);
  const [editor,setEditor]=useState<Editor|null>(null);
  const [detail,setDetail]=useState<Announcement|null>(null);
  const [insight,setInsight]=useState<Awaited<ReturnType<typeof getAnnouncementInsights>>|null>(null);
  const [insightBusy,setInsightBusy]=useState(false);
  const [previewUrl,setPreviewUrl]=useState<string|null>(null);
  const [readFilter,setReadFilter]=useState("ALL");
  const requestRef=useRef(0);
  const reportRef=useRef(0);
  const refresh=useCallback(async()=>{
    if (authLoading || !userProfile?.id) return;
    const request=++requestRef.current;setLoading(true);setError("");
    try {
      const deviceInfo = getClientDeviceInfo(userProfile.id);
      const [a,b]=await Promise.all([getAdvancedAnnouncements(deviceInfo),getAttendanceNoticeAutomation()]);
      if(request!==requestRef.current)return;
      if(a.ok){setRows(a.data.announcements);setBranches(a.data.branches);setMetrics(a.data.metrics);setNow(Date.now());setLastSync(new Date().toISOString());}else setError(a.error);
      if(b.ok)setEnabled(b.data);else setError(previous=>previous?previous+" · "+b.error:b.error);
    }catch{if(request===requestRef.current)setError("Veriler yüklenemedi. Yeniden deneyin.");}
    finally{if(request===requestRef.current)setLoading(false);}
  },[authLoading,userProfile?.id]);
  useEffect(()=>{if(!authLoading&&userProfile?.id)void refresh();return()=>{requestRef.current++;};},[refresh,authLoading,userProfile?.id]);
  useEffect(()=>{const t=window.setInterval(()=>setNow(Date.now()),60000);return()=>window.clearInterval(t);},[]);
  const image=editor?.image;
  useEffect(()=>{if(!image){setPreviewUrl(null);return;}const url=URL.createObjectURL(image);setPreviewUrl(url);return()=>URL.revokeObjectURL(url);},[image]);
  const live=rows.filter(a=>status(a,now)==="LIVE");
  const scheduled=rows.filter(a=>status(a,now)==="SCHEDULED").sort((a,b)=>Date.parse(a.published_at)-Date.parse(b.published_at));
  const archived=rows.filter(a=>["ARCHIVED","EXPIRED","DELETED"].includes(status(a,now)));
  const totals=live.reduce((r,a)=>({seen:r.seen+(metrics[a.id]?.seen??0),target:r.target+(metrics[a.id]?.target??0)}),{seen:0,target:0});
  const percent=totals.target?Math.round(totals.seen/totals.target*100):0;
  const filtered=useMemo(()=>{
    const q=query.trim().toLocaleLowerCase("tr-TR");
    return rows.filter(a=>{
      const s=status(a,now);
      if(tab==="LIVE"&&s!=="LIVE"||tab==="SCHEDULED"&&s!=="SCHEDULED"||tab==="ARCHIVED"&&!["ARCHIVED","EXPIRED","DELETED"].includes(s))return false;
      if(tab==="ALL"&&s==="DELETED")return false;
      if(priorityFilter!=="ALL"&&a.priority!==priorityFilter)return false;
      if(branchFilter==="PERSONAL"&&!a.target_user_id)return false;
      if(branchFilter==="GLOBAL"&&(a.target_user_id||a.target_branch_id||a.target_branch_ids?.length))return false;
      if(!["ALL","PERSONAL","GLOBAL"].includes(branchFilter)&&(a.target_user_id||!(a.target_branch_ids??[a.target_branch_id]).includes(branchFilter)))return false;
      return !q||(a.title+" "+a.body+" "+audience(a,branches)).toLocaleLowerCase("tr-TR").includes(q);
    }).sort((a,b)=>tab==="SCHEDULED"?Date.parse(a.published_at)-Date.parse(b.published_at):Date.parse(b.updated_at)-Date.parse(a.updated_at));
  },[rows,now,tab,priorityFilter,branchFilter,query,branches]);
  const pages=Math.max(1,Math.ceil(filtered.length/12)),currentPage=Math.min(page,pages);
  const visible=filtered.slice((currentPage-1)*12,currentPage*12);
  const chooseTab=(t:Tab)=>{setTab(t);setPage(1);};
  const updateEditor=(patch:Partial<Editor>)=>setEditor(e=>e?{...e,...patch}:null);
  const changed=()=>{window.dispatchEvent(new Event("wms-notices-changed"));void refresh();};
  const closeEditor=()=>{if(!busy)setEditor(null);};
  const openEditor=(a?:Announcement)=>{setError("");setNotice("");setDetail(null);setEditor(emptyEditor(a));};
  const openDetail=async(a:Announcement)=>{
    const seq=++reportRef.current;setDetail(a);setInsight(null);setReadFilter("ALL");setInsightBusy(true);setError("");
    try{const r=await getAnnouncementInsights(a.id);if(seq===reportRef.current)setInsight(r);}
    catch{if(seq===reportRef.current)setInsight({ok:false,error:"Okunma raporu yüklenemedi."});}
    finally{if(seq===reportRef.current)setInsightBusy(false);}
  };
  const closeDetail=()=>{reportRef.current++;setDetail(null);setInsight(null);};
  const save=async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();if(!editor||busy)return;setError("");setNotice("");
    const scheduledAt=editor.published?Date.parse(editor.published+"+03:00"):NaN;
    if(editor.mode==="SCHEDULE"&&(!Number.isFinite(scheduledAt)||scheduledAt<=Date.now())){setError("Planlanan yayın zamanı gelecekte olmalı.");return;}
    if(editor.image&&editor.image.size>3*1024*1024){setError("Görsel en fazla 3 MB olabilir.");return;}
    const form=new FormData();
    form.set("title",editor.title);form.set("body",editor.body);form.set("priority",editor.priority);
    form.set("target_branch_ids",editor.targets.join(","));form.set("is_active",String(editor.mode!=="DRAFT"));
    form.set("published_at",editor.mode==="SCHEDULE"?new Date(scheduledAt).toISOString():editor.mode==="DRAFT"&&editor.published?new Date(scheduledAt).toISOString():"");
    form.set("expires_at",editor.expiry?new Date(editor.expiry+"+03:00").toISOString():"");
    form.set("remove_image",String(editor.removeImage));if(editor.image)form.set("image",editor.image);if(editor.id)form.set("id",editor.id);
    setBusy(true);
    try{const r=await saveManagedAnnouncement(form);if(!r.ok){setError(r.error);return;}setNotice(editor.mode==="SCHEDULE"?"Duyuru planlandı.":editor.mode==="DRAFT"?"Taslak kaydedildi.":"Duyuru yayınlandı.");setEditor(null);changed();}
    catch{setError("Duyuru kaydedilemedi.");}finally{setBusy(false);}
  };
  const action=async(a:Announcement,op:"publish"|"archive"|"delete")=>{
    if(busy)return;
    if(op==="delete"&&!window.confirm("Bu duyuru kaldırılacak. Okunma geçmişi korunur. Devam edilsin mi?"))return;
    setBusy(true);setError("");setNotice("");
    try{const r=await manageAnnouncement(a.id,op);if(!r.ok){setError(r.error);return;}setNotice(op==="delete"?"Duyuru kaldırıldı.":op==="archive"?"Duyuru pasife alındı.":"Duyuru etkinleştirildi.");closeDetail();changed();}
    catch{setError("İşlem tamamlanamadı.");}finally{setBusy(false);}
  };
  const toggle=async()=>{
    if(enabled===null||busy)return;setBusy(true);setError("");setNotice("");
    try{const r=await setAttendanceNoticeAutomation(!enabled);if(r.ok){setEnabled(r.data);setNotice(r.data?"Eksik mesai otomasyonu etkinleştirildi.":"Otomasyon durduruldu.");}else setError(r.error);}
    catch{setError("Otomasyon ayarı kaydedilemedi.");}finally{setBusy(false);}
  };
  const report=insight?.ok?insight.data:null;
  const tabs:{id:Tab;name:string;count?:number}[]=[{id:"ALL",name:"Tüm duyurular",count:rows.filter(a=>!a.deleted_at).length},{id:"LIVE",name:"Yayında",count:live.length},{id:"SCHEDULED",name:"Planlanan",count:scheduled.length},{id:"ARCHIVED",name:"Arşiv",count:archived.length},{id:"AUTOMATION",name:"Otomasyon"}];
  return <div className="space-y-4 text-slate-800">
    <header className="relative overflow-hidden rounded-md border-l-[6px] border-[#dc3545] bg-[#0b1120] px-5 py-5 text-white shadow-md">
      <div className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full bg-red-600/10 blur-3xl"/>
      <div className="relative flex flex-wrap items-center justify-between gap-4"><div className="flex items-center gap-4"><div className="hidden rounded-md border border-white/15 bg-white/5 p-3 sm:block"><Megaphone size={26} className="text-rose-300"/></div><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-slate-400">LogiStock WMS / İletişim merkezi</p><h1 className="mt-1 text-xl font-black tracking-tight sm:text-2xl">Duyuru ve otomasyon yönetimi</h1><p className="mt-1 text-xs text-slate-300">Yayınları planla, hedef kitleyi yönet, okunma durumunu takip et.</p></div></div>
        <div className="flex flex-wrap items-center gap-2"><button className="inline-flex items-center gap-2 rounded-md border border-white/20 px-3 py-2.5 text-xs font-bold hover:bg-white/10 disabled:opacity-50" disabled={loading} onClick={()=>void refresh()}><RefreshCw size={15} className={loading?"animate-spin":""}/> Yenile</button><button className={primary} onClick={()=>openEditor()}><Plus size={17}/> Yeni duyuru</button></div></div>
    </header>
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {([{label:"Yayındaki duyurular",value:live.length,sub:"Aktif yayınlar",Icon:Bell,tone:"text-emerald-600",tab:"LIVE"},{label:"Planlanan yayınlar",value:scheduled.length,sub:scheduled[0]?"Sonraki: "+fmt(scheduled[0].published_at):"Takvim boş",Icon:CalendarClock,tone:"text-blue-600",tab:"SCHEDULED"},{label:"Okunma oranı",value:totals.target?"%"+percent:"—",sub:totals.seen+" / "+totals.target+" okundu onayı",Icon:Eye,tone:"text-[#dc3545]",tab:"LIVE"},{label:"Mesai otomasyonu",value:enabled===null?"—":enabled?"Aktif":"Kapalı",sub:"Cuma ve ay sonu · 09.00",Icon:Zap,tone:"text-amber-600",tab:"AUTOMATION"}] as const).map(k=><button key={k.label} onClick={()=>chooseTab(k.tab)} className={panel+" flex min-w-0 items-start justify-between gap-2 p-4 text-left transition hover:border-slate-400 hover:shadow-md"}><div className="min-w-0"><p className="text-[11px] font-bold text-slate-500">{k.label}</p><p className="mt-1 text-2xl font-black tabular-nums text-slate-900">{loading&&!lastSync?"—":k.value}</p><p className="mt-1 truncate text-[10px] text-slate-500" title={k.sub}>{k.sub}</p></div><k.Icon size={20} className={k.tone+" shrink-0"}/></button>)}
    </div>
    {!editor&&error&&<div role="alert" className="rounded border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">{error}</div>}
    {notice&&<div role="status" className="flex items-center gap-2 rounded border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"><CheckCircle2 size={16}/>{notice}<button type="button" aria-label="Kapat" onClick={()=>setNotice("")} className="ml-auto"><X size={15}/></button></div>}
    <section className={panel}>
      <nav aria-label="Duyuru bölümleri" className="flex flex-wrap items-center gap-1 border-b border-slate-200 px-2 pt-2 sm:px-4">
        {tabs.map(t=><button key={t.id} type="button" onClick={()=>chooseTab(t.id)} aria-pressed={tab===t.id} className={`flex items-center gap-1.5 border-b-2 px-3 py-3 text-xs font-bold ${tab===t.id?"border-[#dc3545] text-[#dc3545]":"border-transparent text-slate-500 hover:text-slate-900"}`}>{t.id==="AUTOMATION"&&<Settings size={14}/>} {t.name}{t.count!==undefined&&<span className="rounded bg-slate-100 px-1.5 text-[10px] text-slate-600">{t.count}</span>}</button>)}
      </nav>
      {tab==="AUTOMATION"?<div className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4"><div className="flex min-w-0 gap-3"><div className="rounded-md bg-slate-100 p-3 text-[#dc3545]"><Zap size={22}/></div><div><h2 className="text-base font-black text-slate-900">Eksik mesai hatırlatmaları</h2><p className="mt-1 max-w-2xl text-xs leading-5 text-slate-600">Personelin eksik giriş ve çıkış kayıtları için otomatik, kişiye özel duyurular oluşturur. Yönetici hesabı toplu özeti görür.</p></div></div><button type="button" disabled={enabled===null||busy} aria-pressed={enabled??false} onClick={()=>void toggle()} className={`flex items-center gap-3 rounded-md border px-3 py-2 text-xs font-bold disabled:opacity-50 ${enabled?"border-emerald-200 bg-emerald-50 text-emerald-800":"border-slate-200 bg-slate-50 text-slate-600"}`}><span className={`relative h-5 w-9 rounded-full ${enabled?"bg-emerald-500":"bg-slate-400"}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${enabled?"left-[18px]":"left-0.5"}`}/></span>{busy?"Kaydediliyor":enabled===null?"Yükleniyor":enabled?"Aktif":"Kapalı"}</button></div>
        <div className="grid gap-3 md:grid-cols-3">{[{label:"Haftalık kontrol",value:"Her cuma, 09.00",desc:"Ayın geçmiş iş günleri"},{label:"Ay sonu kontrolü",value:"Son 3 takvim günü",desc:"Her gün 09.00 · Türkiye saati"},{label:"Hedefleme",value:"Kişiye özel",desc:"Eşleştirilmiş hesaplar ve Developer özeti"}].map(x=><div key={x.label} className="rounded-md border border-slate-200 bg-slate-50 p-4"><p className="text-[11px] font-bold text-slate-500">{x.label}</p><p className="mt-2 text-sm font-black">{x.value}</p><p className="mt-1 text-xs text-slate-500">{x.desc}</p></div>)}</div>
        <div className="border-l-4 border-slate-400 bg-slate-50 px-4 py-3 text-xs leading-6 text-slate-600">Hafta sonları, resmi tatiller, onaylı izinler, pasif personel ve işe başlamadan önceki tarihler hariç tutulur. Aynı ayın hatırlatması yeni bir kayıt yığını oluşturmak yerine güncellenir. Planlı genel duyurular için yeni duyuru formundaki yayın zamanını kullan.</div>
      </div>:<>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-3 sm:p-4"><div className="relative min-w-[180px] flex-1"><Search size={15} className="pointer-events-none absolute left-3 top-3 text-slate-400"/><input className={input+" pl-9 text-xs"} value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}} placeholder="Başlık, içerik veya şube ara…" aria-label="Duyuru ara"/></div>
          <div className="flex flex-wrap items-center gap-2"><Filter size={15} className="text-slate-400"/><select aria-label="Önem filtresi" value={priorityFilter} onChange={e=>{setPriorityFilter(e.target.value);setPage(1);}} className={input+" !w-auto !py-2 text-xs"}><option value="ALL">Tüm öncelikler</option><option value="NORMAL">Normal</option><option value="IMPORTANT">Önemli</option><option value="URGENT">Acil</option></select><select aria-label="Hedef filtresi" value={branchFilter} onChange={e=>{setBranchFilter(e.target.value);setPage(1);}} className={input+" max-w-48 !w-auto !py-2 text-xs"}><option value="ALL">Tüm hedefler</option><option value="GLOBAL">Genel duyurular</option><option value="PERSONAL">Kişiye özel</option>{branches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select><button className={button} disabled={!filtered.length} onClick={()=>downloadCsv("DUYURU_LISTESI.csv",[["Başlık","Durum","Hedef","Öncelik","Yayın","Bitiş","Okuyan","Hedef hesap"],...filtered.map(a=>[a.title,STATUS[status(a,now)].label,audience(a,branches),PRIORITY[a.priority],fmt(a.published_at),fmt(a.expires_at),metrics[a.id]?.seen??"",metrics[a.id]?.target??""])])}><Download size={14}/> CSV</button></div></div>
        {loading&&!lastSync?<div className="space-y-2 p-4" aria-label="Yükleniyor">{[0,1,2,3].map(i=><div key={i} className="h-12 animate-pulse rounded bg-slate-100"/>)}</div>:visible.length===0?<div className="p-12 text-center"><Megaphone className="mx-auto mb-3 text-slate-300" size={32}/><h3 className="text-sm font-bold text-slate-800">Duyuru bulunamadı</h3><p className="mt-1 text-xs text-slate-500">Filtreleri değiştir veya yeni duyuru oluştur.</p></div>:<div className="overflow-x-auto"><table className="w-full min-w-[790px] text-left text-xs"><thead className="bg-slate-100/80 text-[10px] font-bold uppercase tracking-wider text-slate-500"><tr>{["Duyuru","Durum","Hedef kitle","Yayın zamanı","Okunma","İşlem"].map(h=><th key={h} scope="col" className="px-4 py-3">{h}</th>)}</tr></thead><tbody>{visible.map(a=><tr key={a.id} className="border-b border-slate-100 odd:bg-white even:bg-slate-50/60 hover:bg-rose-50/50"><td className="max-w-[290px] px-4 py-3"><button type="button" onClick={()=>void openDetail(a)} className="block max-w-full text-left"><span className="block truncate text-sm font-bold text-slate-900 hover:text-[#dc3545]" title={a.title}>{a.title}</span><span className="mt-1 block truncate text-[11px] text-slate-500">{a.body}</span></button><span className={`mt-1 inline-flex text-[10px] font-semibold ${a.priority==="URGENT"?"text-rose-600":a.priority==="IMPORTANT"?"text-amber-700":"text-slate-500"}`}>{PRIORITY[a.priority]}{a.target_user_id?" · Kişisel":""}{a.image_url?" · Görsel":""}</span></td><td className="px-4 py-3"><Chip value={a} now={now}/></td><td className="max-w-[170px] px-4 py-3"><span className="line-clamp-2 font-semibold text-slate-600">{audience(a,branches)}</span></td><td className="whitespace-nowrap px-4 py-3"><p className="font-semibold">{fmt(a.published_at)}</p><p className="mt-1 text-[10px] text-slate-500">{a.expires_at?"Bitiş: "+fmt(a.expires_at):"Süresiz"}</p></td><td className="px-4 py-3"><Progress metric={metrics[a.id]}/></td><td className="px-4 py-3"><div className="flex gap-1"><button className={button+" !p-2"} type="button" title="Detay ve okunma raporu" aria-label={a.title+" detay"} onClick={()=>void openDetail(a)}><Eye size={14}/></button>{!a.deleted_at&&!a.target_user_id&&<button className={button+" !p-2"} title="Düzenle" aria-label={a.title+" düzenle"} onClick={()=>openEditor(a)}><Pencil size={14}/></button>}</div></td></tr>)}</tbody></table></div>}
        <footer className="flex flex-wrap items-center justify-between gap-2 p-3 text-[11px] text-slate-500 sm:px-4"><span>{filtered.length} kayıt · {lastSync?"Son güncelleme: "+fmt(lastSync):"Henüz güncellenmedi"}{rows.length>=150?" · Son 150 kayıt":""}</span><div className="flex items-center gap-2"><button className={button+" !p-1.5"} disabled={currentPage===1} onClick={()=>setPage(currentPage-1)} aria-label="Önceki sayfa"><ChevronLeft size={15}/></button><span>{currentPage} / {pages}</span><button className={button+" !p-1.5"} disabled={currentPage>=pages} onClick={()=>setPage(currentPage+1)} aria-label="Sonraki sayfa"><ChevronRight size={15}/></button></div></footer>
      </>}
    </section>
    {tab!=="AUTOMATION"&&<div className="grid gap-3 lg:grid-cols-[1.2fr_1fr]"><section className={panel+" p-4"}><div className="flex items-center justify-between gap-3"><h3 className="flex items-center gap-2 text-sm font-black"><CalendarClock size={17} className="text-[#dc3545]"/> Yaklaşan yayınlar</h3><button className="text-xs font-bold text-[#dc3545]" onClick={()=>chooseTab("SCHEDULED")}>Takvimi aç <ArrowUpRight size={12} className="inline"/></button></div><div className="mt-3 divide-y divide-slate-100">{scheduled.slice(0,4).map(a=><button key={a.id} type="button" onClick={()=>void openDetail(a)} className="flex w-full items-center gap-3 py-2.5 text-left hover:bg-slate-50"><span className="rounded border border-blue-100 bg-blue-50 px-2 py-1 text-[10px] font-bold text-blue-700">{fmt(a.published_at)}</span><span className="min-w-0 flex-1 truncate text-xs font-bold">{a.title}</span><ChevronRight size={15} className="text-slate-400"/></button>)}{!scheduled.length&&<p className="py-4 text-xs text-slate-500">Planlanmış yayın bulunmuyor.</p>}</div></section><section className={panel+" p-4"}><h3 className="flex items-center gap-2 text-sm font-black"><Users size={17} className="text-[#dc3545]"/> Aktif yayınların erişimi</h3><p className="mt-3 text-2xl font-black tabular-nums">{totals.target?"%"+percent:"—"}</p><div className="mt-2 h-2 rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#dc3545]" style={{width:percent+"%"}}/></div><div className="mt-2 flex justify-between text-xs text-slate-500"><span>{totals.seen} onay</span><span>{Math.max(0,totals.target-totals.seen)} bekleyen</span></div><p className="mt-3 text-[10px] leading-4 text-slate-500">Duyuru–hesap eşleşmelerine göre ağırlıklı oran; tekil kişi sayısı değildir.</p></section></div>}
    {editor&&<SidePanel title={editor.id?"Duyuruyu düzenle":"Yeni duyuru oluştur"} subtitle="Yayın düzenleyici" onClose={closeEditor}><form onSubmit={save} className="flex min-h-0 flex-1 flex-col"><div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
      {error&&<p role="alert" className="rounded border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">{error}</p>}
      <div className="space-y-3"><div className="flex items-center gap-2 text-xs font-black uppercase tracking-wide text-slate-500"><span className="rounded bg-[#0b1120] px-2 py-1 text-white">01</span> İçerik</div><label className={field}>Duyuru başlığı<input className={input+" mt-1.5"} value={editor.title} onChange={e=>updateEditor({title:e.target.value})} required minLength={5} maxLength={150}/></label><label className={field}>Duyuru metni<textarea className={input+" mt-1.5 min-h-32 resize-y"} value={editor.body} onChange={e=>updateEditor({body:e.target.value})} required minLength={5} maxLength={6000}/></label><div className="text-right text-[10px] text-slate-500">{editor.body.length}/6000</div><label className={field}>Öncelik<select className={input+" mt-1.5"} value={editor.priority} onChange={e=>updateEditor({priority:e.target.value as AnnouncementPriority})}>{Object.entries(PRIORITY).map(([key,value])=><option key={key} value={key}>{value}</option>)}</select></label></div>
      <div className="space-y-3 border-t pt-4"><div className="flex items-center gap-2 text-xs font-black uppercase tracking-wide text-slate-500"><span className="rounded bg-[#0b1120] px-2 py-1 text-white">02</span> Hedef kitle</div><div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 p-3 text-xs"><span className="font-bold">{editor.targets.length?editor.targets.length+" şube seçildi":"Tüm şubeler ve hesaplar"}</span><button type="button" className="font-bold text-[#dc3545]" onClick={()=>updateEditor({targets:[]})}>Tümüne gönder</button></div><div className="grid max-h-40 gap-2 overflow-y-auto sm:grid-cols-2">{branches.map(b=><label key={b.id} className="flex items-center gap-2 rounded border border-slate-200 p-2.5 text-xs font-semibold"><input type="checkbox" checked={editor.targets.includes(b.id)} onChange={e=>updateEditor({targets:e.target.checked?[...editor.targets,b.id]:editor.targets.filter(x=>x!==b.id)})}/>{b.name}</label>)}</div></div>
      <div className="space-y-3 border-t pt-4"><div className="flex items-center gap-2 text-xs font-black uppercase tracking-wide text-slate-500"><span className="rounded bg-[#0b1120] px-2 py-1 text-white">03</span> Yayın planı</div><div className="grid grid-cols-3 gap-2">{([{value:"NOW",label:"Hemen yayınla",Icon:Send},{value:"SCHEDULE",label:"Planla",Icon:CalendarClock},{value:"DRAFT",label:"Taslak",Icon:Archive}] as const).map(m=><button type="button" key={m.value} aria-pressed={editor.mode===m.value} onClick={()=>updateEditor({mode:m.value})} className={`flex flex-col items-center gap-2 rounded border px-2 py-3 text-xs font-bold ${editor.mode===m.value?"border-[#dc3545] bg-rose-50 text-[#dc3545]":"border-slate-200 text-slate-600"}`}><m.Icon size={18}/>{m.label}</button>)}</div>{editor.mode==="SCHEDULE"&&<label className={field}>Yayın tarihi ve saati (TSİ)<input required type="datetime-local" className={input+" mt-1.5"} min={dateLocal(new Date().toISOString())} value={editor.published} onChange={e=>updateEditor({published:e.target.value})}/></label>}<label className={field}>Bitiş tarihi ve saati (isteğe bağlı, TSİ)<input type="datetime-local" className={input+" mt-1.5"} value={editor.expiry} onChange={e=>updateEditor({expiry:e.target.value})}/></label></div>
      <div className="space-y-3 border-t pt-4"><div className="flex items-center gap-2 text-xs font-black uppercase tracking-wide text-slate-500"><span className="rounded bg-[#0b1120] px-2 py-1 text-white">04</span> Görsel ve önizleme</div><label className={field}><FileImage size={15} className="mr-1 inline"/> Görsel (PNG, JPEG, WEBP · 3 MB)<input type="file" className={input+" mt-1.5"} accept="image/png,image/jpeg,image/webp" onChange={e=>updateEditor({image:e.target.files?.[0]??null,removeImage:false})}/></label>{editor.previousImage&&<label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={editor.removeImage} onChange={e=>updateEditor({removeImage:e.target.checked})}/>Mevcut görseli kaldır</label>}
        <div className="overflow-hidden rounded border border-slate-200 shadow-sm"><div className="flex items-center gap-2 bg-[#0b1120] px-3 py-2.5 text-xs font-bold text-white"><Bell size={14} className="text-rose-300"/> Chatbot duyuru önizlemesi</div><div className="space-y-2 p-4">{(previewUrl||(!editor.removeImage&&editor.previousImage))&&<img alt="Duyuru önizleme" src={previewUrl||editor.previousImage||""} className="h-64 sm:h-80 w-full object-cover object-center"/>}<h3 className="break-words text-base font-black">{editor.title||"Duyuru başlığı"}</h3><p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">{editor.body||"Duyuru içeriği burada görünecek."}</p></div></div></div>
      {editor.id&&<p className="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">Düzenleme yeni bir revizyon oluşturur; okunma onayları yeni sürüm için tekrar istenir.</p>}
    </div><footer className="flex items-center justify-between gap-2 border-t bg-slate-50 p-4"><button type="button" className={button} disabled={busy} onClick={closeEditor}>Vazgeç</button><button type="submit" className={primary} disabled={busy}><Send size={15}/>{busy?"Kaydediliyor…":editor.mode==="SCHEDULE"?"Yayını planla":editor.mode==="DRAFT"?"Taslağı kaydet":"Yayınla"}</button></footer></form></SidePanel>}
    {detail&&<SidePanel title="Duyuru ayrıntısı" subtitle="Yayın ve okunma raporu" onClose={closeDetail}><div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5"><div className="flex flex-wrap items-center gap-2"><Chip value={detail} now={now}/><span className="text-xs font-semibold text-slate-500">{PRIORITY[detail.priority]} · Revizyon {detail.revision}</span></div><h3 className="text-xl font-black break-words">{detail.title}</h3><p className="text-xs text-slate-500">{audience(detail,branches)} · {fmt(detail.published_at)}</p>{detail.image_url&&<img src={detail.image_url} alt="Duyuru görseli" className="h-64 sm:h-80 w-full rounded border object-cover object-center"/>}<p className="whitespace-pre-wrap break-words rounded border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-700">{detail.body}</p>
      <div className="flex flex-wrap items-center gap-2"><h4 className="flex flex-1 items-center gap-2 text-sm font-black"><Users size={17}/> Okunma analizi</h4>{report&&<button className={button} onClick={()=>downloadCsv("DUYURU_OKUNMA_"+detail.id.slice(0,8)+".csv",[["Kullanıcı","E-posta","Profil şubesi","Cihaz / şube / okuma","Durum","Tüm cihazlar okuma zamanı"],...report.readers.map(p=>[p.name,p.email||"",p.branch,p.devices.map(d=>d.device_label+" / "+d.branch_name+" / "+(d.read_at?fmt(d.read_at):"Bekliyor")).join(" | "),"Tüm cihazları okudu",fmt(p.read_at)]),...report.unread.map(p=>[p.name,p.email||"",p.branch,p.devices.map(d=>d.device_label+" / "+d.branch_name+" / "+(d.read_at?fmt(d.read_at):"Bekliyor")).join(" | "),"En az bir cihaz bekliyor",""])])}><Download size={14}/> CSV raporu</button>}</div>
      {insightBusy&&<p className="text-xs text-slate-500">Rapor hazırlanıyor…</p>}{insight&&!insight.ok&&<p role="alert" className="text-xs text-red-700">{insight.error}</p>}
      {report&&<><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[["Hedef cihaz",report.total],["Okuyan cihaz",report.seen],["Bekleyen cihaz",report.unseen],["Okunma oranı","%"+report.percent]].map(([l,v])=><div key={l} className="rounded border bg-slate-50 p-3"><p className="text-xs text-slate-500">{l}</p><p className="mt-1 text-xl font-black">{v}</p></div>)}</div><div className="space-y-2">{report.byBranch.map(b=><div key={b.name}><div className="flex justify-between text-xs font-semibold"><span>{b.name}</span><span>{b.seen}/{b.total}</span></div><div className="mt-1 h-1.5 rounded bg-slate-100"><div className="h-full rounded bg-emerald-500" style={{width:(b.total?b.seen/b.total*100:0)+"%"}}/></div></div>)}</div><div className="flex gap-2">{[["ALL","Tüm hesaplar"],["READ","Tüm cihazları okuyan"],["UNREAD","Cihazı bekleyen"]].map(([v,l])=><button key={v} type="button" className={button+(readFilter===v?" !border-[#dc3545] !text-[#dc3545]":"")} onClick={()=>setReadFilter(v)}>{l}</button>)}</div><div className="divide-y rounded border">{[...(readFilter==="UNREAD"?[]:report.readers),...(readFilter==="READ"?[]:report.unread)].map(p=>{const isDev=(p.role||"").toLocaleUpperCase("tr-TR")==="DEVELOPER";return <div key={p.id} className="flex justify-between gap-3 px-3 py-2.5 text-xs"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className={isDev?"font-extrabold text-violet-700":"font-bold text-slate-800"}>{p.name}</p>{isDev&&<span className="inline-flex items-center gap-1 rounded border border-violet-200 bg-violet-50 px-1.5 py-0.5 text-[9px] font-bold text-violet-700"><Code2 size={10}/> Developer</span>}</div>{p.email&&<p className="mt-0.5 text-[10px] text-slate-500">{p.email}</p>}<p className="mt-0.5 text-[10px] text-slate-500">{p.branch}</p>{!!p.devices?.length&&<div className="mt-1.5 flex flex-wrap gap-1.5">{p.devices.map(d=>{const tone=!d.registered?"border-slate-200 bg-slate-50 text-slate-500":d.read_at?"border-emerald-200 bg-emerald-50 text-emerald-800":"border-amber-200 bg-amber-50 text-amber-800";const Icon=d.device_type==="mobile"?Smartphone:d.device_type==="tablet"?Tablet:Monitor;return <span key={d.device_id} title={d.os_name+" · "+d.browser_name+" · "+(d.read_at?fmt(d.read_at):"Henüz okunmadı")} className={"inline-flex flex-wrap items-center gap-1 rounded border px-1.5 py-1 text-[9px] font-semibold "+tone}><Icon size={11}/>{d.device_label}{d.registered?<span className="rounded bg-white/70 px-1 font-mono text-[8px] font-bold">{d.device_type==="mobile"?"MOB":d.device_type==="tablet"?"TAB":"PC"}-{d.device_id.slice(0,6).toUpperCase()}</span>:<span className="rounded bg-white/70 px-1 text-[8px]">Cihaz kaydı yok</span>}<span className="rounded bg-white/70 px-1">{d.branch_name}</span><span className="opacity-80">{d.read_at?fmt(d.read_at):"Bekliyor"}</span></span>})}</div>}</div><span className={"shrink-0 pt-0.5 text-[10px] "+(p.read_at?"text-emerald-700":"text-amber-700")}>{p.read_at?"Tüm cihazlar okudu":`${p.devices.filter(d=>d.read_at).length}/${p.devices.length} cihaz okudu`}</span></div>})}</div></>}
      {detail.target_user_id&&<p className="rounded border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">Kişiye özel otomatik kayıt; hedefleme ve içerik bu ekrandan değiştirilmez.</p>}
    </div><footer className="flex flex-wrap items-center gap-2 border-t bg-slate-50 p-4">{!detail.deleted_at&&!detail.target_user_id&&<><button className={button} disabled={busy} onClick={()=>openEditor(detail)}><Pencil size={14}/> Düzenle</button><button className={button} disabled={busy||status(detail,now)==="EXPIRED"} onClick={()=>void action(detail,detail.is_active?"archive":"publish")}><Archive size={14}/>{detail.is_active?"Pasife al":"Etkinleştir"}</button><button className={button+" !text-rose-700"} disabled={busy} onClick={()=>void action(detail,"delete")}><Trash2 size={14}/> Kaldır</button></>}<button className={button+" ml-auto"} onClick={closeDetail}>Kapat</button></footer></SidePanel>}
  </div>;
}

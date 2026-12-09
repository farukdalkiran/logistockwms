"use client";

import {useState,useEffect,useMemo,useCallback,useRef} from "react";
import {useRouter,useSearchParams} from "next/navigation";
import {supabase} from "@/lib/supabase";
import {ChevronLeft,ChevronRight,ArrowRight,ArrowDownLeft,ArrowUpRight,PackageOpen,Truck,Clock,Layers,AlertCircle,CheckCircle2,Search,RefreshCw,Filter,Trash2,Eye,Copy,MapPin,UserCircle,TerminalSquare,X,BarChart3,FileSpreadsheet} from "lucide-react";
import TransferDetailModal from "./_components/TransferDetailModal";
import {STATUS,DEFAULT_FILTERS,quantities,direction,hasDifference,stale,canRemove,filterRows,summarize,type TransferRow,type Filters,type Line} from "./_components/transfer-model";

export type Transfer = TransferRow;
type Header = Omit<TransferRow,"items">;
const fmt=(n:number)=>n.toLocaleString("tr-TR");
const date=(s:string|null)=>s?new Date(s).toLocaleString("tr-TR",{timeZone:"Europe/Istanbul",day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}):"—";
const tones:Record<string,string>={amber:"bg-amber-50 text-amber-800 border-amber-200",violet:"bg-purple-50 text-purple-700 border-purple-200",blue:"bg-blue-50 text-blue-700 border-blue-200",orange:"bg-orange-50 text-orange-800 border-orange-200",green:"bg-emerald-50 text-emerald-700 border-emerald-200",red:"bg-red-50 text-red-700 border-red-200"};
const inputClass="w-full min-w-0 h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100";
const buttonClass="inline-flex items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition";
function StatusBadge({status}:{status:string}){const s=STATUS.find(x=>x.value===status);return <span className={"inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-semibold whitespace-nowrap "+(tones[s?.tone||""]||"bg-slate-100 text-slate-700 border-slate-200")}><span className="h-1.5 w-1.5 rounded-full bg-current"/>{s?.label||status}</span>}
function Field({label,children}:{label:string;children:React.ReactNode}){return <label className="block min-w-0"><span className="mb-1.5 block text-[11px] font-semibold text-slate-500">{label}</span>{children}</label>}
function Metric({label,value,sub,icon,tone,selected,onClick}:{label:string;value:number;sub:string;icon:React.ReactNode;tone:string;selected:boolean;onClick:()=>void}){return <button type="button" onClick={onClick} aria-pressed={selected} className={"min-w-0 rounded-lg border bg-white p-3.5 text-left shadow-sm transition hover:shadow-md "+(selected?"border-purple-500 ring-2 ring-purple-100":"border-slate-200")}><div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold text-slate-600">{label}</span><span className={"rounded-md border p-2 shrink-0 "+tone}>{icon}</span></div><div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{fmt(value)}</div><p className="mt-1 text-[11px] text-slate-500">{sub}</p></button>}
export default function TransferCodesPage(){
  const router=useRouter(),params=useSearchParams();
  const empId=params.get("empId")||"BİLİNMİYOR",empName=params.get("empName")||"Personel",branchName=params.get("branch")||"Şube Terminali";
  const [rows,setRows]=useState<TransferRow[]>([]),[branchMap,setBranchMap]=useState<Record<string,string>>({}),[branchId,setBranchId]=useState("");
  const [loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState(""),[updated,setUpdated]=useState<string|null>(null);
  const [filters,setFilters]=useState<Filters>(DEFAULT_FILTERS),[page,setPage]=useState(0),[size,setSize]=useState(25),[showFilters,setShowFilters]=useState(false);
  const [selected,setSelected]=useState<Transfer|null>(null),[deleting,setDeleting]=useState<TransferRow|null>(null),[reason,setReason]=useState(""),[deleteError,setDeleteError]=useState(""),[busy,setBusy]=useState(false),[admin,setAdmin]=useState(false);
  const seq=useRef(0);
  const fetchRows=useCallback(async()=>{
    const token=++seq.current;setLoading(true);setError("");setRows([]);setBranchId("");setAdmin(false);
    try{
      const {data:branches,error:be}=await supabase.from("branches").select("id,name").order("name");
      if(be)throw be;
      const map:Record<string,string>={};for(const b of branches||[])map[b.id]=b.name;
      const id=Object.keys(map).find(k=>map[k]===branchName.trim()||k===branchName.trim());
      if(!id)throw new Error("Aktif şube doğrulanamadı. Terminal menüsünden yeniden giriş yapın.");
      const headers:Header[]=[];
      for(let offset=0;;offset+=100){
        const {data,error:e}=await supabase.from("transfers").select("id,transfer_code,status,from_branch_id,to_branch_id,created_at,last_activity_at,shipped_at,tracking_barcode,picker_employee_id,carrier_id,creator:employees!picker_employee_id(full_name),carrier:carriers!carrier_id(name)").or("from_branch_id.eq."+id+",to_branch_id.eq."+id).order("created_at",{ascending:false}).order("id",{ascending:true}).range(offset,offset+99);
        if(e)throw e;if(!data)throw new Error("Transfer listesi alınamadı.");
        headers.push(...(data as unknown as Header[]).map(t=>({...t,from_branch_id:t.from_branch_id||"",to_branch_id:t.to_branch_id||""})));
        if(data.length<100)break;
      }
      const items:Record<string,Line[]>={};
      for(let batch=0;batch<headers.length;batch+=100){
        const ids=headers.slice(batch,batch+100).map(t=>t.id);
        for(let offset=0;;offset+=500){
          const {data,error:e}=await supabase.from("transfer_items").select("id,transfer_id,requested_qty,approved_qty,sent_qty,received_qty,status").in("transfer_id",ids).order("id").range(offset,offset+499);
          if(e)throw e;if(!data)throw new Error("Transfer ürünleri alınamadı.");
          for(const i of data)(items[i.transfer_id]??=[]).push(i);
          if(data.length<500)break;
        }
      }
      const {data:auth}=await supabase.auth.getUser();
      let allowed=false;
      if(auth.user){const {data:profile}=await supabase.from("profiles").select("role").eq("id",auth.user.id).maybeSingle();allowed=profile?.role==="Developer";}
      if(token!==seq.current)return;
      setBranchMap(map);setBranchId(id);setRows(headers.map(t=>({...t,items:items[t.id]||[]})));setAdmin(allowed);setUpdated(new Date().toISOString());
    }catch(e){if(token===seq.current){setError(e instanceof Error?e.message:typeof e==="object"&&e&&"message" in e?String(e.message):"Transfer verileri alınamadı.");setUpdated(null);}}
    finally{if(token===seq.current)setLoading(false);}
  },[branchName]);
  useEffect(()=>{void fetchRows();return()=>{seq.current++;};},[fetchRows]);
  const change=(key:keyof Filters,value:string)=>{setFilters(f=>({...f,[key]:value}));setPage(0);};
  const reset=()=>{setFilters({...DEFAULT_FILTERS});setPage(0);};
  const toggleStatus=(status:string)=>{change("status",filters.status===status?"":status);};
  const filtered=useMemo(()=>filterRows(rows,filters,branchId,branchMap),[rows,filters,branchId,branchMap]);
  const totals=useMemo(()=>summarize(rows),[rows]),visibleTotals=useMemo(()=>summarize(filtered),[filtered]);
  const pageCount=Math.max(1,Math.ceil(filtered.length/size)),current=Math.min(page,pageCount-1),visible=filtered.slice(current*size,(current+1)*size);
  const filterCount=Object.entries(filters).filter(([k,v])=>v!==DEFAULT_FILTERS[k as keyof Filters]).length;
  const options=useMemo(()=>{const people=new Map<string,string>(),carriers=new Map<string,string>();for(const t of rows){people.set(t.picker_employee_id||"none",t.creator?.full_name||t.picker_employee_id||"Atanmamış");carriers.set(t.carrier_id||"none",t.carrier?.name||t.carrier_id||"Belirtilmemiş");}return {people:[...people.entries()].sort((a,b)=>a[1].localeCompare(b[1],"tr")),carriers:[...carriers.entries()].sort((a,b)=>a[1].localeCompare(b[1],"tr"))};},[rows]);
  const branch=(id:string)=>branchMap[id]||id||"Tanımsız şube";
  async function remove(){if(!deleting||busy||reason.trim().length<5)return;setBusy(true);setDeleteError("");
    try{const {error:e}=await supabase.rpc("wms_delete_unprocessed_transfer",{p_transfer_id:deleting.id,p_reason:reason.trim()});if(e)throw e;setNotice(deleting.transfer_code+" silindi; işlem kaydı oluşturuldu.");setDeleting(null);setReason("");await fetchRows();}
    catch(e){setDeleteError(typeof e==="object"&&e&&"message" in e?String(e.message):"Silme işlemi başarısız.");}finally{setBusy(false);}
  }
  async function copy(code:string){try{await navigator.clipboard.writeText(code);setNotice(code+" kopyalandı.");}catch{setNotice("Kod kopyalanamadı.");}}
  function exportList(){
    const csv=(v:unknown)=>{let s=String(v??"");if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
    const data=[["Transfer kodu","Kaynak","Hedef","Durum","Toplayıcı","Taşıyıcı","Takip barkodu","Oluşturma","Son hareket","Talep","Onay","Gönderilen","Teslim","Satır farkı"],...filtered.map(t=>{const q=quantities(t.items);return [t.transfer_code,branch(t.from_branch_id),branch(t.to_branch_id),STATUS.find(s=>s.value===t.status)?.label||t.status,t.creator?.full_name||"",t.carrier?.name||"",t.tracking_barcode,date(t.created_at),date(t.last_activity_at),q.requested,q.approved,q.sent,q.received,q.difference];})];
    const url=URL.createObjectURL(new Blob(["\uFEFF"+data.map(r=>r.map(csv).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="transfer-kodlari.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <div className="min-h-screen bg-[#f4f6fa] pb-12 text-slate-800 font-['Quicksand']">
    <header className="border-b-4 border-[#dc3545] bg-gradient-to-r from-[#0b1120] via-[#19233c] to-[#43206b] text-white shadow-md">
      <div className="mx-auto max-w-[1600px] px-4 py-5 sm:px-7 sm:py-6">
        <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2 text-xs text-slate-300"><button onClick={()=>router.back()} aria-label="Geri" className="rounded-md border border-white/20 p-2 hover:bg-white/10"><ChevronLeft size={18}/></button><span>Terminal</span><ChevronRight size={13}/><span>Transfer operasyonları</span></div><div className="flex items-center gap-2 text-xs text-slate-200"><UserCircle size={16}/><span>{empName}</span></div></div>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-4"><div className="flex items-start gap-3 min-w-0"><div className="rounded-lg bg-[#dc3545] p-3 shadow-md"><TerminalSquare size={26}/></div><div><div className="text-[10px] font-semibold tracking-[0.18em] text-purple-200 uppercase">Logistock WMS / Operasyon Merkezi</div><h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Transfer kodları</h1><div className="mt-2 flex items-center gap-1.5 text-sm text-slate-300"><MapPin size={15} className="text-purple-300"/>{branchName}</div></div></div><div className="flex flex-wrap items-center gap-2"><span className="text-[11px] text-slate-300">{updated?"Son güncelleme: "+date(updated):"Şube bazlı operasyon görünümü"}</span><button onClick={()=>void fetchRows()} disabled={loading} className="flex items-center gap-2 rounded-md border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/20 disabled:opacity-50"><RefreshCw size={15} className={loading?"animate-spin":""}/> Yenile</button></div></div>
      </div>
    </header>
    <main className="mx-auto max-w-[1600px] space-y-4 px-3 py-5 sm:px-7">
      {notice&&<div role="status" className="flex justify-between rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}<button aria-label="Bildirimi kapat" onClick={()=>setNotice("")}><X size={16}/></button></div>}
      {error&&<div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800"><strong>Veri yüklenemedi.</strong> {error} <button onClick={()=>void fetchRows()} className="ml-2 underline">Tekrar dene</button></div>}
      <section aria-label="Şube transfer özeti"><div className="mb-2 flex items-center justify-between gap-2"><h2 className="text-sm font-bold text-slate-800">Operasyon özeti</h2><span className="text-[11px] text-slate-500">Şubenin tüm evrakları · filtrelerden bağımsız</span></div>
        <div className={"grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6 "+(loading||error?"opacity-50 pointer-events-none":"")}>
          <Metric label="Toplam evrak" value={totals.total} sub="Gelen ve giden" icon={<Layers size={17}/>} tone="bg-slate-100 text-slate-700 border-slate-200" selected={!filters.status&&!filters.exception} onClick={()=>{change("status","");change("exception","");}}/>
          <Metric label="Açık transfer" value={totals.open} sub="Henüz kapatılmamış" icon={<Clock size={17}/>} tone={tones.amber} selected={filters.status==="active"} onClick={()=>toggleStatus("active")}/>
          <Metric label="Toplanıyor" value={totals.picking} sub="Sayım devam ediyor" icon={<PackageOpen size={17}/>} tone={tones.violet} selected={filters.status==="Toplaniyor"} onClick={()=>toggleStatus("Toplaniyor")}/>
          <Metric label="Yolda" value={totals.road} sub="Sevk aşaması" icon={<Truck size={17}/>} tone={tones.orange} selected={filters.status==="Yolda"} onClick={()=>toggleStatus("Yolda")}/>
          <Metric label="Tamamlandı" value={totals.completed} sub="Kapatılan evrak" icon={<CheckCircle2 size={17}/>} tone={tones.green} selected={filters.status==="Tamamlandi"} onClick={()=>toggleStatus("Tamamlandi")}/>
          <Metric label="Teslim farkı" value={totals.differences} sub="Kapanan / kısmi evrak" icon={<AlertCircle size={17}/>} tone={tones.red} selected={filters.exception==="difference"} onClick={()=>change("exception",filters.exception==="difference"?"":"difference")}/>
        </div>
      </section>
      <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3"><div><h2 className="text-base font-bold">Transfer kayıtları</h2><p className="text-xs text-slate-500">Kod, güzergâh, personel ve operasyon takibi</p></div><div className="flex flex-wrap items-center gap-2"><button onClick={exportList} disabled={loading||!!error||!filtered.length} className={buttonClass}><FileSpreadsheet size={15}/> CSV aktar</button><button onClick={()=>setShowFilters(v=>!v)} aria-expanded={showFilters} className={buttonClass}><Filter size={15}/> Filtreler {filterCount>0&&"("+filterCount+")"}</button>{filterCount>0&&<button onClick={reset} className={buttonClass}><X size={14}/> Temizle</button>}</div></div>
        <div className="space-y-3 p-3 sm:p-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4"><label className="relative lg:col-span-2"><Search size={17} className="absolute left-3 top-3 text-slate-400"/><input aria-label="Transfer ara" className={inputClass+" pl-10"} placeholder="Transfer kodu, takip barkodu, şube, personel…" value={filters.q} onChange={e=>change("q",e.target.value)}/></label>
          <select aria-label="Durum" className={inputClass} value={filters.status} onChange={e=>change("status",e.target.value)}><option value="">Tüm durumlar</option><option value="active">Açık transferler</option>{STATUS.map(s=><option key={s.value} value={s.value}>{s.label}</option>)}</select>
          <select aria-label="Yön" className={inputClass} value={filters.direction} onChange={e=>change("direction",e.target.value)}><option value="">Gelen + giden</option><option value="in">Gelen</option><option value="out">Giden</option><option value="internal">Şube içi</option></select></div>
          {showFilters&&<div className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 lg:grid-cols-4">
            <Field label="Karşı şube"><select className={inputClass} value={filters.branch} onChange={e=>change("branch",e.target.value)}><option value="">Tümü</option>{Object.entries(branchMap).filter(([id])=>id!==branchId).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></Field>
            <Field label="Toplayıcı personel"><select className={inputClass} value={filters.picker} onChange={e=>change("picker",e.target.value)}><option value="">Tümü</option>{options.people.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></Field>
            <Field label="Taşıyıcı"><select className={inputClass} value={filters.carrier} onChange={e=>change("carrier",e.target.value)}><option value="">Tümü</option>{options.carriers.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></Field>
            <Field label="Operasyon istisnası"><select className={inputClass} value={filters.exception} onChange={e=>change("exception",e.target.value)}><option value="">Tümü</option><option value="difference">Teslim adedi farkı</option><option value="stale">Hareketsizlik eşiği</option><option value="route">Tanımsız şube</option></select></Field>
            <Field label="Başlangıç tarihi"><input type="date" className={inputClass} value={filters.start} max={filters.end||undefined} onChange={e=>change("start",e.target.value)}/></Field>
            <Field label="Bitiş tarihi"><input type="date" className={inputClass} value={filters.end} min={filters.start||undefined} onChange={e=>change("end",e.target.value)}/></Field>
            <Field label="Sıralama"><select className={inputClass} value={filters.sort} onChange={e=>change("sort",e.target.value)}><option value="new">En yeni</option><option value="old">En eski</option><option value="activity">Son hareket</option><option value="qty">Talep adedi (yüksek)</option></select></Field>
          </div>}
          <div className="flex flex-wrap items-center gap-2 text-xs">{[["","Tümü"],["Bekliyor","Bekliyor"],["Toplaniyor","Toplanıyor"],["Hazir","Hazır"],["Yolda","Yolda"],["Kismi_Teslim","Kısmi"],["Tamamlandi","Tamamlandı"],["Iptal","İptal"]].map(([v,l])=><button key={v} onClick={()=>change("status",v)} aria-pressed={filters.status===v} className={"rounded-md border px-2.5 py-1.5 font-semibold transition "+(filters.status===v?"border-purple-200 bg-purple-50 text-purple-800":"border-slate-200 bg-white text-slate-600 hover:bg-slate-100")}>{l}</button>)}</div>
          {filterCount>0&&<div className="flex flex-wrap gap-1.5 text-xs">{Object.entries(filters).filter(([k,v])=>v!==DEFAULT_FILTERS[k as keyof Filters]).map(([k,v])=><button key={k} onClick={()=>change(k as keyof Filters,DEFAULT_FILTERS[k as keyof Filters])} className="flex items-center gap-1 rounded bg-slate-100 px-2 py-1 text-slate-700" title="Filtreyi kaldır">{k==="branch"?branch(v):k==="picker"?options.people.find(x=>x[0]===v)?.[1]||v:k==="carrier"?options.carriers.find(x=>x[0]===v)?.[1]||v:k==="status"?STATUS.find(s=>s.value===v)?.label||(v==="active"?"Açık transfer":v):k==="direction"?(({in:"Gelen",out:"Giden",internal:"Şube içi"} as Record<string,string>)[v]||v):k==="exception"?(({difference:"Teslim farkı",stale:"Hareketsiz",route:"Tanımsız şube"} as Record<string,string>)[v]||v):k==="sort"?"Sıralama: "+v:v}<X size={12}/></button>)}</div>}
        </div>
        <div className="grid grid-cols-2 gap-px border-y border-slate-200 bg-slate-200 sm:grid-cols-5">{[["Filtrelenen evrak",visibleTotals.total],["Ürün satırı",visibleTotals.lines],["Talep edilen",visibleTotals.requested],["Gönderilen",visibleTotals.sent],["Teslim alınan",visibleTotals.received]].map(([l,v])=><div key={l} className="bg-slate-50 px-4 py-3"><span className="block text-[11px] font-medium text-slate-500">{l}</span><strong className="text-lg tabular-nums text-slate-900">{fmt(Number(v))}</strong></div>)}</div>
        {loading?<div role="status" className="space-y-3 p-5">{[1,2,3,4].map(i=><div key={i} className="h-14 animate-pulse rounded bg-slate-100"/>)}<p className="text-center text-sm text-slate-500">Transferler ve ürün miktarları yükleniyor…</p></div>:error?<div className="p-8 text-center text-sm text-slate-500">Liste yüklenemedi.</div>:!visible.length?<div className="p-12 text-center"><PackageOpen size={34} className="mx-auto mb-3 text-slate-300"/><p className="font-semibold">Kayıt bulunamadı</p><p className="mt-1 text-xs text-slate-500">Filtreleri değiştirin veya yeni transferleri yenileyin.</p>{filterCount>0&&<button onClick={reset} className={buttonClass+" mt-3"}>Filtreleri temizle</button>}</div>:<>
          <div className="hidden xl:grid grid-cols-[minmax(150px,1.1fr)_minmax(230px,1.6fr)_minmax(120px,0.9fr)_minmax(180px,1.25fr)_minmax(125px,1fr)_minmax(135px,1fr)_106px] items-center gap-3 bg-[#0b1120] px-4 py-3 text-[11px] font-semibold text-slate-200"><span>Transfer / yön</span><span>Güzergâh</span><span>Durum</span><span>Talep / gönderim / teslim</span><span>Personel / taşıyıcı</span><span>Oluşturma / son hareket</span><span className="text-right">İşlemler</span></div>
          {visible.map(t=>{const q=quantities(t.items),d=direction(t,branchId),diff=hasDifference(t),idle=stale(t),pct=q.requested>0?Math.min(100,Math.max(0,Math.round(q.sent/q.requested*100))):0;
            return <article key={t.id} className="grid min-w-0 grid-cols-1 gap-3 border-b border-slate-200 px-4 py-4 odd:bg-slate-50/60 hover:bg-purple-50/30 sm:grid-cols-2 xl:grid-cols-[minmax(150px,1.1fr)_minmax(230px,1.6fr)_minmax(120px,0.9fr)_minmax(180px,1.25fr)_minmax(125px,1fr)_minmax(135px,1fr)_106px] xl:items-center xl:py-3">
            <div className="min-w-0"><div className="flex items-center gap-1.5"><button onClick={()=>setSelected(t)} title={t.transfer_code} className="min-w-0 break-all text-left text-sm font-bold text-slate-900 hover:text-purple-700">{t.transfer_code}</button><button onClick={()=>void copy(t.transfer_code)} aria-label={t.transfer_code+" kopyala"} className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><Copy size={14}/></button></div><span className={"mt-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold "+(d==="in"?"bg-emerald-50 text-emerald-700":d==="out"?"bg-blue-50 text-blue-700":"bg-slate-100 text-slate-600")}>{d==="in"?<ArrowDownLeft size={13}/>:<ArrowUpRight size={13}/>} {d==="in"?"Gelen":d==="out"?"Giden":"Şube içi"}</span></div>
            <div className="min-w-0 text-xs"><div className="flex items-start gap-2"><span className="min-w-0 break-words text-slate-600">{branch(t.from_branch_id)}</span><ArrowRight size={14} className="mt-0.5 shrink-0 text-[#dc3545]"/><span className="min-w-0 break-words font-semibold text-slate-800">{branch(t.to_branch_id)}</span></div>{t.tracking_barcode&&<div className="mt-1 break-all text-[11px] text-slate-500">Takip: {t.tracking_barcode}</div>}</div>
            <div className="flex min-w-0 flex-wrap items-start gap-1 xl:flex-col"><StatusBadge status={t.status}/>{diff&&<span className="flex items-center gap-1 text-[11px] font-semibold text-red-700"><AlertCircle size={12}/> {fmt(q.difference)} adet fark</span>}{idle&&<span className="text-[11px] font-semibold text-amber-700">Hareketsiz</span>}</div>
            <div className="min-w-0"><div className="grid grid-cols-3 gap-1 text-xs tabular-nums"><div><span className="block text-[10px] text-slate-500">Talep</span><strong>{fmt(q.requested)}</strong></div><div><span className="block text-[10px] text-slate-500">Sevk</span><strong className="text-purple-700">{fmt(q.sent)}</strong></div><div><span className="block text-[10px] text-slate-500">Teslim</span><strong className="text-emerald-700">{fmt(q.received)}</strong></div></div><div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label="Gönderim / talep" aria-valuenow={pct}><div className="h-full rounded-full bg-[#ad46ff]" style={{width:pct+"%"}}/></div><div className="mt-1 flex justify-between gap-1 text-[10px] text-slate-500"><span>{fmt(t.items.length)} satır · Onay {fmt(q.approved)}</span><span>%{pct}</span></div></div>
            <div className="min-w-0 text-xs"><div className="break-words font-semibold">{t.creator?.full_name||"Atanmamış"}</div><div className="mt-1 break-words text-slate-500">{t.carrier?.name||"Taşıyıcı belirtilmemiş"}</div></div>
            <div className="text-[11px] tabular-nums text-slate-600"><div className="font-semibold text-slate-800">{date(t.created_at)}</div><div className="mt-1">Hareket: {date(t.last_activity_at)}</div>{t.shipped_at&&<div className="mt-1">Sevk: {date(t.shipped_at)}</div>}</div>
            <div className="flex flex-wrap items-center gap-2 sm:col-span-2 xl:col-span-1 xl:justify-end"><button onClick={()=>setSelected(t)} className={buttonClass} aria-label={t.transfer_code+" detayını aç"}><Eye size={15}/> Detay</button>{admin&&canRemove(t,branchId)&&<button onClick={()=>{setDeleting(t);setReason("");setDeleteError("");}} title="İşlem görmemiş evrakı sil" aria-label={t.transfer_code+" sil"} className="rounded-md border border-red-200 bg-red-50 p-2 text-red-700 hover:bg-red-100"><Trash2 size={15}/></button>}</div>
            </article>;
          })}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 text-xs text-slate-600"><span>{fmt(current*size+1)}–{fmt(Math.min((current+1)*size,filtered.length))} / {fmt(filtered.length)} evrak</span><div className="flex items-center gap-2"><label className="flex items-center gap-1">Satır <select className="rounded border border-slate-200 bg-white p-1.5" value={size} onChange={e=>{setSize(Number(e.target.value));setPage(0);}}>{[10,25,50,100].map(n=><option key={n}>{n}</option>)}</select></label><button className={buttonClass} disabled={current===0} onClick={()=>setPage(current-1)} aria-label="Önceki sayfa"><ChevronLeft size={16}/></button><span>{current+1} / {pageCount}</span><button className={buttonClass} disabled={current+1>=pageCount} onClick={()=>setPage(current+1)} aria-label="Sonraki sayfa"><ChevronRight size={16}/></button></div></div>
        </>}
      </section>
      <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500"><BarChart3 size={15} className="shrink-0 text-purple-600"/> Miktarlar transfer evraklarının ürün satırlarından hesaplanır. Tamamlandı statüsü tek başına eksiksiz teslim anlamına gelmez. Teslim farkı kapanan veya kısmi teslim evraklarında satır bazında gösterilir. Ana ürün stokları bu ekranın kapsamı dışındadır.</p>
    </main>
    {selected&&<TransferDetailModal transfer={selected} branchMap={branchMap} employeeId={empId} employeeName={empName} branchId={branchId||null} onClose={()=>setSelected(null)}/>}
    {deleting&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true" aria-labelledby="delete-title"><div className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl"><div className="flex items-center justify-between"><h2 id="delete-title" className="font-bold text-red-800">Transfer evrakını sil</h2><button disabled={busy} onClick={()=>setDeleting(null)} aria-label="Kapat"><X size={20}/></button></div><p className="mt-3 text-sm text-slate-700"><strong>{deleting.transfer_code}</strong> ve ürün satırları kalıcı olarak silinecek. Yalnızca okutulmamış, sevk edilmemiş bekleyen evraklar silinebilir. İşlem kaydı tutulacaktır.</p><label className="mt-4 block text-sm font-semibold">Silme gerekçesi<textarea autoFocus className="mt-2 w-full rounded-md border border-slate-300 p-3 text-sm" rows={3} maxLength={300} value={reason} disabled={busy} onChange={e=>setReason(e.target.value)} placeholder="En az 5 karakter"/></label>{deleteError&&<p role="alert" className="mt-2 text-sm text-red-700">{deleteError}</p>}<div className="mt-4 flex justify-end gap-2"><button className={buttonClass} disabled={busy} onClick={()=>setDeleting(null)}>Vazgeç</button><button disabled={busy||reason.trim().length<5} onClick={()=>void remove()} className="rounded-md bg-[#dc3545] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy?"Siliniyor…":"Kalıcı olarak sil"}</button></div></div></div>}
  </div>;
}

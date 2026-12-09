"use client";

import {useState,useEffect,useMemo,useCallback,useRef} from "react";
import {useRouter,useSearchParams} from "next/navigation";
import {supabase} from "@/lib/supabase";
import {ChevronLeft,ChevronRight,ChevronDown,ArrowRight,PackageOpen,Search,RefreshCw,Filter,Trash2,Eye,Copy,MapPin,UserCircle,TerminalSquare,X,BarChart3,FileSpreadsheet} from "lucide-react";
import TransferDetailModal from "./_components/TransferDetailModal";
import TransferInspect from "./_components/TransferInspect";
import {STATUS,DEFAULT_FILTERS,quantities,direction,hasDifference,stale,canRemove,filterRows,summarize,reconciliation,workQueue,productMatches,type TransferRow,type Filters,type Line} from "./_components/transfer-model";

export type Transfer = TransferRow;
type Header = Omit<TransferRow,"items">;
const fmt=(n:number)=>n.toLocaleString("tr-TR");
const date=(s:string|null)=>s?new Date(s).toLocaleString("tr-TR",{timeZone:"Europe/Istanbul",day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}):"—";
const tones:Record<string,string>={amber:"bg-amber-50 text-amber-800 border-amber-200",violet:"bg-purple-50 text-purple-700 border-purple-200",blue:"bg-blue-50 text-blue-700 border-blue-200",orange:"bg-orange-50 text-orange-800 border-orange-200",green:"bg-emerald-50 text-emerald-700 border-emerald-200",red:"bg-red-50 text-red-700 border-red-200"};
const inputClass="w-full min-w-0 h-8 rounded border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100";
const buttonClass="inline-flex items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition";
function StatusBadge({status}:{status:string}){const s=STATUS.find(x=>x.value===status);return <span className={"inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap "+(tones[s?.tone||""]||"bg-slate-100 text-slate-700 border-slate-200")}><span className="h-1.5 w-1.5 rounded-full bg-current"/>{s?.label||status}</span>}
function Field({label,children}:{label:string;children:React.ReactNode}){return <label className="block min-w-0"><span className="mb-1.5 block text-[11px] font-semibold text-slate-500">{label}</span>{children}</label>}
export default function TransferCodesPage(){
  const router=useRouter(),params=useSearchParams();
  const empId=params.get("empId")||"BİLİNMİYOR",empName=params.get("empName")||"Personel",branchName=params.get("branch")||"Şube Terminali";
  const [rows,setRows]=useState<TransferRow[]>([]),[branchMap,setBranchMap]=useState<Record<string,string>>({}),[branchId,setBranchId]=useState("");
  const [loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState(""),[updated,setUpdated]=useState<string|null>(null);
  const [filters,setFilters]=useState<Filters>(DEFAULT_FILTERS),[page,setPage]=useState(0),[size,setSize]=useState(25),[showFilters,setShowFilters]=useState(false);
  const [selected,setSelected]=useState<Transfer|null>(null),[deleting,setDeleting]=useState<TransferRow|null>(null),[reason,setReason]=useState(""),[deleteError,setDeleteError]=useState(""),[busy,setBusy]=useState(false),[admin,setAdmin]=useState(false);
  const seq=useRef(0);
  const [expanded,setExpanded]=useState<string|null>(null),[checked,setChecked]=useState<Set<string>>(new Set());
  useEffect(()=>{setExpanded(null);setChecked(new Set());},[branchName]);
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
          const {data,error:e}=await supabase.from("transfer_items").select("id,transfer_id,requested_qty,approved_qty,sent_qty,received_qty,status,products(sku,barcode,name)").in("transfer_id",ids).order("id").range(offset,offset+499);
          if(e)throw e;if(!data)throw new Error("Transfer ürünleri alınamadı.");
          for(const i of data)(items[i.transfer_id]??=[]).push(i as unknown as Line);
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
  const change=(key:keyof Filters,value:string)=>{setFilters(f=>({...f,[key]:value}));setPage(0);setChecked(new Set());};
  const reset=()=>{setFilters({...DEFAULT_FILTERS});setPage(0);setChecked(new Set());};
  const queue=(exception:string,status="")=>{setFilters({...DEFAULT_FILTERS,exception,status});setPage(0);setExpanded(null);setChecked(new Set());};
  const filtered=useMemo(()=>filterRows(rows,filters,branchId,branchMap),[rows,filters,branchId,branchMap]);
  const totals=useMemo(()=>summarize(rows),[rows]),visibleTotals=useMemo(()=>summarize(filtered),[filtered]);
  const pageCount=Math.max(1,Math.ceil(filtered.length/size)),current=Math.min(page,pageCount-1),visible=filtered.slice(current*size,(current+1)*size);
  const queues=useMemo(()=>rows.reduce((a,t)=>{const q=workQueue(t,branchId,branchMap);return {review:a.review+Number(q.review),picking:a.picking+Number(q.picking),dispatch:a.dispatch+Number(q.dispatch),receipt:a.receipt+Number(q.receipt)};},{review:0,picking:0,dispatch:0,receipt:0}),[rows,branchId,branchMap]);
  const selectedRows=filtered.filter(t=>checked.has(t.id));
  const allVisible=visible.length>0&&visible.every(t=>checked.has(t.id));
  const toggleChecked=(id:string)=>setChecked(prev=>{const next=new Set(prev);if(next.has(id))next.delete(id);else next.add(id);return next;});
  const togglePage=()=>setChecked(prev=>{const next=new Set(prev);for(const t of visible){if(allVisible)next.delete(t.id);else next.add(t.id);}return next;});
  const filterCount=Object.entries(filters).filter(([k,v])=>v!==DEFAULT_FILTERS[k as keyof Filters]).length;
  const options=useMemo(()=>{const people=new Map<string,string>(),carriers=new Map<string,string>();for(const t of rows){people.set(t.picker_employee_id||"none",t.creator?.full_name||t.picker_employee_id||"Atanmamış");carriers.set(t.carrier_id||"none",t.carrier?.name||t.carrier_id||"Belirtilmemiş");}return {people:[...people.entries()].sort((a,b)=>a[1].localeCompare(b[1],"tr")),carriers:[...carriers.entries()].sort((a,b)=>a[1].localeCompare(b[1],"tr"))};},[rows]);
  const branch=(id:string)=>branchMap[id]||id||"Tanımsız şube";
  async function remove(){if(!deleting||busy||reason.trim().length<5)return;setBusy(true);setDeleteError("");
    try{const {error:e}=await supabase.rpc("wms_delete_unprocessed_transfer",{p_transfer_id:deleting.id,p_reason:reason.trim()});if(e)throw e;setNotice(deleting.transfer_code+" silindi; işlem kaydı oluşturuldu.");setDeleting(null);setReason("");await fetchRows();}
    catch(e){setDeleteError(typeof e==="object"&&e&&"message" in e?String(e.message):"Silme işlemi başarısız.");}finally{setBusy(false);}
  }
  async function copy(code:string){try{await navigator.clipboard.writeText(code);setNotice(code+" kopyalandı.");}catch{setNotice("Kod kopyalanamadı.");}}
  function exportList(discrepancy=false){
    const csv=(v:unknown)=>{let s=String(v??"");if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
    const exportRows=selectedRows.length?selectedRows:filtered;
    const data=discrepancy?[["Transfer kodu","Ürün kodu","Barkod","Ürün","Onay","Gönderilen","Teslim","Eksik teslim","Fazla teslim","Kalan toplama"],...exportRows.flatMap(t=>t.items.filter(i=>((["Tamamlandi","Kismi_Teslim"].includes(t.status))&&(i.sent_qty??0)!==(i.received_qty??0))||(t.status==="Tamamlandi"&&(i.sent_qty??0)<(i.approved_qty??i.requested_qty??0))||(i.sent_qty??0)>(i.approved_qty??i.requested_qty??0)).map(i=>[t.transfer_code,i.products?.sku,i.products?.barcode,i.products?.name,i.approved_qty,i.sent_qty,i.received_qty,["Tamamlandi","Kismi_Teslim"].includes(t.status)?Math.max(0,(i.sent_qty??0)-(i.received_qty??0)):"",["Tamamlandi","Kismi_Teslim"].includes(t.status)?Math.max(0,(i.received_qty??0)-(i.sent_qty??0)):"",Math.max(0,(i.approved_qty??i.requested_qty??0)-(i.sent_qty??0))]))]:[["Transfer kodu","Kaynak","Hedef","Durum","Toplayıcı","Taşıyıcı","Takip barkodu","Oluşturma","Son hareket","Talep","Onay","Gönderilen","Teslim","Satır farkı"],...exportRows.map(t=>{const q=quantities(t.items);return [t.transfer_code,branch(t.from_branch_id),branch(t.to_branch_id),STATUS.find(s=>s.value===t.status)?.label||t.status,t.creator?.full_name||"",t.carrier?.name||"",t.tracking_barcode,date(t.created_at),date(t.last_activity_at),q.requested,q.approved,q.sent,q.received,q.difference];})];
    const url=URL.createObjectURL(new Blob(["\uFEFF"+data.map(r=>r.map(csv).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download=discrepancy?"transfer-mutabakat.csv":"transfer-kodlari.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <div className="min-h-screen bg-[#f4f6fa] pb-12 text-slate-800 font-['Quicksand']">
    <header className="border-b-4 border-[#dc3545] bg-gradient-to-r from-[#0b1120] via-[#19233c] to-[#43206b] text-white shadow-md">
      <div className="mx-auto max-w-[1600px] px-4 py-3 sm:px-5 sm:py-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2 text-xs text-slate-300"><button onClick={()=>router.back()} aria-label="Geri" className="rounded-md border border-white/20 p-2 hover:bg-white/10"><ChevronLeft size={18}/></button><span>Terminal</span><ChevronRight size={13}/><span>Transfer operasyonları</span></div><div className="flex items-center gap-2 text-xs text-slate-200"><UserCircle size={16}/><span>{empName}</span></div></div>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4"><div className="flex items-start gap-3 min-w-0"><div className="rounded-lg bg-[#dc3545] p-3 shadow-md"><TerminalSquare size={26}/></div><div><div className="text-[10px] font-semibold tracking-[0.18em] text-purple-200 uppercase">Logistock WMS / Operasyon Merkezi</div><h1 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">Transfer kodları</h1><div className="mt-2 flex items-center gap-1.5 text-sm text-slate-300"><MapPin size={15} className="text-purple-300"/>{branchName}</div></div></div><div className="flex flex-wrap items-center gap-2"><span className="text-[11px] text-slate-300">{updated?"Son güncelleme: "+date(updated):"Şube bazlı operasyon görünümü"}</span><button onClick={()=>void fetchRows()} disabled={loading} className="flex items-center gap-2 rounded-md border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/20 disabled:opacity-50"><RefreshCw size={15} className={loading?"animate-spin":""}/> Yenile</button></div></div>
      </div>
    </header>
    <main className="mx-auto max-w-[1600px] space-y-2.5 px-3 py-3 sm:px-5">
      {notice&&<div role="status" className="flex justify-between rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}<button aria-label="Bildirimi kapat" onClick={()=>setNotice("")}><X size={16}/></button></div>}
      {error&&<div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800"><strong>Veri yüklenemedi.</strong> {error} <button onClick={()=>void fetchRows()} className="ml-2 underline">Tekrar dene</button></div>}
      <section aria-label="Operasyon iş kuyrukları" className="rounded border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-slate-100 px-3 py-2 text-xs text-slate-500"><span className="font-semibold text-slate-700">Şube özeti</span><span><b className="text-slate-800">{fmt(totals.total)}</b> evrak</span><span><b className="text-slate-800">{fmt(totals.open)}</b> açık</span><span><b className="text-slate-800">{fmt(totals.road)}</b> yolda</span><span><b className="text-slate-800">{fmt(totals.completed)}</b> tamamlandı</span><span className="ml-auto text-[11px]">Tüm şube kayıtları</span></div>
        <nav aria-label="İş kuyrukları" className="flex flex-wrap gap-x-1 px-2">
          {[{v:"",s:"",l:"Tümü",n:totals.total},{v:"picking",s:"",l:"Toplama",n:queues.picking},{v:"dispatch",s:"",l:"Sevk bekleyen",n:queues.dispatch},{v:"receipt",s:"",l:"Teslim bekleyen",n:queues.receipt},{v:"review",s:"",l:"İnceleme gerekli",n:queues.review},{v:"",s:"Tamamlandi",l:"Kapanan",n:totals.completed}].map(x=><button key={x.l} disabled={loading||!!error} aria-pressed={filters.exception===x.v&&filters.status===x.s} onClick={()=>queue(x.v,x.s)} className={"flex items-center gap-1.5 border-b-2 px-2.5 py-2.5 text-xs font-medium whitespace-nowrap "+(filters.exception===x.v&&filters.status===x.s?"border-[#ad46ff] text-purple-800":"border-transparent text-slate-600 hover:text-slate-900")}><span>{x.l}</span><span className={"rounded px-1.5 py-0.5 text-[10px] tabular-nums "+(x.v==="review"&&x.n?"bg-amber-50 text-amber-800":"bg-slate-100 text-slate-600")}>{fmt(x.n)}</span></button>)}
        </nav>
      </section>
      <section className="rounded border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-3 py-2"><div><h2 className="text-sm font-semibold">Transfer kayıtları <span className="ml-1 text-xs font-normal text-slate-500">/ {fmt(filtered.length)} evrak</span></h2></div><div className="flex flex-wrap items-center gap-2"><button onClick={()=>exportList()} disabled={loading||!!error||!filtered.length} className={buttonClass}><FileSpreadsheet size={14}/> {selectedRows.length?selectedRows.length+" seçili aktar":"Liste aktar"}</button><button onClick={()=>exportList(true)} disabled={loading||!!error||!filtered.length} className={buttonClass}>Mutabakat CSV</button>{checked.size>0&&<button onClick={()=>setChecked(new Set())} className={buttonClass}>Seçimi temizle</button>}<button onClick={()=>setShowFilters(v=>!v)} aria-expanded={showFilters} className={buttonClass}><Filter size={15}/> Filtreler {filterCount>0&&"("+filterCount+")"}</button>{filterCount>0&&<button onClick={reset} className={buttonClass}><X size={14}/> Temizle</button>}</div></div>
        <div className="space-y-2 p-2.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[2fr_2fr_1fr_1fr]"><label className="relative"><Search size={17} className="absolute left-3 top-2 text-slate-400"/><input aria-label="Transfer ara" className={inputClass+" pl-10"} placeholder="Kod, takip, şube, personel…" value={filters.q} onChange={e=>change("q",e.target.value)}/></label>
          <label className="relative"><Search size={15} className="absolute left-3 top-2 text-slate-400"/><input aria-label="Ürün kodu, barkod veya adı" className={inputClass+" pl-9"} placeholder="Ürün kodu / barkod / ad" value={filters.product} onChange={e=>change("product",e.target.value)}/></label><select aria-label="Durum" className={inputClass} value={filters.status} onChange={e=>change("status",e.target.value)}><option value="">Tüm durumlar</option><option value="active">Açık transferler</option>{STATUS.map(s=><option key={s.value} value={s.value}>{s.label}</option>)}</select>
          <select aria-label="Yön" className={inputClass} value={filters.direction} onChange={e=>change("direction",e.target.value)}><option value="">Gelen + giden</option><option value="in">Gelen</option><option value="out">Giden</option><option value="internal">Şube içi</option></select></div>
          {showFilters&&<div className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 lg:grid-cols-4">
            <Field label="Karşı şube"><select className={inputClass} value={filters.branch} onChange={e=>change("branch",e.target.value)}><option value="">Tümü</option>{Object.entries(branchMap).filter(([id])=>id!==branchId).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></Field>
            <Field label="Toplayıcı personel"><select className={inputClass} value={filters.picker} onChange={e=>change("picker",e.target.value)}><option value="">Tümü</option>{options.people.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></Field>
            <Field label="Taşıyıcı"><select className={inputClass} value={filters.carrier} onChange={e=>change("carrier",e.target.value)}><option value="">Tümü</option>{options.carriers.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></Field>
            <Field label="Operasyon istisnası"><select className={inputClass} value={filters.exception} onChange={e=>change("exception",e.target.value)}><option value="">Tümü</option><option value="review">İnceleme gerekli</option><option value="picking">Toplama kuyruğu</option><option value="dispatch">Sevk kuyruğu</option><option value="receipt">Teslim kuyruğu</option><option value="difference">Teslim adedi farkı</option><option value="stale">Hareketsizlik eşiği</option><option value="route">Tanımsız şube</option></select></Field>
            <Field label="Başlangıç tarihi"><input type="date" className={inputClass} value={filters.start} max={filters.end||undefined} onChange={e=>change("start",e.target.value)}/></Field>
            <Field label="Bitiş tarihi"><input type="date" className={inputClass} value={filters.end} min={filters.start||undefined} onChange={e=>change("end",e.target.value)}/></Field>
            <Field label="Sıralama"><select className={inputClass} value={filters.sort} onChange={e=>change("sort",e.target.value)}><option value="new">En yeni</option><option value="old">En eski</option><option value="activity">Son hareket</option><option value="qty">Talep adedi (yüksek)</option><option value="risk">İstisnalar önce</option></select></Field>
          </div>}
          {filterCount>0&&<div className="flex flex-wrap gap-1.5 text-xs">{Object.entries(filters).filter(([k,v])=>v!==DEFAULT_FILTERS[k as keyof Filters]).map(([k,v])=><button key={k} onClick={()=>change(k as keyof Filters,DEFAULT_FILTERS[k as keyof Filters])} className="flex items-center gap-1 rounded bg-slate-100 px-2 py-1 text-slate-700" title="Filtreyi kaldır">{k==="branch"?branch(v):k==="picker"?options.people.find(x=>x[0]===v)?.[1]||v:k==="carrier"?options.carriers.find(x=>x[0]===v)?.[1]||v:k==="status"?STATUS.find(s=>s.value===v)?.label||(v==="active"?"Açık transfer":v):k==="direction"?(({in:"Gelen",out:"Giden",internal:"Şube içi"} as Record<string,string>)[v]||v):k==="exception"?(({difference:"Teslim farkı",stale:"Hareketsiz",route:"Tanımsız şube",review:"İnceleme gerekli",picking:"Toplama",dispatch:"Sevk",receipt:"Teslim"} as Record<string,string>)[v]||v):k==="sort"?"Sıralama: "+v:v}<X size={12}/></button>)}</div>}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 border-y border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-500">{[["Evrak",visibleTotals.total],["Satır",visibleTotals.lines],["Talep",visibleTotals.requested],["Gönderilen",visibleTotals.sent],["Teslim",visibleTotals.received]].map(([l,v])=><span key={l}>{l}: <b className="font-semibold tabular-nums text-slate-800">{fmt(Number(v))}</b></span>)}{filters.product.trim()&&<span className="text-purple-700">Eşleşen ürün satırı: {fmt(filtered.reduce((n,t)=>n+t.items.filter(i=>productMatches(i,filters.product)).length,0))} · evrak toplamları tüm ürünleri içerir</span>}</div>
        {loading?<div role="status" className="space-y-3 p-5">{[1,2,3,4].map(i=><div key={i} className="h-14 animate-pulse rounded bg-slate-100"/>)}<p className="text-center text-sm text-slate-500">Transferler ve ürün miktarları yükleniyor…</p></div>:error?<div className="p-8 text-center text-sm text-slate-500">Liste yüklenemedi.</div>:!visible.length?<div className="p-12 text-center"><PackageOpen size={34} className="mx-auto mb-3 text-slate-300"/><p className="font-semibold">Kayıt bulunamadı</p><p className="mt-1 text-xs text-slate-500">Filtreleri değiştirin veya yeni transferleri yenileyin.</p>{filterCount>0&&<button onClick={reset} className={buttonClass+" mt-3"}>Filtreleri temizle</button>}</div>:<>
          <div className="max-h-[67vh] overflow-auto overscroll-contain">
            <table className="w-full min-w-[1030px] border-separate border-spacing-0 text-left text-xs">
              <thead className="sticky top-0 z-10 bg-[#f3f4f7] text-[11px] text-slate-600 shadow-[0_1px_0_#e2e8f0]"><tr>
                <th className="w-8 px-2 py-2"><input type="checkbox" aria-label="Bu sayfadaki kayıtları seç" checked={allVisible} onChange={togglePage} className="accent-purple-700"/></th>
                <th className="w-[140px] px-2 py-2 font-medium">Transfer / yön</th><th className="w-[230px] px-2 py-2 font-medium">Güzergâh</th><th className="w-[112px] px-2 py-2 font-medium">Durum</th>
                <th className="px-2 py-2 text-right font-medium"><button onClick={()=>change("sort","qty")}>Talep / onay</button></th><th className="px-2 py-2 text-right font-medium">Sevk</th><th className="px-2 py-2 text-right font-medium">Teslim</th><th className="w-[120px] px-2 py-2 font-medium">İstisna / iş</th>
                <th className="w-[135px] px-2 py-2 font-medium">Toplayıcı</th><th className="w-[128px] px-2 py-2 font-medium"><button onClick={()=>change("sort",filters.sort==="new"?"old":"new")}>Oluşturma {filters.sort==="old"?"↑":"↓"}</button></th><th className="w-[88px] px-2 py-2 text-right font-medium">İşlem</th>
              </tr></thead>
              <tbody>{visible.map((t,index)=>{const q=quantities(t.items),rec=reconciliation(t),d=direction(t,branchId),diff=hasDifference(t),idle=stale(t),review=workQueue(t,branchId,branchMap).review,open=expanded===t.id;
              const problem=diff?"Teslim farkı":t.status==="Tamamlandi"&&rec.toPick>0?"Eksik toplama":rec.pickOver>0?"Fazla toplama":idle?"Hareketsiz":!branchMap[t.from_branch_id]||!branchMap[t.to_branch_id]?"Şube belirsiz":!t.items.length?"Ürün yok":"";
              const pickLeft=["Bekliyor","Toplaniyor"].includes(t.status)?rec.toPick:0;
              return <TransferInspect key={t.id} transfer={t} open={open} branchMap={branchMap} productQuery={filters.product} onClose={()=>setExpanded(null)} row={<tr className={(checked.has(t.id)?"bg-purple-50":index%2?"bg-slate-50/70":"bg-white")+" hover:bg-purple-50/60 [&>td]:border-b [&>td]:border-slate-100 [&>td]:px-2 [&>td]:py-1.5 [&>td]:align-middle"}>
                <td><input type="checkbox" checked={checked.has(t.id)} onChange={()=>toggleChecked(t.id)} aria-label={t.transfer_code+" seç"} className="accent-purple-700"/></td>
                <td><div className="flex items-center gap-1"><button onClick={()=>setSelected(t)} className="font-semibold text-slate-900 hover:text-purple-700">{t.transfer_code}</button><button title="Kodu kopyala" aria-label={t.transfer_code+" kopyala"} onClick={()=>void copy(t.transfer_code)} className="p-0.5 text-slate-400 hover:text-purple-700"><Copy size={12}/></button></div><span className="text-[10px] text-slate-500">{d==="in"?"↙ Gelen":d==="out"?"↗ Giden":"Şube içi"} · {fmt(t.items.length)} satır</span></td>
                <td><div className="flex items-center gap-1.5 text-[11px]"><span className="max-w-[112px] truncate" title={branch(t.from_branch_id)}>{branch(t.from_branch_id)}</span><ArrowRight size={12} className="shrink-0 text-purple-500"/><span className="max-w-[112px] truncate font-medium" title={branch(t.to_branch_id)}>{branch(t.to_branch_id)}</span></div>{t.tracking_barcode&&<span className="block max-w-[220px] truncate text-[10px] text-slate-500" title={t.tracking_barcode}>{t.carrier?.name? t.carrier.name+" · ":""}{t.tracking_barcode}</span>}</td>
                <td><StatusBadge status={t.status}/></td>
                <td className="text-right tabular-nums"><span className="font-medium">{fmt(q.requested)}</span><span className="text-slate-400"> / {fmt(q.approved)}</span></td><td className="text-right tabular-nums">{fmt(q.sent)}</td><td className="text-right tabular-nums">{fmt(q.received)}</td>
                <td>{review?<button onClick={()=>setExpanded(open?null:t.id)} className="text-left text-[11px] font-medium text-amber-800" title="İnceleme detaylarını aç">{problem}{diff&&" · "+fmt(rec.under+rec.over)}</button>:pickLeft>0?<span className="text-[11px] text-slate-500">{fmt(pickLeft)} kalan</span>:<span className="text-slate-400">—</span>}</td>
                <td><span className="block max-w-[135px] truncate text-[11px]" title={t.creator?.full_name||"Atanmamış"}>{t.creator?.full_name||"Atanmamış"}</span></td><td className="text-[11px] tabular-nums text-slate-600">{date(t.created_at)}</td>
                <td><div className="flex items-center justify-end gap-1"><button className="rounded p-1 text-slate-500 hover:bg-purple-100 hover:text-purple-800" title="Detay popup" aria-label={t.transfer_code+" detayını aç"} onClick={()=>setSelected(t)}><Eye size={16}/></button><button className={"rounded p-1 hover:bg-purple-100 "+(open?"text-purple-700":"text-slate-500")} title="Operasyon ve okutma geçmişi" aria-expanded={open} aria-label={t.transfer_code+" incele"} onClick={()=>setExpanded(open?null:t.id)}><ChevronDown size={16} className={open?"rotate-180":""}/></button>{admin&&canRemove(t,branchId)&&<button title="İşlem görmemiş evrakı sil" aria-label={t.transfer_code+" sil"} onClick={()=>{setDeleting(t);setReason("");setDeleteError("");}} className="rounded p-1 text-red-600 hover:bg-red-50"><Trash2 size={14}/></button>}</div></td>
              </tr>}/>;})}</tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 text-xs text-slate-600"><span>{fmt(current*size+1)}–{fmt(Math.min((current+1)*size,filtered.length))} / {fmt(filtered.length)} evrak</span><div className="flex items-center gap-2"><label className="flex items-center gap-1">Satır <select className="rounded border border-slate-200 bg-white p-1.5" value={size} onChange={e=>{setSize(Number(e.target.value));setPage(0);}}>{[10,25,50,100].map(n=><option key={n}>{n}</option>)}</select></label><button className={buttonClass} disabled={current===0} onClick={()=>setPage(current-1)} aria-label="Önceki sayfa"><ChevronLeft size={16}/></button><span>{current+1} / {pageCount}</span><button className={buttonClass} disabled={current+1>=pageCount} onClick={()=>setPage(current+1)} aria-label="Sonraki sayfa"><ChevronRight size={16}/></button></div></div>
        </>}
      </section>
      <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500"><BarChart3 size={15} className="shrink-0 text-purple-600"/> Miktarlar transfer evraklarının ürün satırlarından hesaplanır. Tamamlandı statüsü tek başına eksiksiz teslim anlamına gelmez. Teslim farkı kapanan veya kısmi teslim evraklarında satır bazında gösterilir. Ana ürün stokları bu ekranın kapsamı dışındadır.</p>
    </main>
    {selected&&<TransferDetailModal transfer={selected} branchMap={branchMap} employeeId={empId} employeeName={empName} branchId={branchId||null} onClose={()=>setSelected(null)}/>}
    {deleting&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true" aria-labelledby="delete-title"><div className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl"><div className="flex items-center justify-between"><h2 id="delete-title" className="font-bold text-red-800">Transfer evrakını sil</h2><button disabled={busy} onClick={()=>setDeleting(null)} aria-label="Kapat"><X size={20}/></button></div><p className="mt-3 text-sm text-slate-700"><strong>{deleting.transfer_code}</strong> ve ürün satırları kalıcı olarak silinecek. Yalnızca okutulmamış, sevk edilmemiş bekleyen evraklar silinebilir. İşlem kaydı tutulacaktır.</p><label className="mt-4 block text-sm font-semibold">Silme gerekçesi<textarea autoFocus className="mt-2 w-full rounded-md border border-slate-300 p-3 text-sm" rows={3} maxLength={300} value={reason} disabled={busy} onChange={e=>setReason(e.target.value)} placeholder="En az 5 karakter"/></label>{deleteError&&<p role="alert" className="mt-2 text-sm text-red-700">{deleteError}</p>}<div className="mt-4 flex justify-end gap-2"><button className={buttonClass} disabled={busy} onClick={()=>setDeleting(null)}>Vazgeç</button><button disabled={busy||reason.trim().length<5} onClick={()=>void remove()} className="rounded-md bg-[#dc3545] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy?"Siliniyor…":"Kalıcı olarak sil"}</button></div></div></div>}
  </div>;
}

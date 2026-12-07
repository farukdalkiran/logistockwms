"use client";
import {useState,useEffect,useRef,useCallback} from "react";
import Link from "next/link";
import { ArrowLeft, AlertCircle, Archive, CheckCircle2, ChevronLeft, ChevronRight, Clock3, Download, FileSpreadsheet, Files, Loader2, Package, RefreshCw, RotateCcw, ScanBarcode, Search, UploadCloud } from "lucide-react";
import * as XLSX from "xlsx";
import {parseWorkbook} from "@/lib/missing-parts-pool";
import {importPoolRows,markPoolDelivery,poolOverview,poolExportPage} from "@/app/actions/missing-parts-pool";
const labels:Record<string,string>={pending:"Bekliyor",returned:"İade",missing:"Eksik Bilgi",cancelled:"İptal (eski)"};
const btn="inline-flex min-h-10 items-center justify-center gap-2 rounded-[5px] border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-45";
const panel="min-w-0 rounded-[6px] border border-slate-200 bg-white shadow-sm";
const statusStyle:Record<string,string>={pending:"border-slate-200 bg-slate-100 text-slate-600",returned:"border-rose-200 bg-rose-50 text-rose-700",missing:"border-amber-200 bg-amber-50 text-amber-800",cancelled:"border-slate-300 bg-slate-100 text-slate-700"};
const formatNumber=(n:number)=>n.toLocaleString("tr-TR");
export default function PoolPage(){
 const [files,setFiles]=useState<File[]>([]),[busy,setBusy]=useState(false),[progress,setProgress]=useState(""),[logs,setLogs]=useState<string[]>([]);
 const [scan,setScan]=useState(""),[mode,setMode]=useState<"returned"|"missing">("returned"),[message,setMessage]=useState(""),[failure,setFailure]=useState(false);
 const [filter,setFilter]=useState("all"),[search,setSearch]=useState(""),[page,setPage]=useState(0);
 const [data,setData]=useState<{rows:{delivery_number:string;status:string;processed_at:string|null}[];total:number;counts:number[]}>({rows:[],total:0,counts:[0,0,0,0,0]});
 const lock=useRef(false),scanRef=useRef<HTMLInputElement>(null);
 const restoreScanFocus=useRef(false);
 useEffect(()=>{if(!busy && restoreScanFocus.current){restoreScanFocus.current=false;scanRef.current?.focus();scanRef.current?.select();}},[busy]);
 const refresh=useCallback(async()=>{const r=await poolOverview(page,search,filter);if("error" in r){setFailure(true);setMessage(r.error??"Sorgu başarısız");}else setData(r);},[page,search,filter]);
 useEffect(()=>{void refresh();},[refresh]);
 const start=()=>{if(lock.current)return false;lock.current=true;setBusy(true);return true;};
 const stop=()=>{lock.current=false;setBusy(false);};
 async function upload(){
  if(!files.length||!start())return;setLogs([]);setMessage("");let ok=0,failed=0;
  try{
   for(let i=0;i<files.length;i++){
    const f=files[i];setProgress((i+1)+"/"+files.length+" · "+f.name);
    try{
     const sheets=parseWorkbook(await f.arrayBuffer());let count=0,invalid=0;const errors:string[]=[];
     for(const s of sheets){
      invalid+=s.invalid;if(s.error){errors.push(s.name+": "+s.error);continue;}
      let batch:Record<string,string>[]=[],size=0;
      const flush=async()=>{if(!batch.length)return;const res=await importPoolRows(batch,f.name+" / "+s.name);if("error" in res)throw new Error(res.error);count+=res.count;batch=[];size=0;};
      for(const row of s.rows){const len=JSON.stringify(row).length;if(batch.length>=150||size+len>350000)await flush();batch.push(row);size+=len;}await flush();
     }
     if(!count||invalid||errors.length)failed++;else ok++;
     setLogs(l=>[...l,f.name+": "+count+" satır işlendi, "+invalid+" geçersiz satır. "+errors.join("; ")]);
    }catch(e){failed++;setLogs(l=>[...l,f.name+": HATA / kısmi aktarım olabilir; tekrar yüklenebilir. "+String(e)]);}
   }
   setProgress(ok+" dosya tamamlandı, "+failed+" dosya kontrol gerekli.");await refresh();
  }finally{stop();}
 }
 async function mark(e:React.FormEvent){
  e.preventDefault();if(!start())return;setFailure(false);setMessage("");
  try{const code=scan.trim();const r=await markPoolDelivery(code,mode);if("error" in r){setFailure(true);setMessage(r.error??"Hata");}else{setMessage(code+" · "+labels[mode]+" · cargo_records güncellendi");setScan("");await refresh();}}
  catch(e){setFailure(true);setMessage(String(e));}finally{restoreScanFocus.current=true;stop();}
 }
 async function download(){
  if(!start())return;setFailure(false);setMessage("");
  try{
   const all:Record<string,string>[]=[];let after=0;
   for(;;){const r=await poolExportPage(after,filter);if("error" in r)throw new Error(r.error);if(!r.rows.length)break;
    for(const x of r.rows){const rel=x.missing_parts_pool_deliveries as unknown as {status:string;processed_at:string|null};all.push({...x.cells,"WMS Durum":labels[rel.status]??rel.status,"WMS İşlem zamanı":rel.processed_at??"","WMS Kaynak profiller":x.sources.join(" | ")});after=Number(x.id);}
    setProgress(all.length+" satır hazırlanıyor");}
   if(!all.length)throw new Error("Dışa aktarılacak kayıt yok.");
   // Order-level report: one row per SD Document; retain every linked delivery and its status.
   const headers=["SD Document","Delivery number","Shipment number","Customer name","Invoice","WMS Durum","WMS İşlem zamanı","WMS Kaynak profiller","WMS Teslimat durumları"];
   const groups=new Map<string,Map<string,Set<string>>>();
   for(const row of all){
    const sd=(row["SD Document"]??"").trim();
    const dn=(row["Delivery number"]??"").trim();
    const key=sd?"sd:"+sd.toUpperCase():"delivery:"+dn;
    let group=groups.get(key);
    if(!group){group=new Map(headers.map(h=>[h,new Set<string>()]));groups.set(key,group);}
    for(const h of headers){
     const raw=h==="WMS Teslimat durumları"?(dn?dn+" — "+(row["WMS Durum"]??""):""):h==="SD Document"?sd:h==="Invoice"?(row.Invoice||row.Invoices||""):(row[h]??"");
     const values=h==="WMS Kaynak profiller"?raw.split(" | "):[raw];
     for(const value of values){const v=value.trim();if(v)group.get(h)!.add(v);}
    }
   }
   const orders=Array.from(groups.values(),group=>headers.map(h=>Array.from(group.get(h)??[]).join(" | ")));
   const wb=XLSX.utils.book_new();
   for(let i=0;i<orders.length;i+=1000000){const ws=XLSX.utils.aoa_to_sheet([headers,...orders.slice(i,i+1000000)]);ws["!autofilter"]={ref:ws["!ref"]!};ws["!cols"]=headers.map(h=>({wch:h==="WMS Kaynak profiller"||h==="WMS Teslimat durumları"?48:h==="Customer name"?30:22}));XLSX.utils.book_append_sheet(wb,ws,"Siparişler "+(i/1000000+1));}
   XLSX.writeFile(wb,"eksik-parca-havuzu-"+filter+".xlsx");setProgress(orders.length+" benzersiz sipariş dışa aktarıldı.");
  }catch(e){setFailure(true);setMessage(String(e));}finally{stop();}
 }
 const stats = [
  {label:"Toplam teslimat",value:data.counts.slice(0,4).reduce((a,b)=>a+b,0),icon:Package,tone:"bg-slate-100 text-slate-600",accent:"border-l-slate-500"},
  {label:"Bekliyor",value:data.counts[0],icon:Clock3,tone:"bg-slate-100 text-slate-500",accent:"border-l-slate-300"},
  {label:"İade",value:data.counts[1],icon:RotateCcw,tone:"bg-rose-50 text-primary",accent:"border-l-primary"},
  {label:"Eksik Bilgi",value:data.counts[2],icon:AlertCircle,tone:"bg-amber-50 text-amber-700",accent:"border-l-amber-400"},
 ];
 const processed=data.counts[1]+data.counts[2]+data.counts[3];
 const total=stats[0].value;
 const percent=total?Math.min(100,processed/total*100):0;
 return (
  <main className="mx-auto w-full min-w-0 space-y-4 text-slate-900 sm:space-y-5">
   <header className={panel+" flex flex-wrap items-center justify-between gap-3 border-l-4 border-l-primary px-4 py-4 sm:px-5"}>
    <div className="flex min-w-0 items-center gap-3">
     <span className="hidden shrink-0 rounded-[5px] border border-rose-100 bg-rose-50 p-2.5 text-primary sm:block"><Archive className="h-6 w-6"/></span>
     <div className="min-w-0">
      <p className="text-[10px] font-bold uppercase tracking-[.16em] text-slate-500">Logistock WMS / Eksik Parça</p>
      <h1 className="mt-0.5 text-xl font-bold tracking-tight sm:text-2xl">Geçici Profil Havuzu</h1>
      <p className="mt-1 text-xs font-medium text-slate-500">Teslimat işlemleri ve toplu sipariş raporları</p>
     </div>
    </div>
    <Link className={btn} href="/management/eksik-parca"><ArrowLeft className="h-4 w-4"/> Eksik Parça Yönetimi</Link>
   </header>

   <section aria-label="Operasyon özeti" className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-3">
    {stats.map(item=>{const Icon=item.icon;return (
     <div key={item.label} className={panel+" flex items-center justify-between gap-2 border-l-[3px] px-3 py-3.5 sm:px-4 "+item.accent}>
      <div className="min-w-0">
       <p className="text-[11px] font-semibold text-slate-500 sm:text-xs">{item.label}</p>
       <p className="mt-1 text-xl font-bold leading-tight tracking-tight tabular-nums sm:text-2xl">{formatNumber(item.value)}</p>
      </div>
      <span className={"shrink-0 rounded-[5px] p-2 "+item.tone}><Icon className="h-4 w-4 sm:h-5 sm:w-5"/></span>
     </div>
    );})}
   </section>

   <section className="grid min-w-0 gap-4 lg:grid-cols-12">
    <div className={panel+" flex flex-col lg:col-span-7"}>
     <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
      <span className="rounded-[5px] bg-slate-900 p-2 text-white"><ScanBarcode className="h-5 w-5"/></span>
      <div className="min-w-0 flex-1">
       <h2 className="text-sm font-bold">Delivery Number okut</h2>
       <p className="mt-0.5 text-[11px] font-medium text-slate-500">İşlem türünü seçin, barkodu okutun.</p>
      </div>
      <span className="inline-flex shrink-0 items-center gap-1.5 text-[10px] font-bold text-slate-500"><span className={"h-2 w-2 rounded-full "+(busy?"bg-amber-400":"bg-emerald-500")}/>{busy?"İşleniyor":"Hazır"}</span>
     </div>
     <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
      <div className="grid grid-cols-2 gap-2">
       {(["returned","missing"] as const).map(s=>{
        const active=mode===s, Icon=s==="returned"?RotateCcw:AlertCircle;
        return <button key={s} type="button" aria-pressed={active} disabled={busy} onClick={()=>{setMode(s);scanRef.current?.focus();}} className={"flex min-h-12 items-center justify-center gap-2 rounded-[5px] border px-3 py-2.5 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 "+(active?(s==="returned"?"border-primary bg-rose-50 text-primary ring-1 ring-primary/15":"border-amber-400 bg-amber-50 text-amber-800 ring-1 ring-amber-400/15"):"border-slate-200 bg-white text-slate-600 hover:bg-slate-50")}>
         <Icon className="h-4 w-4 shrink-0"/>{labels[s]}{active&&<CheckCircle2 className="h-4 w-4 shrink-0"/>}
        </button>;
       })}
      </div>
      <form onSubmit={mark} className="space-y-1.5">
       <label htmlFor="pool-delivery-scan" className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Delivery Number</label>
       <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
         <ScanBarcode className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"/>
         <input id="pool-delivery-scan" ref={scanRef} value={scan} onChange={e=>setScan(e.target.value)} placeholder="Barkodu okutun..." inputMode="numeric" autoComplete="off" readOnly={busy} className="h-12 w-full rounded-[5px] border border-slate-300 bg-slate-50 pl-10 pr-3 font-mono text-sm font-semibold outline-none placeholder:font-sans placeholder:font-medium placeholder:text-slate-400 focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/15 read-only:bg-slate-100"/>
        </div>
        <button type="submit" disabled={busy||!scan.trim()} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-[5px] bg-primary px-4 text-sm font-bold text-white shadow-sm hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-45 sm:px-6">{busy?<Loader2 className="h-4 w-4 animate-spin"/>:<CheckCircle2 className="h-4 w-4"/>} İşle</button>
       </div>
       <p className="text-[11px] font-medium text-slate-500">Enter ile kaydedilir. İmleç sonraki okutma için alana geri döner.</p>
      </form>
      {message?<div role={failure?"alert":"status"} className={"flex min-h-12 items-start gap-2 rounded-[5px] border p-3 text-xs font-semibold leading-5 "+(failure?"border-rose-200 bg-rose-50 text-rose-800":"border-emerald-200 bg-emerald-50 text-emerald-800")}>{failure?<AlertCircle className="mt-0.5 h-4 w-4 shrink-0"/>:<CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0"/>}<span className="min-w-0 break-words">{message}</span></div>:<div className="flex items-center gap-2 rounded-[5px] border border-slate-200 bg-slate-50 p-3 text-xs font-medium text-slate-500"><CheckCircle2 className="h-4 w-4 shrink-0 text-slate-400"/> Okutma sonuçları burada gösterilir.</div>}
      <div className="mt-auto border-t border-slate-100 pt-3">
       <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500"><span>{formatNumber(processed)} teslimat işlendi</span><span className="tabular-nums">{percent.toLocaleString("tr-TR",{maximumFractionDigits:1})}%</span></div>
       <div role="progressbar" aria-label="İşlenen teslimat oranı" aria-valuenow={Math.round(percent)} className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-primary transition-[width]" style={{width:percent+"%"}}/></div>
      </div>
     </div>
    </div>

    <div className={panel+" flex flex-col lg:col-span-5"}>
     <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
      <span className="rounded-[5px] bg-emerald-50 p-2 text-emerald-700"><FileSpreadsheet className="h-5 w-5"/></span>
      <div className="min-w-0"><h2 className="text-sm font-bold">Excel Merkezi</h2><p className="mt-0.5 text-[11px] font-medium text-slate-500">Toplu profil yükleme</p></div>
     </div>
     <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
      <label className={"relative flex min-h-[116px] flex-col items-center justify-center gap-1.5 rounded-[5px] border border-dashed px-3 py-4 text-center transition-colors focus-within:ring-2 focus-within:ring-emerald-500/25 "+(busy?"cursor-not-allowed border-slate-200 bg-slate-50":"cursor-pointer border-slate-300 bg-slate-50 hover:border-emerald-500 hover:bg-emerald-50/50")}>
       <input type="file" multiple accept=".xlsx,.xls,.csv" disabled={busy} onChange={e=>setFiles(Array.from(e.target.files??[]))} aria-label="Excel dosyalarını seç" className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"/>
       <UploadCloud className="h-6 w-6 text-emerald-700"/>
       <span className="text-sm font-bold text-slate-800">{files.length?formatNumber(files.length)+" dosya seçildi":"Dosyaları seç"}</span>
       <span className="text-[11px] font-medium text-slate-500">XLSX, XLS, CSV · Çoklu seçim</span>
      </label>
      <button type="button" className={btn+" w-full border-emerald-700 bg-emerald-700 text-white hover:border-emerald-800 hover:bg-emerald-800 hover:text-white"} disabled={busy||!files.length} onClick={upload}><UploadCloud className="h-4 w-4"/> Toplu aktar</button>
      <p className="text-[11px] font-medium leading-5 text-slate-500">Yükleme sırasında sekmeyi açık tutun. Tekrarlanan satırlar yeniden eklenmez.</p>
      {progress&&<div role="status" className="break-words rounded-[5px] border border-slate-200 bg-slate-50 p-2.5 text-xs font-semibold leading-5 text-slate-700">{progress}</div>}
      {logs.length>0&&<details className="rounded-[5px] border border-slate-200 bg-white"><summary className="cursor-pointer px-3 py-2 text-xs font-bold text-slate-700">Yükleme sonuçları ({logs.length} dosya)</summary><div className="max-h-36 divide-y divide-slate-100 overflow-auto border-t border-slate-100 px-3 text-[11px] leading-5">{logs.map((l,i)=><p key={i} className="break-words py-2">{l}</p>)}</div></details>}
     </div>
    </div>
   </section>

   <section className={panel+" overflow-hidden"}>
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-5">
     <div className="flex min-w-0 items-center gap-3">
      <span className="rounded-[5px] bg-slate-100 p-2 text-slate-600"><Files className="h-5 w-5"/></span>
      <div><h2 className="text-sm font-bold">Teslimat kayıtları</h2><p className="mt-0.5 text-[11px] font-medium text-slate-500">{formatNumber(data.counts[4])} ürün satırı · {formatNumber(data.total)} eşleşen teslimat</p></div>
     </div>
     <button type="button" disabled={busy} onClick={download} className="inline-flex min-h-10 items-center gap-2 rounded-[5px] border border-emerald-700 bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-45"><Download className="h-4 w-4"/> Excel indir</button>
    </div>
    <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-3 sm:px-5">
     <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"/>
      <input aria-label="Delivery Number ara" className="h-10 w-full rounded-[5px] border border-slate-200 bg-white pl-9 pr-3 text-xs font-semibold outline-none focus:border-primary focus:ring-2 focus:ring-primary/10" placeholder="Delivery Number ara" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/>
     </div>
     <select aria-label="Durum filtresi" className="h-10 max-w-full rounded-[5px] border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);}}><option value="all">Tüm durumlar</option>{Object.entries(labels).filter(([v])=>v!=="cancelled"||data.counts[3]>0).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>
     <button type="button" className={btn} disabled={busy} onClick={refresh} title="Kayıtları yenile"><RefreshCw className="h-4 w-4"/> Yenile</button>
     <span className="ml-auto hidden text-[11px] font-medium text-slate-500 xl:block">Excel: {filter==="all"?"Tüm durumlar":labels[filter]} · SD Document bazında</span>
    </div>
    <div className="overflow-x-auto">
     <table className="w-full min-w-[430px] text-left">
      <thead className="border-b border-slate-200 bg-slate-100/80 text-[10px] font-bold uppercase tracking-wide text-slate-500"><tr><th scope="col" className="px-4 py-2.5 sm:px-5">Delivery Number</th><th scope="col" className="px-3 py-2.5">Durum</th><th scope="col" className="px-3 py-2.5">İşlem zamanı</th></tr></thead>
      <tbody className="divide-y divide-slate-100 text-xs">
       {data.rows.map(r=><tr key={r.delivery_number} className="odd:bg-white even:bg-slate-50/80 hover:bg-slate-100/80">
        <td className="whitespace-nowrap border-l-[3px] border-l-transparent px-4 py-2.5 font-mono font-semibold tracking-tight text-slate-800 sm:px-5">{r.delivery_number}</td>
        <td className="px-3 py-2.5"><span className={"inline-flex items-center gap-1.5 whitespace-nowrap rounded-[4px] border px-2 py-1 text-[10px] font-bold "+(statusStyle[r.status]??statusStyle.pending)}><span className="h-1.5 w-1.5 rounded-full bg-current"/>{labels[r.status]??r.status}</span></td>
        <td className="whitespace-nowrap px-3 py-2.5 font-medium tabular-nums text-slate-600">{r.processed_at?new Date(r.processed_at).toLocaleString("tr-TR"):"—"}</td>
       </tr>)}
       {data.rows.length===0&&<tr><td colSpan={3} className="px-4 py-12 text-center text-sm font-medium text-slate-500">Gösterilecek kayıt yok.</td></tr>}
      </tbody>
     </table>
    </div>
    <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3 sm:px-5">
     <span className="text-xs font-medium tabular-nums text-slate-500">{formatNumber(data.total)} kayıt · Sayfa {page+1} / {Math.max(1,Math.ceil(data.total/50))}</span>
     <div className="flex items-center gap-2"><button type="button" className={btn} disabled={page===0||busy} onClick={()=>setPage(p=>p-1)}><ChevronLeft className="h-4 w-4"/> Önceki</button><button type="button" className={btn} disabled={(page+1)*50>=data.total||busy} onClick={()=>setPage(p=>p+1)}>Sonraki <ChevronRight className="h-4 w-4"/></button></div>
    </footer>
   </section>
  </main>
 );
}

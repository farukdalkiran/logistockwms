"use client";
import {useState,useEffect,useRef,useCallback} from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
import {parseWorkbook} from "@/lib/missing-parts-pool";
import {importPoolRows,markPoolDelivery,poolOverview,poolExportPage} from "@/app/actions/missing-parts-pool";
const labels:Record<string,string>={pending:"Bekliyor",returned:"İade",missing:"Eksik Bilgi",cancelled:"İptal (eski)"};
const btn="rounded border border-slate-300 bg-white px-4 py-2 text-sm font-bold disabled:opacity-50 hover:bg-slate-100";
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
 return <main className="space-y-4 text-slate-900">
  <header className="flex flex-wrap items-center justify-between gap-3 border-l-4 border-[#DC3545] bg-white p-4 shadow-sm"><div><p className="text-xs font-bold text-slate-500">EKSİK PARÇA / GEÇİCİ OPERASYON</p><h1 className="text-xl font-black">Toplu Profil Havuzu</h1><p className="text-sm text-slate-500">Delivery Number bazında iade, eksik bilgi ve Excel raporu.</p></div><Link className={btn} href="/management/eksik-parca">Geri dön</Link></header>
  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{["Benzersiz teslimat","Bekliyor","İade","Eksik Bilgi"].map((l,i)=><div key={l} className="rounded border bg-white p-4 shadow-sm"><p className="text-xs font-bold text-slate-500">{l}</p><p className="text-2xl font-black">{(i===0?data.counts.slice(0,4).reduce((a,b)=>a+b,0):data.counts[i-1]).toLocaleString("tr-TR")}</p></div>)}</div>
  <section className="grid gap-4 md:grid-cols-2"><div className="space-y-3 rounded border bg-white p-4 shadow-sm"><h2 className="font-bold">01 · Excel dosyalarını yükle</h2><input type="file" multiple accept=".xlsx,.xls,.csv" disabled={busy} onChange={e=>setFiles(Array.from(e.target.files??[]))} className="block w-full text-sm"/><p className="text-xs text-slate-500">{files.length} dosya seçildi. Tüm sayfalar taranır; aynı satır tekrar eklenmez. Yükleme bitene kadar sekmeyi açık tutun.</p><button className={btn} disabled={busy||!files.length} onClick={upload}>Toplu aktar</button>{progress&&<p role="status" className="text-sm font-semibold">{progress}</p>}{logs.length>0&&<div className="max-h-40 overflow-auto border bg-slate-50 p-2 text-xs">{logs.map((l,i)=><p key={i} className="py-1">{l}</p>)}</div>}</div>
  <div className="space-y-3 rounded border bg-white p-4 shadow-sm"><h2 className="font-bold">02 · Delivery Number okut</h2><div className="flex gap-2">{(["returned","missing"] as const).map(s=><button key={s} disabled={busy} onClick={()=>{setMode(s);scanRef.current?.focus();}} className={btn+" "+(mode===s?"!bg-slate-900 !text-white":"")}>{labels[s]}</button>)}</div><form onSubmit={mark} className="flex gap-2"><input ref={scanRef} value={scan} onChange={e=>setScan(e.target.value)} placeholder="Delivery Number" inputMode="numeric" autoComplete="off" readOnly={busy} className="min-w-0 flex-1 rounded border p-3 font-mono"/><button disabled={busy||!scan.trim()} className="rounded bg-[#DC3545] px-4 font-bold text-white disabled:opacity-50">İşle</button></form><p className="text-xs text-slate-500">Seçili işlem Enter ile uygulanır. Ana kargo kaydı anında güncellenir.</p></div></section>
  {message&&<div role="status" className={"border p-3 text-sm font-bold "+(failure?"bg-rose-50 text-rose-800":"bg-emerald-50 text-emerald-800")}>{message}</div>}
  <section className="rounded border bg-white p-4 shadow-sm"><div className="flex flex-wrap items-center gap-2"><h2 className="mr-auto font-bold">03 · Kayıtlar <span className="text-xs text-slate-500">({data.counts[4]} ürün satırı)</span></h2><input className="rounded border px-3 py-2 text-sm" placeholder="Delivery Number ara" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/><select className="rounded border p-2 text-sm" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);}}><option value="all">Tümü</option>{Object.entries(labels).filter(([v])=>v!=="cancelled"||data.counts[3]>0).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select><button className={btn} disabled={busy} onClick={refresh}>Yenile</button><button className={btn+" !bg-emerald-700 !text-white"} disabled={busy} onClick={download}>Excel indir (durum filtresi)</button></div>
  <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-100"><tr><th className="p-2">Delivery Number</th><th>Durum</th><th>İşlem zamanı</th></tr></thead><tbody>{data.rows.map(r=><tr key={r.delivery_number} className="border-b odd:bg-slate-50"><td className="p-2 font-mono">{r.delivery_number}</td><td className="font-semibold">{labels[r.status]}</td><td>{r.processed_at?new Date(r.processed_at).toLocaleString("tr-TR"):"—"}</td></tr>)}</tbody></table></div><div className="mt-3 flex items-center justify-between text-xs"><button className={btn} disabled={page===0||busy} onClick={()=>setPage(p=>p-1)}>Önceki</button><span>{data.total} kayıt · Sayfa {page+1}</span><button className={btn} disabled={(page+1)*50>=data.total||busy} onClick={()=>setPage(p=>p+1)}>Sonraki</button></div></section>
 </main>;
}

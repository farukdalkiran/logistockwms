"use server";
import { createClient as sessionClient } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";

async function authorized() {
 const session = await sessionClient();
 const {data:{user},error} = await session.auth.getUser();
 if(error || !user) throw new Error("Oturum gerekli.");
 const access = await session.rpc("wms_can_access_management_route",{requested_path:"/management/eksik-parca/temp-pool"});
 if(access.error || access.data !== true) throw new Error("Yetkiniz yok.");
 return {actor:user.id,db:createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}})};
}
function fail(e:unknown) { return {error:e instanceof Error?e.message:typeof e==="object"&&e&&"message" in e?String(e.message):"İşlem başarısız."}; }
export async function importPoolRows(rows:Record<string,string>[],source:string) {
 try {
  const {db}=await authorized();
  if(!Array.isArray(rows)||!rows.length||rows.length>200||typeof source!=="string"||!source.trim()||source.length>500||JSON.stringify(rows).length>700000) throw new Error("Geçersiz veya büyük veri paketi.");
  for(const r of rows) if(!r||typeof r!=="object"||!/^\d{7,20}$/.test(r["Delivery number"])||Object.values(r).some(v=>typeof v!=="string")) throw new Error("Geçersiz satır.");
  const {data,error}=await db.rpc("wms_pool_import",{p_rows:rows,p_source:source});if(error)throw error;
  return {count:Number(data)};
 }catch(e){return fail(e);}
}
export async function markPoolDelivery(delivery:string,status:"returned"|"missing") {
 try {
  const {db,actor}=await authorized();
  if(!/^\d{7,20}$/.test(delivery)||!["returned","missing"].includes(status))throw new Error("Geçersiz Delivery Number / işlem.");
  const {data,error}=await db.rpc("wms_pool_mark",{p_delivery:delivery,p_status:status,p_actor:actor});if(error)throw error;
  revalidatePath("/management/eksik-parca/search");
  return {id:String(data)};
 }catch(e){return fail(e);}
}
export async function poolOverview(page:number,search:string,status:string) {
 try {
  const {db}=await authorized();
  const query=db.from("missing_parts_pool_deliveries");
  let listing=query.select("delivery_number,status,processed_at",{count:"exact"});
  if(search) {if(!/^\d{1,20}$/.test(search))throw new Error("Delivery Number sayısal olmalı.");listing=listing.like("delivery_number","%"+search+"%");}
  if(["pending","returned","missing","cancelled"].includes(status))listing=listing.eq("status",status);
  const offset=Math.max(0,Math.floor(page))*50;
  const [list,...counts]=await Promise.all([listing.order("delivery_number").range(offset,offset+49),...["pending","returned","missing","cancelled"].map(s=>db.from("missing_parts_pool_deliveries").select("delivery_number",{count:"exact",head:true}).eq("status",s)),db.from("missing_parts_pool_rows").select("id",{count:"exact",head:true})]);
  for(const r of [list,...counts])if(r.error)throw r.error;
  return {rows:list.data??[],total:list.count??0,counts:counts.map(c=>c.count??0)};
 }catch(e){return fail(e);}
}
export async function poolExportPage(after:number,status:string) {
 try {
  const {db}=await authorized();
  let q=db.from("missing_parts_pool_rows").select("id,cells,sources,missing_parts_pool_deliveries!inner(status,processed_at)").gt("id",after).order("id").limit(250);
  if(["pending","returned","missing","cancelled"].includes(status))q=q.eq("missing_parts_pool_deliveries.status",status);
  const {data,error}=await q;if(error)throw error;
  return {rows:data??[]};
 }catch(e){return fail(e);}
}

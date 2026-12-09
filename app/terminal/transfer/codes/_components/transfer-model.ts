export const STATUS = [
  {value:"Bekliyor",label:"Bekliyor",tone:"amber"},
  {value:"Toplaniyor",label:"Toplanıyor",tone:"violet"},
  {value:"Hazir",label:"Hazır",tone:"blue"},
  {value:"Yolda",label:"Yolda",tone:"orange"},
  {value:"Kismi_Teslim",label:"Kısmi teslim",tone:"amber"},
  {value:"Tamamlandi",label:"Tamamlandı",tone:"green"},
  {value:"Iptal",label:"İptal",tone:"red"},
] as const;
export type Line = {requested_qty:number|null;approved_qty:number|null;sent_qty:number|null;received_qty:number|null;status:string|null};
export type TransferRow = {id:string;transfer_code:string;status:string;from_branch_id:string;to_branch_id:string;created_at:string;last_activity_at:string|null;shipped_at:string|null;tracking_barcode:string|null;picker_employee_id:string|null;carrier_id:string|null;creator:{full_name:string}|null;carrier:{name:string}|null;items:Line[]};
export type Filters = {q:string;status:string;direction:string;branch:string;picker:string;carrier:string;start:string;end:string;exception:string;sort:string};
export const DEFAULT_FILTERS: Filters = {q:"",status:"",direction:"",branch:"",picker:"",carrier:"",start:"",end:"",exception:"",sort:"new"};
export const active = (status:string) => !["Tamamlandi","Iptal"].includes(status);
export function quantities(items:Line[]) {
  return items.reduce((a,i)=>({requested:a.requested+(i.requested_qty??0),approved:a.approved+(i.approved_qty??0),sent:a.sent+(i.sent_qty??0),received:a.received+(i.received_qty??0),difference:a.difference+Math.abs((i.sent_qty??0)-(i.received_qty??0)),pickedDifference:a.pickedDifference+Math.abs((i.requested_qty??0)-(i.sent_qty??0))}),{requested:0,approved:0,sent:0,received:0,difference:0,pickedDifference:0});
}
export const direction = (t:TransferRow,b:string) => t.from_branch_id===b ? (t.to_branch_id===b?"internal":"out") : t.to_branch_id===b?"in":"unknown";
export const hasDifference=(t:TransferRow)=>["Tamamlandi","Kismi_Teslim"].includes(t.status)&&quantities(t.items).difference>0;
export function stale(t:TransferRow,now=Date.now()) {
  const days=t.status==="Bekliyor"?7:t.status==="Toplaniyor"?3:0;
  return days>0&&now-Math.max(Date.parse(t.created_at),Date.parse(t.last_activity_at||t.created_at))>=days*86400000;
}
export const canRemove=(t:TransferRow,b:string)=>t.from_branch_id===b&&t.status==="Bekliyor"&&!t.shipped_at&&t.items.every(i=>(i.sent_qty??0)===0&&(i.received_qty??0)===0&&i.status==="Bekliyor");
const norm=(s:string)=>s.toLocaleLowerCase("tr-TR");
export function filterRows(rows:TransferRow[],f:Filters,b:string,branches:Record<string,string>,now=Date.now()) {
  const q=norm(f.q.trim());
  const start=f.start?Date.parse(f.start+"T00:00:00+03:00"):-Infinity;
  const end=f.end?Date.parse(f.end+"T00:00:00+03:00")+86400000:Infinity;
  return rows.filter(t=>{
    const d=direction(t,b), date=Date.parse(t.created_at);
    if(f.status&&(f.status==="active"?!active(t.status):t.status!==f.status))return false;
    if(f.direction&&d!==f.direction)return false;
    if(f.branch&&!(t.from_branch_id===f.branch||t.to_branch_id===f.branch))return false;
    if(f.picker&&(t.picker_employee_id||"none")!==f.picker)return false;
    if(f.carrier&&(t.carrier_id||"none")!==f.carrier)return false;
    if(date<start||date>=end)return false;
    if(f.exception==="difference"&&!hasDifference(t))return false;
    if(f.exception==="stale"&&!stale(t,now))return false;
    if(f.exception==="route"&&branches[t.from_branch_id]&&branches[t.to_branch_id])return false;
    return !q||norm([t.transfer_code,t.tracking_barcode,t.creator?.full_name,t.carrier?.name,branches[t.from_branch_id],branches[t.to_branch_id],t.from_branch_id,t.to_branch_id].filter(Boolean).join(" ")).includes(q);
  }).sort((a,b)=>{
    if(f.sort==="qty")return quantities(b.items).requested-quantities(a.items).requested||b.created_at.localeCompare(a.created_at);
    if(f.sort==="activity")return Date.parse(b.last_activity_at||b.created_at)-Date.parse(a.last_activity_at||a.created_at);
    return f.sort==="old"?Date.parse(a.created_at)-Date.parse(b.created_at):Date.parse(b.created_at)-Date.parse(a.created_at);
  });
}
export function summarize(rows:TransferRow[]) {
  return rows.reduce((s,t)=>{
    const q=quantities(t.items);
    s.total++;s.open+=Number(active(t.status));s.waiting+=Number(t.status==="Bekliyor");s.picking+=Number(t.status==="Toplaniyor");s.road+=Number(t.status==="Yolda");s.completed+=Number(t.status==="Tamamlandi");s.differences+=Number(hasDifference(t));s.requested+=q.requested;s.sent+=q.sent;s.received+=q.received;s.lines+=t.items.length;return s;
  },{total:0,open:0,waiting:0,picking:0,road:0,completed:0,differences:0,requested:0,sent:0,received:0,lines:0});
}

import * as XLSX from "xlsx";
export const columns = ["Shipment number","Customer name","Email","1st Mobile number","Street","Street 2","City","Region","Postal Code","Country Code","Customer material","SD Document","Delivery number","Material","Text","Quantity","Export price","Export price currency","Country of origin","Commodity Code from Plant","Net Weight(gm)","UoM","Invoice"];
const key=(s:string)=>s.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]/g,"");
const aliases = new Map(columns.map(c=>[key(c),c]));
for(const [a,b] of Object.entries({"deliveryno":"Delivery number","delivery":"Delivery number","deliverynr":"Delivery number","sddoc":"SD Document","sddocumentnumber":"SD Document","mobilenumber":"1st Mobile number","firstmobilenumber":"1st Mobile number","phone":"1st Mobile number","country":"Country Code","description":"Text","netweight":"Net Weight(gm)","netweightg":"Net Weight(gm)"})) aliases.set(a,b);
const clean=(v:unknown)=>String(v??"").trim();
export function parseWorkbook(bytes:ArrayBuffer) {
 const book=XLSX.read(bytes,{type:"array",cellText:true,cellDates:false});
 const sheets:{name:string;rows:Record<string,string>[];invalid:number;error?:string}[]=[];
 for(const name of book.SheetNames) {
  const sheet=book.Sheets[name];
  const matrix=XLSX.utils.sheet_to_json<string[]>(sheet,{header:1,raw:false,defval:"",blankrows:true});
  const index=matrix.findIndex(r=>r.some(c=>aliases.get(key(clean(c)))==="Delivery number"));
  if(index<0){if(matrix.some(r=>r.some(c=>clean(c))))sheets.push({name,rows:[],invalid:0,error:"Delivery number başlığı bulunamadı"});continue;}
  const width=matrix.slice(index).reduce((n,r)=>Math.max(n,r.length),0);
  const used=new Set<string>();
  const headers=Array.from({length:width},(_,i)=>{
   const h=clean(matrix[index][i]);const base=aliases.get(key(h))||h||("Adsız sütun "+(i+1));
   let label=base,n=2;while(used.has(label))label=base+" ("+n+++ ")";used.add(label);return label;
  });
  const rows:Record<string,string>[]=[];let invalid=0;
  for(const r of matrix.slice(index+1)){
   if(!r.some(c=>clean(c)))continue;
   const row=Object.fromEntries(headers.map((h,i)=>[h,clean(r[i])]));
   if(!/^\d{7,20}$/.test(row["Delivery number"])){invalid++;continue;}
   rows.push(row);
  }
  sheets.push({name,rows,invalid});
 }
 return sheets;
}

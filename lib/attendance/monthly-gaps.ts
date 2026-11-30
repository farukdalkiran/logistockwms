export type GapAttendance = { employee_id: string; check_in_time: string | null; check_out_time: string | null; status: string | null };
export type GapEmployee = { id: string; employment_date: string | null; is_active: boolean };
export type GapLeave = { employee_id: string; start_date: string; end_date: string; selected_dates: unknown };
export type GapResult = { missingDays: string[]; missingExits: string[] };
export const eligible = (e: GapEmployee) => e.is_active && e.id !== "00005";
export function gapToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
  const part = (key:string) => parts.find(p=>p.type===key)?.value;
  return [part("year"),part("month"),part("day")].join("-");
}
export function gapBounds(today:string) {
  const first=today.slice(0,7)+"-01";
  return {first,start:new Date(first+"T00:00:00+03:00").toISOString(),end:new Date(today+"T00:00:00+03:00").toISOString()};
}
export function calculateMonthlyGaps(employee:GapEmployee,today:string,rows:GapAttendance[],leaves:GapLeave[],holidays:string[]):GapResult {
  const missingDays:string[]=[],missingExits:string[]=[];
  if(!eligible(employee))return {missingDays,missingExits};
  const byDay=new Map<string,GapAttendance[]>();
  for(const row of rows){
    if(row.employee_id!==employee.id||!row.check_in_time)continue;
    const day=gapToday(new Date(row.check_in_time));
    const entries=byDay.get(day)??[];entries.push(row);byDay.set(day,entries);
  }
  for(let ts=Date.parse(gapBounds(today).first+"T12:00:00Z");ts<Date.parse(today+"T12:00:00Z");ts+=86400000){
    const d=new Date(ts),day=d.toISOString().slice(0,10);
    if(d.getUTCDay()===0||d.getUTCDay()===6||(employee.employment_date&&day<employee.employment_date))continue;
    if(holidays.includes(day)||leaves.some(l=>l.employee_id===employee.id&&day>=l.start_date&&day<=l.end_date&&(!Array.isArray(l.selected_dates)||!l.selected_dates.length||l.selected_dates.includes(day))))continue;
    const entries=byDay.get(day)??[];
    if(entries.some(r=>r.status?.startsWith("LEAVE_")))continue;
    if(!entries.length)missingDays.push(day);
    else if(entries.some(r=>!r.check_out_time||r.status==="AUTO_CLOSED_MISSING_OUT"))missingExits.push(day);
  }
  return {missingDays,missingExits};
}
export const gapCount=(g:GapResult)=>g.missingDays.length+g.missingExits.length;
export function gapDescription(g:GapResult){
  const fmt=(dates:string[])=>dates.map(d=>d.slice(8,10)+"."+d.slice(5,7)).join(", ");
  return [g.missingDays.length?"Eksik gün: "+fmt(g.missingDays):"",g.missingExits.length?"Eksik çıkış: "+fmt(g.missingExits):""].filter(Boolean).join(" · ");
}

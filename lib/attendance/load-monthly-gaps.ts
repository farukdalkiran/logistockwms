import type { SupabaseClient } from "@supabase/supabase-js";
import {calculateMonthlyGaps,eligible,gapBounds,type GapAttendance,type GapEmployee,type GapLeave,type GapResult} from "./monthly-gaps";
export async function loadMonthlyGaps(db:SupabaseClient,employees:GapEmployee[],today:string,existing?:GapAttendance[],existingHolidays?:string[]):Promise<Record<string,GapResult>>{
  const staff=employees.filter(eligible);
  if(!staff.length)return {};
  const ids=staff.map(e=>e.id),{first,start,end}=gapBounds(today);
  const [attendance,leaves,holidays]=await Promise.all([
    existing!==undefined?Promise.resolve({data:existing,error:null}):db.from("attendance").select("employee_id,check_in_time,check_out_time,status").in("employee_id",ids).gte("check_in_time",start).lt("check_in_time",end),
    db.from("leave_requests").select("employee_id,start_date,end_date,selected_dates").in("employee_id",ids).eq("status","APPROVED").lte("start_date",today).gte("end_date",first),
    existingHolidays!==undefined?Promise.resolve({data:existingHolidays.map(holiday_date=>({holiday_date})),error:null}):db.from("wms_public_holidays").select("holiday_date").gte("holiday_date",first).lt("holiday_date",today),
  ]);
  if(attendance.error||leaves.error||holidays.error)throw attendance.error??leaves.error??holidays.error;
  if((existing===undefined&&(attendance.data?.length??0)>=1000)||(leaves.data?.length??0)>=1000)throw new Error("Eksik gün sorgusu satır sınırına ulaştı.");
  const rows=(attendance.data??[]) as GapAttendance[], approved=(leaves.data??[]) as GapLeave[];
  const dates=(holidays.data??[]).map(h=>h.holiday_date);
  return Object.fromEntries(staff.map(e=>[e.id,calculateMonthlyGaps(e,today,rows,approved,dates)]));
}

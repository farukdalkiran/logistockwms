import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import AnnouncementManager from "./AnnouncementManager";
export default async function Page(){
  const db=await createClient();
  const {data:{user}}=await db.auth.getUser();
  if(!user)redirect("/login");
  const {data:profile}=await db.from("profiles").select("role").eq("id",user.id).single();
  if(profile?.role!=="Developer")redirect("/management/unauthorized");
  return <AnnouncementManager/>;
}

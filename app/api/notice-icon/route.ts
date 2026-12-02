import { createClient } from "@/lib/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
export async function GET() {
  const session=await createClient();
  const {data:{user}}=await session.auth.getUser();
  if(!user)return new Response(null,{status:401});
  const db=createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await db.storage.from("img").download("chatbot.png");
  if(error||!data)return new Response(null,{status:404});
  return new Response(await data.arrayBuffer(),{headers:{"Content-Type":"image/png","Cache-Control":"private, max-age=3600","X-Content-Type-Options":"nosniff"}});
}

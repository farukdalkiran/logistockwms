import type { NextRequest } from "next/server";
import { cleanText } from "@/lib/auth/rules";
import { createClient } from "@/lib/supabase/server";
import { findPostalCodes, postalInfo, postalRegions } from "@/lib/postal-codes";

/**
 * Resmî PTT posta kodu listesi. Parametresiz çağrı il/ilçe listesini,
 * q / il / ilce parametreleri mahalle sonuçlarını döndürür. Müşteri verisi içermez.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return Response.json({ error: "Oturum gerekli." }, { status: 401 });

  const params = request.nextUrl.searchParams;
  const query = cleanText(params.get("q"), 80);
  const province = cleanText(params.get("il"), 40);
  const district = cleanText(params.get("ilce"), 40);
  const body = query || (province && district)
    ? findPostalCodes(query, province, district)
    : { ...postalInfo, regions: postalRegions() };
  return Response.json(body, { headers: { "Cache-Control": "private, max-age=3600" } });
}

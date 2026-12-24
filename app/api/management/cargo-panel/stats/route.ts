import type { NextRequest } from "next/server";
import { getKargoStats } from "@/app/actions/aras-integration";
import { isUuid } from "@/lib/auth/rules";

/**
 * İstatistik ayrı bir GET isteğidir: sunucu işlemleri tarayıcıda sıraya girdiği için
 * uzun süren sayım, barkod sorgusunu bekletiyordu. Yetki getKargoStats içinde doğrulanır.
 */
export async function GET(request: NextRequest) {
  const fileId = request.nextUrl.searchParams.get("fileId");
  const stats = await getKargoStats(isUuid(fileId) ? fileId : undefined);
  return Response.json(stats, { headers: { "Cache-Control": "private, no-store" } });
}

import { NextResponse } from "next/server";
import { safeMessage, syncBoard } from "@/lib/marketplaces/server";

export const maxDuration = 60;

/**
 * Sunucu işlemi yerine uç nokta: işlemler tarayıcıda sırayla çalıştığı için
 * uzun süren bir eşitleme etiket basmayı bekletirdi.
 */
export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  // Başka bir siteden tetiklenemez.
  if (request.headers.get("sec-fetch-site") !== "same-origin") {
    return NextResponse.json({ error: "İstek reddedildi." }, { status: 403, headers });
  }
  try {
    return NextResponse.json(await syncBoard(), { headers });
  } catch (error) {
    return NextResponse.json({ error: safeMessage(error) }, { status: 403, headers });
  }
}

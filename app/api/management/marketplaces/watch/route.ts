import { NextResponse } from "next/server";
import { safeMessage, watchOrders } from "@/lib/marketplaces/server";

export const maxDuration = 60;

/** Sitenin her sayfasından dakikada bir sorulur; tabloyu değil yalnızca bekleyen siparişleri döndürür. */
export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  // Başka bir siteden tetiklenemez.
  if (request.headers.get("sec-fetch-site") !== "same-origin") {
    return NextResponse.json({ error: "İstek reddedildi." }, { status: 403, headers });
  }
  try {
    return NextResponse.json(await watchOrders(), { headers });
  } catch (error) {
    return NextResponse.json({ error: safeMessage(error) }, { status: 403, headers });
  }
}

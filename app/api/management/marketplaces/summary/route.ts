import { NextResponse } from "next/server";
import { safeMessage, readHomeSummary } from "@/lib/marketplaces/server";

/** Anasayfadaki izleme paneli için sayılar; müşteri veya sipariş bilgisi içermez. */
export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  // Başka bir siteden tetiklenemez.
  if (request.headers.get("sec-fetch-site") !== "same-origin") {
    return NextResponse.json({ error: "İstek reddedildi." }, { status: 403, headers });
  }
  try {
    return NextResponse.json(await readHomeSummary(), { headers });
  } catch (error) {
    return NextResponse.json({ error: safeMessage(error) }, { status: 403, headers });
  }
}

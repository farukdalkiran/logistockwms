import { NextResponse } from "next/server";
import { readReturns, safeMessage } from "@/lib/marketplaces/server";

export const maxDuration = 60;

/** İadeleri pazaryerlerinden canlı okur; hiçbir iadeyi değiştirmez. */
export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  // Başka bir siteden tetiklenemez.
  if (request.headers.get("sec-fetch-site") !== "same-origin") {
    return NextResponse.json({ error: "İstek reddedildi." }, { status: 403, headers });
  }
  try {
    return NextResponse.json(await readReturns(), { headers });
  } catch (error) {
    return NextResponse.json({ error: safeMessage(error) }, { status: 403, headers });
  }
}

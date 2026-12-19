import { findHomeWedding } from "@/lib/server/home-wedding";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, safeWedding } from "@/lib/server/http";
import { allowRequest } from "@/lib/server/rate-limit";

export async function GET(request: Request) {
  void request.url;
  try {
    if (!await allowRequest("site-read", 600, 60_000)) return jsonError("Too many requests. Try again in a minute.", 429);
    await connectToDatabase();
    const wedding = await findHomeWedding();
    return NextResponse.json({ success: true, data: { wedding: safeWedding(wedding) } }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Reading public wedding information failed:", error);
    return jsonError("Unable to retrieve wedding information.", 500);
  }
}

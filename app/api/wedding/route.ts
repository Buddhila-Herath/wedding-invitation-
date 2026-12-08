import { findHomeWedding } from "@/lib/server/home-wedding";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, safeWedding } from "@/lib/server/http";

export async function GET(request: Request) {
  void request.url;
  try {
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

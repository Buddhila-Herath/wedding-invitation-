import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, safeWedding } from "@/lib/server/http";
import Wedding from "@/models/Wedding";
import { PUBLIC_WEDDING } from "@/lib/server/home-wedding";
import { allowRequest } from "@/lib/server/rate-limit";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const { slug } = await params;
    // Public and cheap to ask for, so a generous limit that still stops a flood.
    if (!await allowRequest("site-read", 600, 60_000)) return jsonError("Too many requests. Try again in a minute.", 429);
    await connectToDatabase();
    const wedding = slug === "main"
      ? await Wedding.findOne({ _id: "primary", ...PUBLIC_WEDDING }).lean()
      : await Wedding.findOne({ slug, ...PUBLIC_WEDDING }).lean();
    if (!wedding) return jsonError("Wedding page not found.", 404);
    return NextResponse.json({ success: true, data: { wedding: safeWedding(wedding) } }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Reading public wedding page failed:", error);
    return jsonError("Unable to retrieve wedding information.", 500);
  }
}

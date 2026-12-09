import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, safeWedding } from "@/lib/server/http";
import Wedding from "@/models/Wedding";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const { slug } = await params;
    await connectToDatabase();
    const wedding = slug === "main"
      ? await Wedding.findById("primary").lean()
      : await Wedding.findOne({ slug }).lean();
    if (!wedding) return jsonError("Wedding page not found.", 404);
    return NextResponse.json({ success: true, data: { wedding: safeWedding(wedding) } }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Reading public wedding page failed:", error);
    return jsonError("Unable to retrieve wedding information.", 500);
  }
}

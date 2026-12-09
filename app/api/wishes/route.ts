import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, safeWedding } from "@/lib/server/http";
import { allowRequest } from "@/lib/server/rate-limit";
import Wedding from "@/models/Wedding";
import Wish from "@/models/Wish";

/** Public: names and messages only, and only while the couple has wishes switched on. */
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("wedding") ?? "";
  try {
    if (!await allowRequest("wishes-read", 120, 60_000)) return jsonError("Too many requests. Try again in a minute.", 429);
    await connectToDatabase();
    const wedding = safeWedding(await Wedding.findById(id).lean());
    const wishes = wedding?.content.wishes.enabled
      ? await Wish.find({ weddingId: id }).sort({ updatedAt: -1 }).limit(30).select("name message").lean()
      : [];
    return NextResponse.json(
      { success: true, data: { wishes: wishes.map((wish) => ({ id: String(wish._id), name: wish.name, message: wish.message })) } },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Listing wishes failed:", error);
    return jsonError("Unable to load wishes.", 500);
  }
}

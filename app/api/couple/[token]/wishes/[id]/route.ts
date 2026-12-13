import { isValidObjectId } from "mongoose";
import { NextResponse } from "next/server";
import { findCoupleWedding } from "@/lib/server/couple";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, verifySameOrigin } from "@/lib/server/http";
import Wish from "@/models/Wish";

/** A couple removes a wish left on their own site. */
export async function DELETE(request: Request, { params }: { params: Promise<{ token: string; id: string }> }) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const { token, id } = await params;
    const wedding = await findCoupleWedding(token);
    if (!wedding?.viaAccount) return jsonError("Sign in to your couple account to remove wishes.", 403);
    await connectToDatabase();
    if (!isValidObjectId(id) || !await Wish.findOneAndDelete({ _id: id, weddingId: wedding._id })) return jsonError("Wish not found.", 404);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Deleting a wish failed:", error);
    return jsonError("Unable to delete the wish.", 500);
  }
}

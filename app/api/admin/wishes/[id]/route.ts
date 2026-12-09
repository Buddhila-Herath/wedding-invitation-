import { isValidObjectId } from "mongoose";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import Wish from "@/models/Wish";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const { id } = await params;
    await connectToDatabase();
    if (!isValidObjectId(id) || !await Wish.findByIdAndDelete(id)) return jsonError("Wish not found.", 404);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Deleting a wish failed:", error);
    return jsonError("Unable to delete the wish.", 500);
  }
}

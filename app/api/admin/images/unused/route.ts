import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { findUnusedPhotoIds } from "@/lib/server/unused-photos";
import { jsonError, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import Image from "@/models/Image";

export async function GET(request: Request) {
  void request.url;
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    await connectToDatabase();
    return NextResponse.json({ success: true, data: { count: (await findUnusedPhotoIds()).length } });
  } catch (error) {
    console.error("Counting unused photos failed:", error);
    return jsonError("Unable to check photos.", 500);
  }
}

export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    await connectToDatabase();
    const ids = await findUnusedPhotoIds();
    const { deletedCount } = await Image.deleteMany({ _id: { $in: ids } });
    return NextResponse.json({ success: true, data: { deleted: deletedCount } });
  } catch (error) {
    console.error("Deleting unused photos failed:", error);
    return jsonError("Unable to delete photos.", 500);
  }
}

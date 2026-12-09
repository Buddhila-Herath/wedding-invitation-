import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import Wedding from "@/models/Wedding";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const { id } = await params;
    await connectToDatabase();
    if (!await Wedding.exists({ _id: id })) return jsonError("Wedding site not found.", 404);
    await Wedding.updateMany({ _id: { $ne: id } }, { showOnHome: false }, { timestamps: false });
    await Wedding.updateOne({ _id: id }, { showOnHome: true }, { timestamps: false });
    revalidateTag("wedding-metadata", { expire: 0 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Choosing the home page wedding failed:", error);
    return jsonError("Unable to set the home page.", 500);
  }
}

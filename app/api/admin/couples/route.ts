import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, requireAdmin } from "@/lib/server/http";
import CoupleAccount from "@/models/CoupleAccount";
import Wedding from "@/models/Wedding";

export async function GET(request: Request) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const page = Math.max(1, Math.trunc(Number(new URL(request.url).searchParams.get("page"))) || 1);
    await connectToDatabase();
    const [couples, total] = await Promise.all([
      CoupleAccount.find().sort({ createdAt: -1 }).skip((page - 1) * 20).limit(20)
        .select("groomName brideName email phone status weddingId createdAt").lean<{ _id: string; groomName: string; brideName: string; email: string; phone?: string; status: string; weddingId?: string; createdAt: Date }[]>(),
      CoupleAccount.countDocuments(),
    ]);
    const weddings = await Wedding.find({ _id: { $in: couples.map((c) => c.weddingId).filter(Boolean) } })
      .select("accessStatus templateId slug").lean<{ _id: string; accessStatus?: string; templateId?: string; slug?: string }[]>();
    const byId = new Map(weddings.map((w) => [w._id, w]));
    return NextResponse.json({ success: true, data: {
      couples: couples.map((c) => {
        const wedding = c.weddingId ? byId.get(c.weddingId) : undefined;
        return { id: c._id, groomName: c.groomName, brideName: c.brideName, email: c.email, phone: c.phone ?? "", status: c.status, createdAt: c.createdAt,
          wedding: wedding ? { id: wedding._id, slug: wedding.slug, templateId: wedding.templateId, accessStatus: wedding.accessStatus ?? "active" } : null };
      }),
      page, pageCount: Math.max(1, Math.ceil(total / 20)),
    } });
  } catch (error) {
    console.error("Listing couples failed:", error);
    return jsonError("Unable to load couples.", 500);
  }
}

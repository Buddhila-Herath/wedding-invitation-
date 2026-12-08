import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, readJson, requireAdmin, safeWedding, verifySameOrigin } from "@/lib/server/http";
import { weddingInputSchema } from "@/lib/validations/wedding";
import { findWeddingTemplate } from "@/lib/wedding/templates";
import Wedding from "@/models/Wedding";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const { id } = await params;
    await connectToDatabase();
    const wedding = await Wedding.findById(id).lean();
    if (!wedding) return jsonError("Wedding site not found.", 404);
    return NextResponse.json({ success: true, data: { wedding: safeWedding(wedding) } });
  } catch (error) {
    console.error("Reading wedding site failed:", error);
    return jsonError("Unable to retrieve wedding site.", 500);
  }
}

export async function PUT(request: Request, { params }: RouteContext) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const { id } = await params;
    const body = await readJson(request);
    if (body.error) return body.error;
    if (typeof body.data !== "object" || body.data === null || Array.isArray(body.data)) {
      return jsonError("Wedding information must be an object.", 400);
    }

    const { templateId, id: _bodyId, slug: _slug, ...input } = body.data as Record<string, unknown>;
    void _bodyId;
    void _slug;
    const parsed = weddingInputSchema.safeParse(input);
    if (!parsed.success) return jsonError("Wedding information is invalid.", 400);
    if (typeof templateId !== "string") return jsonError("Select a valid template.", 400);
    const template = await findWeddingTemplate(templateId);
    if (!template) return jsonError("The selected template does not exist.", 400);

    await connectToDatabase();
    const wedding = await Wedding.findByIdAndUpdate(
      id,
      { ...parsed.data, templateId },
      { returnDocument: "after", runValidators: true },
    ).lean();
    if (!wedding) return jsonError("Wedding site not found.", 404);
    revalidateTag("wedding-metadata", { expire: 0 });
    if (wedding.slug) revalidateTag(`wedding-site-${wedding.slug}`, { expire: 0 });
    return NextResponse.json({ success: true, data: { wedding: safeWedding(wedding) } });
  } catch (error) {
    console.error("Saving wedding site failed:", error);
    return jsonError("Unable to save wedding site.", 500);
  }
}

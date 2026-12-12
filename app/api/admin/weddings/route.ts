import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, requireAdmin, readJson, safeWedding, verifySameOrigin } from "@/lib/server/http";
import { weddingDraftSchema } from "@/lib/validations/wedding";
import { findWeddingTemplate } from "@/lib/wedding/templates";
import { DEFAULT_WEDDING_CONTENT } from "@/lib/wedding/default-content";
import Wedding from "@/models/Wedding";
import { findHomeWedding } from "@/lib/server/home-wedding";
import { invalidMessage } from "@/lib/validations/plain-text";

const PAGE_SIZE = 12;

export async function GET(request: Request) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const page = Math.max(1, Math.trunc(Number(new URL(request.url).searchParams.get("page"))) || 1);
    await connectToDatabase();
    const [weddings, total] = await Promise.all([
      Wedding.find()
        .select("slug templateId groomName brideName showOnHome accessStatus coupleId")
        .sort({ updatedAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      Wedding.countDocuments(),
    ]);
    const homeId = String((await findHomeWedding())?._id ?? "");
    return NextResponse.json({
      success: true,
      data: {
        weddings: weddings.map(({ _id, slug, templateId, groomName, brideName, accessStatus, coupleId }) => ({
          accessStatus: accessStatus ?? "active",
          ownedByCouple: Boolean(coupleId),
          showOnHome: String(_id) === homeId,
          id: String(_id),
          slug: slug ?? (String(_id) === "primary" ? "main" : undefined),
          templateId: templateId ?? "classic-gold",
          groomName,
          brideName,
        })),
        page,
        pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      },
    });
  } catch (error) {
    console.error("Listing wedding sites failed:", error);
    return jsonError("Unable to retrieve wedding sites.", 500);
  }
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = weddingDraftSchema.safeParse(body.data);
    if (!parsed.success) return jsonError(invalidMessage(parsed.error, "Wedding setup information is invalid."), 400);

    const template = await findWeddingTemplate(parsed.data.templateId);
    if (!template) return jsonError("The selected template does not exist.", 400);
    await connectToDatabase();

    const baseSlug = `${slugify(parsed.data.groomName)}-${slugify(parsed.data.brideName)}`.replace(/^-|-$/g, "") || "wedding";
    const slug = `${baseSlug}-${randomUUID().slice(0, 8)}`;
    const content = structuredClone(DEFAULT_WEDDING_CONTENT);
    content.design = { template: template.theme, sections: template.sections, style: template.style ?? {} };
    const wedding = await Wedding.create({
      _id: randomUUID(),
      slug,
      templateId: template.id,
      groomName: parsed.data.groomName,
      brideName: parsed.data.brideName,
      content,
    });
    return NextResponse.json({ success: true, data: { wedding: safeWedding(wedding.toObject()) } }, { status: 201 });
  } catch (error) {
    console.error("Creating wedding site failed:", error);
    return jsonError("Unable to create wedding site.", 500);
  }
}

function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

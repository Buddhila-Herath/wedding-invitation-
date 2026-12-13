import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, requireAdmin, readJson, safeWedding, verifySameOrigin } from "@/lib/server/http";
import { siteDetailsProblem, weddingDraftSchema } from "@/lib/validations/wedding";
import { findWeddingTemplate } from "@/lib/wedding/templates";
import { defaultContentFor } from "@/lib/wedding/default-content";
import { eventTypeOf } from "@/lib/wedding/events";
import { createSiteSlug, isDuplicateKey } from "@/lib/wedding/slug";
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
        .select("slug templateId eventType groomName brideName eventTitle hostName showOnHome accessStatus coupleId")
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
        weddings: weddings.map(({ _id, slug, templateId, eventType, groomName, brideName, eventTitle, hostName, accessStatus, coupleId }) => ({
          accessStatus: accessStatus ?? "active",
          ownedByCouple: Boolean(coupleId),
          showOnHome: String(_id) === homeId,
          id: String(_id),
          slug: slug ?? (String(_id) === "primary" ? "main" : undefined),
          templateId: templateId ?? "classic-gold",
          eventType: eventTypeOf({ eventType }),
          groomName: groomName ?? "",
          brideName: brideName ?? "",
          eventTitle: eventTitle ?? "",
          hostName: hostName ?? "",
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
    // The kind of event always comes from the template, never from the request.
    const eventType = eventTypeOf(template);
    const problem = siteDetailsProblem(parsed.data, eventType);
    if (problem) return jsonError(problem, 400);
    await connectToDatabase();

    const content = defaultContentFor(template, template.inviteMessage ?? "");
    content.design = { template: template.theme, sections: template.sections, style: template.style ?? {} };
    const { groomName, brideName, eventTitle, hostName } = parsed.data;
    const record = { _id: randomUUID(), templateId: template.id, eventType, groomName, brideName, eventTitle, hostName, content };
    let wedding;
    try {
      wedding = await Wedding.create({ ...record, slug: createSiteSlug(record) });
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
      wedding = await Wedding.create({ ...record, slug: createSiteSlug(record) });
    }
    return NextResponse.json({ success: true, data: { wedding: safeWedding(wedding.toObject()) } }, { status: 201 });
  } catch (error) {
    console.error("Creating wedding site failed:", error);
    return jsonError("Unable to create the invitation site.", 500);
  }
}

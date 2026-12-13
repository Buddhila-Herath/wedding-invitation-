import { fillPinFromLink } from "@/lib/server/maps-link";
import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { findCoupleWedding } from "@/lib/server/couple";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, readJson, safeWedding, verifySameOrigin } from "@/lib/server/http";
import { siteDetailsProblem, weddingInputSchema, withoutEventType } from "@/lib/validations/wedding";
import { eventTypeOf } from "@/lib/wedding/events";
import { invalidMessage } from "@/lib/validations/plain-text";
import Wedding from "@/models/Wedding";

type RouteContext = { params: Promise<{ token: string }> };
/** Editing the whole site is for signed-in couple accounts only; old private guest-list links cannot. */
const denied = () => jsonError("Sign in to your account to edit your website.", 403);

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const found = await findCoupleWedding((await params).token);
    if (!found?.viaAccount) return denied();
    await connectToDatabase();
    const wedding = await Wedding.findById(found._id).lean();
    return NextResponse.json({ success: true, data: { wedding: safeWedding(wedding) } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Reading the couple's wedding failed:", error);
    return jsonError("Unable to load your wedding.", 500);
  }
}

/**
 * Saves the couple's details, wording, photos and style. The template and its section layout
 * stay as the admin built them (and as the couple paid for); only colours, fonts and effects may change.
 */
export async function PUT(request: Request, { params }: RouteContext) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const found = await findCoupleWedding((await params).token);
    if (!found?.viaAccount) return denied();
    const body = await readJson(request);
    if (body.error) return body.error;
    if (typeof body.data !== "object" || body.data === null || Array.isArray(body.data)) return jsonError("Wedding information must be an object.", 400);
    const { templateId: _templateId, id: _id, slug: _slug, ...input } = body.data as Record<string, unknown>;
    void _templateId; void _id; void _slug;
    const echo = withoutEventType(input, eventTypeOf(found.eventType));
    if ("error" in echo) return jsonError(echo.error, 400);
    const parsed = weddingInputSchema.safeParse(echo.input);
    if (!parsed.success) return jsonError(invalidMessage(parsed.error, "Wedding information is invalid."), 400);

    // The kind of event was fixed by the purchase; the organizer cannot change it.
    const problem = siteDetailsProblem(parsed.data, found.eventType);
    if (problem) return jsonError(problem, 400);
    await connectToDatabase();
    const current = await Wedding.findById(found._id).select("content.design").lean<{ content?: { design?: { template?: string; sections?: string[] } } }>();
    const design = { ...parsed.data.content.design, template: current?.content?.design?.template ?? parsed.data.content.design.template, sections: current?.content?.design?.sections ?? parsed.data.content.design.sections };
    const wedding = await Wedding.findOneAndUpdate(
      { _id: found._id, accessStatus: "active" },
      { ...await fillPinFromLink(parsed.data), content: { ...parsed.data.content, design } },
      { returnDocument: "after", runValidators: true },
    ).lean();
    if (!wedding) return denied();
    revalidateTag("wedding-metadata", { expire: 0 });
    if (found.slug) revalidateTag(`wedding-site-${found.slug}`, { expire: 0 });
    return NextResponse.json({ success: true, data: { wedding: safeWedding(wedding) } });
  } catch (error) {
    console.error("Saving the couple's wedding failed:", error);
    return jsonError("Unable to save your wedding.", 500);
  }
}

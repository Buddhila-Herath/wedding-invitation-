import { fillPinFromLink } from "@/lib/server/maps-link";
import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { revalidateTag } from "next/cache";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, readJson, requireAdmin, safeWedding, verifySameOrigin } from "@/lib/server/http";
import { siteDetailsProblem, weddingInputSchema, withoutEventType } from "@/lib/validations/wedding";
import { eventHeadline, eventTypeOf } from "@/lib/wedding/events";
import { findWeddingTemplate } from "@/lib/wedding/templates";
import Wedding from "@/models/Wedding";
import Guest from "@/models/Guest";
import Wish from "@/models/Wish";
import { guestWeddingFilter } from "@/lib/guests/scope";
import { invalidMessage } from "@/lib/validations/plain-text";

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
    if (typeof templateId !== "string") return jsonError("Select a valid template.", 400);
    const template = await findWeddingTemplate(templateId);
    if (!template) return jsonError("The selected template does not exist.", 400);
    // The kind of event follows the template, on the server only.
    const eventType = eventTypeOf(template);
    await connectToDatabase();
    const stored = await Wedding.findById(id).select("eventType").lean<{ eventType?: string }>();
    const echo = withoutEventType(input, eventType, eventTypeOf(stored));
    if ("error" in echo) return jsonError(echo.error, 400);
    const parsed = weddingInputSchema.safeParse(echo.input);
    if (!parsed.success) return jsonError(invalidMessage(parsed.error, "Wedding information is invalid."), 400);
    const problem = siteDetailsProblem(parsed.data, eventType);
    if (problem) return jsonError(problem, 400);

    const wedding = await Wedding.findByIdAndUpdate(
      id,
      { ...await fillPinFromLink(parsed.data), templateId, eventType },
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

/** Removes one couple with their guests, private links and wishes. Their unused photos are cleared by the photo cleanup. */
export async function DELETE(request: Request, { params }: RouteContext) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const { id } = await params;
    const body = await readJson(request);
    if (body.error) return body.error;
    await connectToDatabase();
    const wedding = await Wedding.findById(id).lean();
    if (!wedding) return jsonError("Wedding site not found.", 404);
    // The typed names (or event title) guard against deleting the wrong site.
    const typed = (body.data as { confirm?: unknown } | null)?.confirm;
    if (typeof typed !== "string" || typed.trim().toLowerCase() !== eventHeadline(wedding).toLowerCase()) {
      return jsonError("The names do not match. Nothing was deleted.", 400);
    }

    // Guests first: if anything fails the site is still listed and can be deleted again.
    await Guest.deleteMany(guestWeddingFilter(id));
    await Wish.deleteMany({ weddingId: id });
    await Wedding.deleteOne({ _id: id });
    await audit({ action: "wedding_delete", outcome: "success", actor: `admin:${auth.admin._id}`, weddingId: id, detail: "guests and wishes removed" });
    revalidateTag("wedding-metadata", { expire: 0 });
    if (wedding.slug) revalidateTag(`wedding-site-${wedding.slug}`, { expire: 0 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Deleting wedding site failed:", error);
    return jsonError("Unable to delete the wedding site.", 500);
  }
}

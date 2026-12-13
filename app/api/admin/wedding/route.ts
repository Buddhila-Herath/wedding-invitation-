import { fillPinFromLink } from "@/lib/server/maps-link";
import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, readJson, requireAdmin, safeWedding, verifySameOrigin } from "@/lib/server/http";
import { siteDetailsProblem, weddingInputSchema, withoutEventType } from "@/lib/validations/wedding";
import { eventTypeOf } from "@/lib/wedding/events";
import { findWeddingTemplate } from "@/lib/wedding/templates";
import Wedding from "@/models/Wedding";
import { invalidMessage } from "@/lib/validations/plain-text";

export async function GET(request: Request) {
  void request.url;
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    await connectToDatabase();
    const wedding = await Wedding.findById("primary").lean();
    return NextResponse.json({ success: true, data: { wedding: safeWedding(wedding) } });
  } catch (error) {
    console.error("Reading admin wedding data failed:", error);
    return jsonError("Unable to retrieve wedding information.", 500);
  }
}

export async function POST(request: Request) {
  return saveWedding(request, false);
}

export async function PUT(request: Request) {
  return saveWedding(request, true);
}

async function saveWedding(request: Request, update: boolean) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const body = await readJson(request);
    if (body.error) return body.error;
    if (typeof body.data !== "object" || body.data === null || Array.isArray(body.data)) return jsonError("Wedding information must be an object.", 400);

    await connectToDatabase();
    // The original site keeps whatever template it has; its kind of event follows that template.
    const current = await Wedding.findById("primary").select("templateId").lean<{ templateId?: string }>();
    const eventType = eventTypeOf(await findWeddingTemplate(current?.templateId ?? "classic-gold"));
    const echo = withoutEventType(body.data as Record<string, unknown>, eventType);
    if ("error" in echo) return jsonError(echo.error, 400);
    const parsed = weddingInputSchema.safeParse(echo.input);
    if (!parsed.success) return jsonError(invalidMessage(parsed.error, "Wedding information is invalid."), 400);
    const problem = siteDetailsProblem(parsed.data, eventType);
    if (problem) return jsonError(problem, 400);
    // A Google Maps link alone is enough: its location becomes the map pin.
    const data = { ...await fillPinFromLink(parsed.data), eventType };
    if (update) {
      const wedding = await Wedding.findByIdAndUpdate(
        "primary",
        data,
        { returnDocument: "after", runValidators: true, upsert: true, setDefaultsOnInsert: true },
      ).lean();
      revalidateTag("wedding-metadata", { expire: 0 });
      return NextResponse.json({ success: true, data: { wedding: safeWedding(wedding) } });
    }

    const wedding = await Wedding.create({ _id: "primary", ...data });
    revalidateTag("wedding-metadata", { expire: 0 });
    return NextResponse.json({ success: true, data: { wedding: safeWedding(wedding.toObject()) } }, { status: 201 });
  } catch (error) {
    if (!update && typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      return jsonError("Wedding information already exists. Use PUT to update it.", 409);
    }
    console.error("Saving wedding information failed:", error);
    return jsonError("Unable to save wedding information.", 500);
  }
}

import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, readJson, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { weddingTemplateSchema } from "@/lib/validations/template";
import WeddingTemplate from "@/models/WeddingTemplate";
import { listWeddingTemplates } from "@/lib/wedding/templates";
import { invalidMessage } from "@/lib/validations/plain-text";

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    return NextResponse.json({ success: true, data: { templates: await listWeddingTemplates() } });
  } catch (error) {
    console.error("Listing wedding templates failed:", error);
    return jsonError("Unable to retrieve templates.", 500);
  }
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = weddingTemplateSchema.safeParse(body.data);
    if (!parsed.success) return jsonError(invalidMessage(parsed.error, "Template information is invalid."), 400);

    await connectToDatabase();
    const template = await WeddingTemplate.create({
      _id: parsed.data.id,
      name: parsed.data.name,
      description: parsed.data.description,
      theme: parsed.data.theme,
      sections: parsed.data.sections,
      style: parsed.data.style ?? {},
      category: parsed.data.category ?? "",
      price: parsed.data.price ?? 0,
    });
    return NextResponse.json({ success: true, data: { template: {
      id: template.id,
      name: template.name,
      description: template.description,
      theme: template.theme,
      sections: template.sections,
      style: template.style ?? {},
      category: template.category,
      price: template.price ?? 0,
    } } }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      return jsonError("A template with that ID already exists.", 409);
    }
    console.error("Creating wedding template failed:", error);
    return jsonError("Unable to create template.", 500);
  }
}

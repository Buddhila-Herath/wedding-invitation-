import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, readJson, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { weddingTemplateSchema } from "@/lib/validations/template";
import WeddingTemplate from "@/models/WeddingTemplate";
import Wedding from "@/models/Wedding";
import { DEFAULT_WEDDING_TEMPLATES } from "@/lib/wedding/default-templates";
import { invalidMessage } from "@/lib/validations/plain-text";

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: RouteContext) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const { id } = await params;
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = weddingTemplateSchema.safeParse({ ...body.data, id });
    if (!parsed.success) return jsonError(invalidMessage(parsed.error, "Template information is invalid."), 400);

    await connectToDatabase();
    const template = await WeddingTemplate.findByIdAndUpdate(
      id,
      { name: parsed.data.name, description: parsed.data.description, theme: parsed.data.theme, sections: parsed.data.sections, style: parsed.data.style ?? {}, category: parsed.data.category ?? "", price: parsed.data.price ?? 0 },
      { returnDocument: "after", runValidators: true, upsert: true, setDefaultsOnInsert: true },
    ).lean();
    if (!template) throw new Error("Template upsert returned no document.");
    return NextResponse.json({ success: true, data: { template: {
      id: template._id,
      name: template.name,
      description: template.description,
      theme: template.theme,
      sections: template.sections,
      style: template.style ?? {},
      category: template.category,
      price: template.price ?? 0,
    } } });
  } catch (error) {
    console.error("Updating wedding template failed:", error);
    return jsonError("Unable to update template.", 500);
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const { id } = await params;
    await connectToDatabase();
    if (DEFAULT_WEDDING_TEMPLATES.some((template) => template.id === id)) {
      return jsonError("Built-in templates cannot be deleted. Edit or rename them instead.", 409);
    }
    if (await Wedding.exists({ templateId: id })) {
      return jsonError("This template is assigned to a wedding site and cannot be deleted.", 409);
    }
    if (await WeddingTemplate.findByIdAndDelete(id)) {
      return NextResponse.json({ success: true });
    }
    return jsonError("Template not found.", 404);
  } catch (error) {
    console.error("Deleting wedding template failed:", error);
    return jsonError("Unable to delete template.", 500);
  }
}

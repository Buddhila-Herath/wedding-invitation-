import { DEFAULT_WEDDING_TEMPLATES } from "@/lib/wedding/default-templates";
import { connectToDatabase } from "@/lib/server/mongodb";
import type { WeddingTemplateDefinition } from "@/lib/types";
import WeddingTemplate from "@/models/WeddingTemplate";

export async function listWeddingTemplates(): Promise<WeddingTemplateDefinition[]> {
  await connectToDatabase();
  const saved = await WeddingTemplate.find().lean();
  const templates = new Map(DEFAULT_WEDDING_TEMPLATES.map((template) => [template.id, template]));

  for (const template of saved) {
    templates.set(template._id, {
      id: template._id,
      name: template.name,
      description: template.description,
      theme: template.theme,
      sections: template.sections,
      style: template.style ?? {},
      category: template.category || templates.get(template._id)?.category || "",
      price: typeof template.price === "number" ? template.price : 0,
    });
  }

  return [...templates.values()];
}

export async function findWeddingTemplate(id: string): Promise<WeddingTemplateDefinition | null> {
  const templates = await listWeddingTemplates();
  return templates.find((template) => template.id === id) ?? null;
}

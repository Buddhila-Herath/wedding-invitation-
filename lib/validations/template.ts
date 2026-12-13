import { z } from "zod";
import { EVENT_CATEGORIES, EVENT_TYPES } from "../wedding/events.ts";
import { weddingStyleSchema } from "../wedding/style.ts";
import { plainText } from "./plain-text.ts";

function isPreviewImage(value: string) {
  if (!value) return true;
  if (value.startsWith("/images/")) return !value.split("/").includes("..");
  if (/^\/api\/images\/[a-f0-9]{24}$/.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

export const weddingTemplateSchema = z.object({
  id: z.string().trim().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: plainText(100).refine((value) => value.length > 0, "Name is required"),
  description: plainText(500),
  theme: z.enum(["classic", "rose", "garden"]),
  sections: z.array(z.enum(["hero", "couple", "story", "countdown", "details", "invitation"]))
    .min(1)
    .max(6)
    .refine((sections) => new Set(sections).size === sections.length, "Template sections must be unique."),
  style: weddingStyleSchema.optional(),
  category: z.enum(EVENT_CATEGORIES).optional(),
  eventType: z.enum(EVENT_TYPES).optional(),
  eventLabel: plainText(60).optional(),
  styleTag: plainText(40).optional(),
  isPublic: z.boolean().optional(),
  previewImageUrl: z.string().trim().max(2048).refine(isPreviewImage, "Use an uploaded image or an HTTPS image URL.").optional(),
  inviteMessage: plainText(500).optional(),
  price: z.number().min(0).max(10_000_000).optional(),
  // Read-only figure the admin list adds; accepted so an edited template can be sent back as it was loaded.
  activeSites: z.number().int().min(0).optional(),
}).strict();

export type WeddingTemplateInput = z.infer<typeof weddingTemplateSchema>;

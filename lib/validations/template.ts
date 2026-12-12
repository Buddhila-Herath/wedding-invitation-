import { z } from "zod";
import { weddingStyleSchema } from "../wedding/style.ts";
import { plainText } from "./plain-text.ts";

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
  category: plainText(40).optional(),
  price: z.number().min(0).max(10_000_000).optional(),
}).strict();

export type WeddingTemplateInput = z.infer<typeof weddingTemplateSchema>;

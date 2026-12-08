import { z } from "zod";
import { weddingStyleSchema } from "../wedding/style.ts";

export const weddingTemplateSchema = z.object({
  id: z.string().trim().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500),
  theme: z.enum(["classic", "rose", "garden"]),
  sections: z.array(z.enum(["hero", "couple", "story", "countdown", "details", "invitation"]))
    .min(1)
    .max(6)
    .refine((sections) => new Set(sections).size === sections.length, "Template sections must be unique."),
  style: weddingStyleSchema.optional(),
  category: z.string().trim().max(40).optional(),
}).strict();

export type WeddingTemplateInput = z.infer<typeof weddingTemplateSchema>;

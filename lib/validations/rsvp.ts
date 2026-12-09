import { z } from "zod";
import { plainText } from "./plain-text.ts";

export const rsvpSchema = z.object({
  attending: z.boolean(),
  count: z.number().int().min(1).max(20).default(1),
  message: plainText(500).default(""),
}).strict();

import { z } from "zod";

export const rsvpSchema = z.object({
  attending: z.boolean(),
  count: z.number().int().min(1).max(20).default(1),
  message: z.string().trim().max(500).default(""),
}).strict();

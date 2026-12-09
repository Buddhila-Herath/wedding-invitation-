import { z } from "zod";

export const loginSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(1).max(200),
  // A 6-digit app code, or one of the saved recovery codes.
  code: z.string().trim().max(32).optional(),
}).strict();

export const newPasswordSchema = z.string().min(12, "Use at least 12 characters.").max(200)
  .refine((value) => /[a-z]/i.test(value) && /\d/.test(value), "Use letters and at least one number.");

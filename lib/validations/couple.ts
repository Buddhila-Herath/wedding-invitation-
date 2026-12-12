import { z } from "zod";
import { plainText } from "./plain-text.ts";

/** Same policy as the admin password: 12+ characters, letters and a number. */
export const couplePasswordSchema = z.string().min(12, "Use at least 12 characters.").max(200)
  .refine((value) => /[a-z]/i.test(value) && /\d/.test(value), "Use letters and at least one number.");

const name = plainText(100).refine((value) => value.length > 0, "Name is required.");

export const coupleRegisterSchema = z.object({
  groomName: name,
  brideName: name,
  email: z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address.")),
  password: couplePasswordSchema,
  confirmPassword: z.string().max(200),
  phone: z.string().trim().max(40).regex(/^[+\d][\d\s()-]*$|^$/, "Enter a valid phone number.").optional().default(""),
}).strict().refine((value) => value.password === value.confirmPassword, { message: "The passwords do not match.", path: ["confirmPassword"] });

export const coupleLoginSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(1).max(200),
}).strict();

export const startWeddingSchema = z.object({
  templateId: z.string().trim().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
}).strict();

export const paymentDecisionSchema = z.object({
  note: plainText(500).optional().default(""),
}).strict();

export const paymentRejectSchema = z.object({
  note: plainText(500).refine((value) => value.length >= 3, "Say why the payment was rejected."),
}).strict();

export const paymentSettingsSchema = z.object({
  accountName: plainText(120),
  bankName: plainText(120),
  accountNumber: z.string().trim().max(40).regex(/^[A-Za-z0-9 -]*$/, "Use letters, numbers, spaces or dashes."),
  branch: plainText(120),
  instructions: plainText(1000),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use a 3-letter currency code such as LKR."),
}).strict();

export const coupleStatusSchema = z.object({ status: z.enum(["active", "blocked"]) }).strict();

/** What may happen to a payment request next. Only a pending request can be decided. */
export function canDecide(status: string) {
  return status === "pending";
}

/** A couple may send a receipt when they have none waiting and are not already approved for this wedding. */
export function canSubmitPayment(latest: { status: string } | null | undefined) {
  return !latest || latest.status === "rejected";
}

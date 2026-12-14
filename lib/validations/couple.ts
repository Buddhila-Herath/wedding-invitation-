import { z } from "zod";
import { plainText } from "./plain-text.ts";
import { customEventSchema } from "./request.ts";

/** Same policy as the admin password: 12+ characters, letters and a number. */
export const couplePasswordSchema = z.string().min(12, "Use at least 12 characters.").max(200)
  .refine((value) => /[a-z]/i.test(value) && /\d/.test(value), "Use letters and at least one number.");

const optionalName = plainText(100).optional().default("");
const phone = z.string().trim().max(40).regex(/^[+\d][\d\s()-]*$|^$/, "Enter a valid phone number.");

/**
 * A Wedding Couple signs up with both names; an Event Organizer with their own (or their
 * organization's) name. Names may be in any script: only markup is refused.
 */
export const coupleRegisterSchema = z.object({
  groomName: optionalName,
  brideName: optionalName,
  organizerName: optionalName,
  email: z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address.")),
  password: couplePasswordSchema,
  confirmPassword: z.string().max(200),
  phone: phone.optional().default(""),
  /** The emailed code, on the second step of signing up. */
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from your email.").optional(),
}).strict()
  .refine((value) => (value.groomName && value.brideName) || value.organizerName, { message: "Enter both names, or your name as the organizer.", path: ["organizerName"] })
  .refine((value) => !(value.groomName || value.brideName) || (value.groomName && value.brideName), { message: "Enter both the groom's and the bride's names.", path: ["brideName"] })
  .refine((value) => value.password === value.confirmPassword, { message: "The passwords do not match.", path: ["confirmPassword"] });

/** What a signed-in account may change about itself: its names and phone, nothing else. */
export const accountProfileSchema = z.object({
  groomName: plainText(100).optional(),
  brideName: plainText(100).optional(),
  organizerName: plainText(100).optional(),
  phone: phone.optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "Nothing to update.");

export const coupleLoginSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(1).max(200),
}).strict();

const loginEmail = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address."));

/** "Forgot password": first the email alone, then the emailed code with the new password. */
export const resetRequestSchema = z.object({ email: loginEmail }).strict();
export const resetPasswordSchema = z.object({
  email: loginEmail,
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from your email."),
  password: couplePasswordSchema,
  confirmPassword: z.string().max(200),
}).strict().refine((value) => value.password === value.confirmPassword, { message: "The passwords do not match.", path: ["confirmPassword"] });

export const startWeddingSchema = z.object({
  templateId: z.string().trim().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  /** "Build My Own Website": only for templates in the "other" category. */
  custom: customEventSchema.optional(),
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

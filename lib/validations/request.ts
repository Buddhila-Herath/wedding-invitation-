import { z } from "zod";
import { REQUEST_KINDS, REQUEST_STATUSES } from "../wedding/requests.ts";
import { plainText } from "./plain-text.ts";

const required = (max: number, message: string) => plainText(max).refine((value) => value.length >= 2, message);
const optional = (max: number) => plainText(max).optional().default("");
const link = z.string().trim().max(500).refine((value) => {
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}, "Reference links must start with https://");

/** The event itself: used by "Build My Own Website" and by both request forms. */
export const customEventSchema = z.object({
  eventName: required(150, "Enter the event name."),
  eventType: required(60, "Enter the kind of event."),
  description: required(2000, "Describe your event."),
}).strict();

export const customRequestSchema = customEventSchema.extend({
  kind: z.enum(REQUEST_KINDS),
  features: optional(1000),
  style: optional(500),
  colours: optional(200),
  links: z.array(link).max(5).optional().default([]),
  extra: optional(2000),
}).strict();

export const requestReplySchema = z.object({ text: required(1000, "Write your message.") }).strict();

export const requestUpdateSchema = z.object({
  status: z.enum(REQUEST_STATUSES).optional(),
  adminNote: plainText(1000).optional(),
  message: plainText(1000).optional(),
  quotedPrice: z.number().min(1).max(10_000_000).optional(),
}).strict();

export const requestAssignSchema = z.object({
  templateId: z.string().trim().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
}).strict();

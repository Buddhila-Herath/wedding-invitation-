import { siteTextFields } from "@/lib/wedding/legacy";
import { NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/server/auth";
import { DEFAULT_WEDDING_CONTENT } from "@/lib/wedding/default-content";
import { weddingPageContentSchema } from "@/lib/validations/wedding";
import { eventTypeOf } from "@/lib/wedding/events";
import { normalizeLanguage } from "@/lib/i18n/messages";
import { cleanStoredContent } from "@/lib/wedding/openings";

export function jsonError(message: string, status: number) {
  return NextResponse.json({ success: false, error: message }, { status });
}

/**
 * Reads a request body but stops as soon as it passes the limit, so a huge or endless
 * upload (with or without a Content-Length header) cannot fill the server's memory.
 * Returns null when the body is too large.
 */
export async function readBodyLimited(request: Request, maxBytes: number): Promise<Buffer | null> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) return null;
  if (!request.body) return Buffer.alloc(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

const MAX_JSON_BYTES = 2 * 1024 * 1024;

export async function readJson(request: Request) {
  const body = await readBodyLimited(request, MAX_JSON_BYTES);
  if (!body) return { data: null, error: jsonError("The request is too large.", 413) } as const;
  try {
    return { data: JSON.parse(body.toString("utf8")), error: null } as const;
  } catch {
    return { data: null, error: jsonError("Request body must be valid JSON.", 400) } as const;
  }
}

export async function requireAdmin() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) return { admin: null, error: jsonError("Authentication required.", 401) };
  return { admin, error: null };
}

export function verifySameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    // Compare with the Host the browser actually used; request.url can carry a different hostname.
    return new URL(origin).host === (request.headers.get("host") ?? new URL(request.url).host);
  } catch {
    return false;
  }
}

export function safeGuest(guest: Record<string, unknown>) {
  const { _id, weddingId, guestType, primaryGuestName, secondaryGuestName, familyName, email, phone, invitationStatus, rsvpStatus, rsvpCount, rsvpMessage, createdAt, updatedAt, emailSentTo, emailFailedTo, whatsAppSentTo, whatsAppFailedTo, whatsAppQueuedTo, rsvpAt, viewCount, firstViewedAt, lastViewedAt, reminderSentAt, reminderCount } = guest;
  // Waiting in the linked-number queue wins over an older result for the same number.
  const whatsAppStatus: "queued" | "sent" | "failed" | undefined = !phone ? undefined : phone === whatsAppQueuedTo ? "queued" : phone === whatsAppSentTo ? "sent" : phone === whatsAppFailedTo ? "failed" : undefined;
  const emailStatus: "sent" | "failed" | undefined = !email ? undefined : email === emailSentTo ? "sent" : email === emailFailedTo ? "failed" : undefined;
  return { id: String(_id), weddingId: typeof weddingId === "string" ? weddingId : "primary", guestType, primaryGuestName, secondaryGuestName, familyName, email, phone, invitationStatus, rsvpStatus: rsvpStatus ?? "pending", rsvpCount: rsvpCount ?? 0, rsvpMessage, createdAt, updatedAt, emailStatus, whatsAppStatus, rsvpAt, viewCount: viewCount ?? 0, firstViewedAt, lastViewedAt, reminderSentAt, reminderCount: reminderCount ?? 0 };
}

export function safeWedding(wedding: Record<string, unknown> | null) {
  if (!wedding) return null;
  const { _id, slug, templateId, groomName, brideName, venueLatitude, venueLongitude } = wedding;
  const str = (value: unknown) => (typeof value === "string" ? value : "");
  const content = wedding.content == null
    ? DEFAULT_WEDDING_CONTENT
    : weddingPageContentSchema.parse(mergeWithDefaults(DEFAULT_WEDDING_CONTENT, cleanStoredContent(wedding.content)));
  return {
    id: String(_id ?? "primary"),
    slug: typeof slug === "string" ? slug : String(_id) === "primary" ? "main" : undefined,
    templateId: typeof templateId === "string" ? templateId : "classic-gold",
    eventType: eventTypeOf(wedding),
    eventLabel: str(wedding.eventLabel),
    language: normalizeLanguage(wedding.language),
    groomName: str(groomName),
    brideName: str(brideName),
    ...siteTextFields(wedding),
    venueLatitude: typeof venueLatitude === "number" ? venueLatitude : null,
    venueLongitude: typeof venueLongitude === "number" ? venueLongitude : null,
    eventTitle: str(wedding.eventTitle),
    hostName: str(wedding.hostName),
    eventDate: str(wedding.eventDate),
    eventTime: str(wedding.eventTime),
    eventDescription: str(wedding.eventDescription),
    contactName: str(wedding.contactName),
    contactPhone: str(wedding.contactPhone),
    content,
  };
}

function mergeWithDefaults(defaultValue: unknown, value: unknown): unknown {
  if (Array.isArray(defaultValue)) return Array.isArray(value) ? value : defaultValue;
  if (isRecord(defaultValue) && isRecord(value)) {
    const merged: Record<string, unknown> = { ...defaultValue };
    for (const [key, nestedValue] of Object.entries(value)) {
      merged[key] = key in defaultValue
        ? mergeWithDefaults(defaultValue[key], nestedValue)
        : nestedValue;
    }
    return merged;
  }
  return value === undefined ? defaultValue : value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

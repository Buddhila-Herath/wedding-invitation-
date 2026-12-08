import { NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/server/auth";
import { DEFAULT_WEDDING_CONTENT } from "@/lib/wedding/default-content";
import { weddingPageContentSchema } from "@/lib/validations/wedding";

export function jsonError(message: string, status: number) {
  return NextResponse.json({ success: false, error: message }, { status });
}

export async function readJson(request: Request) {
  try {
    return { data: await request.json(), error: null } as const;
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
  const { _id, weddingId, guestType, primaryGuestName, secondaryGuestName, familyName, email, phone, invitationStatus, rsvpStatus, rsvpCount, rsvpMessage, createdAt, updatedAt } = guest;
  return { id: String(_id), weddingId: typeof weddingId === "string" ? weddingId : "primary", guestType, primaryGuestName, secondaryGuestName, familyName, email, phone, invitationStatus, rsvpStatus: rsvpStatus ?? "pending", rsvpCount: rsvpCount ?? 0, rsvpMessage, createdAt, updatedAt };
}

export function safeWedding(wedding: Record<string, unknown> | null) {
  if (!wedding) return null;
  const { _id, slug, templateId, groomName, brideName, weddingDate, weddingTime, venueName, venueAddress, googleMapsUrl, venueLatitude, venueLongitude, dressCode, weddingDescription } = wedding;
  const content = wedding.content == null
    ? DEFAULT_WEDDING_CONTENT
    : weddingPageContentSchema.parse(mergeWithDefaults(DEFAULT_WEDDING_CONTENT, wedding.content));
  return {
    id: String(_id ?? "primary"),
    slug: typeof slug === "string" ? slug : String(_id) === "primary" ? "main" : undefined,
    templateId: typeof templateId === "string" ? templateId : "classic-gold",
    groomName,
    brideName,
    weddingDate,
    weddingTime,
    venueName,
    venueAddress,
    googleMapsUrl,
    venueLatitude: typeof venueLatitude === "number" ? venueLatitude : null,
    venueLongitude: typeof venueLongitude === "number" ? venueLongitude : null,
    dressCode,
    weddingDescription,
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

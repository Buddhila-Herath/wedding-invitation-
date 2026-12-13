import { randomUUID } from "node:crypto";
import { isWedding } from "./events.ts";

/** Addresses that already mean something else: "main" is the original wedding's alias. */
const RESERVED = new Set(["main", "admin", "api", "couple", "invite", "templates", "weddings", "offline"]);

/** Latin letters and digits only, as the public address allows. Sinhala/Tamil text becomes empty. */
export function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

type SlugSource = { eventType?: unknown; groomName?: string; brideName?: string; eventTitle?: string; hostName?: string };

/** The readable part of a new site's address, before its random ending. */
export function siteSlugBase(site: SlugSource) {
  const wedding = isWedding(site);
  const base = wedding
    ? [slugify(site.groomName ?? ""), slugify(site.brideName ?? "")].filter(Boolean).join("-")
    : slugify(site.eventTitle ?? "") || slugify(site.hostName ?? "");
  if (!base || RESERVED.has(base)) return wedding ? "wedding" : "event";
  return base;
}

/**
 * The public address of a new invitation site, made on the server for every site-creation route.
 * A random ending keeps addresses unguessable and unique; callers retry once on a duplicate.
 */
export function createSiteSlug(site: SlugSource) {
  return `${siteSlugBase(site)}-${randomUUID().slice(0, 8)}`;
}

export const isDuplicateKey = (error: unknown) => typeof error === "object" && error !== null && "code" in error && (error as { code?: unknown }).code === 11000;

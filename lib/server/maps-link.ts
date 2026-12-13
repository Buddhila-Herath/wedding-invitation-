import { isGoogleMapsUrl, isShortMapsLink, placeFromMapsUrl, pointFromText, type Point } from "../wedding/location.ts";

/**
 * Opens a Google Maps short link (maps.app.goo.gl/…) to find where it points, following at most
 * 4 redirects and only ever to Google Maps addresses, so it cannot be used to reach other servers.
 */
export async function resolveMapsLink(value: string): Promise<{ point: Point | null; place: string | null; url: string } | null> {
  let url = value.trim();
  if (!isGoogleMapsUrl(url)) return null;
  for (let hop = 0; hop < 4 && isShortMapsLink(url); hop += 1) {
    const response = await fetch(url, { method: "GET", redirect: "manual", signal: AbortSignal.timeout(5000), headers: { "user-agent": "Mozilla/5.0 (wedding-invitations link check)" } });
    const next = response.headers.get("location");
    await response.body?.cancel().catch(() => undefined);
    if (!next) break;
    const resolved = new URL(next, url).toString();
    if (!isGoogleMapsUrl(resolved)) return null;
    url = resolved;
  }
  return { point: pointFromText(url), place: placeFromMapsUrl(url), url };
}

/**
 * Before a wedding is saved: when it has a Google Maps link but no pin, take the pin from the link
 * (opening short links). Never fails the save; without a result the link is kept as it is.
 */
export async function fillPinFromLink<T extends { googleMapsUrl?: string; venueLatitude?: number | null; venueLongitude?: number | null }>(data: T): Promise<T> {
  if (!data.googleMapsUrl || (typeof data.venueLatitude === "number" && typeof data.venueLongitude === "number")) return data;
  try {
    const found = pointFromText(data.googleMapsUrl) ?? (await resolveMapsLink(data.googleMapsUrl))?.point ?? null;
    return found ? { ...data, venueLatitude: found.lat, venueLongitude: found.lng } : data;
  } catch (error) {
    console.warn("Reading the Google Maps link failed:", error instanceof Error ? error.message : error);
    return data;
  }
}

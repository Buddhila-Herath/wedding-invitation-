export type Point = { lat: number; lng: number };

export function toPoint(lat: number | null | undefined, lng: number | null | undefined): Point | null {
  if (typeof lat !== "number" || typeof lng !== "number") return null;
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

/** Reads coordinates from a full Google Maps link or "lat, lng" text. Short links do not contain them. */
export function pointFromText(value: string): Point | null {
  const number = "(-?\\d{1,3}(?:\\.\\d+)?)";
  const patterns = [
    `!3d${number}!4d${number}`,
    `[?&](?:q|query|ll|destination)=${number}(?:,|%2C)\\s*${number}`,
    `@${number},${number}`,
    `^\\s*${number}\\s*,\\s*${number}\\s*$`,
  ];
  for (const pattern of patterns) {
    const match = new RegExp(pattern, "i").exec(value);
    if (match) return toPoint(Number(match[1]), Number(match[2]));
  }
  return null;
}

export function googleDirectionsUrl(query: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** OpenStreetMap's free embeddable map with a marker. */
export function osmEmbedUrl({ lat, lng }: Point) {
  const span = 0.006;
  const params = new URLSearchParams({
    bbox: [lng - span, lat - span, lng + span, lat + span].map((n) => n.toFixed(6)).join(","),
    layer: "mapnik",
    marker: `${lat},${lng}`,
  });
  return `https://www.openstreetmap.org/export/embed.html?${params}`;
}

/** Hosts a Google Maps link may use (the same list the wedding form accepts). */
export const GOOGLE_MAPS_HOSTS = ["google.com", "www.google.com", "maps.google.com", "maps.google.lk", "www.google.lk", "maps.app.goo.gl"];

export function isGoogleMapsUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && GOOGLE_MAPS_HOSTS.includes(url.hostname);
  } catch {
    return false;
  }
}

/** Short share links (maps.app.goo.gl/…) hide the place; the server has to open them to find it. */
export const isShortMapsLink = (value: string) => /^https:\/\/maps\.app\.goo\.gl\//i.test(value.trim());

/** The place name in a full Google Maps link: /maps/place/<name>/… or ?q=<name>. */
export function placeFromMapsUrl(value: string): string | null {
  try {
    const url = new URL(value);
    const place = /\/maps\/place\/([^/]+)/.exec(url.pathname)?.[1];
    const text = place ? decodeURIComponent(place.replace(/\+/g, " ")) : url.searchParams.get("q") ?? url.searchParams.get("query") ?? "";
    const clean = text.trim();
    return clean && !pointFromText(clean) ? clean.slice(0, 200) : null;
  } catch {
    return null;
  }
}

export type VenueMap = { source: "pin" | "link" | "address" | null; embedUrl: string | null; directionsUrl: string | null };

/**
 * One rule for where the venue is, used by the invitation page. Any ONE of these is enough:
 * 1. a map pin / typed coordinates (exact),
 * 2. a Google Maps link (its coordinates, or the place it names),
 * 3. the venue name and address.
 */
export function venueMap(wedding: { venueLatitude?: number | null; venueLongitude?: number | null; googleMapsUrl?: string; venueName?: string; venueAddress?: string } | null | undefined): VenueMap {
  const link = wedding?.googleMapsUrl?.trim() || "";
  const point = toPoint(wedding?.venueLatitude, wedding?.venueLongitude) ?? (link ? pointFromText(link) : null);
  const address = `${wedding?.venueName ?? ""} ${wedding?.venueAddress ?? ""}`.trim();
  const googleEmbed = (query: string) => `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;
  if (point) return { source: "pin", embedUrl: osmEmbedUrl(point), directionsUrl: link || googleDirectionsUrl(`${point.lat},${point.lng}`) };
  const place = link ? placeFromMapsUrl(link) : null;
  if (place) return { source: "link", embedUrl: googleEmbed(address ? `${place}, ${address}` : place), directionsUrl: link };
  if (address) return { source: "address", embedUrl: googleEmbed(address), directionsUrl: link || googleDirectionsUrl(address) };
  // A short link alone: no map can be drawn until it is opened, but Directions still works.
  return { source: null, embedUrl: null, directionsUrl: link || null };
}

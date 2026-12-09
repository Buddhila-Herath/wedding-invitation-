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

const SITE_TEXT_FIELDS = ["weddingDate", "weddingTime", "venueName", "venueAddress", "googleMapsUrl", "dressCode", "weddingDescription"] as const;

/**
 * Older records can lack these text fields entirely (they gained defaults later). The editor sends back what it
 * read and the save schema needs strings, so a missing field must read as "" instead of vanishing from the JSON.
 */
export function siteTextFields(wedding: Record<string, unknown>) {
  return Object.fromEntries(SITE_TEXT_FIELDS.map((key) => [key, typeof wedding[key] === "string" ? wedding[key] : ""])) as Record<(typeof SITE_TEXT_FIELDS)[number], string>;
}

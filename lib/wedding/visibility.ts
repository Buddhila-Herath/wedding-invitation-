/** Sections a site owner can switch off. The cover and the invitation itself are always shown. */
export const HIDEABLE_SECTIONS = ["couple", "story", "countdown", "details", "gallery", "schedule", "gift"] as const;
export type HideableSection = (typeof HIDEABLE_SECTIONS)[number];

/** Nothing is hidden until the owner unticks it, so a new purchase shows everything. */
export function isShown(design: { hidden?: readonly string[] }, section: string) {
  return !design.hidden?.includes(section);
}

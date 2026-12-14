import { EVENT_CATEGORIES, type EventCategory } from "./events.ts";

/** How many cards the full gallery asks for at a time. */
export const GALLERY_PAGE = 12;

type Listed = { category?: EventCategory };

/** One from each category in turn, so "All" shows a mix. A fixed order, so cards never jump between visits. */
function mixed<T extends Listed>(templates: T[]) {
  const groups = EVENT_CATEGORIES.map((category) => templates.filter((template) => (template.category ?? "wedding") === category));
  const rounds = Math.max(0, ...groups.map((group) => group.length));
  return Array.from({ length: rounds }, (_, round) => groups.flatMap((group) => group.slice(round, round + 1))).flat();
}

/** One page of a gallery tab. "All" shows the ready-made categories; custom events have their own tab. */
export function galleryPage<T extends Listed>(templates: T[], category: EventCategory | "all", page: number, size: number) {
  const listed = mixed(templates).filter((template) => category === "all" ? template.category !== "other" : (template.category ?? "wedding") === category);
  return { templates: listed.slice((page - 1) * size, page * size), total: listed.length, page };
}

export const DRESS_STYLES = [
  "Formal",
  "Semi-formal",
  "Black tie",
  "Cocktail",
  "Smart casual",
  "Casual",
  "Traditional / cultural",
  "Saree and suit",
] as const;

export const OTHER_STYLE = "Other";

export const DRESS_COLORS = [
  { name: "White", hex: "#FFFFFF" },
  { name: "Ivory", hex: "#FFFFF0" },
  { name: "Champagne", hex: "#F3E5C8" },
  { name: "Gold", hex: "#C9A24B" },
  { name: "Blush pink", hex: "#F4C6CF" },
  { name: "Rose", hex: "#D77A8F" },
  { name: "Red", hex: "#C0282D" },
  { name: "Maroon", hex: "#6D1A2A" },
  { name: "Peach", hex: "#F6B99A" },
  { name: "Lavender", hex: "#C9B6E4" },
  { name: "Sage green", hex: "#A3B18A" },
  { name: "Emerald", hex: "#1E7F5C" },
  { name: "Sky blue", hex: "#9CC9E8" },
  { name: "Navy", hex: "#1F2A55" },
  { name: "Silver", hex: "#C0C0C0" },
  { name: "Black", hex: "#111111" },
] as const;

export const DRESS_CODE_MAX = 150;
const JOINER = " · ";
const COLOURS_TAG = /(?:^|\s·\s)Colours:\s(.*)$/;

export type DressCode = { style: string; custom: string; colors: string[] };

/** The dress code is stored as one line of text, e.g. "Formal · Colours: Ivory, Gold". */
export function formatDressCode({ style, custom, colors }: DressCode) {
  const lead = style === OTHER_STYLE ? custom.trim() : style;
  return [lead, colors.length ? `Colours: ${colors.join(", ")}` : ""].filter(Boolean).join(JOINER);
}

export function parseDressCode(value: string): DressCode {
  const found = COLOURS_TAG.exec(value);
  const lead = (found ? value.slice(0, found.index) : value).trim();
  const colors = found ? found[1].split(",").map((color) => color.trim()).filter(Boolean) : [];
  if (!lead) return { style: "", custom: "", colors };
  if ((DRESS_STYLES as readonly string[]).includes(lead)) return { style: lead, custom: "", colors };
  return { style: OTHER_STYLE, custom: lead, colors };
}

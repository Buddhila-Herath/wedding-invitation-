import type { WeddingStyle } from "./style.ts";

/** A named colour set. Choosing one just writes the three existing colour fields, so saving and publishing need nothing new. */
export type Palette = { id: string; name: string; accent: string; background: string; text: string };

export const PALETTES: Palette[] = [
  { id: "royal-gold", name: "Royal Gold", accent: "#b8923a", background: "#fbf6ea", text: "#2e2718" },
  { id: "rose-gold", name: "Rose Gold", accent: "#b76e79", background: "#fdf3f1", text: "#40262b" },
  { id: "blush-pink", name: "Blush Pink", accent: "#c0506d", background: "#fff4f5", text: "#4a2230" },
  { id: "champagne", name: "Champagne", accent: "#a88b5e", background: "#f8f1e4", text: "#3a3122" },
  { id: "ivory-white", name: "Ivory White", accent: "#9a7b3f", background: "#fbf8f1", text: "#33302a" },
  { id: "emerald-green", name: "Emerald Green", accent: "#1f7a5a", background: "#f1f8f4", text: "#172b22" },
  { id: "sage-green", name: "Sage Green", accent: "#5f7d5a", background: "#f4f7ef", text: "#26301f" },
  { id: "midnight-blue", name: "Midnight Blue", accent: "#c9a95c", background: "#0f1b36", text: "#eef1f8" },
  { id: "silver-frost", name: "Silver Frost", accent: "#5b7488", background: "#f3f6f9", text: "#1f2a33" },
  { id: "burgundy", name: "Burgundy", accent: "#8a1c2b", background: "#fbf1e6", text: "#3c1116" },
  { id: "saffron", name: "Saffron", accent: "#c2681b", background: "#fff7e8", text: "#4a2c12" },
  { id: "terracotta", name: "Terracotta", accent: "#a8553a", background: "#fbf1e8", text: "#42251a" },
  { id: "lavender", name: "Lavender", accent: "#7a5ea8", background: "#f7f3fc", text: "#33264a" },
  { id: "plum", name: "Plum", accent: "#a24d7d", background: "#1e1424", text: "#f6eaf2" },
];

const same = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/** The named palette the style currently uses, or undefined for the template's own colours or a custom mix. */
export function matchPalette(style: Pick<WeddingStyle, "accentColor" | "backgroundColor" | "textColor">) {
  return PALETTES.find((p) => same(p.accent, style.accentColor) && same(p.background, style.backgroundColor) && same(p.text, style.textColor));
}

export function applyPalette(style: WeddingStyle, palette: Palette): WeddingStyle {
  return { ...style, accentColor: palette.accent, backgroundColor: palette.background, textColor: palette.text };
}

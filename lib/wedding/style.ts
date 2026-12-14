import type { CSSProperties } from "react";
import { z } from "zod";
import { OPENING_IDS, type OpeningId } from "./openings.ts";

export const FONT_OPTIONS = {
  cormorant: { label: "Cormorant (elegant serif)", css: "var(--face-cormorant)" },
  playfair: { label: "Playfair Display (classic serif)", css: "var(--face-playfair)" },
  lora: { label: "Lora (soft serif)", css: "var(--face-lora)" },
  montserrat: { label: "Montserrat (clean)", css: "var(--face-montserrat)" },
  poppins: { label: "Poppins (modern)", css: "var(--face-poppins)" },
  "great-vibes": { label: "Great Vibes (calligraphy)", css: "var(--face-great-vibes)" },
  dancing: { label: "Dancing Script (handwritten)", css: "var(--face-dancing)" },
} as const;

export type FontKey = keyof typeof FONT_OPTIONS;
export const TEXT_SIZES = { small: "Small", normal: "Normal", large: "Large", xlarge: "Extra large" } as const;
export type TextSize = keyof typeof TEXT_SIZES;

export const HERO_OPTIONS = { classic: "Save the date with one photo", frame: "Names inside a frame", photos: "Two tilted photos", envelope: "Photo in an envelope", cover: "Full photo cover" } as const;
/** Whole-page designs (components/wedding/layouts). Missing = the classic page. */
export const LAYOUT_OPTIONS = { stories: "Stories (full-screen panels)", bento: "Bento (tile grid)", poster: "Poster (huge type)", pass: "Pass (tickets)", magazine: "Magazine (editorial)", timeline: "Timeline (journey)" } as const;
export const VARIANT_OPTIONS = { a: "First version", b: "Second version" } as const;
export type PageLayout = keyof typeof LAYOUT_OPTIONS;
export type PageVariant = keyof typeof VARIANT_OPTIONS;

export const COVER_OPTIONS = { none: "No opening screen", card: "Card that fades away", curtain: "Curtains that part", lift: "Card that lifts up" } as const;
export const PARTICLE_OPTIONS = { none: "Nothing", petals: "Petals", hearts: "Hearts", leaves: "Leaves", sparkles: "Sparkles", snow: "Snow", confetti: "Confetti", bubbles: "Rising bubbles", embers: "Rising embers", rain: "Gentle rain" } as const;
export const ORNAMENT_OPTIONS = { none: "No decoration", floral: "Corner flowers", leaves: "Leaf branches", arch: "Golden arch", lotus: "Lotus border", deco: "Art deco lines", stars: "Stars", frame: "Fine frame" } as const;
export const PHOTO_MOTION_OPTIONS = { none: "Still", zoom: "Slow zoom", float: "Gentle float", reveal: "Soft focus in" } as const;
export const SCROLL_MOTION_OPTIONS = { on: "Animate while scrolling", off: "No scroll animations" } as const;

/** Every field is optional: a missing value keeps the theme's own look. */
export interface WeddingStyle {
  accentColor?: string;
  backgroundColor?: string;
  textColor?: string;
  headingFont?: FontKey;
  bodyFont?: FontKey;
  scriptFont?: FontKey;
  textSize?: TextSize;
  heroLayout?: keyof typeof HERO_OPTIONS;
  cover?: keyof typeof COVER_OPTIONS;
  particles?: keyof typeof PARTICLE_OPTIONS;
  ornament?: keyof typeof ORNAMENT_OPTIONS;
  photoMotion?: keyof typeof PHOTO_MOTION_OPTIONS;
  scrollMotion?: keyof typeof SCROLL_MOTION_OPTIONS;
  /** A registered opening experience (lib/wedding/openings.ts). Replaces `cover` when set. */
  opening?: OpeningId;
  layout?: PageLayout;
  variant?: PageVariant;
}

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const choice = <T extends object>(options: T) => z.enum(Object.keys(options) as [keyof T & string, ...(keyof T & string)[]]).optional();
const font = z.enum(Object.keys(FONT_OPTIONS) as [FontKey, ...FontKey[]]);

export const weddingStyleSchema = z.object({
  accentColor: color.optional(),
  backgroundColor: color.optional(),
  textColor: color.optional(),
  headingFont: font.optional(),
  bodyFont: font.optional(),
  scriptFont: font.optional(),
  textSize: z.enum(Object.keys(TEXT_SIZES) as [TextSize, ...TextSize[]]).optional(),
  heroLayout: choice(HERO_OPTIONS),
  cover: choice(COVER_OPTIONS),
  particles: choice(PARTICLE_OPTIONS),
  ornament: choice(ORNAMENT_OPTIONS),
  photoMotion: choice(PHOTO_MOTION_OPTIONS),
  scrollMotion: choice(SCROLL_MOTION_OPTIONS),
  opening: z.enum(OPENING_IDS).optional(),
  layout: choice(LAYOUT_OPTIONS),
  variant: choice(VARIANT_OPTIONS),
}).strict();

/** Attributes for the element that wraps a wedding page or invitation. */
export function designAttributes(design: { template: string; style?: WeddingStyle }) {
  const style = design.style ?? {};
  const variables: Record<string, string> = {};
  if (style.accentColor) {
    variables["--w-accent"] = style.accentColor;
    variables["--w-accent-soft"] = `color-mix(in srgb, ${style.accentColor} 45%, white)`;
  }
  if (style.backgroundColor) {
    variables["--w-bg"] = style.backgroundColor;
    variables["--w-bg-alt"] = `color-mix(in srgb, ${style.backgroundColor} 94%, black)`;
  }
  if (style.textColor) {
    variables["--w-text"] = style.textColor;
    variables["--w-muted"] = `color-mix(in srgb, ${style.textColor} 72%, transparent)`;
  }
  if (style.headingFont) variables["--font-cormorant"] = FONT_OPTIONS[style.headingFont].css;
  if (style.bodyFont) variables["--font-montserrat"] = FONT_OPTIONS[style.bodyFont].css;
  if (style.scriptFont) variables["--font-great-vibes"] = FONT_OPTIONS[style.scriptFont].css;

  return {
    "data-wedding-template": design.template,
    "data-text-size": style.textSize ?? "normal",
    "data-photo-motion": style.photoMotion ?? "none",
    style: variables as CSSProperties,
  };
}

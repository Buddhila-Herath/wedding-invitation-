/**
 * The registered opening experiences: the animated screen a guest taps to open an invitation.
 * Templates and sites store only one of these ids; the browser never sends component names,
 * scripts or animation code. Each id maps to a reusable scene (an SVG motif) and one of a few
 * shared exit animations, and every one falls back to a plain fade (reduced motion, old browsers).
 */

export const OPENING_IDS = [
  "scroll-unroll", "petal-bloom", "lantern-glow", "gatefold-open", "bell-ripple", "envelope-open",
  "candle-reveal", "balloon-pop", "capsule-reveal", "vinyl-reveal", "pinata-reveal", "ticket-tear",
  "clapperboard-flash", "vault-open", "champagne-pop", "locker-open", "projector-slides", "time-capsule",
  "map-journey", "gift-unwrap", "bonfire-light", "basket-open", "fog-wipe", "fireworks-reveal",
] as const;

export type OpeningId = (typeof OPENING_IDS)[number];

/** How the opening screen leaves. Shared by many openings; each is pure CSS (see globals.css). */
export const OPENING_EXITS = ["split", "split-y", "door", "flap", "unroll", "bloom", "glow", "ripple", "wipe", "spin", "flicker", "lift", "tear", "flash", "fog"] as const;
export type OpeningExit = (typeof OPENING_EXITS)[number];

/** Small pieces that fly out when it opens. Never shown with reduced motion. */
export const OPENING_BURSTS = ["none", "petals", "confetti", "sparks", "bubbles", "embers"] as const;
export type OpeningBurst = (typeof OPENING_BURSTS)[number];

/** Idle movement of the scene before the guest taps. Never shown with reduced motion. */
export const OPENING_IDLE = ["none", "float", "flicker", "sway", "spin", "pulse", "twinkle"] as const;
export type OpeningIdle = (typeof OPENING_IDLE)[number];

export type OpeningExperience = {
  label: string;
  description: string;
  exit: OpeningExit;
  burst: OpeningBurst;
  idle: OpeningIdle;
  /** Full animation length; the invitation is shown when it ends. */
  durationMs: number;
  /** What every opening becomes with reduced motion or when an animation cannot run. */
  fallback: "fade";
  /** Dark scenes (night, fire, stage) draw on a deep backdrop. */
  tone: "light" | "dark";
};

const O = (label: string, description: string, exit: OpeningExit, burst: OpeningBurst, idle: OpeningIdle, tone: "light" | "dark" = "light", durationMs = 1200): OpeningExperience =>
  ({ label, description, exit, burst, idle, durationMs, fallback: "fade", tone });

export const OPENING_EXPERIENCES: Record<OpeningId, OpeningExperience> = {
  "scroll-unroll": O("Scroll unroll", "A parchment scroll opens from its rods.", "unroll", "none", "float"),
  "petal-bloom": O("Petal bloom", "A flower opens and petals drift away.", "bloom", "petals", "sway"),
  "lantern-glow": O("Lantern glow", "A lantern brightens and its light fills the screen.", "glow", "sparks", "sway", "dark", 1400),
  "gatefold-open": O("Gatefold card", "Two card doors swing open from the middle.", "split", "sparks", "float"),
  "bell-ripple": O("Bell ripple", "A bell rings soft circles outwards.", "ripple", "none", "sway"),
  "envelope-open": O("Envelope", "The flap lifts and the card slides out.", "flap", "none", "float"),
  "candle-reveal": O("Candle light", "A candle flame grows into warm light.", "glow", "sparks", "flicker", "dark", 1400),
  "balloon-pop": O("Balloon pop", "Balloons pop into confetti.", "bloom", "confetti", "float"),
  "capsule-reveal": O("Capsule", "A glowing capsule opens top and bottom.", "split-y", "sparks", "pulse", "dark"),
  "vinyl-reveal": O("Vinyl record", "The record spins up and slides away.", "spin", "none", "spin", "dark"),
  "pinata-reveal": O("Piñata", "A piñata bursts into colourful confetti.", "bloom", "confetti", "sway"),
  "ticket-tear": O("Ticket tear", "The ticket stub tears along its perforation.", "tear", "none", "float"),
  "clapperboard-flash": O("Clapperboard", "The clapper snaps and the stage lights up.", "flash", "sparks", "none", "dark"),
  "vault-open": O("Vault door", "The dial turns and the door swings open.", "door", "sparks", "pulse", "dark", 1400),
  "champagne-pop": O("Champagne pop", "A cork pops and bubbles rise.", "bloom", "bubbles", "float", "dark"),
  "locker-open": O("Locker door", "A school locker door swings open.", "door", "none", "none"),
  "projector-slides": O("Projector slides", "Film frames flicker into the invitation.", "flicker", "none", "flicker", "dark", 1300),
  "time-capsule": O("Time capsule", "The capsule lid lifts and memories glow.", "lift", "sparks", "float"),
  "map-journey": O("Map journey", "A dotted route leads to the venue pin.", "wipe", "none", "pulse"),
  "gift-unwrap": O("Gift unwrap", "The ribbon slips and the lid lifts off.", "lift", "confetti", "float"),
  "bonfire-light": O("Bonfire light", "Flames rise and embers float up.", "glow", "embers", "flicker", "dark", 1400),
  "basket-open": O("Picnic basket", "The basket lid flips open.", "lift", "petals", "float"),
  "fog-wipe": O("Mist wipe", "A soft mist clears from the glass.", "fog", "none", "none", "light", 1300),
  "fireworks-reveal": O("Fireworks", "Fireworks burst over the night sky.", "bloom", "sparks", "twinkle", "dark", 1400),
};

export const isOpeningId = (value: unknown): value is OpeningId =>
  typeof value === "string" && (OPENING_IDS as readonly string[]).includes(value);

/** The registered opening for a stored value, or null for none / an unknown id from an old record. */
export const openingFor = (value: unknown) => (isOpeningId(value) ? OPENING_EXPERIENCES[value] : null);

/** How long to wait before showing the invitation. Reduced motion is a short fade only. */
export const REDUCED_MOTION_MS = 200;
export function openingDuration(id: OpeningId, reducedMotion: boolean) {
  return reducedMotion ? REDUCED_MOTION_MS : OPENING_EXPERIENCES[id].durationMs;
}

/**
 * A stored style with an unknown opening id (an old or hand-edited record) loses that id, so it
 * still renders with the template's other choices instead of failing validation.
 */
export function cleanStoredStyle<T>(style: T): T {
  if (!style || typeof style !== "object" || Array.isArray(style)) return style;
  const record = style as Record<string, unknown>;
  if (!("opening" in record) || isOpeningId(record.opening)) return style;
  const { opening: _dropped, ...rest } = record;
  void _dropped;
  return rest as T;
}

/** The same clean-up for a whole stored page content object (content.design.style). */
export function cleanStoredContent<T>(content: T): T {
  if (!content || typeof content !== "object") return content;
  const record = content as Record<string, unknown>;
  const design = record.design as Record<string, unknown> | undefined;
  if (!design || typeof design !== "object" || !design.style) return content;
  const style = cleanStoredStyle(design.style);
  return style === design.style ? content : ({ ...record, design: { ...design, style } } as T);
}

"use client";

import { useState } from "react";
import Opening, { OpeningMotif } from "@/components/wedding/effects/Opening";
import { OPENING_EXPERIENCES, OPENING_IDS, isOpeningId, type OpeningId } from "@/lib/wedding/openings";
import { designAttributes, COVER_OPTIONS, HERO_OPTIONS, LAYOUT_OPTIONS, VARIANT_OPTIONS, FONT_OPTIONS, ORNAMENT_OPTIONS, PARTICLE_OPTIONS, PHOTO_MOTION_OPTIONS, SCROLL_MOTION_OPTIONS, TEXT_SIZES, type FontKey, type TextSize, type WeddingStyle } from "@/lib/wedding/style";

const colors = [
  { key: "accentColor", label: "Accent colour", fallback: "#b89546" },
  { key: "backgroundColor", label: "Background colour", fallback: "#faf9f6" },
  { key: "textColor", label: "Text colour", fallback: "#222222" },
] as const;

const fonts = [
  { key: "headingFont", label: "Heading font" },
  { key: "bodyFont", label: "Body font" },
  { key: "scriptFont", label: "Decorative font" },
] as const;

const effects = [
  { key: "layout", label: "Page design", options: { "": "Classic page", ...LAYOUT_OPTIONS }, empty: "classic-page" },
  { key: "variant", label: "Design version", options: VARIANT_OPTIONS, empty: "a" },
  { key: "heroLayout", label: "First screen", options: HERO_OPTIONS, empty: "classic" },
  { key: "cover", label: "Opening screen (when no opening experience is chosen)", options: COVER_OPTIONS, empty: "none" },
  { key: "ornament", label: "Decoration", options: ORNAMENT_OPTIONS, empty: "none" },
  { key: "particles", label: "Falling effect", options: PARTICLE_OPTIONS, empty: "none" },
  { key: "photoMotion", label: "Photo animation", options: PHOTO_MOTION_OPTIONS, empty: "none" },
  { key: "scrollMotion", label: "Scroll animations", options: SCROLL_MOTION_OPTIONS, empty: "" },
] as const;

const control = "mt-2 w-full rounded-xl border border-[#E6E0D4] bg-white px-4 py-3 font-normal";

export default function StyleFields({ value, onChange }: { value: WeddingStyle; onChange: (style: WeddingStyle) => void }) {
  function set<K extends keyof WeddingStyle>(key: K, next: WeddingStyle[K] | undefined) {
    const style = { ...value };
    if (next) style[key] = next;
    else delete style[key];
    onChange(style);
  }

  return (
    <fieldset className="rounded-2xl border border-[#EEE9E0] bg-[#FCFBF8] p-4">
      <legend className="px-1 font-serif text-xl">Colours and fonts</legend>
      <p className="mb-4 text-xs text-[#6F675B]">Leave anything on “Theme default” to keep the visual style’s own look.</p>
      <div className="grid gap-4 md:grid-cols-3">
        {colors.map(({ key, label, fallback }) => (
          <div className="text-sm font-medium" key={key}>
            <label htmlFor={`style-${key}`}>{label}</label>
            <input
              className="mt-2 h-11 w-full cursor-pointer rounded-xl border border-[#E6E0D4] bg-white p-1"
              id={`style-${key}`}
              onChange={(event) => set(key, event.target.value)}
              type="color"
              value={value[key] ?? fallback}
            />
            {value[key]
              ? <button className="mt-1 text-xs font-normal underline" onClick={() => set(key, undefined)} type="button">Use theme default</button>
              : <span className="mt-1 block text-xs font-normal text-[#6F675B]">Theme default</span>}
          </div>
        ))}
        {fonts.map(({ key, label }) => (
          <label className="text-sm font-medium" key={key}>
            {label}
            <select className={control} onChange={(event) => set(key, (event.target.value || undefined) as FontKey | undefined)} value={value[key] ?? ""}>
              <option value="">Theme default</option>
              {Object.entries(FONT_OPTIONS).map(([id, option]) => <option key={id} value={id}>{option.label}</option>)}
            </select>
          </label>
        ))}
        <label className="text-sm font-medium">
          Text size
          <select className={control} onChange={(event) => set("textSize", event.target.value as TextSize)} value={value.textSize ?? "normal"}>
            {Object.entries(TEXT_SIZES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
      </div>
      <OpeningPicker value={value.opening} style={value} onChange={(next) => set("opening", next)} />
      <h3 className="mb-3 mt-6 font-serif text-lg">Animations and decoration</h3>
      <div className="grid gap-4 md:grid-cols-3">
        {effects.map(({ key, label, options, empty }) => (
          <label className="text-sm font-medium" key={key}>
            {label}
            <select className={control} onChange={(event) => set(key, (event.target.value || undefined) as never)} value={value[key] ?? (key === "layout" ? "" : empty)}>
              {!empty && <option value="">Theme default</option>}
              {Object.entries(options).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
            </select>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * The registered opening experiences as a picture grid. Only ids from the registry can be chosen;
 * the preview plays the real opening inside a box, with or without reduced motion.
 */
function OpeningPicker({ value, style, onChange }: { value?: OpeningId; style: WeddingStyle; onChange: (next: OpeningId | undefined) => void }) {
  const [preview, setPreview] = useState(0);
  const [reduced, setReduced] = useState(false);
  const chosen = isOpeningId(value) ? value : undefined;

  return (
    <section aria-labelledby="opening-heading" className="mt-6">
      <h3 className="font-serif text-lg" id="opening-heading">Opening experience</h3>
      <p className="mb-3 text-xs text-[#6F675B]">What guests tap to open their invitation. It replaces the opening screen below. Every opening also works with the keyboard and turns into a simple fade for people who prefer less motion.</p>
      <div aria-label="Opening experience" className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6" role="radiogroup">
        <button aria-checked={!chosen} className={`flex min-h-24 flex-col items-center justify-center rounded-xl border p-2 text-xs ${!chosen ? "border-[#302B22] bg-white ring-2 ring-[#302B22]/15" : "border-[#E6E0D4] bg-white/60"}`} onClick={() => onChange(undefined)} role="radio" type="button">
          <span className="text-2xl text-[#B8B0A1]" aria-hidden="true">∅</span>
          <span className="mt-1">None</span>
        </button>
        {OPENING_IDS.map((id) => (
          <button aria-checked={chosen === id} className={`flex flex-col items-center rounded-xl border p-2 text-center text-xs ${chosen === id ? "border-[#302B22] bg-white ring-2 ring-[#302B22]/15" : "border-[#E6E0D4] bg-white/60"}`} data-opening-option={id} key={id} onClick={() => onChange(id)} role="radio" title={OPENING_EXPERIENCES[id].description} type="button">
            <span {...designAttributes({ template: "classic", style })} className="block rounded-lg bg-[color:var(--w-bg,#faf9f6)] p-1"><OpeningMotif className="h-14 w-14" id={id} /></span>
            <span className="mt-1 leading-tight">{OPENING_EXPERIENCES[id].label}</span>
          </button>
        ))}
      </div>
      {chosen && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button className="rounded-full bg-[#302B22] px-4 py-2 text-sm text-white" onClick={() => setPreview((count) => count + 1)} type="button">{preview ? "Play again" : "Play preview"}</button>
          <label className="flex items-center gap-2 text-sm"><input checked={reduced} onChange={(event) => { setReduced(event.target.checked); setPreview((count) => count + 1); }} type="checkbox" />Preview with reduced motion</label>
          <span className="text-xs text-[#6F675B]">{OPENING_EXPERIENCES[chosen].description}</span>
        </div>
      )}
      {chosen && preview > 0 && (
        <div {...designAttributes({ template: "classic", style })} aria-label="Opening preview" className="relative mt-3 h-[30rem] overflow-hidden rounded-2xl border border-[#E6E0D4] bg-[color:var(--w-bg,#faf9f6)]" data-testid="opening-preview" role="region">
          <div className="flex h-full items-center justify-center p-6 text-center font-(family-name:--font-cormorant) text-2xl text-[color:var(--w-text,#222)]">The invitation appears here.</div>
          <Opening contained date="2027-06-15" greeting="Dear Sandun," id={chosen} key={`${chosen}-${preview}-${reduced}`} names={["Your Event"]} reducedMotion={reduced} />
        </div>
      )}
    </section>
  );
}

"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { PALETTES, applyPalette, matchPalette } from "@/lib/wedding/palettes";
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
      <LiveSample style={value} />
      <PaletteCards style={value} onChange={onChange} />
      <details className="mt-4 rounded-xl border border-[#E6E0D4] bg-white/60 p-3">
        <summary className="cursor-pointer text-sm font-medium">Custom colours</summary>
        <div className="mt-3 grid gap-4 md:grid-cols-3">
          {colors.map(({ key, label, fallback }) => (
            <div className="text-sm font-medium" key={key}>
              <label htmlFor={`style-${key}`}>{label}</label>
              <input className="mt-2 h-11 w-full cursor-pointer rounded-xl border border-[#E6E0D4] bg-white p-1" id={`style-${key}`} onChange={(event) => set(key, event.target.value)} type="color" value={value[key] ?? fallback} />
              {value[key]
                ? <button className="mt-1 text-xs font-normal underline" onClick={() => set(key, undefined)} type="button">Use theme default</button>
                : <span className="mt-1 block text-xs font-normal text-[#6F675B]">Theme default</span>}
            </div>
          ))}
        </div>
      </details>
      <div className="mt-4 space-y-4">
        {fonts.map(({ key, label }) => <FontCards key={key} label={label} value={value[key]} onChange={(next) => set(key, next)} />)}
      </div>
      <label className="mt-4 block text-sm font-medium md:max-w-xs">
        Text size
        <select className={control} onChange={(event) => set("textSize", event.target.value as TextSize)} value={value.textSize ?? "normal"}>
          {Object.entries(TEXT_SIZES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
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

const cardBase = "relative rounded-xl border p-2 text-left text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#302B22] active:scale-[0.98]";
const cardState = (on: boolean) => on ? "border-[#302B22] bg-white ring-2 ring-[#302B22]/20" : "border-[#E6E0D4] bg-white/70 hover:border-[#A88739] hover:bg-white";

/** Shows the chosen colours and fonts at once. Updates as you click; nothing reloads and no opening replays. */
function LiveSample({ style }: { style: WeddingStyle }) {
  return (
    <div {...designAttributes({ template: "classic", style })} aria-label="Live colour and font sample" className="mt-2 rounded-2xl border border-[#E6E0D4] bg-[color:var(--w-bg,#faf9f6)] p-5 text-center text-[color:var(--w-text,#222)]" data-testid="live-sample" role="img">
      <p className="text-[10px] uppercase tracking-[0.3em]">Save the date</p>
      <p className="mt-1 font-(family-name:--font-cormorant) text-3xl">Alex &amp; Jordan</p>
      <p className="mt-1 text-xs opacity-90">15 June 2027 · The Garden Pavilion</p>
      <span aria-hidden="true" className="mx-auto mt-3 block h-2 w-16 rounded-full bg-[color:var(--w-accent,#b89546)]" />
    </div>
  );
}

function PaletteCards({ style, onChange }: { style: WeddingStyle; onChange: (style: WeddingStyle) => void }) {
  const current = matchPalette(style);
  const usingDefault = !style.accentColor && !style.backgroundColor && !style.textColor;
  const [announce, setAnnounce] = useState("");
  const pick = (name: string, next: WeddingStyle) => { onChange(next); setAnnounce(`${name} colours selected.`); };
  const reset = () => { const next = { ...style }; delete next.accentColor; delete next.backgroundColor; delete next.textColor; pick("Template default", next); };
  return (
    <section aria-labelledby="palette-heading" className="mt-5">
      <h2 className="font-serif text-lg" id="palette-heading">Colour palette</h2>
      <p className="mb-3 text-xs text-[#6F675B]">Pick a ready-made set of colours. Your design, photos and wording stay as they are.</p>
      <div aria-label="Colour palette" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5" role="radiogroup">
        <button aria-checked={usingDefault} className={`${cardBase} ${cardState(usingDefault)} flex min-h-[5.5rem] flex-col justify-between`} onClick={reset} role="radio" type="button">
          <span className="text-[#6F675B]" aria-hidden="true">Original</span>
          <span className="font-medium">Template default</span>
          {usingDefault && <Check aria-hidden="true" className="absolute right-1.5 top-1.5 h-4 w-4 rounded-full bg-[#302B22] p-0.5 text-white" />}
        </button>
        {PALETTES.map((palette) => {
          const on = current?.id === palette.id;
          return (
            <button aria-checked={on} aria-label={palette.name} className={`${cardBase} ${cardState(on)}`} data-palette={palette.id} key={palette.id} onClick={() => pick(palette.name, applyPalette(style, palette))} role="radio" type="button">
              <span aria-hidden="true" className="block rounded-lg px-2 py-2 text-center" style={{ background: palette.background, color: palette.text }}>
                <span className="block text-[9px] uppercase tracking-widest">Save the date</span>
                <span className="block font-serif text-sm leading-tight">Alex &amp; Jordan</span>
                <span className="mt-1 block h-1.5 w-8 rounded-full mx-auto" style={{ background: palette.accent }} />
              </span>
              <span aria-hidden="true" className="mt-1.5 flex gap-1">
                {[palette.accent, palette.background, palette.text].map((c) => <span className="h-3.5 w-3.5 rounded-full border border-black/15" key={c} style={{ background: c }} />)}
              </span>
              <span className="mt-1 block font-medium leading-tight">{palette.name}</span>
              {on && <Check aria-hidden="true" className="absolute right-1.5 top-1.5 h-4 w-4 rounded-full bg-[#302B22] p-0.5 text-white" />}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="sr-only" role="status">{announce}</p>
      {!usingDefault && !current && <p className="mt-2 text-xs text-[#6F675B]">You are using custom colours.</p>}
    </section>
  );
}

function FontCards({ label, value, onChange }: { label: string; value?: FontKey; onChange: (next: FontKey | undefined) => void }) {
  return (
    <div>
      <h3 className="mb-1 text-sm font-medium" id={`font-${label}`}>{label}</h3>
      <div aria-labelledby={`font-${label}`} className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup">
        <button aria-checked={!value} className={`${cardBase} ${cardState(!value)} min-h-16`} onClick={() => onChange(undefined)} role="radio" type="button">
          <span className="block text-[#6F675B]">Template default</span>
          {!value && <Check aria-hidden="true" className="absolute right-1.5 top-1.5 h-4 w-4 rounded-full bg-[#302B22] p-0.5 text-white" />}
        </button>
        {(Object.entries(FONT_OPTIONS) as [FontKey, (typeof FONT_OPTIONS)[FontKey]][]).map(([id, option]) => (
          <button aria-checked={value === id} aria-label={option.label} className={`${cardBase} ${cardState(value === id)} min-h-16`} key={id} onClick={() => onChange(id)} role="radio" type="button">
            <span aria-hidden="true" className="block text-xl leading-tight" style={{ fontFamily: option.css }}>Alex &amp; Jordan</span>
            <span aria-hidden="true" className="block text-[10px] text-[#6F675B]">{option.label.split(" (")[0]}</span>
            {value === id && <Check aria-hidden="true" className="absolute right-1.5 top-1.5 h-4 w-4 rounded-full bg-[#302B22] p-0.5 text-white" />}
          </button>
        ))}
      </div>
    </div>
  );
}

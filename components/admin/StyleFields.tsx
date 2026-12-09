"use client";

import { COVER_OPTIONS, HERO_OPTIONS, FONT_OPTIONS, ORNAMENT_OPTIONS, PARTICLE_OPTIONS, PHOTO_MOTION_OPTIONS, SCROLL_MOTION_OPTIONS, TEXT_SIZES, type FontKey, type TextSize, type WeddingStyle } from "@/lib/wedding/style";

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
  { key: "heroLayout", label: "First screen", options: HERO_OPTIONS, empty: "classic" },
  { key: "cover", label: "Opening screen", options: COVER_OPTIONS, empty: "none" },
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
      <p className="mb-4 text-xs text-[#81796C]">Leave anything on “Theme default” to keep the visual style’s own look.</p>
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
              : <span className="mt-1 block text-xs font-normal text-[#81796C]">Theme default</span>}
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
      <h3 className="mb-3 mt-6 font-serif text-lg">Animations and decoration</h3>
      <div className="grid gap-4 md:grid-cols-3">
        {effects.map(({ key, label, options, empty }) => (
          <label className="text-sm font-medium" key={key}>
            {label}
            <select className={control} onChange={(event) => set(key, (event.target.value || undefined) as never)} value={value[key] ?? empty}>
              {!empty && <option value="">Theme default</option>}
              {Object.entries(options).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
            </select>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

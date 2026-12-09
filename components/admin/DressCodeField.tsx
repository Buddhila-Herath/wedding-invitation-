"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { DRESS_CODE_MAX, DRESS_COLORS, DRESS_STYLES, OTHER_STYLE, formatDressCode, parseDressCode } from "@/lib/wedding/dress-code";

const field = "mt-2 w-full cursor-pointer rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-3 outline-none focus:border-[#A88739] focus:ring-2 focus:ring-[#A88739]/15";

type Props = { value: string; onChange: (value: string) => void };

/** Pick a dress style and colours, or type your own. Saved as one line of text. */
export default function DressCodeField({ value, onChange }: Props) {
  const parsed = parseDressCode(value);
  const [newColor, setNewColor] = useState("");
  const known = new Set<string>(DRESS_COLORS.map((color) => color.name));
  const extra = parsed.colors.filter((color) => !known.has(color));
  const update = (next: Partial<typeof parsed>) => onChange(formatDressCode({ ...parsed, ...next }));
  const fits = (colors: string[]) => formatDressCode({ ...parsed, colors }).length <= DRESS_CODE_MAX;

  function toggle(name: string) {
    const colors = parsed.colors.includes(name) ? parsed.colors.filter((color) => color !== name) : [...parsed.colors, name];
    if (fits(colors)) update({ colors });
  }

  function addColor() {
    const name = newColor.trim().replace(/\s+/g, " ");
    if (!name || /[<>,]/.test(name) || parsed.colors.some((color) => color.toLowerCase() === name.toLowerCase())) return;
    const colors = [...parsed.colors, name];
    if (!fits(colors)) return;
    update({ colors });
    setNewColor("");
  }

  return (
    <div className="md:col-span-2">
      <label className="block text-sm font-medium" htmlFor="dress-style">
        Dress code
        <select className={field} id="dress-style" onChange={(event) => update({ style: event.target.value, custom: event.target.value === OTHER_STYLE ? parsed.custom : "" })} value={parsed.style}>
          <option value="">No dress code</option>
          {DRESS_STYLES.map((style) => <option key={style} value={style}>{style}</option>)}
          <option value={OTHER_STYLE}>Other (type your own)</option>
        </select>
      </label>
      {parsed.style === OTHER_STYLE && (
        <input aria-label="Your own dress code" className={field.replace("cursor-pointer", "")} maxLength={60} onChange={(event) => update({ custom: event.target.value })} placeholder="e.g. Garden party, pastel tones" value={parsed.custom} />
      )}

      <fieldset className="mt-4">
        <legend className="text-sm font-medium">Colours guests can wear <span className="font-normal text-[#81796C]">(optional)</span></legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {[...DRESS_COLORS.map((color) => ({ name: color.name, hex: color.hex as string })), ...extra.map((name) => ({ name, hex: "" }))].map((color) => {
            const on = parsed.colors.includes(color.name);
            return (
              <button aria-pressed={on} className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition ${on ? "border-[#A88739] bg-[#F2EBD9]" : "border-[#E6E0D4] bg-white hover:bg-[#F7F4EE]"}`} key={color.name} onClick={() => toggle(color.name)} type="button">
                <span aria-hidden="true" className="flex h-4 w-4 items-center justify-center rounded-full border border-black/15" style={color.hex ? { background: color.hex } : undefined}>
                  {on && <Check color={color.hex && ["#FFFFFF", "#FFFFF0", "#F3E5C8", "#F4C6CF", "#F6B99A", "#C0C0C0", "#9CC9E8", "#C9B6E4"].includes(color.hex) ? "#29251F" : "#fff"} size={11} strokeWidth={3} />}
                </span>
                {color.name}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex gap-2">
          <input aria-label="Add another colour" className="w-full max-w-xs rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-2.5 text-sm outline-none focus:border-[#A88739] focus:ring-2 focus:ring-[#A88739]/15" maxLength={30} onChange={(event) => setNewColor(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addColor(); } }} placeholder="Another colour, e.g. Teal" value={newColor} />
          <button className="inline-flex items-center gap-1 rounded-xl border border-[#D9C99E] px-3 text-sm text-[#755B22] hover:bg-[#F2EBD9]" onClick={addColor} type="button"><Plus aria-hidden="true" size={14} /> Add</button>
        </div>
        <p className="mt-1 text-xs text-[#81796C]">{value ? `Guests will see: “${value}”` : "Nothing is shown to guests until you choose something."}</p>
      </fieldset>
    </div>
  );
}

"use client";

import { HIDEABLE_SECTIONS, isShown, type HideableSection } from "@/lib/wedding/visibility";
import type { WeddingPageContent } from "@/lib/types";

const LABELS: Record<HideableSection, [wedding: string, event: string]> = {
  couple: ["Bride and groom", "About the host"],
  story: ["Our story", "Story"],
  countdown: ["Countdown", "Countdown"],
  details: ["Wedding details and map", "Event details and map"],
  gallery: ["Photo gallery", "Photo gallery"],
  schedule: ["Programme / schedule", "Programme / schedule"],
  gift: ["Gift details", "Gift details"],
};

/** Tick boxes for the sections of the website. A section the template does not have is not listed. */
export default function SectionVisibility({ value, onChange, weddingSite }: { value: WeddingPageContent; onChange: (content: WeddingPageContent) => void; weddingSite: boolean }) {
  const inTemplate: readonly string[] = value.design.sections;
  const extras: readonly string[] = ["gallery", "schedule", "gift"];
  const options = HIDEABLE_SECTIONS.filter((id) => extras.includes(id) || inTemplate.includes(id));

  function toggle(id: HideableSection, show: boolean) {
    const others = (value.design.hidden ?? []).filter((entry) => entry !== id);
    onChange({ ...value, design: { ...value.design, hidden: show ? others : [...others, id] } });
  }

  const row = "flex items-center gap-3 rounded-lg border border-[#E6E0D4] bg-white px-3 py-2.5 text-sm";
  return (
    <fieldset className="rounded-xl border border-[#EEE9E0] bg-[#FCFBF8] p-4 sm:p-5">
      <legend className="px-1 font-serif text-lg">Sections to show</legend>
      <p className="text-xs text-[#81796C]">Untick a section to leave it off your website, then save. Nothing you typed is deleted. A section with nothing filled in stays hidden.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {options.map((id) => (
          <label className={row} key={id}>
            <input checked={isShown(value.design, id)} className="h-5 w-5" onChange={(event) => toggle(id, event.target.checked)} type="checkbox" />
            {LABELS[id][weddingSite ? 0 : 1]}
          </label>
        ))}
        <label className={row}>
          <input checked={value.wishes.enabled} className="h-5 w-5" onChange={(event) => onChange({ ...value, wishes: { ...value.wishes, enabled: event.target.checked } })} type="checkbox" />
          Wishes wall
        </label>
      </div>
    </fieldset>
  );
}

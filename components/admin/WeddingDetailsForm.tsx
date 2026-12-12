"use client";

import type { FormEvent } from "react";
import { useEditorApi } from "@/components/admin/EditorApi";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, MapPin } from "lucide-react";
import LocationPicker from "@/components/admin/LocationPicker";
import StyleFields from "@/components/admin/StyleFields";
import WeddingContentEditor from "@/components/admin/WeddingContentEditor";
import type { WeddingInfo, WeddingTemplateDefinition } from "@/lib/types";
import TimePicker from "@/components/ui/TimePicker";
import DressCodeField from "@/components/admin/DressCodeField";

type Props = {
  wedding: WeddingInfo;
  setWedding: (wedding: WeddingInfo) => void;
  templates: WeddingTemplateDefinition[];
  hasWedding: boolean;
  saving: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

export default function WeddingDetailsForm({
  wedding, setWedding, templates, hasWedding, saving, onSubmit,
}: Props) {
  const { templatesLocked } = useEditorApi();
  return (
        <section className="rounded-2xl border border-[#E8E1D4] bg-white p-5 sm:p-8">
          <div className="mb-7 flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F2EBD9] text-[#9A7934]">
              <CalendarDays size={19} aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-serif text-xl">Wedding information</h2>
              <p className="mt-1 text-sm text-[#81796C]">
                These details appear on the public wedding page and invitations.
              </p>
            </div>
          </div>
          <form className="grid gap-5 md:grid-cols-2" onSubmit={onSubmit}>
            <TextField label="Groom's name" value={wedding.groomName} onChange={(value) => setWedding({ ...wedding, groomName: value })} required />
            <TextField label="Bride's name" value={wedding.brideName} onChange={(value) => setWedding({ ...wedding, brideName: value })} required />
            <TextField label="Wedding date" type="date" value={wedding.weddingDate} onChange={(value) => setWedding({ ...wedding, weddingDate: value })} />
            <div className="block text-sm font-medium">
              Wedding time
              <TimePicker label="Wedding time" onChange={(value) => setWedding({ ...wedding, weddingTime: value })} value={wedding.weddingTime} />
            </div>
            <TextField label="Venue name" value={wedding.venueName} onChange={(value) => setWedding({ ...wedding, venueName: value })} />
            <TextField label="Venue address" value={wedding.venueAddress} onChange={(value) => setWedding({ ...wedding, venueAddress: value })} />
            <TextField label="Google Maps link" value={wedding.googleMapsUrl} onChange={(value) => setWedding({ ...wedding, googleMapsUrl: value })} placeholder="https://maps.google.com/..." />
            <div className="md:col-span-2 md:order-none">
              <LocationPicker
                latitude={wedding.venueLatitude}
                longitude={wedding.venueLongitude}
                mapsLink={wedding.googleMapsUrl}
                onChange={(venueLatitude, venueLongitude) => setWedding({ ...wedding, venueLatitude, venueLongitude })}
              />
            </div>
            <DressCodeField onChange={(value) => setWedding({ ...wedding, dressCode: value })} value={wedding.dressCode} />
            <label className="block text-sm font-medium md:col-span-2">
              Wedding description
              <textarea
                className="mt-2 min-h-28 w-full rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-3 outline-none focus:border-[#A88739] focus:ring-2 focus:ring-[#A88739]/15"
                maxLength={2000}
                onChange={(event) => setWedding({ ...wedding, weddingDescription: event.target.value })}
                value={wedding.weddingDescription}
              />
            </label>
            <label className="block text-sm font-medium md:col-span-2" htmlFor="wedding-template">
              Invitation template
              <select
                className="mt-2 w-full rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-3 disabled:opacity-70"
                disabled={templatesLocked}
                id="wedding-template"
                onChange={(event) => {
                  const selected = templates.find((template) => template.id === event.target.value);
                  if (!selected) return;
                  setWedding({
                    ...wedding,
                    templateId: selected.id,
                    content: {
                      ...wedding.content,
                      design: { template: selected.theme, sections: selected.sections, style: selected.style ?? {} },
                    },
                  });
                }}
                value={wedding.templateId ?? "classic-gold"}
              >
                {templates.map((template) => (
                  <option key={template.id} value={template.id}>{template.name}</option>
                ))}
              </select>
              <span className="mt-1 block text-xs font-normal text-[#81796C]">
                <a
                  className="underline"
                  href={`/templates/${encodeURIComponent(wedding.templateId ?? "classic-gold")}`}
                  rel="noreferrer"
                  target="_blank"
                >
                  Preview this template
                </a>
                {templatesLocked ? " · Your purchased template. Colours, fonts and effects can still be changed below." : <>{" · "}<Link className="underline" href="/admin/templates">Manage template layouts</Link></>}
              </span>
            </label>
            <div className="md:col-span-2">
              <StyleFields
                value={wedding.content.design.style ?? {}}
                onChange={(style) => setWedding({ ...wedding, content: { ...wedding.content, design: { ...wedding.content.design, style } } })}
              />
              <p className="mt-2 text-xs text-[#81796C]">{templatesLocked ? "Save, then reload your site to see the change." : "These apply to this couple only. Save, then reload their site to see the change."}</p>
            </div>
            <WeddingContentEditor weddingId={wedding.id}
              value={wedding.content}
              onChange={(content) => setWedding({ ...wedding, content })}
            />
            <div className="flex flex-col gap-3 md:col-span-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-1.5 text-xs text-[#81796C]">
                <MapPin size={14} aria-hidden="true" />
                Maps links must be secure Google Maps URLs.
              </p>
              <button
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#302B22] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#514631] disabled:opacity-60"
                disabled={saving}
                type="submit"
              >
                {saving ? "Saving..." : hasWedding ? "Save wedding details" : "Create wedding details"}
                <ArrowUpRight size={16} aria-hidden="true" />
              </button>
            </div>
          </form>
        </section>
  );
}

function TextField({
  label,
  value,
  onChange,
  required = false,
  type = "text",
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: string;
  placeholder?: string;
}) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <label className="block text-sm font-medium" htmlFor={id}>
      {label}
      <input
        className="mt-2 w-full rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-3 outline-none focus:border-[#A88739] focus:ring-2 focus:ring-[#A88739]/15"
        id={id}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
        type={type}
        value={value}
      />
    </label>
  );
}

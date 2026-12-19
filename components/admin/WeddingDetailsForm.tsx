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
import { defaultInviteMessage, detailsHeading, fillWording, isWedding } from "@/lib/wedding/events";
import { isTranslated, LANGUAGES, LANGUAGE_NAMES, normalizeLanguage, type Language } from "@/lib/i18n/messages";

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
  const weddingSite = isWedding(wedding);
  const invitation = wedding.content.invitation;
  const wording = invitation.inviteMessage ?? "";
  const setWording = (inviteMessage: string) => setWedding({ ...wedding, content: { ...wedding.content, invitation: { ...invitation, inviteMessage } } });
  const language = normalizeLanguage(wedding.language);
  /** The sentence suggested for this event in the chosen language ("" = the classic English wedding wording). */
  const suggested = (lang: Language) => (weddingSite && !isTranslated(lang) ? "" : defaultInviteMessage(wedding, lang));
  function chooseLanguage(next: Language) {
    // Wording that is empty, or still just a suggestion in the old language, moves to the new language. Wording the owner wrote stays.
    const untouched = !wording.trim() || LANGUAGES.some((lang) => wording === defaultInviteMessage(wedding, lang));
    setWedding({
      ...wedding,
      language: next,
      content: untouched ? { ...wedding.content, invitation: { ...invitation, inviteMessage: suggested(next) } } : wedding.content,
    });
  }
  const sample = fillWording(wording || suggested(language), {
    guestName: "Sandun",
    groomName: wedding.groomName,
    brideName: wedding.brideName,
    hostName: wedding.hostName ?? "",
    eventTitle: wedding.eventTitle ?? "",
    organizationName: wedding.hostName ?? "",
  });
  return (
        <section className="rounded-2xl border border-[#E8E1D4] bg-white p-5 sm:p-8">
          <div className="mb-7 flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F2EBD9] text-[#80651F]">
              <CalendarDays size={19} aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-serif text-xl">{detailsHeading({ eventType: wedding.eventType, eventLabel: templates.find((item) => item.id === wedding.templateId)?.eventLabel })}</h2>
              <p className="mt-1 text-sm text-[#6F675B]">
                These details appear on your invitation site and on every guest’s invitation.
              </p>
            </div>
          </div>
          <form className="grid gap-5 md:grid-cols-2" onSubmit={onSubmit}>
            {weddingSite ? (
              <>
                <TextField label="Groom's name" value={wedding.groomName} onChange={(value) => setWedding({ ...wedding, groomName: value })} required />
                <TextField label="Bride's name" value={wedding.brideName} onChange={(value) => setWedding({ ...wedding, brideName: value })} required />
                <TextField label="Wedding date" type="date" value={wedding.weddingDate} onChange={(value) => setWedding({ ...wedding, weddingDate: value })} />
                <div className="block text-sm font-medium">
                  Wedding time
                  <TimePicker label="Wedding time" onChange={(value) => setWedding({ ...wedding, weddingTime: value })} value={wedding.weddingTime} />
                </div>
              </>
            ) : (
              <>
                <TextField label="Event title" maxLength={150} placeholder="e.g. Nadeesha's Birthday Celebration" value={wedding.eventTitle ?? ""} onChange={(value) => setWedding({ ...wedding, eventTitle: value })} required />
                <TextField label="Host or organization name" maxLength={150} value={wedding.hostName ?? ""} onChange={(value) => setWedding({ ...wedding, hostName: value })} required />
                <TextField label="Event date" type="date" value={wedding.eventDate ?? ""} onChange={(value) => setWedding({ ...wedding, eventDate: value })} />
                <div className="block text-sm font-medium">
                  Event time
                  <TimePicker label="Event time" onChange={(value) => setWedding({ ...wedding, eventTime: value })} value={wedding.eventTime ?? ""} />
                </div>
              </>
            )}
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
            {!weddingSite && (
              <>
                <TextField label="Contact name" maxLength={100} value={wedding.contactName ?? ""} onChange={(value) => setWedding({ ...wedding, contactName: value })} />
                <div>
                  <TextField label="Public contact number shown to guests" maxLength={40} type="tel" value={wedding.contactPhone ?? ""} onChange={(value) => setWedding({ ...wedding, contactPhone: value })} />
                  <p className="mt-1 text-xs text-[#6F675B]">Leave empty to keep it private.</p>
                </div>
              </>
            )}
            <DressCodeField onChange={(value) => setWedding({ ...wedding, dressCode: value })} value={wedding.dressCode} />
            <label className="block text-sm font-medium md:col-span-2">
              {weddingSite ? "Wedding description" : "Event description"}
              <textarea
                className="mt-2 min-h-28 w-full rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-3 outline-none focus:border-[#A88739] focus:ring-2 focus:ring-[#A88739]/15"
                maxLength={2000}
                onChange={(event) => setWedding(weddingSite ? { ...wedding, weddingDescription: event.target.value } : { ...wedding, eventDescription: event.target.value })}
                value={weddingSite ? wedding.weddingDescription : wedding.eventDescription ?? ""}
              />
            </label>
            <label className="block text-sm font-medium md:col-span-2" htmlFor="invitation-language">
              Invitation language
              <select
                className="mt-2 w-full rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-3 md:w-1/2"
                id="invitation-language"
                onChange={(event) => chooseLanguage(normalizeLanguage(event.target.value))}
                value={language}
              >
                {LANGUAGES.map((lang) => <option key={lang} value={lang}>{LANGUAGE_NAMES[lang]}</option>)}
              </select>
              <span className="mt-1 block text-xs font-normal text-[#6F675B]">
                What your guests see: buttons, reply form, calendar, countdown, dates and the greeting. Names, headings and descriptions are your own wording, so type them in the language you prefer. The dashboards stay in English.
              </span>
            </label>
            <label className="block text-sm font-medium md:col-span-2">
              Invitation wording
              <textarea
                className="mt-2 min-h-20 w-full rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-3 outline-none focus:border-[#A88739] focus:ring-2 focus:ring-[#A88739]/15"
                maxLength={500}
                onChange={(event) => setWording(event.target.value)}
                placeholder={weddingSite && !isTranslated(language) ? "Leave empty for the classic wording, or write your own" : defaultInviteMessage(wedding, language)}
                value={wording}
              />
              <span className="mt-1 flex flex-wrap items-center gap-2 text-xs font-normal text-[#6F675B]">
                Use {"{guestName}"} for each guest’s name{weddingSite ? ", {groomName} and {brideName}" : ", {hostName} and {eventTitle}"}.
                <button className="rounded-full border border-[#E6E0D4] px-3 py-1" onClick={() => setWording(defaultInviteMessage(wedding, language))} type="button">Use the suggested wording</button>
              </span>
              {sample && <span className="mt-2 block rounded-xl bg-[#FBF8F1] px-4 py-3 text-sm font-normal italic text-[#5E574B]" data-testid="wording-preview">{sample}</span>}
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
                    // Shown at once; the server sets the real event type from the template when saving.
                    eventType: selected.eventType ?? "wedding",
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
              <span className="mt-1 block text-xs font-normal text-[#6F675B]">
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
              <p className="mt-2 text-xs text-[#6F675B]">{templatesLocked ? "Save, then reload your site to see the change." : "These apply to this site only. Save, then reload it to see the change."}</p>
            </div>
            <WeddingContentEditor eventType={wedding.eventType} weddingId={wedding.id}
              value={wedding.content}
              onChange={(content) => setWedding({ ...wedding, content })}
            />
            <div className="flex flex-col gap-3 md:col-span-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-1.5 text-xs text-[#6F675B]">
                <MapPin size={14} aria-hidden="true" />
                Maps links must be secure Google Maps URLs.
              </p>
              <button
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#302B22] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#514631] disabled:opacity-60"
                disabled={saving}
                type="submit"
              >
                {saving ? "Saving..." : hasWedding ? (weddingSite ? "Save wedding details" : "Save event details") : (weddingSite ? "Create wedding details" : "Create event details")}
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
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: string;
  placeholder?: string;
  maxLength?: number;
}) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <label className="block text-sm font-medium" htmlFor={id}>
      {label}
      <input
        className="mt-2 w-full rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-3 outline-none focus:border-[#A88739] focus:ring-2 focus:ring-[#A88739]/15"
        id={id}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
        type={type}
        value={value}
      />
    </label>
  );
}

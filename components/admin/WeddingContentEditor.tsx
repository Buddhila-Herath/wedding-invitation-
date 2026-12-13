"use client";

import { isWedding } from "@/lib/wedding/events";
import type { ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import ExtrasFields from "@/components/admin/ExtrasFields";
import MediaFields from "@/components/admin/MediaFields";
import PhotoField from "@/components/admin/PhotoField";
import type { StoryEvent, WeddingPageContent } from "@/lib/types";

type Props = {
  weddingId?: string;
  /** The site's event type: weddings keep every couple and wedding label; other events see host and event labels. */
  eventType?: string;
  value: WeddingPageContent;
  onChange: (content: WeddingPageContent) => void;
};

type StringKeys<T> = {
  [K in keyof T]: T[K] extends string ? K : never;
}[keyof T];

type StoryTextField = StringKeys<StoryEvent>;

function isStoryIcon(value: string): value is StoryEvent["icon"] {
  return value === "graduation" || value === "book" || value === "heart" || value === "sparkles";
}

function isStorySide(value: string): value is StoryEvent["side"] {
  return value === "left" || value === "right";
}

function TextInput({
  id,
  label,
  value,
  onChange,
  maxLength = 300,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
}) {
  return (
    <label className="block text-sm font-medium" htmlFor={id}>
      {label}
      <input
        id={id}
        className="mt-2 w-full rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-3 font-normal outline-none focus:border-[#A88739] focus:ring-2 focus:ring-[#A88739]/15"
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      />
    </label>
  );
}

function TextArea({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm font-medium" htmlFor={id}>
      {label}
      <textarea
        id={id}
        className="mt-2 min-h-24 w-full rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-3 font-normal outline-none focus:border-[#A88739] focus:ring-2 focus:ring-[#A88739]/15"
        maxLength={2000}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      />
    </label>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <details className="rounded-xl border border-[#EEE9E0] bg-[#FCFBF8] p-4 sm:p-5">
      <summary className="cursor-pointer font-medium">{title}</summary>
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">{children}</div>
    </details>
  );
}

export default function WeddingContentEditor({ value, onChange, weddingId, eventType }: Props) {
  const weddingSite = isWedding({ eventType });
  function updateSection<K extends keyof WeddingPageContent>(
    section: K,
    patch: Partial<WeddingPageContent[K]>,
  ) {
    onChange({
      ...value,
      [section]: { ...value[section], ...patch },
    });
  }

  function updateEvent(index: number, patch: Partial<StoryEvent>) {
    updateSection("story", {
      events: value.story.events.map((event, eventIndex) =>
        eventIndex === index ? { ...event, ...patch } : event,
      ),
    });
  }

  function addEvent() {
    const newEvent: StoryEvent = {
      id: `event-${Date.now().toString(36)}-${value.story.events.length}`,
      year: "",
      title: "",
      subtitle: "",
      description: "",
      imageUrl: "",
      imageAlt: "",
      side: value.story.events.length % 2 === 0 ? "left" : "right",
      icon: "heart",
    };
    updateSection("story", { events: [...value.story.events, newEvent] });
  }

  function removeEvent(index: number) {
    updateSection("story", {
      events: value.story.events.filter((_, eventIndex) => eventIndex !== index),
    });
  }

  function moveEvent(index: number, direction: -1 | 1) {
    const destination = index + direction;
    if (destination < 0 || destination >= value.story.events.length) return;
    const events = [...value.story.events];
    [events[index], events[destination]] = [events[destination], events[index]];
    updateSection("story", { events });
  }

  function input<K extends keyof WeddingPageContent>(
    section: K,
    key: StringKeys<WeddingPageContent[K]>,
    label: string,
    current: string,
    multiline = false,
  ) {
    const id = `${String(section)}-${String(key)}`;
    const maxLength = String(key).toLowerCase().includes("url") ? 2048 : 300;
    const onFieldChange = (next: string) => {
      const nextContent = { ...value };
      nextContent[section] = { ...value[section], [key]: next };
      onChange(nextContent);
    };

    if (String(key).toLowerCase().endsWith("imageurl")) {
      return <PhotoField key={id} id={id} label={label.replace(/ URL$/, "")} value={current} onChange={onFieldChange} />;
    }

    return multiline ? (
      <TextArea key={id} id={id} label={label} value={current} onChange={onFieldChange} />
    ) : (
      <TextInput key={id} id={id} label={label} value={current} maxLength={maxLength} onChange={onFieldChange} />
    );
  }

  function eventField(
    index: number,
    field: StoryTextField,
    label: string,
    value: string,
    multiline = false,
  ) {
    const id = `story-event-${index}-${field}`;
    const maxLength = field === "imageUrl" ? 2048 : 300;
    const onFieldChange = (next: string) => updateEvent(index, { [field]: next });
    if (field === "imageUrl") {
      return <PhotoField id={id} label={label.replace(/ URL$/, "")} value={value} onChange={onFieldChange} />;
    }
    return multiline ? (
      <TextArea id={id} label={label} value={value} onChange={onFieldChange} />
    ) : (
      <TextInput id={id} label={label} value={value} maxLength={maxLength} onChange={onFieldChange} />
    );
  }

  return (
    <div className="mt-8 space-y-3 md:col-span-2">
      <div>
        <h3 className="font-serif text-xl">Public page content</h3>
        <p className="mt-1 text-sm text-[#81796C]">
          Edit the wording and photos for every public page section. Upload photos from your device or paste a secure link.
        </p>
      </div>

      <Section title="Site metadata and invitation messages">
        {input("site", "pageTitle", "Browser and search title", value.site.pageTitle)}
        {input("site", "pageDescription", "Search and share description", value.site.pageDescription, true)}
        {input("site", "shareImageUrl", "Social share image URL", value.site.shareImageUrl)}
        {input("site", "invitationLoadingMessage", "Invitation loading message", value.site.invitationLoadingMessage)}
        {input("site", "invitationUnavailableTitle", "Unavailable invitation title", value.site.invitationUnavailableTitle)}
        {input("site", "invitationUnavailableMessage", "Unavailable invitation message", value.site.invitationUnavailableMessage, true)}
        {input("site", "invitationErrorTitle", "Invitation error title", value.site.invitationErrorTitle)}
        {input("site", "invitationErrorMessage", "Invitation error message", value.site.invitationErrorMessage, true)}
        {input("site", "invitationHomeLabel", "Invitation page link label", value.site.invitationHomeLabel)}
      </Section>

      <Section title="Navigation and hero">
        {input("navigation", "brandKicker", "Logo top line", value.navigation.brandKicker)}
        {input("navigation", "brandScript", "Logo script line", value.navigation.brandScript)}
        {input("navigation", "home", "Home navigation label", value.navigation.home)}
        {input("navigation", "story", "Story navigation label", value.navigation.story)}
        {input("navigation", "wedding", weddingSite ? "Wedding navigation label" : "Event navigation label", value.navigation.wedding)}
        {input("navigation", "countdown", "Countdown navigation label", value.navigation.countdown)}
        {input("navigation", "location", "Location navigation label", value.navigation.location)}
        {input("navigation", "invitation", "Invitation navigation label", value.navigation.invitation)}
        {input("hero", "titleLineOne", "Hero title line one", value.hero.titleLineOne)}
        {input("hero", "titleLineTwo", "Hero title line two", value.hero.titleLineTwo)}
        {input("hero", "imageUrl", "Hero image URL", value.hero.imageUrl)}
        {input("hero", "imageAlt", "Hero image description", value.hero.imageAlt)}
        {input("hero", "invitationLabel", "Hero button label", value.hero.invitationLabel)}
        {input("hero", "weddingDateFallback", "Date when not set", value.hero.weddingDateFallback)}
      </Section>

      <MediaFields value={value} onChange={onChange} />
      <ExtrasFields value={value} onChange={onChange} weddingId={weddingId} />

      <Section title={weddingSite ? "Couple profiles" : "Host section"}>
        {input("couple", "eyebrow", "Section eyebrow", value.couple.eyebrow)}
        {input("couple", "title", "Section title", value.couple.title)}
        {input("couple", "description", "Section description", value.couple.description, true)}
        {!weddingSite && input("couple", "groomImageUrl", "Host photo URL", value.couple.groomImageUrl)}
        {!weddingSite && input("couple", "groomImageAlt", "Host photo description", value.couple.groomImageAlt)}
        {weddingSite && <>
        {input("couple", "groomRole", "Groom label", value.couple.groomRole)}
        {input("couple", "groomSubtitle", "Groom subtitle", value.couple.groomSubtitle)}
        {input("couple", "groomBio", "Groom biography", value.couple.groomBio, true)}
        {input("couple", "groomImageUrl", "Groom image URL", value.couple.groomImageUrl)}
        {input("couple", "groomImageAlt", "Groom image description", value.couple.groomImageAlt)}
        {input("couple", "brideRole", "Bride label", value.couple.brideRole)}
        {input("couple", "brideSubtitle", "Bride subtitle", value.couple.brideSubtitle)}
        {input("couple", "brideBio", "Bride biography", value.couple.brideBio, true)}
        {input("couple", "brideImageUrl", "Bride image URL", value.couple.brideImageUrl)}
        {input("couple", "brideImageAlt", "Bride image description", value.couple.brideImageAlt)}
        {input("couple", "quote", "Closing quote", value.couple.quote, true)}
        {input("couple", "attribution", "Quote attribution", value.couple.attribution)}
        </>}
      </Section>

      <Section title={weddingSite ? "Our story and timeline" : "About and timeline"}>
        {input("story", "eyebrow", "Section eyebrow", value.story.eyebrow)}
        {input("story", "titleLineOne", "Title line one", value.story.titleLineOne)}
        {input("story", "titleLineTwo", "Title line two", value.story.titleLineTwo)}
        {input("story", "description", "Section description", value.story.description, true)}
        {input("story", "chapterLabel", "Timeline chapter label", value.story.chapterLabel)}
        {input("story", "memoryLabel", "Memory caption", value.story.memoryLabel)}
        {input("story", "closingEyebrow", "Closing eyebrow", value.story.closingEyebrow)}
        {input("story", "closingTitle", "Closing title", value.story.closingTitle)}
        {input("story", "closingDescription", "Closing description", value.story.closingDescription, true)}
        {input("story", "closingSignature", "Closing signature", value.story.closingSignature)}
        <div className="md:col-span-2">
          <div className="flex items-center justify-between gap-4">
            <h4 className="font-medium">Timeline events</h4>
            <button
              className="rounded-lg border border-[#D9C99E] px-3 py-2 text-sm text-[#755B22] disabled:opacity-50"
              disabled={value.story.events.length >= 12}
              onClick={addEvent}
              type="button"
            >
              Add event
            </button>
          </div>
          <div className="mt-3 space-y-4">
            {value.story.events.map((event, index) => (
              <fieldset key={event.id} className="grid gap-4 rounded-lg border border-[#E6E0D4] p-4 md:grid-cols-2">
                <legend className="px-2 text-sm font-medium">Event {index + 1}</legend>
                {eventField(index, "year", "Year or date", event.year)}
                {eventField(index, "title", "Event title", event.title)}
                {eventField(index, "subtitle", "Event subtitle", event.subtitle)}
                {eventField(index, "description", "Event description", event.description, true)}
                {eventField(index, "imageUrl", "Event image URL", event.imageUrl)}
                {eventField(index, "imageAlt", "Event image description", event.imageAlt)}
                <label className="block text-sm font-medium">
                  Timeline side
                  <select
                    className="mt-2 w-full rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-3"
                    onChange={(event) => {
                      if (isStorySide(event.target.value)) updateEvent(index, { side: event.target.value });
                    }}
                    value={event.side}
                  >
                    <option value="left">Left</option>
                    <option value="right">Right</option>
                  </select>
                </label>
                <label className="block text-sm font-medium">
                  Timeline icon
                  <select
                    className="mt-2 w-full rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-3"
                    onChange={(event) => {
                      if (isStoryIcon(event.target.value)) updateEvent(index, { icon: event.target.value });
                    }}
                    value={event.icon}
                  >
                    <option value="graduation">Graduation</option>
                    <option value="book">Book</option>
                    <option value="heart">Heart</option>
                    <option value="sparkles">Sparkles</option>
                  </select>
                </label>
                <div className="flex flex-wrap gap-2 md:col-span-2">
                  <button
                    aria-label={`Move event ${index + 1} up`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E6E0D4] px-3 py-2 text-sm disabled:opacity-40"
                    disabled={index === 0}
                    onClick={() => moveEvent(index, -1)}
                    type="button"
                  >
                    <ArrowUp size={15} aria-hidden="true" />
                    Move up
                  </button>
                  <button
                    aria-label={`Move event ${index + 1} down`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E6E0D4] px-3 py-2 text-sm disabled:opacity-40"
                    disabled={index === value.story.events.length - 1}
                    onClick={() => moveEvent(index, 1)}
                    type="button"
                  >
                    <ArrowDown size={15} aria-hidden="true" />
                    Move down
                  </button>
                  <button
                    className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-700"
                    onClick={() => removeEvent(index)}
                    type="button"
                  >
                    Remove event
                  </button>
                </div>
              </fieldset>
            ))}
            {value.story.events.length === 0 && (
              <p className="rounded-lg bg-white p-4 text-sm text-[#81796C]">No timeline events. Add an event to show the story timeline.</p>
            )}
          </div>
        </div>
      </Section>

      <Section title="Countdown">
        {input("countdown", "eyebrow", "Section eyebrow", value.countdown.eyebrow)}
        {input("countdown", "title", "Title", value.countdown.title)}
        {input("countdown", "accentTitle", "Accent title", value.countdown.accentTitle)}
        {input("countdown", "description", "Description", value.countdown.description, true)}
        {input("countdown", "saveDateLabel", "Date card label", value.countdown.saveDateLabel)}
        {input("countdown", "dateFallback", "Date when not set", value.countdown.dateFallback)}
        {input("countdown", "dateAnnouncementFallback", "Date announcement fallback", value.countdown.dateAnnouncementFallback)}
        {input("countdown", "daysLabel", "Days unit", value.countdown.daysLabel)}
        {input("countdown", "hoursLabel", "Hours unit", value.countdown.hoursLabel)}
        {input("countdown", "minutesLabel", "Minutes unit", value.countdown.minutesLabel)}
        {input("countdown", "secondsLabel", "Seconds unit", value.countdown.secondsLabel)}
        {input("countdown", "weddingDayMessage", weddingSite ? "Wedding day message" : "Event day message", value.countdown.weddingDayMessage)}
        {input("countdown", "weddingDayCaption", weddingSite ? "Wedding day caption" : "Event day caption", value.countdown.weddingDayCaption)}
        {input("countdown", "closingMessage", "Closing message", value.countdown.closingMessage)}
      </Section>

      <Section title={weddingSite ? "Wedding details and location" : "Event details and location"}>
        {input("details", "eyebrow", "Section eyebrow", value.details.eyebrow)}
        {input("details", "titleLineOne", "Title line one", value.details.titleLineOne)}
        {input("details", "titleLineTwo", "Title line two", value.details.titleLineTwo)}
        {input("details", "description", "Description", value.details.description, true)}
        {input("details", "dateLabel", "Date card label", value.details.dateLabel)}
        {input("details", "dateFallback", "Date fallback", value.details.dateFallback)}
        {input("details", "timeLabel", "Time card label", value.details.timeLabel)}
        {input("details", "timeFallback", "Time fallback", value.details.timeFallback)}
        {input("details", "venueLabel", "Venue card label", value.details.venueLabel)}
        {input("details", "venueFallback", "Venue fallback", value.details.venueFallback)}
        {input("details", "venueAddressFallback", "Address fallback", value.details.venueAddressFallback)}
        {input("details", "dressCodeLabel", "Dress code label", value.details.dressCodeLabel)}
        {input("details", "dressCodeFallback", "Dress code fallback", value.details.dressCodeFallback)}
        {input("details", "timeSubtitle", "Time card subtitle", value.details.timeSubtitle)}
        {input("details", "dressCodeSubtitle", "Dress code subtitle", value.details.dressCodeSubtitle)}
        {input("details", "venueEyebrow", "Venue section eyebrow", value.details.venueEyebrow)}
        {input("details", "venueTitleLineOne", "Venue title line one", value.details.venueTitleLineOne)}
        {input("details", "venueTitleLineTwo", "Venue title line two", value.details.venueTitleLineTwo)}
        {input("details", "directionsLabel", "Directions button label", value.details.directionsLabel)}
        {input("details", "mapTitle", "Map description", value.details.mapTitle)}
        {input("details", "bottomQuote", "Closing quote", value.details.bottomQuote)}
        {input("details", "bottomNote", "Closing note", value.details.bottomNote)}
      </Section>

      <Section title="Invitation wording">
        {input("invitation", "eyebrow", "Section eyebrow", value.invitation.eyebrow)}
        {input("invitation", "title", "Title", value.invitation.title)}
        {input("invitation", "description", "Description", value.invitation.description, true)}
        {input("invitation", "familyLine", "Family line", value.invitation.familyLine)}
        {input("invitation", "inviteLine", "Invitation line", value.invitation.inviteLine)}
        {input("invitation", "joiner", "Name joiner", value.invitation.joiner)}
        {input("invitation", "receptionLine", "Reception line", value.invitation.receptionLine)}
        {input("invitation", "dateFallback", "Date fallback", value.invitation.dateFallback)}
        {input("invitation", "timeFallback", "Time fallback", value.invitation.timeFallback)}
        {input("invitation", "venueFallback", "Venue fallback", value.invitation.venueFallback)}
        {input("invitation", "venueAddressFallback", "Address fallback", value.invitation.venueAddressFallback)}
        {input("invitation", "closingMessage", "Closing message", value.invitation.closingMessage, true)}
        {input("invitation", "closingDatePrefix", "Closing date prefix", value.invitation.closingDatePrefix)}
        {input("invitation", "detailsUnavailable", "Missing details message", value.invitation.detailsUnavailable)}
      </Section>

      <Section title="Footer and social links">
        {input("footer", "eyebrow", "Footer eyebrow", value.footer.eyebrow)}
        {input("footer", "exploreLabel", "Navigation heading", value.footer.exploreLabel)}
        {input("footer", "socialLabel", "Social heading", value.footer.socialLabel)}
        {input("footer", "instagramUrl", "Instagram URL", value.footer.instagramUrl)}
        {input("footer", "instagramLabel", "Instagram accessible name", value.footer.instagramLabel)}
        {input("footer", "websiteUrl", "Website URL or #home", value.footer.websiteUrl)}
        {input("footer", "websiteLabel", "Website accessible name", value.footer.websiteLabel)}
        {input("footer", "craftedMessage", "Footer message", value.footer.craftedMessage)}
        {input("footer", "copyrightSuffix", "Copyright suffix", value.footer.copyrightSuffix)}
        {input("footer", "backToTopLabel", "Back-to-top label", value.footer.backToTopLabel)}
      </Section>
    </div>
  );
}

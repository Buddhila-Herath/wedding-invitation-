/**
 * The words the platform uses for every kind of event. Weddings stay the main category:
 * anything without an event type (every record made before events existed) is a wedding.
 * Plain module with relative imports only, so it runs in the browser, on the server and in node tests.
 */
import { normalizeLanguage } from "../i18n/messages.ts";

export const EVENT_CATEGORIES = ["wedding", "celebration", "party", "corporate", "religious", "seasonal", "social", "other"] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<EventCategory, string> = {
  wedding: "Wedding",
  celebration: "Celebration",
  party: "Party",
  corporate: "Corporate",
  religious: "Religious",
  seasonal: "Seasonal",
  social: "Social",
  other: "Other",
};

/** The public gallery tabs, in order (after "All"). */
export const GALLERY_CATEGORIES: EventCategory[] = ["wedding", "celebration", "party", "corporate", "religious", "seasonal", "social"];

export const EVENT_TYPES = [
  "wedding", "engagement", "birthday", "anniversary", "baby_shower", "housewarming",
  "christmas_party", "new_year_party", "office_party", "annual_dinner", "team_outing",
  "workshop", "seminar", "conference", "product_launch", "shop_opening",
  "religious_event", "charity_event", "reunion", "graduation", "farewell",
  "party", "award_ceremony", "seasonal_event", "other",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

type EventTypeInfo = { label: string; category: EventCategory; heading: string; agenda?: boolean };

export const EVENT_TYPE_INFO: Record<EventType, EventTypeInfo> = {
  wedding: { label: "Wedding", category: "wedding", heading: "Wedding Details" },
  engagement: { label: "Engagement", category: "celebration", heading: "Engagement Details" },
  birthday: { label: "Birthday", category: "celebration", heading: "Birthday Details" },
  anniversary: { label: "Anniversary", category: "celebration", heading: "Anniversary Details" },
  baby_shower: { label: "Baby Shower", category: "celebration", heading: "Baby Shower Details" },
  housewarming: { label: "Housewarming", category: "social", heading: "Housewarming Details" },
  christmas_party: { label: "Christmas Party", category: "seasonal", heading: "Christmas Party Details" },
  new_year_party: { label: "New Year Party", category: "seasonal", heading: "New Year Party Details" },
  office_party: { label: "Office Party", category: "corporate", heading: "Event Details" },
  annual_dinner: { label: "Annual Dinner", category: "corporate", heading: "Event Details", agenda: true },
  team_outing: { label: "Team Outing", category: "corporate", heading: "Event Details", agenda: true },
  workshop: { label: "Workshop", category: "corporate", heading: "Workshop Details", agenda: true },
  seminar: { label: "Seminar", category: "corporate", heading: "Seminar Details", agenda: true },
  conference: { label: "Conference", category: "corporate", heading: "Conference Details", agenda: true },
  product_launch: { label: "Product Launch", category: "corporate", heading: "Event Details", agenda: true },
  shop_opening: { label: "Shop Opening", category: "corporate", heading: "Event Details" },
  religious_event: { label: "Religious Event", category: "religious", heading: "Event Details" },
  charity_event: { label: "Charity Event", category: "social", heading: "Event Details" },
  reunion: { label: "Reunion", category: "social", heading: "Reunion Details" },
  graduation: { label: "Graduation", category: "celebration", heading: "Graduation Details" },
  farewell: { label: "Farewell", category: "social", heading: "Farewell Details" },
  party: { label: "Party", category: "party", heading: "Party Details" },
  award_ceremony: { label: "Award Ceremony", category: "corporate", heading: "Award Ceremony Details", agenda: true },
  seasonal_event: { label: "Seasonal Event", category: "seasonal", heading: "Event Details" },
  other: { label: "Event", category: "other", heading: "Event Details" },
};

/**
 * Sample names for previews and gallery cards. Non-wedding templates never show a couple:
 * each event type has its own believable host and title.
 */
const SAMPLES: Partial<Record<EventType, { eventTitle: string; hostName: string }>> = {
  engagement: { eventTitle: "Our Engagement", hostName: "Dinithi & Sahan" },
  birthday: { eventTitle: "Nadeesha's 30th Birthday", hostName: "Nadeesha" },
  anniversary: { eventTitle: "25 Years Together", hostName: "The Perera Family" },
  baby_shower: { eventTitle: "Baby Shower for Amaya", hostName: "The Silva Family" },
  housewarming: { eventTitle: "Welcome to No. 12", hostName: "The Fernando Family" },
  christmas_party: { eventTitle: "Christmas Evening", hostName: "The Jayasinghe Family" },
  new_year_party: { eventTitle: "Countdown to 2028", hostName: "Dilan & Friends" },
  office_party: { eventTitle: "Office Night Out", hostName: "ABC Holdings" },
  annual_dinner: { eventTitle: "ABC Holdings Annual Dinner 2027", hostName: "ABC Holdings" },
  team_outing: { eventTitle: "Team Retreat 2027", hostName: "ABC Holdings" },
  workshop: { eventTitle: "Design Masterclass", hostName: "Studio Kandy" },
  seminar: { eventTitle: "Leadership Seminar", hostName: "Lanka Business Forum" },
  conference: { eventTitle: "Connect Conference 2027", hostName: "Lanka Tech Forum" },
  product_launch: { eventTitle: "Launch Night 2027", hostName: "Nova Labs" },
  shop_opening: { eventTitle: "Grand Opening", hostName: "Café Ceylon" },
  religious_event: { eventTitle: "Blessing Ceremony", hostName: "The Perera Family" },
  charity_event: { eventTitle: "Hope Charity Evening", hostName: "Hope Foundation" },
  reunion: { eventTitle: "Class of 2007 Reunion", hostName: "Old Boys' Association" },
  graduation: { eventTitle: "Graduation Celebration", hostName: "Kavindi" },
  farewell: { eventTitle: "Farewell, Nadeesha", hostName: "The Team" },
  party: { eventTitle: "Saturday Night Party", hostName: "Dilan" },
  award_ceremony: { eventTitle: "Excellence Awards 2027", hostName: "ABC Holdings" },
};

/** A sample title and host for previewing a non-wedding template. Uses the admin's label when set. */
export function sampleEvent(value: Typed & { category?: unknown }) {
  const type = eventTypeOf(value);
  const label = text(value?.eventLabel);
  const known = SAMPLES[type];
  if (known && !label) return known;
  // A custom ("other") event borrows a host that suits its category: a company for corporate, a family for religious, …
  const category = isEventCategory(value?.category) ? value.category : EVENT_TYPE_INFO[type].category;
  return { eventTitle: label ? `${label} 2027` : `Sample ${EVENT_TYPE_INFO[type].label} 2027`, hostName: known?.hostName ?? CATEGORY_SAMPLE_HOSTS[category] };
}

/** Sample hosts by category, for custom event types with no sample of their own. */
const CATEGORY_SAMPLE_HOSTS: Record<EventCategory, string> = {
  wedding: "Kasun & Nadeesha",
  celebration: "Nadeesha",
  party: "Dilan & Friends",
  corporate: "ABC Holdings",
  religious: "The Perera Family",
  seasonal: "The Jayasinghe Family",
  social: "Hope Foundation",
  other: "Your Organization",
};

/** First release: one invitation site per account. Ownership is Wedding.coupleId, so this can rise later. */
export const MAX_SITES_PER_ACCOUNT = 1;

export const isEventCategory = (value: unknown): value is EventCategory => typeof value === "string" && (EVENT_CATEGORIES as readonly string[]).includes(value);
export const isEventType = (value: unknown): value is EventType => typeof value === "string" && (EVENT_TYPES as readonly string[]).includes(value);

type Typed = { eventType?: unknown; eventLabel?: unknown } | null | undefined;

/** The event type of a site or template; missing, empty or unknown values are weddings. */
export function eventTypeOf(value: Typed | string): EventType {
  const type = typeof value === "string" ? value : value?.eventType;
  return isEventType(type) ? type : "wedding";
}

export function isWedding(value: Typed | string) {
  return eventTypeOf(value) === "wedding";
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** "Birthday", "Annual Dinner", or the admin's own label ("Client Appreciation Dinner"). */
export function eventTypeName(value: Typed) {
  return text(value?.eventLabel) || EVENT_TYPE_INFO[eventTypeOf(value)].label;
}

/** The editor heading: "Wedding Details", "Birthday Details", "{label} Details" or "Event Details". */
export function detailsHeading(value: Typed) {
  const type = eventTypeOf(value);
  const label = text(value?.eventLabel);
  if (type !== "wedding" && label) return `${label} Details`;
  return EVENT_TYPE_INFO[type].heading;
}

/** True for event types whose schedule reads better as an agenda. */
export const usesAgenda = (value: Typed) => Boolean(EVENT_TYPE_INFO[eventTypeOf(value)].agenda);

/** What the person who buys the template is called in the interface. */
export function accountRoleLabel(value: Typed | string) {
  return isWedding(value) ? "Wedding Couple" : "Event Organizer";
}

type Site = { eventType?: unknown; eventLabel?: unknown; groomName?: unknown; brideName?: unknown; eventTitle?: unknown; hostName?: unknown } | null | undefined;

/** The names a site is known by: "Kasun & Nadeesha" or "Nadeesha's Birthday Celebration". */
export function eventHeadline(site: Site) {
  if (isWedding(site)) return [text(site?.groomName), text(site?.brideName)].filter(Boolean).join(" & ");
  return text(site?.eventTitle) || text(site?.hostName) || eventTypeName(site);
}

/** "the wedding of Kasun & Nadeesha" / "Nadeesha's Birthday Celebration": completes "You are invited to …". */
export function invitePhrase(site: Site) {
  if (isWedding(site)) {
    const names = eventHeadline(site);
    return names ? `the wedding of ${names}` : "our wedding";
  }
  const title = text(site?.eventTitle);
  if (title) return title;
  const host = text(site?.hostName);
  return host ? `${host}'s ${eventTypeName(site)}` : `our ${eventTypeName(site)}`;
}

/** Calendar entry and browser-tab title for a site. */
export function inviteTitle(site: Site) {
  const headline = eventHeadline(site);
  if (isWedding(site)) return headline ? `${headline} — Wedding` : "Wedding";
  return headline || eventTypeName(site);
}

/** The name a guest's calendar entry is saved under: "Saman & Anjali's Wedding". */
export function calendarTitle(site: Site) {
  if (!isWedding(site)) return inviteTitle(site);
  const names = eventHeadline(site);
  return names ? `${names}'s Wedding` : "Wedding";
}

/** "You're invited to …" sentence for the manual WhatsApp share and plain-text messages. */
export function shareSentence(site: Site, link: string) {
  if (isWedding(site)) return `You're invited to the wedding of ${eventHeadline(site)}! Open your invitation and let us know if you can come: ${link}`;
  return `You're invited to ${invitePhrase(site)}! Open your invitation and let us know if you can come: ${link}`;
}

type Account = { organizerName?: unknown; groomName?: unknown; brideName?: unknown } | null | undefined;

/** The account holder's display name: their organizer name, else "Groom & Bride". */
export function organizerName(account: Account) {
  return text(account?.organizerName) || [text(account?.groomName), text(account?.brideName)].filter(Boolean).join(" & ");
}

/** True when the account has the names a wedding site needs. */
export function hasCoupleNames(account: Account) {
  return Boolean(text(account?.groomName) && text(account?.brideName));
}

/** The day of the event, whichever field the site uses. */
export function siteDate(site: { eventType?: unknown; weddingDate?: unknown; eventDate?: unknown } | null | undefined) {
  return isWedding(site) ? text(site?.weddingDate) || text(site?.eventDate) : text(site?.eventDate) || text(site?.weddingDate);
}

export function siteTime(site: { eventType?: unknown; weddingTime?: unknown; eventTime?: unknown } | null | undefined) {
  return isWedding(site) ? text(site?.weddingTime) || text(site?.eventTime) : text(site?.eventTime) || text(site?.weddingTime);
}

export type WordingValues = Partial<Record<"guestName" | "groomName" | "brideName" | "hostName" | "eventTitle" | "organizationName", string>>;

/**
 * Fills {guestName}-style placeholders. Known names with no value become empty; unknown
 * placeholders are left as typed. The result is plain text (React escapes it when shown).
 */
export function fillWording(template: string, values: WordingValues) {
  return template
    .replace(/\{([A-Za-z]+)\}/g, (match, key: string) => (key in values ? (values as Record<string, string | undefined>)[key] ?? "" : match))
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/** Starting invitation sentences in Sinhala and Tamil (weddings, birthdays, every other event). */
const TRANSLATED_INVITE = {
  si: {
    wedding: "ආදරණීය {guestName}, {groomName} සහ {brideName} ගේ මංගල උත්සවයට ඔබව සාදරයෙන් ආරාධනා කරමු.",
    birthday: "ආදරණීය {guestName}, {hostName} ගේ උපන්දින සැමරුමට ඔබට සාදරයෙන් ආරාධනා කරමු.",
    event: "ආදරණීය {guestName}, {eventTitle} සඳහා ඔබට සාදරයෙන් ආරාධනා කරමු.",
  },
  ta: {
    wedding: "அன்புள்ள {guestName}, {groomName} மற்றும் {brideName} ஆகியோரின் திருமணத்திற்கு உங்களை அன்புடன் அழைக்கிறோம்.",
    birthday: "அன்புள்ள {guestName}, {hostName} அவர்களின் பிறந்தநாள் விழாவிற்கு உங்களை அன்புடன் அழைக்கிறோம்.",
    event: "அன்புள்ள {guestName}, {eventTitle} நிகழ்வுக்கு உங்களை அன்புடன் அழைக்கிறோம்.",
  },
} as const;

/** The starting invitation sentence for an event type (in the invitation's language). Organizers can edit it. */
export function defaultInviteMessage(value: Typed | string, language?: string) {
  const type = eventTypeOf(value);
  const lang = normalizeLanguage(language);
  if (lang !== "en") return TRANSLATED_INVITE[lang][type === "wedding" ? "wedding" : type === "birthday" ? "birthday" : "event"];
  switch (type) {
    case "wedding": return "Dear {guestName}, you are warmly invited to celebrate the wedding of {groomName} & {brideName}.";
    case "birthday": return "Dear {guestName}, you are invited to {hostName}'s Birthday Celebration.";
    case "christmas_party": return "Dear {guestName}, you are invited to our Christmas Party.";
    case "new_year_party": return "Dear {guestName}, you are invited to our New Year Party.";
    case "annual_dinner": return "Dear {guestName}, you are invited to {organizationName}'s Annual Dinner.";
    case "workshop": case "seminar": case "conference": return "Dear {guestName}, you are invited to the {eventTitle}.";
    case "party": return "Dear {guestName}, {hostName} would love you to join the {eventTitle}.";
    case "award_ceremony": return "Dear {guestName}, {organizationName} invites you to the {eventTitle}.";
    default: return "Dear {guestName}, you are invited to {eventTitle}.";
  }
}

type TemplateLike = { category?: unknown; eventType?: unknown; styleTag?: unknown; isPublic?: unknown };

/**
 * Brings a template made before event types existed up to date. Its old style label
 * ("Floral", "Modern") moves to styleTag unless one is already set; the category becomes
 * "wedding"; a missing event type becomes "wedding". Templates already converted are returned as they are.
 */
export function normalizeTemplate<T extends TemplateLike>(raw: T): T & { category: EventCategory; eventType: EventType; isPublic: boolean } {
  const result: Record<string, unknown> = { ...raw };
  if (!isEventCategory(raw.category)) {
    const legacy = text(raw.category);
    if (isEventCategory(legacy.toLowerCase())) {
      result.category = legacy.toLowerCase();
    } else {
      if (legacy && !text(raw.styleTag)) result.styleTag = legacy;
      result.category = "wedding";
    }
  }
  if (!isEventType(raw.eventType)) result.eventType = "wedding";
  if (typeof raw.isPublic !== "boolean") result.isPublic = true;
  return result as T & { category: EventCategory; eventType: EventType; isPublic: boolean };
}

/**
 * What an editor sends when saving a site: everything except fields only the server decides
 * (event type, address, access status). The server rejects those if they are sent.
 */
export function editableSite<T extends { eventType?: unknown; eventLabel?: unknown; accessStatus?: unknown; ownedByCouple?: unknown; showOnHome?: unknown }>(site: T) {
  const { eventType: _eventType, eventLabel: _label, accessStatus: _accessStatus, ownedByCouple: _owned, showOnHome: _home, ...rest } = site;
  void _eventType; void _label; void _accessStatus; void _owned; void _home;
  return rest;
}

/**
 * The site as the page sections read it. Sections were built around weddingDate/weddingTime/
 * weddingDescription; for other events those show the event's own date, time and description.
 * Weddings are returned unchanged.
 */
export function forDisplay<T extends { eventType?: unknown; weddingDate?: string; weddingTime?: string; weddingDescription?: string; eventDate?: string; eventTime?: string; eventDescription?: string }>(site: T): T {
  if (isWedding(site)) return site;
  return {
    ...site,
    weddingDate: site.eventDate || site.weddingDate || "",
    weddingTime: site.eventTime || site.weddingTime || "",
    weddingDescription: site.eventDescription || site.weddingDescription || "",
  };
}

/** The names shown large on the page: both partners for a wedding, the one event title otherwise. */
export function displayNames(site: Site, fallback: [string, string] = ["", ""]): string[] {
  if (!site) return fallback;
  if (isWedding(site)) return [text(site.groomName) || fallback[0], text(site.brideName) || fallback[1]];
  return [eventHeadline(site)];
}

/** "K", "N" monogram letters: one per partner, or the event title's first letter. */
export function monogram(site: Site) {
  return displayNames(site, ["G", "B"]).map((name) => name.trim().charAt(0).toUpperCase() || "•");
}

/**
 * Browser-tab title for a template preview, from the template itself:
 * weddings say "Wedding" ("Royal Maroon Wedding Invitation Template"), other known event types
 * use only the template name ("Golden Reunion Invitation Template"), and a custom (`other`)
 * event keeps its label after a dash ("Client Night — Client Appreciation Dinner Invitation Template").
 */
export function templatePreviewTitle(template: { name?: unknown; eventType?: unknown; eventLabel?: unknown } | null | undefined) {
  const name = text(template?.name);
  if (!name) return "Invitation Template";
  const type = eventTypeOf(template as Typed);
  const label = text(template?.eventLabel);
  if (type === "other" && label) return `${name} — ${label} Invitation Template`;
  if (type === "wedding" && !/\bwedding\b/i.test(name)) return `${name} Wedding Invitation Template`;
  return `${name} Invitation Template`;
}

import type { WeddingStyle } from "@/lib/wedding/style";
import type { EventCategory, EventType } from "@/lib/wedding/events";
import type { Language } from "@/lib/i18n/messages";

export type StoryIcon = "graduation" | "book" | "heart" | "sparkles";
export type WeddingTheme = "classic" | "rose" | "garden";
export type WeddingTemplate = WeddingTheme;
export type WeddingSectionId = "hero" | "couple" | "story" | "countdown" | "details" | "invitation";

export interface WeddingTemplateDefinition {
  id: string;
  name: string;
  description: string;
  theme: WeddingTheme;
  sections: WeddingSectionId[];
  style?: WeddingStyle;
  /** Event category for the gallery (wedding, celebration, ...). Missing = wedding. */
  category?: EventCategory;
  /** Missing = wedding. "other" uses eventLabel as its name. */
  eventType?: EventType;
  /** The admin's own name for the event type, e.g. "Client Appreciation Dinner". */
  eventLabel?: string;
  /** The design style ("Floral", "Modern"); was stored in category before event types existed. */
  styleTag?: string;
  /** A template made for one account only. */
  ownerCoupleId?: string;
  /** Shown in the public gallery and selectable for new purchases. Missing = true. */
  isPublic?: boolean;
  previewImageUrl?: string;
  /** Default invitation sentence with {guestName}-style placeholders. Empty = the classic wording. */
  inviteMessage?: string;
  /** Price a couple pays to use it, in the site currency. 0 or missing = free. */
  price?: number;
  /** Admin list only: how many active sites use it. */
  activeSites?: number;
}

export interface StoryEvent {
  id: string;
  year: string;
  title: string;
  subtitle: string;
  description: string;
  imageUrl: string;
  imageAlt: string;
  side: "left" | "right";
  icon: StoryIcon;
}

export interface WeddingPageContent {
  gallery: { title: string; photos: string[] };
  music: { url: string };
  schedule: { title: string; items: { time: string; label: string }[] };
  wishes: { enabled: boolean; title: string };
  gift: { title: string; note: string; details: string; qrImageUrl: string };
  design: {
    template: WeddingTheme;
    sections: WeddingSectionId[];
    /** Sections the owner switched off (lib/wedding/visibility.ts). */
    hidden?: ("couple" | "story" | "countdown" | "details" | "gallery" | "schedule" | "gift")[];
    style?: WeddingStyle;
  };
  site: {
    pageTitle: string;
    pageDescription: string;
    shareImageUrl: string;
    invitationLoadingMessage: string;
    invitationUnavailableTitle: string;
    invitationUnavailableMessage: string;
    invitationErrorTitle: string;
    invitationErrorMessage: string;
    invitationHomeLabel: string;
  };
  navigation: {
    brandKicker: string;
    brandScript: string;
    home: string;
    story: string;
    wedding: string;
    countdown: string;
    location: string;
    invitation: string;
  };
  hero: {
    titleLineOne: string;
    titleLineTwo: string;
    imageUrl: string;
    imageAlt: string;
    invitationLabel: string;
    weddingDateFallback: string;
  };
  couple: {
    eyebrow: string;
    title: string;
    description: string;
    groomRole: string;
    groomSubtitle: string;
    groomBio: string;
    groomImageUrl: string;
    groomImageAlt: string;
    brideRole: string;
    brideSubtitle: string;
    brideBio: string;
    brideImageUrl: string;
    brideImageAlt: string;
    quote: string;
    attribution: string;
  };
  story: {
    eyebrow: string;
    titleLineOne: string;
    titleLineTwo: string;
    description: string;
    chapterLabel: string;
    memoryLabel: string;
    events: StoryEvent[];
    closingEyebrow: string;
    closingTitle: string;
    closingDescription: string;
    closingSignature: string;
  };
  countdown: {
    eyebrow: string;
    title: string;
    accentTitle: string;
    description: string;
    saveDateLabel: string;
    dateFallback: string;
    dateAnnouncementFallback: string;
    daysLabel: string;
    hoursLabel: string;
    minutesLabel: string;
    secondsLabel: string;
    weddingDayMessage: string;
    weddingDayCaption: string;
    closingMessage: string;
  };
  details: {
    eyebrow: string;
    titleLineOne: string;
    titleLineTwo: string;
    description: string;
    dateLabel: string;
    dateFallback: string;
    timeLabel: string;
    timeFallback: string;
    venueLabel: string;
    venueFallback: string;
    venueAddressFallback: string;
    dressCodeLabel: string;
    dressCodeFallback: string;
    timeSubtitle: string;
    dressCodeSubtitle: string;
    venueEyebrow: string;
    venueTitleLineOne: string;
    venueTitleLineTwo: string;
    directionsLabel: string;
    mapTitle: string;
    bottomQuote: string;
    bottomNote: string;
  };
  invitation: {
    eyebrow: string;
    title: string;
    description: string;
    familyLine: string;
    inviteLine: string;
    joiner: string;
    receptionLine: string;
    dateFallback: string;
    timeFallback: string;
    venueFallback: string;
    venueAddressFallback: string;
    closingMessage: string;
    closingDatePrefix: string;
    detailsUnavailable: string;
    /** Personal sentence with {guestName}-style placeholders. Empty = the classic wedding wording. */
    inviteMessage?: string;
  };
  footer: {
    eyebrow: string;
    exploreLabel: string;
    socialLabel: string;
    instagramUrl: string;
    instagramLabel: string;
    websiteUrl: string;
    websiteLabel: string;
    craftedMessage: string;
    copyrightSuffix: string;
    backToTopLabel: string;
  };
}

export interface WeddingInfo {
  id?: string;
  slug?: string;
  templateId?: string;
  showOnHome?: boolean;
  /** draft / payment_pending / active / suspended (admin list only). */
  accessStatus?: string;
  /** Made by a signed-up couple rather than the admin (admin list only). */
  ownedByCouple?: boolean;
  /** The language guests see on their invitation. Missing = English. */
  language?: Language;
  groomName: string;
  brideName: string;
  weddingDate: string;
  weddingTime: string;
  venueName: string;
  venueAddress: string;
  googleMapsUrl: string;
  venueLatitude?: number | null;
  venueLongitude?: number | null;
  dressCode: string;
  weddingDescription: string;
  /** Missing = wedding. Set by the server from the template; never sent back by editors. */
  eventType?: EventType;
  eventTitle?: string;
  hostName?: string;
  eventDate?: string;
  eventTime?: string;
  eventDescription?: string;
  contactName?: string;
  /** Public: shown to guests when filled in. */
  contactPhone?: string;
  content: WeddingPageContent;
}

export type RsvpStatus = "pending" | "accepted" | "declined";

export interface PublicInvitation {
  guest: {
    guestType: "individual" | "family" | "couple";
    greeting: string;
    /** The guest's name only ("Sandun", "Sandun & Samantha", "Perera Family") for {guestName}. */
    guestName?: string;
    rsvpStatus: RsvpStatus;
    rsvpCount: number;
    rsvpMessage: string;
  };
  wedding: WeddingInfo;
}

import { weddingStyleSchema } from "../wedding/style.ts";
import { plainText } from "./plain-text.ts";
import { z } from "zod";

const copy = plainText(2000);
const shortCopy = plainText(300);

function isValidImageUrl(value: string) {
  if (!value) return true;
  if (value.startsWith("/images/")) return !value.split("/").includes("..");
  if (/^\/api\/images\/[a-f0-9]{24}$/.test(value)) return true;

  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

function isValidPublicLink(value: string) {
  if (!value || value.startsWith("#")) return true;

  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

const imageUrl = z.string().trim().max(2048).refine(isValidImageUrl, "Use an HTTPS image URL or a path under /images/.");
const publicLink = z.string().trim().max(2048).refine(isValidPublicLink, "Use an HTTPS URL or an in-page link.");

const storyEventSchema = z.object({
  id: z.string().trim().min(1).max(64),
  year: shortCopy,
  title: shortCopy,
  subtitle: shortCopy,
  description: copy,
  imageUrl,
  imageAlt: shortCopy,
  side: z.enum(["left", "right"]),
  icon: z.enum(["graduation", "book", "heart", "sparkles"]),
}).strict();

const musicUrl = z.string().trim().max(2048).refine(
  (value) => !value || value === "/music/music-box.wav" || /^\/api\/images\/[a-f0-9]{24}$/.test(value) || (value.startsWith("https://") && isValidPublicLink(value)),
  "Use an uploaded song or a secure HTTPS link.",
);

export const weddingPageContentSchema = z.object({
  gallery: z.object({ title: shortCopy, photos: z.array(imageUrl).max(12) }).strict().default({ title: "Photo Gallery", photos: [] }),
  music: z.object({ url: musicUrl }).strict().default({ url: "" }),
  schedule: z.object({ title: shortCopy, items: z.array(z.object({ time: shortCopy, label: shortCopy }).strict()).max(15) }).strict()
    .default({ title: "The Day's Schedule", items: [] }),
  wishes: z.object({ enabled: z.boolean(), title: shortCopy }).strict().default({ enabled: false, title: "Wishes for the Couple" }),
  gift: z.object({ title: shortCopy, note: shortCopy, details: copy, qrImageUrl: imageUrl }).strict()
    .default({ title: "Wedding Gift", note: "", details: "", qrImageUrl: "" }),
  design: z.object({
    template: z.enum(["classic", "rose", "garden"]),
    sections: z.array(z.enum(["hero", "couple", "story", "countdown", "details", "invitation"]))
      .min(1)
      .max(6)
      .refine((sections) => new Set(sections).size === sections.length, "Template sections must be unique."),
    style: weddingStyleSchema.optional(),
  }).strict(),
  site: z.object({
    pageTitle: shortCopy,
    pageDescription: copy,
    shareImageUrl: imageUrl,
    invitationLoadingMessage: shortCopy,
    invitationUnavailableTitle: shortCopy,
    invitationUnavailableMessage: copy,
    invitationErrorTitle: shortCopy,
    invitationErrorMessage: copy,
    invitationHomeLabel: shortCopy,
  }).strict(),
  navigation: z.object({
    brandKicker: shortCopy,
    brandScript: shortCopy,
    home: shortCopy,
    story: shortCopy,
    wedding: shortCopy,
    countdown: shortCopy,
    location: shortCopy,
    invitation: shortCopy,
  }).strict(),
  hero: z.object({
    titleLineOne: shortCopy,
    titleLineTwo: shortCopy,
    imageUrl,
    imageAlt: shortCopy,
    invitationLabel: shortCopy,
    weddingDateFallback: shortCopy,
  }).strict(),
  couple: z.object({
    eyebrow: shortCopy,
    title: shortCopy,
    description: copy,
    groomRole: shortCopy,
    groomSubtitle: shortCopy,
    groomBio: copy,
    groomImageUrl: imageUrl,
    groomImageAlt: shortCopy,
    brideRole: shortCopy,
    brideSubtitle: shortCopy,
    brideBio: copy,
    brideImageUrl: imageUrl,
    brideImageAlt: shortCopy,
    quote: copy,
    attribution: shortCopy,
  }).strict(),
  story: z.object({
    eyebrow: shortCopy,
    titleLineOne: shortCopy,
    titleLineTwo: shortCopy,
    description: copy,
    chapterLabel: shortCopy,
    memoryLabel: shortCopy,
    events: z.array(storyEventSchema).max(12)
      .refine((events) => new Set(events.map((event) => event.id)).size === events.length, "Timeline event IDs must be unique."),
    closingEyebrow: shortCopy,
    closingTitle: copy,
    closingDescription: copy,
    closingSignature: shortCopy,
  }).strict(),
  countdown: z.object({
    eyebrow: shortCopy,
    title: shortCopy,
    accentTitle: shortCopy,
    description: copy,
    saveDateLabel: shortCopy,
    dateFallback: shortCopy,
    dateAnnouncementFallback: shortCopy,
    daysLabel: shortCopy,
    hoursLabel: shortCopy,
    minutesLabel: shortCopy,
    secondsLabel: shortCopy,
    weddingDayMessage: shortCopy,
    weddingDayCaption: shortCopy,
    closingMessage: copy,
  }).strict(),
  details: z.object({
    eyebrow: shortCopy,
    titleLineOne: shortCopy,
    titleLineTwo: shortCopy,
    description: copy,
    dateLabel: shortCopy,
    dateFallback: shortCopy,
    timeLabel: shortCopy,
    timeFallback: shortCopy,
    venueLabel: shortCopy,
    venueFallback: shortCopy,
    venueAddressFallback: shortCopy,
    dressCodeLabel: shortCopy,
    dressCodeFallback: shortCopy,
    timeSubtitle: shortCopy,
    dressCodeSubtitle: shortCopy,
    venueEyebrow: shortCopy,
    venueTitleLineOne: shortCopy,
    venueTitleLineTwo: shortCopy,
    directionsLabel: shortCopy,
    mapTitle: shortCopy,
    bottomQuote: copy,
    bottomNote: shortCopy,
  }).strict(),
  invitation: z.object({
    eyebrow: shortCopy,
    title: shortCopy,
    description: copy,
    familyLine: shortCopy,
    inviteLine: shortCopy,
    joiner: shortCopy,
    receptionLine: shortCopy,
    dateFallback: shortCopy,
    timeFallback: shortCopy,
    venueFallback: shortCopy,
    venueAddressFallback: shortCopy,
    closingMessage: copy,
    closingDatePrefix: shortCopy,
    detailsUnavailable: shortCopy,
  }).strict(),
  footer: z.object({
    eyebrow: shortCopy,
    exploreLabel: shortCopy,
    socialLabel: shortCopy,
    instagramUrl: publicLink,
    instagramLabel: shortCopy,
    websiteUrl: publicLink,
    websiteLabel: shortCopy,
    craftedMessage: copy,
    copyrightSuffix: shortCopy,
    backToTopLabel: shortCopy,
  }).strict(),
}).strict();

export const weddingInputSchema = z.object({
  groomName: plainText(100).refine((v) => v.length > 0),
  brideName: plainText(100).refine((v) => v.length > 0),
  weddingDate: z.union([z.iso.date(), z.literal("")]),
  weddingTime: z.string().trim().max(40),
  venueName: plainText(150),
  venueAddress: plainText(300),
  googleMapsUrl: z.string().trim().max(2048).refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return url.protocol === "https:" &&
        ["google.com", "www.google.com", "maps.google.com", "maps.google.lk", "www.google.lk", "maps.app.goo.gl"].includes(url.hostname);
    } catch {
      return false;
    }
  }, "Enter a secure Google Maps URL."),
  venueLatitude: z.number().min(-90).max(90).nullable().optional(),
  venueLongitude: z.number().min(-180).max(180).nullable().optional(),
  dressCode: z.string().trim().max(150),
  weddingDescription: z.string().trim().max(2000),
  content: weddingPageContentSchema,
}).strict();

export const weddingDraftSchema = z.object({
  groomName: plainText(100).refine((v) => v.length > 0),
  brideName: plainText(100).refine((v) => v.length > 0),
  templateId: z.string().trim().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
}).strict();

export type WeddingPageContentInput = z.infer<typeof weddingPageContentSchema>;
export type WeddingInput = z.infer<typeof weddingInputSchema>;

import type { WeddingPageContent } from "@/lib/types";
import { defaultInviteMessage, eventTypeName, isWedding, usesAgenda } from "./events.ts";

export const DEFAULT_WEDDING_CONTENT: WeddingPageContent = {
  gallery: { title: "Photo Gallery", photos: [] },
  music: { url: "" },
  schedule: { title: "The Day's Schedule", items: [] },
  wishes: { enabled: false, title: "Wishes for the Couple" },
  gift: { title: "Wedding Gift", note: "Your presence is the greatest gift.", details: "", qrImageUrl: "" },
  design: {
    template: "classic",
    sections: ["hero", "couple", "story", "countdown", "details", "invitation"],
  },
  site: {
    pageTitle: "A Celebration of Love",
    pageDescription: "A personalized wedding invitation and celebration website.",
    shareImageUrl: "",
    invitationLoadingMessage: "Preparing your invitation...",
    invitationUnavailableTitle: "This invitation isn’t available",
    invitationUnavailableMessage: "This link may be incorrect or no longer active. Please contact the couple for assistance.",
    invitationErrorTitle: "Invitation unavailable",
    invitationErrorMessage: "We couldn’t load the invitation right now. Please try again later.",
    invitationHomeLabel: "Visit the wedding website",
  },
  navigation: {
    brandKicker: "Together",
    brandScript: "Forever",
    home: "Home",
    story: "Story",
    wedding: "Wedding",
    countdown: "Countdown",
    location: "Location",
    invitation: "Invitation",
  },
  hero: {
    titleLineOne: "Save",
    titleLineTwo: "the Date",
    imageUrl: "/images/hero.jpg",
    imageAlt: "A couple celebrating their wedding",
    invitationLabel: "View Invitation",
    weddingDateFallback: "Wedding date to be announced",
  },
  couple: {
    eyebrow: "The Beginning of Forever",
    title: "Two Souls, One Story",
    description:
      "Every love story is beautiful, but ours is our favourite. Two different paths brought us together, and now we begin a lifetime of love and happiness.",
    groomRole: "The Groom",
    groomSubtitle: "The One Who Found Her",
    groomBio:
      "A dreamer with a kind heart, finding his greatest happiness in the simplest moments of life. He promised her a lifetime of adventure.",
    groomImageUrl: "",
    groomImageAlt: "Groom portrait",
    brideRole: "The Bride",
    brideSubtitle: "The One Who Stole His Heart",
    brideBio:
      "A beautiful soul who brings warmth, laughter and endless happiness into every moment. She is his safe place to land.",
    brideImageUrl: "",
    brideImageAlt: "Bride portrait",
    quote: "And so, our forever begins...",
    attribution: "Celebrating their forever",
  },
  story: {
    eyebrow: "A Journey Written in the Stars",
    titleLineOne: "From Campus",
    titleLineTwo: "to Forever",
    description:
      "What began with a simple hello in university became a beautiful journey of friendship, love, and forever. Here are a few chapters of our story.",
    chapterLabel: "Chapter",
    memoryLabel: "A memory to treasure",
    events: [
      {
        id: "story-1",
        year: "2021",
        title: "Where It All Began",
        subtitle: "A University Encounter",
        description:
          "It all started at university. Two strangers, walking different paths, never imagined that a simple encounter would become the beginning of something beautiful. Among lectures, assignments, and campus life, destiny had its own plans.",
        imageUrl: "",
        imageAlt: "University campus where their story began",
        side: "left",
        icon: "graduation",
      },
      {
        id: "story-2",
        year: "2022",
        title: "From Strangers to Friends",
        subtitle: "Little Moments, Beautiful Memories",
        description:
          "Shared lectures, long conversations, group assignments, and countless cups of coffee slowly brought them closer. What started as simple friendship became the most special part of their university days.",
        imageUrl: "",
        imageAlt: "A university memory",
        side: "right",
        icon: "book",
      },
      {
        id: "story-3",
        year: "2023",
        title: "A Love Story Begins",
        subtitle: "More Than Just Friends",
        description:
          "Somewhere between laughter, late-night conversations, and unforgettable memories, their friendship turned into love. They discovered that the person they wanted to share every little moment with was standing right beside them.",
        imageUrl: "",
        imageAlt: "A romantic memory",
        side: "left",
        icon: "heart",
      },
      {
        id: "story-4",
        year: "2025",
        title: "A Promise Forever",
        subtitle: "The Beginning of a New Chapter",
        description:
          "Through every challenge, achievement, and beautiful moment, their bond grew stronger. They realised that their journey was no longer about two separate paths, but one future they wanted to build together.",
        imageUrl: "",
        imageAlt: "The couple celebrating their journey",
        side: "right",
        icon: "sparkles",
      },
    ],
    closingEyebrow: "And the journey continues...",
    closingTitle: "The best is yet to come.",
    closingDescription:
      "From university corridors to a lifetime together, we cannot wait to create many more beautiful memories.",
    closingSignature: "With Love, Always",
  },
  countdown: {
    eyebrow: "The Big Day Is Approaching",
    title: "Counting Down to",
    accentTitle: "Forever",
    description:
      "A new chapter, a lifetime of love, and a beautiful beginning await us. Every second brings us closer to our special day.",
    saveDateLabel: "Save Our Date",
    dateFallback: "Date to be announced",
    dateAnnouncementFallback: "Wedding date to be announced",
    daysLabel: "Days",
    hoursLabel: "Hours",
    minutesLabel: "Minutes",
    secondsLabel: "Seconds",
    weddingDayMessage: "Today is the day!",
    weddingDayCaption: "Let the celebration begin",
    closingMessage: "We can’t wait to celebrate with you",
  },
  details: {
    eyebrow: "Join Us for Our Special Day",
    titleLineOne: "The Wedding",
    titleLineTwo: "Details",
    description:
      "We would be delighted to have you with us as we celebrate the beginning of our forever. Here are the details you need to know.",
    dateLabel: "The Date",
    dateFallback: "To be announced",
    timeLabel: "The Time",
    timeFallback: "To be announced",
    venueLabel: "The Venue",
    venueFallback: "To be announced",
    venueAddressFallback: "Venue address to be announced.",
    dressCodeLabel: "Dress Code",
    dressCodeFallback: "To be announced",
    timeSubtitle: "Ceremony begins",
    dressCodeSubtitle: "Celebrate in style",
    venueEyebrow: "Where We Say I Do",
    venueTitleLineOne: "A Place to",
    venueTitleLineTwo: "Remember",
    directionsLabel: "Get Directions",
    mapTitle: "Wedding venue map",
    bottomQuote: "Your presence is our greatest gift.",
    bottomNote: "We look forward to celebrating with you",
  },
  invitation: {
    eyebrow: "A Special Invitation",
    title: "You’re Invited!",
    description:
      "A celebration of love, a promise of forever, and a day we would love to share with you.",
    familyLine: "Together with their families",
    inviteLine: "Invite you to their wedding",
    joiner: "and",
    receptionLine: "reception to follow",
    dateFallback: "Date to follow",
    timeFallback: "Time to be announced",
    venueFallback: "Venue to be announced",
    venueAddressFallback: "",
    closingMessage: "We can’t wait to celebrate with you.",
    closingDatePrefix: "A lifetime begins on",
    detailsUnavailable: "Wedding details to be announced",
    inviteMessage: "",
  },
  footer: {
    eyebrow: "Together Forever",
    exploreLabel: "Explore",
    socialLabel: "Stay Connected",
    instagramUrl: "",
    instagramLabel: "Instagram",
    websiteUrl: "#home",
    websiteLabel: "Website",
    craftedMessage: "for a lifetime of love.",
    copyrightSuffix: "All Rights Reserved.",
    backToTopLabel: "Back to Top",
  },
};

/**
 * The starting wording of a new site. Weddings get exactly the wedding defaults above; other
 * events get neutral wording (no couple, no "wedding"), named after their type: "The Birthday Details".
 * Organizers edit all of it afterwards.
 */
export function defaultContentFor(event: { eventType?: unknown; eventLabel?: unknown } | string | undefined, inviteMessage = ""): WeddingPageContent {
  const content = structuredClone(DEFAULT_WEDDING_CONTENT);
  const typed = typeof event === "string" ? { eventType: event } : event;
  if (isWedding(typed)) {
    content.invitation.inviteMessage = inviteMessage;
    return content;
  }
  const name = eventTypeName(typed);
  content.schedule.title = usesAgenda(typed) ? "Agenda" : "Programme";
  content.wishes.title = "Leave a Wish";
  content.gift = { title: "Gifts", note: "Your presence is the greatest gift.", details: "", qrImageUrl: "" };
  Object.assign(content.site, {
    pageTitle: "You’re Invited",
    pageDescription: "A personalized invitation and event website.",
    invitationUnavailableMessage: "This link may be incorrect or no longer active. Please contact the organizer for assistance.",
    invitationHomeLabel: "Visit the event website",
  });
  Object.assign(content.navigation, { brandKicker: "You’re", brandScript: "Invited", story: "About", wedding: "Event" });
  Object.assign(content.hero, { titleLineOne: "You’re", titleLineTwo: "Invited", imageUrl: "", imageAlt: "", weddingDateFallback: "Date to be announced" });
  Object.assign(content.couple, {
    eyebrow: "Hosted By",
    title: "Your Host",
    description: "",
    groomRole: "Host",
    groomSubtitle: "",
    groomBio: "",
    groomImageAlt: "Host portrait",
    brideRole: "",
    brideSubtitle: "",
    brideBio: "",
    brideImageAlt: "",
    quote: "",
    attribution: "",
  });
  Object.assign(content.story, {
    eyebrow: "About the Event",
    titleLineOne: "Our",
    titleLineTwo: "Story",
    description: "",
    events: [],
    closingEyebrow: "",
    closingTitle: "",
    closingDescription: "",
    closingSignature: "",
  });
  Object.assign(content.countdown, {
    eyebrow: "The Celebration Is Coming",
    accentTitle: "the Big Day",
    description: "Every second brings us closer to celebrating together.",
    saveDateLabel: "Save the Date",
    dateAnnouncementFallback: "Date to be announced",
    weddingDayCaption: "Let the celebration begin",
  });
  Object.assign(content.details, {
    eyebrow: "Join Us",
    titleLineOne: `The ${name}`,
    titleLineTwo: "Details",
    description: "Here is everything you need to know.",
    timeSubtitle: "Starts at",
    venueEyebrow: "Where We Celebrate",
    venueTitleLineOne: "A Place to",
    venueTitleLineTwo: "Meet",
    mapTitle: "Venue map",
    bottomNote: "We look forward to seeing you",
  });
  Object.assign(content.invitation, {
    description: "We would love for you to join us.",
    familyLine: "",
    inviteLine: "",
    joiner: "",
    receptionLine: "",
    closingDatePrefix: "See you on",
    detailsUnavailable: "Event details to be announced",
    inviteMessage: inviteMessage || defaultInviteMessage(typed),
  });
  Object.assign(content.footer, { eyebrow: "See You There", craftedMessage: "for a day to remember." });
  return content;
}

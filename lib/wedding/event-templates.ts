import type { WeddingTemplateDefinition } from "@/lib/types";
import type { WeddingStyle } from "./style.ts";
import type { EventCategory, EventType } from "./events.ts";
import type { OpeningId } from "./openings.ts";

/**
 * The built-in collection for celebrations, parties, corporate, religious, seasonal and social events.
 * Each one picks registered options only (colours, fonts, first screen, decoration, ambient effect and
 * a reusable opening experience): only the page designs at the end of the list have code of their own. Prices are starting prices; the
 * admin can change every one. The wedding templates and Golden Birthday are unchanged.
 */

type Section = WeddingTemplateDefinition["sections"][number];
type Look = Omit<WeddingStyle, "opening" | "cover">;

const STANDARD: Section[] = ["hero", "couple", "countdown", "details", "invitation"];
const MEMORIES: Section[] = ["hero", "story", "couple", "details", "invitation"];
const PROGRAMME: Section[] = ["hero", "details", "couple", "countdown", "invitation"];
const NIGHT: Section[] = ["hero", "countdown", "details", "couple", "invitation"];

function template(fields: {
  id: string; name: string; description: string; category: EventCategory; eventType: EventType;
  eventLabel?: string; styleTag: string; opening: OpeningId; look: Look; sections?: Section[];
  theme?: WeddingTemplateDefinition["theme"]; price?: number; inviteMessage: string;
}): WeddingTemplateDefinition {
  return {
    id: fields.id,
    name: fields.name,
    description: fields.description,
    theme: fields.theme ?? "classic",
    sections: fields.sections ?? STANDARD,
    category: fields.category,
    eventType: fields.eventType,
    ...(fields.eventLabel ? { eventLabel: fields.eventLabel } : {}),
    styleTag: fields.styleTag,
    isPublic: true,
    price: fields.price ?? 8000,
    inviteMessage: fields.inviteMessage,
    // A registered opening replaces the older cover styles.
    style: { ...fields.look, cover: "none", opening: fields.opening },
  };
}

const ALL: Section[] = ["hero", "couple", "story", "countdown", "details", "invitation"];

const serif = { headingFont: "playfair", bodyFont: "montserrat", scriptFont: "great-vibes" } as const;
const soft = { headingFont: "cormorant", bodyFont: "lora", scriptFont: "great-vibes" } as const;
const modern = { headingFont: "poppins", bodyFont: "poppins", scriptFont: "dancing" } as const;

export const EVENT_TEMPLATES: WeddingTemplateDefinition[] = [
  // ---------- Celebrations: joyful, colourful, personal ----------
  template({
    id: "candle-wish", name: "Candle Wish", category: "celebration", eventType: "birthday", styleTag: "Candlelight", opening: "candle-reveal",
    description: "A dark, cake-and-candlelight birthday card: the flame grows into warm gold light.",
    look: { ...serif, accentColor: "#f4b942", backgroundColor: "#1c1218", textColor: "#f6eadb", heroLayout: "frame", ornament: "stars", particles: "sparkles" },
    inviteMessage: "Dear {guestName}, you are invited to {hostName}'s Birthday Celebration.",
  }),
  template({
    id: "balloon-confetti", name: "Balloon Confetti", category: "celebration", eventType: "birthday", styleTag: "Playful", opening: "balloon-pop", theme: "rose",
    description: "Bright balloons pop into confetti for a cheerful, colourful birthday.",
    look: { ...modern, accentColor: "#e9506f", backgroundColor: "#fff7ee", textColor: "#2d2a4a", heroLayout: "photos", particles: "confetti", photoMotion: "float" },
    inviteMessage: "Dear {guestName}, pop in and celebrate {hostName}'s birthday with us!",
  }),
  template({
    id: "milestone-memories", name: "Milestone Memories", category: "celebration", eventType: "anniversary", styleTag: "Nostalgic", opening: "projector-slides", price: 12000,
    description: "An anniversary told like a film reel: a photo timeline in warm sepia frames.",
    sections: MEMORIES,
    look: { ...soft, accentColor: "#8a5a3b", backgroundColor: "#f4ede1", textColor: "#2b2119", heroLayout: "photos", ornament: "frame", photoMotion: "reveal" },
    inviteMessage: "Dear {guestName}, join {hostName} as we celebrate {eventTitle}.",
  }),
  template({
    id: "baby-bloom", name: "Baby Bloom", category: "celebration", eventType: "baby_shower", styleTag: "Pastel", opening: "petal-bloom", theme: "rose",
    description: "Soft pastel flowers open gently for a sweet baby shower.",
    look: { headingFont: "lora", bodyFont: "poppins", scriptFont: "dancing", accentColor: "#d4849d", backgroundColor: "#fdf6f8", textColor: "#4a3b46", heroLayout: "classic", ornament: "floral", particles: "petals" },
    inviteMessage: "Dear {guestName}, a little one is on the way! Join {hostName} for a gentle baby shower.",
  }),
  template({
    id: "new-home", name: "New Home", category: "celebration", eventType: "housewarming", styleTag: "Warm Home", opening: "envelope-open", theme: "garden",
    description: "Keys, a front door and a warm welcome: a housewarming that arrives like a letter.",
    look: { headingFont: "playfair", bodyFont: "lora", scriptFont: "dancing", accentColor: "#b5653b", backgroundColor: "#faf5ee", textColor: "#33261d", heroLayout: "envelope", ornament: "leaves" },
    inviteMessage: "Dear {guestName}, our doors are open! Come celebrate our new home with {hostName}.",
  }),

  // ---------- Parties: energetic, modern, playful ----------
  template({
    id: "neon-night", name: "Neon Night", category: "party", eventType: "party", styleTag: "Neon", opening: "vinyl-reveal", sections: NIGHT,
    description: "Neon gradients and a spinning record for a night on the dance floor.",
    look: { headingFont: "poppins", bodyFont: "montserrat", scriptFont: "dancing", accentColor: "#ff3ea5", backgroundColor: "#0d0b1a", textColor: "#f2edff", heroLayout: "frame", ornament: "stars", particles: "sparkles" },
    inviteMessage: "Dear {guestName}, the decks are spinning: join {hostName} for the {eventTitle}.",
  }),
  template({
    id: "tropical-pool-party", name: "Tropical Pool Party", category: "party", eventType: "party", eventLabel: "Pool Party", styleTag: "Tropical", opening: "fog-wipe", theme: "garden", sections: NIGHT,
    description: "Pool-blue reflections, palm leaves and summer colours.",
    look: { ...modern, accentColor: "#0e9aa0", backgroundColor: "#effaf7", textColor: "#12343b", heroLayout: "photos", ornament: "leaves", particles: "bubbles" },
    inviteMessage: "Dear {guestName}, grab your sunnies: you're invited to {hostName}'s {eventTitle}.",
  }),
  template({
    id: "bbq-bonfire", name: "BBQ Bonfire", category: "party", eventType: "party", eventLabel: "BBQ Night", styleTag: "Rustic", opening: "bonfire-light", sections: NIGHT,
    description: "A warm fire glow and rising embers for an outdoor grill night.",
    look: { headingFont: "playfair", bodyFont: "montserrat", scriptFont: "dancing", accentColor: "#e8772e", backgroundColor: "#1e1410", textColor: "#f5e6d3", heroLayout: "classic", particles: "embers" },
    inviteMessage: "Dear {guestName}, pull up a chair by the fire: join {hostName} for the {eventTitle}.",
  }),
  template({
    id: "masquerade-evening", name: "Masquerade Evening", category: "party", eventType: "party", eventLabel: "Masquerade", styleTag: "Luxury", opening: "gatefold-open", price: 12000, sections: NIGHT,
    description: "Deep purple and gold: a luxury card that opens like a pair of doors.",
    look: { headingFont: "cormorant", bodyFont: "montserrat", scriptFont: "great-vibes", accentColor: "#c9a24a", backgroundColor: "#1a0f24", textColor: "#f1e6ff", heroLayout: "frame", ornament: "deco", particles: "sparkles" },
    inviteMessage: "Dear {guestName}, {hostName} requests the pleasure of your company at the {eventTitle}.",
  }),
  template({
    id: "garden-soiree", name: "Garden Soirée", category: "party", eventType: "party", eventLabel: "Garden Soirée", styleTag: "Garden", opening: "petal-bloom", theme: "garden",
    description: "Garden flowers and long-table dining under the evening sky.",
    look: { ...soft, accentColor: "#6f8f5e", backgroundColor: "#f6f8f1", textColor: "#263021", heroLayout: "envelope", ornament: "floral", particles: "petals" },
    inviteMessage: "Dear {guestName}, join {hostName} for an evening of flowers, food and friends at the {eventTitle}.",
  }),
  template({
    id: "countdown-party", name: "Countdown Party", category: "party", eventType: "new_year_party", styleTag: "Midnight", opening: "fireworks-reveal", price: 12000, sections: NIGHT,
    description: "Midnight blue, gold sparkle and fireworks for the countdown.",
    look: { ...serif, accentColor: "#e7c25c", backgroundColor: "#0b1433", textColor: "#eef2ff", heroLayout: "frame", ornament: "stars", particles: "sparkles" },
    inviteMessage: "Dear {guestName}, count down with {hostName}: you're invited to {eventTitle}.",
  }),

  // ---------- Corporate: professional, luxury, clean ----------
  template({
    id: "executive-annual-dinner", name: "Executive Annual Dinner", category: "corporate", eventType: "annual_dinner", styleTag: "Black Tie", opening: "champagne-pop", price: 12000, sections: PROGRAMME,
    description: "Black and gold gala styling with a champagne toast to open.",
    look: { ...serif, accentColor: "#c8a45a", backgroundColor: "#0e0e10", textColor: "#f3efe6", heroLayout: "frame", ornament: "frame", particles: "bubbles" },
    inviteMessage: "Dear {guestName}, {organizationName} cordially invites you to the {eventTitle}.",
  }),
  template({
    id: "destination-retreat", name: "Destination Retreat", category: "corporate", eventType: "team_outing", eventLabel: "Team Retreat", styleTag: "Travel", opening: "ticket-tear", sections: PROGRAMME,
    description: "A boarding-pass invitation with travel tags for a team getaway.",
    look: { headingFont: "montserrat", bodyFont: "poppins", scriptFont: "dancing", accentColor: "#1f6fb2", backgroundColor: "#f3f7fa", textColor: "#14263a", heroLayout: "photos" },
    inviteMessage: "Dear {guestName}, pack your bags! You're booked on {organizationName}'s {eventTitle}.",
  }),
  template({
    id: "red-carpet-awards", name: "Red Carpet Awards", category: "corporate", eventType: "award_ceremony", styleTag: "Red Carpet", opening: "clapperboard-flash", price: 12000, sections: PROGRAMME,
    description: "Red carpet, spotlight and gold trophy accents for an awards night.",
    look: { ...serif, accentColor: "#d6a83a", backgroundColor: "#1a0709", textColor: "#fbefe6", heroLayout: "frame", ornament: "deco", particles: "sparkles" },
    inviteMessage: "Dear {guestName}, {organizationName} invites you to walk the red carpet at the {eventTitle}.",
  }),
  template({
    id: "innovation-launch", name: "Innovation Launch", category: "corporate", eventType: "product_launch", styleTag: "Tech", opening: "vault-open", price: 12000, sections: PROGRAMME,
    description: "Dark technology styling with a metallic vault that unlocks the reveal.",
    look: { headingFont: "poppins", bodyFont: "montserrat", scriptFont: "montserrat", accentColor: "#3fc8f2", backgroundColor: "#0a0f17", textColor: "#e6f1ff", heroLayout: "classic", ornament: "frame" },
    inviteMessage: "Dear {guestName}, something new is about to be unlocked. Join {organizationName} at the {eventTitle}.",
  }),
  template({
    id: "conference-connect", name: "Conference Connect", category: "corporate", eventType: "conference", styleTag: "Professional", opening: "map-journey", sections: PROGRAMME,
    description: "A clean, modern conference page that puts the venue and agenda first.",
    look: { headingFont: "poppins", bodyFont: "poppins", scriptFont: "lora", accentColor: "#2f5bd3", backgroundColor: "#f7f8fb", textColor: "#1b2236", heroLayout: "classic", ornament: "frame" },
    inviteMessage: "Dear {guestName}, you are invited to the {eventTitle}.",
  }),
  template({
    id: "masterclass", name: "Masterclass", category: "corporate", eventType: "workshop", styleTag: "Editorial", opening: "ticket-tear", sections: PROGRAMME,
    description: "Editorial cards and notebook details for a focused, agenda-led workshop.",
    look: { headingFont: "lora", bodyFont: "montserrat", scriptFont: "dancing", accentColor: "#c9532b", backgroundColor: "#fbf7ef", textColor: "#22201c", heroLayout: "envelope" },
    inviteMessage: "Dear {guestName}, your seat is reserved for the {eventTitle} with {hostName}.",
  }),

  // ---------- Religious: respectful, calm, meaningful (all wording stays editable) ----------
  template({
    id: "lotus-blessings", name: "Lotus Blessings", category: "religious", eventType: "religious_event", eventLabel: "Blessing Ceremony", styleTag: "Serene", opening: "petal-bloom", sections: PROGRAMME,
    description: "Ivory and saffron with a lotus that opens slowly and calmly.",
    look: { ...soft, accentColor: "#d4831c", backgroundColor: "#fdf9f0", textColor: "#3b2a16", heroLayout: "frame", ornament: "lotus", particles: "petals" },
    inviteMessage: "Dear {guestName}, with gratitude, {hostName} invites you to join us for the {eventTitle}.",
  }),
  template({
    id: "diya-light", name: "Diya Light", category: "religious", eventType: "religious_event", eventLabel: "Lamp Lighting Ceremony", styleTag: "Peaceful", opening: "lantern-glow", sections: PROGRAMME,
    description: "Warm lamp light and gold on a deep, peaceful background.",
    look: { ...soft, accentColor: "#e9a93b", backgroundColor: "#1e130c", textColor: "#f7e8cf", heroLayout: "classic", ornament: "arch" },
    inviteMessage: "Dear {guestName}, {hostName} warmly invites you to share in the {eventTitle}.",
  }),
  template({
    id: "temple-bell", name: "Temple Bell", category: "religious", eventType: "religious_event", eventLabel: "Religious Ceremony", styleTag: "Brass", opening: "bell-ripple", sections: PROGRAMME,
    description: "Brass tones and quiet circular ripples, like the sound of a bell.",
    look: { headingFont: "playfair", bodyFont: "lora", scriptFont: "great-vibes", accentColor: "#a8772d", backgroundColor: "#f7f1e3", textColor: "#33270f", heroLayout: "frame", ornament: "deco" },
    inviteMessage: "Dear {guestName}, {hostName} respectfully invites you to the {eventTitle}.",
  }),
  template({
    id: "sacred-scroll", name: "Sacred Scroll", category: "religious", eventType: "religious_event", eventLabel: "Religious Ceremony", styleTag: "Classic", opening: "scroll-unroll", price: 12000, sections: PROGRAMME,
    description: "Parchment, a silk cord and a classic calligraphy layout.",
    look: { ...soft, accentColor: "#8b2e1f", backgroundColor: "#f3e9d2", textColor: "#3a2a18", heroLayout: "classic", ornament: "frame" },
    inviteMessage: "Dear {guestName}, {hostName} humbly invites you to the {eventTitle}.",
  }),
  template({
    id: "serenity-lantern", name: "Serenity Lantern", category: "religious", eventType: "religious_event", eventLabel: "Prayer Gathering", styleTag: "Twilight", opening: "lantern-glow", sections: PROGRAMME,
    description: "Twilight blues and soft floating lantern light.",
    look: { headingFont: "lora", bodyFont: "montserrat", scriptFont: "dancing", accentColor: "#e8c98a", backgroundColor: "#1b2133", textColor: "#eef0f6", heroLayout: "classic", ornament: "stars", particles: "embers" },
    inviteMessage: "Dear {guestName}, please join {hostName} for a peaceful {eventTitle}.",
  }),
  template({
    id: "blessing-arch", name: "Blessing Arch", category: "religious", eventType: "religious_event", eventLabel: "Blessing Ceremony", styleTag: "Floral Arch", opening: "gatefold-open", theme: "rose", sections: PROGRAMME,
    description: "A white and cream floral arch with fine gold lines.",
    look: { ...soft, accentColor: "#b8954a", backgroundColor: "#fffdf8", textColor: "#3b3326", heroLayout: "frame", ornament: "arch", particles: "petals" },
    inviteMessage: "Dear {guestName}, {hostName} would be honoured by your presence at the {eventTitle}.",
  }),

  // ---------- Seasonal: atmospheric, warm, themed ----------
  template({
    id: "christmas-sparkle", name: "Christmas Sparkle", category: "seasonal", eventType: "christmas_party", styleTag: "Festive", opening: "gift-unwrap",
    description: "Red, green and gold with gentle snow: the invitation unwraps like a present.",
    look: { ...serif, accentColor: "#b3262d", backgroundColor: "#fbf6ee", textColor: "#1f3a2a", heroLayout: "envelope", ornament: "leaves", particles: "snow" },
    inviteMessage: "Dear {guestName}, you are invited to {hostName}'s Christmas Party.",
  }),
  template({
    id: "winter-fireplace", name: "Winter Fireplace", category: "seasonal", eventType: "seasonal_event", eventLabel: "Winter Gathering", styleTag: "Cosy", opening: "bonfire-light",
    description: "Fireplace glow in warm dark reds and browns, with snow outside.",
    look: { headingFont: "playfair", bodyFont: "lora", scriptFont: "great-vibes", accentColor: "#d0642f", backgroundColor: "#24120e", textColor: "#f6e5d4", heroLayout: "classic", particles: "snow" },
    inviteMessage: "Dear {guestName}, come in from the cold: {hostName} invites you to the {eventTitle}.",
  }),
  template({
    id: "spring-bloom", name: "Spring Bloom", category: "seasonal", eventType: "seasonal_event", eventLabel: "Spring Gathering", styleTag: "Fresh", opening: "petal-bloom", theme: "garden",
    description: "Pastel flowers and a fresh garden feeling.",
    look: { headingFont: "lora", bodyFont: "poppins", scriptFont: "dancing", accentColor: "#d76a8d", backgroundColor: "#f8fbf3", textColor: "#2f3b2a", heroLayout: "photos", ornament: "floral", particles: "petals" },
    inviteMessage: "Dear {guestName}, spring is here! {hostName} invites you to the {eventTitle}.",
  }),
  template({
    id: "summer-picnic", name: "Summer Picnic", category: "seasonal", eventType: "seasonal_event", eventLabel: "Summer Picnic", styleTag: "Outdoor", opening: "basket-open", theme: "garden",
    description: "Checked cloth, fresh fruit and sunny outdoor colours.",
    look: { ...modern, accentColor: "#d8423b", backgroundColor: "#fffaf0", textColor: "#2d3a2b", heroLayout: "photos", ornament: "leaves" },
    inviteMessage: "Dear {guestName}, bring your appetite! {hostName} invites you to the {eventTitle}.",
  }),
  template({
    id: "autumn-harvest", name: "Autumn Harvest", category: "seasonal", eventType: "seasonal_event", eventLabel: "Harvest Festival", styleTag: "Rustic", opening: "scroll-unroll", theme: "garden",
    description: "Terracotta, falling leaves and rustic textures.",
    look: { headingFont: "playfair", bodyFont: "lora", scriptFont: "dancing", accentColor: "#b5562b", backgroundColor: "#f7eee2", textColor: "#3a2618", heroLayout: "frame", ornament: "leaves", particles: "leaves" },
    inviteMessage: "Dear {guestName}, gather round the table: {hostName} invites you to the {eventTitle}.",
  }),
  template({
    id: "monsoon-gathering", name: "Monsoon Gathering", category: "seasonal", eventType: "seasonal_event", eventLabel: "Monsoon Gathering", styleTag: "Cosy", opening: "fog-wipe",
    description: "A rainy window, gentle droplets and a cosy indoor get-together.",
    look: { headingFont: "lora", bodyFont: "montserrat", scriptFont: "dancing", accentColor: "#3f6f8a", backgroundColor: "#eef3f6", textColor: "#1e2d36", heroLayout: "classic", particles: "rain" },
    inviteMessage: "Dear {guestName}, let it rain! {hostName} invites you to a cosy {eventTitle}.",
  }),

  // ---------- Social: nostalgic, welcoming, community-focused ----------
  template({
    id: "golden-reunion", name: "Golden Reunion", category: "social", eventType: "reunion", eventLabel: "Golden Jubilee Reunion", styleTag: "Nostalgic", opening: "projector-slides", price: 12000, sections: MEMORIES,
    description: "Warm gold and old photographs: a reunion told as a memory timeline.",
    look: { headingFont: "playfair", bodyFont: "lora", scriptFont: "great-vibes", accentColor: "#b8892f", backgroundColor: "#faf3e3", textColor: "#2e2414", heroLayout: "photos", ornament: "frame", photoMotion: "reveal" },
    inviteMessage: "Dear {guestName}, it's been too long! {hostName} invites you to the {eventTitle}.",
  }),
  template({
    id: "alumni-locker", name: "Alumni Locker", category: "social", eventType: "reunion", eventLabel: "Alumni Night", styleTag: "School Days", opening: "locker-open",
    description: "School lockers, old notes and class colours for an alumni night.",
    look: { headingFont: "poppins", bodyFont: "montserrat", scriptFont: "dancing", accentColor: "#1f3c88", backgroundColor: "#eef1f6", textColor: "#1a1f2b", heroLayout: "photos" },
    inviteMessage: "Dear {guestName}, the bell is ringing again! {hostName} invites you to the {eventTitle}.",
  }),
  template({
    id: "time-capsule", name: "Time Capsule", category: "social", eventType: "reunion", styleTag: "Vintage", opening: "time-capsule", sections: MEMORIES,
    description: "A vintage box of keepsakes with a then-and-now story.",
    look: { headingFont: "cormorant", bodyFont: "lora", scriptFont: "dancing", accentColor: "#7a5230", backgroundColor: "#f4ecdf", textColor: "#2c2016", heroLayout: "photos", ornament: "frame", photoMotion: "reveal" },
    inviteMessage: "Dear {guestName}, open the time capsule with us at the {eventTitle}.",
  }),
  template({
    id: "farewell-postcard", name: "Farewell Postcard", category: "social", eventType: "farewell", styleTag: "Postcard", opening: "envelope-open",
    description: "A postcard with travel stamps for a warm goodbye.",
    look: { headingFont: "lora", bodyFont: "montserrat", scriptFont: "dancing", accentColor: "#2e7d8c", backgroundColor: "#fdf8ef", textColor: "#2a2a28", heroLayout: "envelope" },
    inviteMessage: "Dear {guestName}, before the next adventure begins, join {hostName} for the {eventTitle}.",
  }),
  template({
    id: "community-gathering", name: "Community Gathering", category: "social", eventType: "other", eventLabel: "Community Gathering", styleTag: "Welcoming", opening: "map-journey", sections: PROGRAMME,
    description: "A friendly, open design that puts the venue and schedule first.",
    look: { ...modern, accentColor: "#3d8b5f", backgroundColor: "#f7f9f4", textColor: "#1f2d24", heroLayout: "classic", ornament: "leaves" },
    inviteMessage: "Dear {guestName}, everyone is welcome! {hostName} invites you to the {eventTitle}.",
  }),
  template({
    id: "charity-evening", name: "Charity Evening", category: "social", eventType: "charity_event", styleTag: "Dignified", opening: "lantern-glow", price: 12000, sections: PROGRAMME,
    description: "Dignified navy and gold for a charity dinner and its supporters.",
    look: { ...serif, accentColor: "#c9a85a", backgroundColor: "#0f1a2e", textColor: "#eef2f8", heroLayout: "frame", ornament: "frame" },
    inviteMessage: "Dear {guestName}, {hostName} invites you to an evening of giving at the {eventTitle}.",
  }),

  // ---------- Page designs: each has its own cover, menu and sections (components/wedding/layouts) ----------
  template({
    id: "birthday-stories", name: "Birthday Stories", category: "celebration", eventType: "birthday", styleTag: "Stories", opening: "balloon-pop", price: 12000, theme: "rose", sections: ALL,
    description: "Full-screen photo stories with sticker captions, a huge day counter and a polaroid wall.",
    look: { ...modern, accentColor: "#e0457b", backgroundColor: "#fff4ef", textColor: "#2b1d33", layout: "stories", variant: "a" },
    inviteMessage: "Dear {guestName}, swipe up: you're invited to {hostName}'s birthday!",
  }),
  template({
    id: "keepsake-grid", name: "Keepsake Grid", category: "celebration", eventType: "anniversary", styleTag: "Scrapbook", opening: "envelope-open", price: 8000, sections: ALL,
    description: "A scrapbook of uneven tiles, taped photos and handwritten headings.",
    look: { ...soft, accentColor: "#b4633f", backgroundColor: "#f8f1e7", textColor: "#35251b", layout: "bento", variant: "a" },
    inviteMessage: "Dear {guestName}, help {hostName} fill one more page at {eventTitle}.",
  }),
  template({
    id: "gig-poster", name: "Gig Poster", category: "party", eventType: "party", eventLabel: "Live Music Night", styleTag: "Street", opening: "vinyl-reveal", price: 12000, sections: ALL,
    description: "A screen-printed gig poster: giant stacked type and a line-up style programme.",
    look: { ...modern, accentColor: "#ff4d1c", backgroundColor: "#f4efe2", textColor: "#17130f", layout: "poster", variant: "a" },
    inviteMessage: "Dear {guestName}, you're on the list: {hostName} presents {eventTitle}.",
  }),
  template({
    id: "backstage-pass", name: "Backstage Pass", category: "party", eventType: "party", eventLabel: "VIP Night", styleTag: "Backstage", opening: "ticket-tear", price: 8000, sections: ALL,
    description: "A lanyard badge with a barcode, a set-list programme and a film-strip gallery.",
    look: { ...modern, accentColor: "#c6f24e", backgroundColor: "#131417", textColor: "#f1f3ea", layout: "pass", variant: "a" },
    inviteMessage: "Dear {guestName}, your all access pass to {eventTitle} is here.",
  }),
  template({
    id: "annual-report", name: "Annual Report", category: "corporate", eventType: "conference", eventLabel: "Annual Review", styleTag: "Editorial", opening: "vault-open", price: 12000, sections: ALL,
    description: "A business magazine with a side index, numbered chapters and large figures.",
    look: { ...serif, accentColor: "#0b7a75", backgroundColor: "#fbfaf6", textColor: "#16201f", layout: "magazine", variant: "a" },
    inviteMessage: "Dear {guestName}, you are invited to the {eventTitle}.",
  }),
  template({
    id: "launch-board", name: "Launch Board", category: "corporate", eventType: "product_launch", styleTag: "Dashboard", opening: "gatefold-open", price: 12000, sections: ALL,
    description: "A sharp dashboard grid with spec tiles, a T-minus counter and an agenda table.",
    look: { ...modern, accentColor: "#5b7cfa", backgroundColor: "#0f1320", textColor: "#e8ecf8", layout: "bento", variant: "b" },
    inviteMessage: "Dear {guestName}, {organizationName} has saved you a seat at the {eventTitle}.",
  }),
  template({
    id: "pilgrim-path", name: "Pilgrim Path", category: "religious", eventType: "religious_event", eventLabel: "Pilgrimage Blessing", styleTag: "Journey", opening: "lantern-glow", price: 8000, sections: ALL,
    description: "A winding dotted path with calm stations for each part of the day.",
    look: { ...soft, accentColor: "#b9731f", backgroundColor: "#fbf5e8", textColor: "#3a2a16", layout: "timeline", variant: "a" },
    inviteMessage: "Dear {guestName}, {hostName} invites you to walk with us at the {eventTitle}.",
  }),
  template({
    id: "sacred-journal", name: "Sacred Journal", category: "religious", eventType: "religious_event", eventLabel: "Thanksgiving Service", styleTag: "Journal", opening: "scroll-unroll", price: 12000, sections: ALL,
    description: "One quiet column like a handwritten journal, with drop capitals and framed plates.",
    look: { ...soft, accentColor: "#8a3b2a", backgroundColor: "#f6efdd", textColor: "#33271a", layout: "magazine", variant: "b" },
    inviteMessage: "Dear {guestName}, {hostName} humbly invites you to the {eventTitle}.",
  }),
  template({
    id: "festive-stories", name: "Festive Stories", category: "seasonal", eventType: "christmas_party", styleTag: "Winter Window", opening: "gift-unwrap", price: 8000, sections: ALL,
    description: "Framed window panels with an advent-style countdown and round photo baubles.",
    look: { ...serif, accentColor: "#a51f2b", backgroundColor: "#f7f3ea", textColor: "#173526", layout: "stories", variant: "b" },
    inviteMessage: "Dear {guestName}, come in from the cold: {hostName} invites you to {eventTitle}.",
  }),
  template({
    id: "holiday-poster", name: "Holiday Poster", category: "seasonal", eventType: "seasonal_event", eventLabel: "Holiday Gathering", styleTag: "Vintage Print", opening: "fireworks-reveal", price: 8000, sections: ALL,
    description: "A vintage holiday print with a double frame, an arched photo and postcard gallery.",
    look: { ...serif, accentColor: "#1f5f8b", backgroundColor: "#fbf1dc", textColor: "#24303a", layout: "poster", variant: "b" },
    inviteMessage: "Dear {guestName}, season's greetings! {hostName} invites you to {eventTitle}.",
  }),
  template({
    id: "boarding-reunion", name: "Boarding Reunion", category: "social", eventType: "reunion", styleTag: "Travel", opening: "map-journey", price: 12000, sections: ALL,
    description: "Boarding passes from then to now, an itinerary and photos as postage stamps.",
    look: { ...modern, accentColor: "#d1495b", backgroundColor: "#eef4f7", textColor: "#1c2b39", layout: "pass", variant: "b" },
    inviteMessage: "Dear {guestName}, final call! Come aboard for {eventTitle}.",
  }),
  template({
    id: "years-together", name: "Years Together", category: "social", eventType: "reunion", eventLabel: "Anniversary Reunion", styleTag: "Memory Reel", opening: "projector-slides", price: 8000, sections: ALL,
    description: "A dated timeline you can slide through, from the first year to this one.",
    look: { ...serif, accentColor: "#7a5c2e", backgroundColor: "#f3ede2", textColor: "#251f17", layout: "timeline", variant: "b" },
    inviteMessage: "Dear {guestName}, another year, another memory: join us for {eventTitle}.",
  }),
];

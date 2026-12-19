import type { WeddingTemplateDefinition } from "@/lib/types";
import { EVENT_TEMPLATES } from "./event-templates.ts";

export const DEFAULT_WEDDING_TEMPLATES: WeddingTemplateDefinition[] = [
  {
    "id": "classic-gold",
    "name": "Classic Gold",
    "description": "A traditional invitation with a balanced, elegant section flow.",
    "theme": "classic",
    "sections": [
      "hero",
      "couple",
      "story",
      "countdown",
      "details",
      "invitation"
    ],
    "category": "wedding",
    "eventType": "wedding",
    "price": 8000,
    "styleTag": "Classic",
    "style": {
      "ornament": "deco",
      "opening": "gatefold-open",
      "particles": "sparkles",
      "heroLayout": "classic",
      "headingFont": "playfair",
      "scriptFont": "great-vibes",
      "accentColor": "#b8923a",
      "backgroundColor": "#fbf6ea",
      "textColor": "#2e2718",
      "photoMotion": "zoom"
    }
  },
  {
    "id": "rose-garden",
    "name": "Rose Garden",
    "description": "A venue-first layout with a romantic rose colour palette.",
    "theme": "rose",
    "sections": [
      "hero",
      "details",
      "couple",
      "story",
      "invitation",
      "countdown"
    ],
    "category": "wedding",
    "eventType": "wedding",
    "price": 8000,
    "styleTag": "Floral",
    "style": {
      "ornament": "floral",
      "opening": "petal-bloom",
      "particles": "petals",
      "heroLayout": "photos",
      "headingFont": "lora",
      "scriptFont": "great-vibes",
      "accentColor": "#c0506d",
      "backgroundColor": "#fff4f5",
      "textColor": "#4a2230",
      "photoMotion": "float"
    }
  },
  {
    "id": "garden-editorial",
    "name": "Garden Editorial",
    "description": "A story-led layout with a calm editorial palette and reduced motion.",
    "theme": "garden",
    "sections": [
      "hero",
      "story",
      "couple",
      "details",
      "countdown",
      "invitation"
    ],
    "category": "wedding",
    "eventType": "wedding",
    "price": 8000,
    "styleTag": "Minimal",
    "style": {
      "layout": "magazine",
      "variant": "a",
      "opening": "projector-slides",
      "ornament": "none",
      "headingFont": "cormorant",
      "bodyFont": "montserrat",
      "accentColor": "#4f6b4a",
      "backgroundColor": "#f6f5ef",
      "textColor": "#22261f",
      "photoMotion": "reveal",
      "scrollMotion": "on"
    }
  },
  {
    "id": "ivory-arch",
    "name": "Ivory Arch",
    "description": "Quiet ivory with a fine golden arch and plenty of space.",
    "theme": "classic",
    "sections": [
      "hero",
      "invitation",
      "details",
      "countdown"
    ],
    "category": "wedding",
    "eventType": "wedding",
    "price": 8000,
    "styleTag": "Minimal",
    "style": {
      "accentColor": "#9a7b3f",
      "backgroundColor": "#fbf8f1",
      "textColor": "#33302a",
      "headingFont": "playfair",
      "ornament": "arch",
      "cover": "lift",
      "photoMotion": "reveal",
      "heroLayout": "frame"
    }
  },
  {
    "id": "lotus-saffron",
    "name": "Lotus Saffron",
    "description": "Warm saffron and marigold tones framed by a lotus border.",
    "theme": "classic",
    "sections": [
      "hero",
      "details",
      "invitation",
      "couple",
      "countdown",
      "story"
    ],
    "category": "wedding",
    "eventType": "wedding",
    "price": 8000,
    "styleTag": "Traditional",
    "style": {
      "accentColor": "#c2681b",
      "backgroundColor": "#fff7e8",
      "textColor": "#4a2c12",
      "headingFont": "lora",
      "ornament": "lotus",
      "opening": "lantern-glow",
      "particles": "petals",
      "photoMotion": "zoom",
      "heroLayout": "frame"
    }
  },
  {
    "id": "royal-maroon",
    "name": "Royal Maroon",
    "description": "Deep maroon and cream with curtains that part to welcome guests.",
    "theme": "classic",
    "sections": [
      "hero",
      "couple",
      "story",
      "countdown",
      "details",
      "invitation"
    ],
    "category": "wedding",
    "eventType": "wedding",
    "price": 8000,
    "styleTag": "Traditional",
    "style": {
      "accentColor": "#8a1c2b",
      "backgroundColor": "#fbf1e6",
      "textColor": "#3c1116",
      "headingFont": "playfair",
      "ornament": "deco",
      "cover": "curtain",
      "particles": "sparkles",
      "photoMotion": "zoom",
      "heroLayout": "envelope"
    }
  },
  {
    "id": "sage-leaf",
    "name": "Sage Leaf",
    "description": "Fresh sage greens with trailing leaves, made for outdoor ceremonies.",
    "theme": "classic",
    "sections": [
      "hero",
      "story",
      "details",
      "couple",
      "invitation",
      "countdown"
    ],
    "category": "wedding",
    "eventType": "wedding",
    "price": 8000,
    "styleTag": "Nature",
    "style": {
      "accentColor": "#5f7d5a",
      "backgroundColor": "#f4f7ef",
      "textColor": "#26301f",
      "headingFont": "cormorant",
      "scriptFont": "dancing",
      "ornament": "leaves",
      "opening": "basket-open",
      "particles": "leaves",
      "photoMotion": "float",
      "heroLayout": "photos"
    }
  },
  {
    "id": "midnight-blue",
    "name": "Midnight Blue",
    "description": "Crisp navy on pale blue with a modern typeface.",
    "theme": "classic",
    "sections": [
      "hero",
      "countdown",
      "details",
      "couple",
      "invitation"
    ],
    "category": "wedding",
    "eventType": "wedding",
    "price": 8000,
    "styleTag": "Modern",
    "style": {
      "layout": "poster",
      "variant": "b",
      "accentColor": "#c9a95c",
      "backgroundColor": "#0f1b36",
      "textColor": "#eef1f8",
      "headingFont": "montserrat",
      "ornament": "stars",
      "opening": "candle-reveal",
      "particles": "sparkles",
      "photoMotion": "zoom"
    }
  },
  {
    "id": "winter-silver",
    "name": "Winter Silver",
    "description": "Cool silver blue with gentle falling snow.",
    "theme": "classic",
    "sections": [
      "hero",
      "couple",
      "story",
      "countdown",
      "details",
      "invitation"
    ],
    "category": "wedding",
    "eventType": "wedding",
    "price": 8000,
    "styleTag": "Modern",
    "style": {
      "accentColor": "#5b7488",
      "backgroundColor": "#f3f6f9",
      "textColor": "#1f2a33",
      "headingFont": "poppins",
      "bodyFont": "montserrat",
      "ornament": "frame",
      "opening": "fog-wipe",
      "particles": "snow",
      "photoMotion": "reveal",
      "heroLayout": "frame"
    }
  },
  {
    "id": "lavender-dream",
    "name": "Lavender Dream",
    "description": "Lavender florals with a light, airy feel.",
    "theme": "rose",
    "sections": [
      "hero",
      "couple",
      "details",
      "story",
      "countdown",
      "invitation"
    ],
    "category": "wedding",
    "eventType": "wedding",
    "price": 8000,
    "styleTag": "Floral",
    "style": {
                  "accentColor": "#7a5ea8",
      "backgroundColor": "#f7f3fc",
      "textColor": "#33264a",
      "headingFont": "lora",
      "scriptFont": "dancing",
      "ornament": "floral",
      "opening": "bell-ripple",
      "particles": "petals",
      "photoMotion": "float",
      "heroLayout": "envelope"
    }
  },
  {
    "id": "terracotta-boho",
    "name": "Terracotta Boho",
    "description": "Sun-baked terracotta with leaf branches.",
    "theme": "classic",
    "sections": [
      "hero",
      "story",
      "couple",
      "countdown",
      "details",
      "invitation"
    ],
    "category": "wedding",
    "eventType": "wedding",
    "price": 8000,
    "styleTag": "Nature",
    "style": {
      "layout": "bento",
      "variant": "a",
      "accentColor": "#a8553a",
      "backgroundColor": "#fbf1e8",
      "textColor": "#42251a",
      "headingFont": "lora",
      "scriptFont": "dancing",
      "ornament": "leaves",
      "opening": "scroll-unroll",
      "particles": "leaves",
      "photoMotion": "reveal"
    }
  },
  {
    "id": "plum-blossom",
    "name": "Plum Blossom",
    "description": "A full-photo cover in deep plum, calligraphy accents and falling petals.",
    "theme": "classic",
    "sections": [
      "hero",
      "countdown",
      "invitation",
      "details",
      "story"
    ],
    "category": "wedding",
    "eventType": "wedding",
    "price": 8000,
    "styleTag": "Romantic",
    "style": {
      "layout": "stories",
      "variant": "a",
      "accentColor": "#a24d7d",
      "backgroundColor": "#1e1424",
      "textColor": "#f6eaf2",
      "headingFont": "cormorant",
      "scriptFont": "great-vibes",
      "opening": "envelope-open",
      "particles": "petals",
      "photoMotion": "zoom",
      "heroLayout": "cover"
    }
  },
  {
    "id": "golden-birthday",
    "name": "Golden Birthday",
    "description": "A warm gold birthday invitation with sparkles, a countdown and RSVP.",
    "theme": "classic",
    "sections": [
      "hero",
      "couple",
      "countdown",
      "details",
      "invitation"
    ],
    "category": "celebration",
    "eventType": "birthday",
    "styleTag": "Festive",
    "price": 8000,
    "inviteMessage": "Dear {guestName}, you are invited to {hostName}'s Birthday Celebration.",
    "style": {
      "accentColor": "#c8942c",
      "backgroundColor": "#fffaf0",
      "textColor": "#3a2c14",
      "ornament": "deco",
      "cover": "lift",
      "particles": "sparkles",
      "heroLayout": "frame"
    }
  },
  // "Build My Own Website" for events that fit no category, and the starting point of a requested website.
  {
    "id": "custom-starter",
    "name": "Custom Event",
    "description": "A clean page for any kind of event, with every section ready to switch on or off.",
    "theme": "classic",
    "sections": ["hero", "couple", "story", "countdown", "details", "invitation"],
    "category": "other",
    "eventType": "other",
    "price": 8000,
    "styleTag": "Flexible",
    "inviteMessage": "Dear {guestName}, {hostName} invites you to the {eventTitle}.",
    "style": { "accentColor": "#4b5d67", "backgroundColor": "#f8f7f4", "textColor": "#232a2e", "cover": "none", "opening": "gatefold-open", "heroLayout": "classic" }
  },
  // The collection for celebrations, parties, corporate, religious, seasonal and social events.
  ...EVENT_TEMPLATES,
];

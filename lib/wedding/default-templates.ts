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
      "cover": "card",
      "particles": "sparkles",
      "heroLayout": "classic"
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
      "cover": "card",
      "particles": "petals",
      "heroLayout": "photos"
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
      "ornament": "leaves",
      "heroLayout": "classic"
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
      "cover": "curtain",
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
      "backgroundColor": "#f5f7ef",
      "textColor": "#26321f",
      "headingFont": "cormorant",
      "ornament": "leaves",
      "cover": "card",
      "particles": "leaves",
      "photoMotion": "reveal",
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
      "accentColor": "#1f3a6e",
      "backgroundColor": "#f2f5fb",
      "textColor": "#141f38",
      "headingFont": "playfair",
      "bodyFont": "poppins",
      "ornament": "deco",
      "cover": "lift",
      "photoMotion": "zoom",
      "heroLayout": "envelope"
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
      "backgroundColor": "#f4f7f9",
      "textColor": "#22303a",
      "ornament": "arch",
      "cover": "card",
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
      "backgroundColor": "#f8f5fc",
      "textColor": "#2f2540",
      "headingFont": "lora",
      "scriptFont": "dancing",
      "ornament": "floral",
      "cover": "lift",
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
      "accentColor": "#a8553a",
      "backgroundColor": "#faf1e8",
      "textColor": "#432a1f",
      "headingFont": "lora",
      "ornament": "leaves",
      "cover": "card",
      "particles": "leaves",
      "photoMotion": "float",
      "heroLayout": "photos"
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
      "accentColor": "#5b4262",
      "backgroundColor": "#fbf8fb",
      "textColor": "#342a36",
      "headingFont": "cormorant",
      "scriptFont": "great-vibes",
      "cover": "card",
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

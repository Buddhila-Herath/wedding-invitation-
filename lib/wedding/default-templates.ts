import type { WeddingTemplateDefinition } from "@/lib/types";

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
    "category": "Classic",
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
    "category": "Floral",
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
    "category": "Minimal",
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
    "category": "Minimal",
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
    "category": "Traditional",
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
    "category": "Traditional",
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
    "id": "blush-hearts",
    "name": "Blush Hearts",
    "description": "Soft blush pink, handwritten accents and drifting hearts.",
    "theme": "rose",
    "sections": [
      "hero",
      "couple",
      "story",
      "invitation",
      "details",
      "countdown"
    ],
    "category": "Romantic",
    "style": {
      "accentColor": "#c4567a",
      "backgroundColor": "#fff5f7",
      "scriptFont": "dancing",
      "ornament": "floral",
      "cover": "card",
      "particles": "hearts",
      "photoMotion": "float",
      "heroLayout": "photos"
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
    "category": "Nature",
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
    "category": "Modern",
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
    "category": "Modern",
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
    "category": "Floral",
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
    "category": "Nature",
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
  }
];

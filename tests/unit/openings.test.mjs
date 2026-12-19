import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  cleanStoredContent, cleanStoredStyle, isOpeningId, OPENING_BURSTS, OPENING_EXITS, OPENING_EXPERIENCES, OPENING_IDLE, OPENING_IDS,
  openingDuration, openingFor, REDUCED_MOTION_MS,
} from "../../lib/wedding/openings.ts";
import { weddingStyleSchema } from "../../lib/wedding/style.ts";
import { weddingPageContentSchema } from "../../lib/validations/wedding.ts";
import { weddingTemplateSchema } from "../../lib/validations/template.ts";
import { DEFAULT_WEDDING_TEMPLATES } from "../../lib/wedding/default-templates.ts";
import { EVENT_TEMPLATES } from "../../lib/wedding/event-templates.ts";
import { DEFAULT_WEDDING_CONTENT, defaultContentFor } from "../../lib/wedding/default-content.ts";
import { EVENT_CATEGORIES, EVENT_TYPE_INFO, fillWording, isEventCategory, isEventType, isWedding, normalizeTemplate, sampleEvent } from "../../lib/wedding/events.ts";

const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
const component = readFileSync(new URL("../../components/wedding/effects/Opening.tsx", import.meta.url), "utf8");

const REQUIRED = [
  "scroll-unroll", "petal-bloom", "lantern-glow", "gatefold-open", "bell-ripple", "envelope-open", "candle-reveal", "balloon-pop",
  "capsule-reveal", "vinyl-reveal", "pinata-reveal", "ticket-tear", "clapperboard-flash", "vault-open", "champagne-pop", "locker-open",
  "projector-slides", "time-capsule", "map-journey", "gift-unwrap", "bonfire-light", "basket-open", "fog-wipe", "fireworks-reveal",
];

test("all 24 opening experiences are registered, each with a drawing, a known exit and a fade fallback", () => {
  assert.deepEqual([...OPENING_IDS].sort(), [...REQUIRED].sort());
  for (const id of OPENING_IDS) {
    const experience = OPENING_EXPERIENCES[id];
    assert.equal(experience.fallback, "fade", id);
    assert.ok(experience.label && experience.description, id);
    assert.ok(OPENING_EXITS.includes(experience.exit), id);
    assert.ok(OPENING_BURSTS.includes(experience.burst), id);
    assert.ok(OPENING_IDLE.includes(experience.idle), id);
    assert.ok(experience.durationMs >= 800 && experience.durationMs <= 1600, `${id} should stay short on phones`);
    assert.ok(component.includes(`"${id}": (`), `${id} has no drawing`);
  }
  // Every exit has its CSS, and the shared fade is what reduced motion uses.
  for (const exit of OPENING_EXITS) assert.ok(css.includes(`[data-exit="${exit}"]`), `no CSS for exit ${exit}`);
});

test("reduced motion skips the intensive parts: a short fade, no bursts, flashes, idle motion or transforms", () => {
  for (const id of OPENING_IDS) assert.equal(openingDuration(id, true), REDUCED_MOTION_MS);
  assert.ok(REDUCED_MOTION_MS <= 250);
  assert.match(css, /\.opening\[data-reduced="true"\], \.opening\[data-reduced="true"\] \* \{ animation: none !important; \}/);
  assert.match(css, /\.opening\[data-reduced="true"\] \.op-light, \.opening\[data-reduced="true"\] \.op-burst \{ display: none; \}/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.opening, \.opening \* \{ animation: none !important; \}/);
  // The component switches every effect off, not only the CSS.
  assert.match(component, /data-burst=\{reduced \? "none"/);
  assert.match(component, /data-exit=\{reduced \? "fade"/);
  assert.match(component, /data-idle=\{reduced \? "none"/);
});

test("openings are activated by the guest only: button, tap, Enter or Space; no permissions or autoplay", () => {
  assert.match(component, /event\.key === "Enter" \|\| event\.key === " "/);
  assert.match(component, /onClick=\{open\}/);
  assert.doesNotMatch(component, /getUserMedia|geolocation|Notification\.requestPermission|autoplay|new Audio/);
});

test("only registered opening ids pass validation; unknown ids on old records are dropped safely", () => {
  for (const id of OPENING_IDS) assert.ok(weddingStyleSchema.safeParse({ opening: id }).success, id);
  for (const bad of ["confetti-cannon", "<script>", "Opening", "../x", 3, ""]) assert.equal(weddingStyleSchema.safeParse({ opening: bad }).success, false, String(bad));
  assert.equal(isOpeningId("vault-open"), true);
  assert.equal(openingFor("nope"), null);

  assert.deepEqual(cleanStoredStyle({ opening: "old-effect", accentColor: "#123456" }), { accentColor: "#123456" });
  const kept = { opening: "petal-bloom", ornament: "lotus" };
  assert.equal(cleanStoredStyle(kept), kept);
  const stored = structuredClone(DEFAULT_WEDDING_CONTENT);
  stored.design.style = { opening: "removed-in-2025", cover: "lift" };
  assert.equal(weddingPageContentSchema.safeParse(stored).success, false);
  const cleaned = cleanStoredContent(stored);
  assert.ok(weddingPageContentSchema.safeParse(cleaned).success);
  assert.deepEqual(cleaned.design.style, { cover: "lift" });
  assert.equal(cleanStoredContent(DEFAULT_WEDDING_CONTENT), DEFAULT_WEDDING_CONTENT);
});

test("the catalog: eight templates in every non-wedding category, all valid", () => {
  assert.equal(EVENT_TEMPLATES.length, 47);
  const ids = DEFAULT_WEDDING_TEMPLATES.map((template) => template.id);
  assert.equal(new Set(ids).size, ids.length, "template ids are unique");
  const perCategory = Object.fromEntries(EVENT_CATEGORIES.map((category) => [category, DEFAULT_WEDDING_TEMPLATES.filter((template) => template.category === category).length]));
  assert.deepEqual(perCategory, { wedding: 12, celebration: 8, party: 8, corporate: 8, religious: 8, seasonal: 8, social: 8, other: 1 });

  const placeholders = new Set(["guestName", "groomName", "brideName", "hostName", "eventTitle", "organizationName"]);
  for (const template of EVENT_TEMPLATES) {
    const label = template.id;
    assert.ok(isEventCategory(template.category) && template.category !== "wedding", label);
    assert.ok(isEventType(template.eventType) && !isWedding(template), label);
    assert.ok(isOpeningId(template.style?.opening), label);
    assert.equal(template.style?.cover, "none", label);
    assert.ok([8000, 12000].includes(template.price), label);
    assert.equal(template.isPublic, true, label);
    assert.ok(template.sections.length >= 4 && new Set(template.sections).size === template.sections.length, label);
    assert.ok(weddingTemplateSchema.safeParse(normalizeTemplate(template)).success, label);
    assert.deepEqual(normalizeTemplate(template), { ...template }, `${label} is already normalised`);

    // Wording: starts with the guest's name, uses only known placeholders, never mentions a wedding.
    assert.match(template.inviteMessage, /^Dear \{guestName\},/, label);
    for (const [, key] of template.inviteMessage.matchAll(/\{([A-Za-z]+)\}/g)) assert.ok(placeholders.has(key), `${label}: {${key}}`);
    const filled = fillWording(template.inviteMessage, { guestName: "Sandun", hostName: "Host", eventTitle: "Title", organizationName: "Org" });
    assert.ok(!/[{}]/.test(filled) && !/wedding|bride|groom/i.test(filled), `${label}: ${filled}`);

    // Default content is valid and has no wedding wording; previews never show a couple.
    const content = defaultContentFor(template, template.inviteMessage);
    content.design = { template: template.theme, sections: template.sections, style: template.style };
    assert.ok(weddingPageContentSchema.safeParse(content).success, label);
    const sample = sampleEvent(template);
    assert.ok(sample.eventTitle && sample.hostName, label);
    assert.ok(!/alex|jordan|bride|groom/i.test(`${sample.eventTitle} ${sample.hostName}`), label);
    assert.ok(template.description.length > 20, label);
    assert.equal(EVENT_TYPE_INFO[template.eventType] !== undefined, true, label);
  }
});

test("the 12 page designs are all different, and no earlier template uses one", () => {
  const designed = DEFAULT_WEDDING_TEMPLATES.filter((template) => template.style?.layout && template.category !== "wedding");
  assert.equal(designed.length, 12);
  assert.equal(new Set(designed.map((template) => `${template.style.layout}-${template.style.variant}`)).size, 12);
  for (const template of designed) assert.equal(template.sections.length, 6, template.id);
});

test("the 12 wedding templates keep their designs, cost LKR 8,000, and Golden Birthday is unchanged", () => {
  const weddings = DEFAULT_WEDDING_TEMPLATES.filter((template) => template.category === "wedding");
  assert.equal(weddings.length, 12);
  for (const template of weddings) {
    // Sold at LKR 8,000 by default; never free unless the admin deliberately saves 0.
    assert.equal(template.price, 8000, template.id);
  }
  // Differentiation: no two wedding templates share a design signature, and most have their own opening.
  const signature = (template) => JSON.stringify([template.style.layout, template.style.variant, template.style.opening ?? template.style.cover, template.style.heroLayout, template.style.ornament, template.style.particles]);
  assert.equal(new Set(weddings.map(signature)).size, 12, "every wedding template has a distinct design signature");
  assert.ok(new Set(weddings.map((template) => template.style.opening ?? `cover:${template.style.cover}`)).size >= 11, "openings are not shared");
  assert.ok(new Set(weddings.map((template) => template.style.headingFont)).size >= 4, "typography varies");
  const golden = DEFAULT_WEDDING_TEMPLATES.find((template) => template.id === "golden-birthday");
  assert.deepEqual(golden.style, { accentColor: "#c8942c", backgroundColor: "#fffaf0", textColor: "#3a2c14", ornament: "deco", cover: "lift", particles: "sparkles", heroLayout: "frame" });
  assert.equal(golden.price, 8000);
  assert.equal(DEFAULT_WEDDING_TEMPLATES[0].id, "classic-gold");
});

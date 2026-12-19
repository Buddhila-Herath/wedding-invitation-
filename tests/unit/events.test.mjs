import assert from "node:assert/strict";
import test from "node:test";
import {
  accountRoleLabel, defaultInviteMessage, detailsHeading, eventHeadline, eventTypeName, eventTypeOf, fillWording,
  invitePhrase, isWedding, normalizeTemplate, organizerName, sampleEvent, templatePreviewTitle,
} from "../../lib/wedding/events.ts";
import { createGreeting, guestDisplayName, invitationGuestName } from "../../lib/guests/greetings.ts";
import { createSiteSlug, siteSlugBase } from "../../lib/wedding/slug.ts";
import { defaultContentFor, DEFAULT_WEDDING_CONTENT } from "../../lib/wedding/default-content.ts";
import { siteDetailsProblem, weddingInputSchema, weddingPageContentSchema } from "../../lib/validations/wedding.ts";
import { weddingTemplateSchema } from "../../lib/validations/template.ts";
import { accountProfileSchema, coupleRegisterSchema } from "../../lib/validations/couple.ts";
import { guestInputSchema } from "../../lib/validations/guest.ts";
import { checkGuestCsv } from "../../lib/guests/import-check.ts";
import { DEFAULT_WEDDING_TEMPLATES } from "../../lib/wedding/default-templates.ts";

const SINHALA = "කසුන් පෙරේරා";
const TAMIL = "கசுன் பெரேரா";
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

test("old records with no, empty or unknown event type are weddings", () => {
  for (const value of [undefined, null, {}, { eventType: "" }, { eventType: "rave" }, ""]) {
    assert.equal(isWedding(value), true, JSON.stringify(value));
    assert.equal(eventTypeOf(value), "wedding");
  }
  assert.equal(isWedding({ eventType: "birthday" }), false);
  assert.equal(accountRoleLabel("wedding"), "Wedding Couple");
  assert.equal(accountRoleLabel({ eventType: "birthday" }), "Event Organizer");
});

test("event type names, headings and the admin's own label", () => {
  assert.equal(eventTypeName({ eventType: "birthday" }), "Birthday");
  assert.equal(detailsHeading({ eventType: "wedding" }), "Wedding Details");
  assert.equal(detailsHeading({ eventType: "birthday" }), "Birthday Details");
  assert.equal(detailsHeading({ eventType: "christmas_party" }), "Christmas Party Details");
  // D2: a new kind of event without code.
  const custom = { eventType: "other", eventLabel: "Client Appreciation Dinner" };
  assert.equal(eventTypeName(custom), "Client Appreciation Dinner");
  assert.equal(detailsHeading(custom), "Client Appreciation Dinner Details");
  assert.equal(detailsHeading({ eventType: "other" }), "Event Details");
});

test("normalizeTemplate converts legacy style categories once and is idempotent (D5)", () => {
  const legacy = { id: "x", category: "Floral" };
  const once = normalizeTemplate(legacy);
  assert.equal(once.category, "wedding");
  assert.equal(once.styleTag, "Floral");
  assert.equal(once.eventType, "wedding");
  assert.equal(once.isPublic, true);
  assert.deepEqual(normalizeTemplate(once), once);
  // An existing style label is never overwritten.
  assert.equal(normalizeTemplate({ category: "Modern", styleTag: "Kept" }).styleTag, "Kept");
  // Already-converted templates are left alone, including hidden ones.
  const converted = { category: "celebration", eventType: "birthday", isPublic: false, styleTag: "Festive" };
  assert.deepEqual(normalizeTemplate(converted), converted);
  for (const template of DEFAULT_WEDDING_TEMPLATES) assert.ok(weddingTemplateSchema.safeParse(normalizeTemplate(template)).success, template.id);
  assert.ok(DEFAULT_WEDDING_TEMPLATES.some((template) => template.id === "golden-birthday" && template.eventType === "birthday"));
});

test("the guest's name for wording is only the name, never the greeting (D9)", () => {
  const wording = "Dear {guestName}, you are invited to {hostName}'s Birthday Celebration.";
  const fill = (guest) => fillWording(wording, { guestName: invitationGuestName(guest), hostName: "Nadeesha" });
  const cases = [
    [{ guestType: "individual", primaryGuestName: "Sandun" }, "Dear Sandun, you are invited to Nadeesha's Birthday Celebration."],
    [{ guestType: "couple", primaryGuestName: "Sandun", secondaryGuestName: "Samantha" }, "Dear Sandun & Samantha, you are invited to Nadeesha's Birthday Celebration."],
    [{ guestType: "family", primaryGuestName: "Sandun", familyName: "Perera" }, "Dear Perera Family, you are invited to Nadeesha's Birthday Celebration."],
    [{ guestType: "family", primaryGuestName: "Sandun", familyName: "Perera Family" }, "Dear Perera Family, you are invited to Nadeesha's Birthday Celebration."],
    [{ guestType: "family", primaryGuestName: "Sandun" }, "Dear Sandun, you are invited to Nadeesha's Birthday Celebration."],
  ];
  for (const [guest, expected] of cases) {
    const text = fill(guest);
    assert.equal(text, expected);
    assert.ok(!text.includes("Dear Dear") && !text.includes(",,"));
  }
  // The old greeting is unchanged.
  assert.equal(createGreeting({ guestType: "individual", primaryGuestName: "Sandun" }), "Dear Sandun,");
  assert.equal(createGreeting({ guestType: "family", primaryGuestName: "Sandun" }), "Dear Sandun and Family,");
});

test("fillWording fills known placeholders, keeps unknown ones and works in any script", () => {
  assert.equal(fillWording("Hi {guestName} {unknown}", { guestName: "A" }), "Hi A {unknown}");
  assert.equal(fillWording("ආදරණීය {guestName}, ඔබට ආරාධනා!", { guestName: "සඳුන්" }), "ආදරණීය සඳුන්, ඔබට ආරාධනා!");
  assert.equal(fillWording("அன்புள்ள {guestName},", { guestName: "சந்துன்" }), "அன்புள்ள சந்துன்,");
  // Placeholder text inside a value is not filled again.
  assert.equal(fillWording("{guestName} / {hostName}", { guestName: "{hostName}", hostName: "N" }), "{hostName} / N");
  assert.equal(
    fillWording(defaultInviteMessage("wedding"), { guestName: "Sandun", groomName: "Kasun", brideName: "Nadeesha" }),
    "Dear Sandun, you are warmly invited to celebrate the wedding of Kasun & Nadeesha.",
  );
});

test("invite phrases for WhatsApp and share text (D4)", () => {
  assert.equal(invitePhrase({ groomName: "Kasun", brideName: "Nadeesha" }), "the wedding of Kasun & Nadeesha");
  assert.equal(eventHeadline({ groomName: "Kasun", brideName: "Nadeesha" }), "Kasun & Nadeesha");
  assert.match(invitePhrase({ eventType: "birthday", eventTitle: "Nadeesha's Birthday Celebration", hostName: "Nadeesha" }), /Nadeesha's Birthday Celebration/);
  assert.match(invitePhrase({ eventType: "other", eventLabel: "Client Appreciation Dinner", eventTitle: "ABC Client Night", hostName: "ABC" }), /ABC Client Night/);
  assert.equal(organizerName({ groomName: "Kasun", brideName: "Nadeesha" }), "Kasun & Nadeesha");
  assert.equal(organizerName({ organizerName: "ABC Company" }), "ABC Company");
});

test("one slug helper for every site, safe for any script (D10)", () => {
  const wedding = createSiteSlug({ groomName: "Kasun", brideName: "Nadeesha" });
  assert.match(wedding, /^kasun-nadeesha-[a-f0-9]{8}$/);
  assert.match(createSiteSlug({ groomName: SINHALA, brideName: TAMIL }), /^wedding-[a-f0-9]{8}$/);
  assert.match(createSiteSlug({ eventType: "birthday", eventTitle: TAMIL, hostName: SINHALA }), /^event-[a-f0-9]{8}$/);
  assert.match(createSiteSlug({ eventType: "birthday", eventTitle: "Nadeesha's 30th" }), /^nadeesha-s-30th-[a-f0-9]{8}$/);
  assert.equal(siteSlugBase({ eventType: "office_party", eventTitle: "main" }), "event");
  assert.equal(siteSlugBase({ groomName: "main" }), "wedding");
  for (const slug of [wedding, createSiteSlug({ eventType: "birthday", eventTitle: "x".repeat(200) })]) assert.match(slug, SLUG);
  assert.notEqual(createSiteSlug({ groomName: "A", brideName: "B" }), createSiteSlug({ groomName: "A", brideName: "B" }));
});

test("site details depend on the event type", () => {
  assert.equal(siteDetailsProblem({ groomName: "A", brideName: "B" }, undefined), null);
  assert.ok(siteDetailsProblem({ groomName: "A" }, "wedding"));
  assert.equal(siteDetailsProblem({ eventTitle: "Party", hostName: "N" }, "birthday"), null);
  assert.ok(siteDetailsProblem({ hostName: "N" }, "birthday"));
  assert.ok(siteDetailsProblem({ eventTitle: "Party" }, "birthday"));
});

test("default content is valid for every kind of event; weddings keep the exact old content", () => {
  assert.deepEqual(defaultContentFor("wedding"), DEFAULT_WEDDING_CONTENT);
  for (const type of ["birthday", "christmas_party", "office_party", "conference", "other"]) {
    const content = defaultContentFor(type, defaultInviteMessage(type));
    assert.ok(weddingPageContentSchema.safeParse(content).success, type);
    const words = [];
    const collect = (value) => typeof value === "string" ? words.push(value) : value && typeof value === "object" && Object.values(value).forEach(collect);
    collect(content);
    const wedding = words.filter((word) => word !== "couple" && /\b(bride|groom|wedding|couple)\b/i.test(word));
    assert.deepEqual(wedding, [], type);
  }
});

test("register accepts a couple or an organizer, in any script", () => {
  const account = { email: "a@example.com", password: "long-password-123", confirmPassword: "long-password-123" };
  assert.ok(coupleRegisterSchema.safeParse({ ...account, groomName: "Kasun", brideName: "Nadeesha" }).success);
  assert.ok(coupleRegisterSchema.safeParse({ ...account, organizerName: "ABC Company" }).success);
  assert.ok(coupleRegisterSchema.safeParse({ ...account, groomName: SINHALA, brideName: TAMIL }).success);
  assert.ok(coupleRegisterSchema.safeParse({ ...account, organizerName: TAMIL }).success);
  assert.equal(coupleRegisterSchema.safeParse(account).success, false, "a name is required");
  assert.equal(coupleRegisterSchema.safeParse({ ...account, groomName: "Kasun" }).success, false, "both names or none");
  assert.equal(coupleRegisterSchema.safeParse({ ...account, organizerName: "<b>x</b>" }).success, false);
  assert.equal(coupleRegisterSchema.safeParse({ ...account, organizerName: "A", eventType: "birthday" }).success, false, "unknown fields are refused");
  assert.ok(accountProfileSchema.safeParse({ groomName: "Kasun", brideName: "Nadeesha" }).success);
  assert.equal(accountProfileSchema.safeParse({ email: "b@example.com" }).success, false);
  assert.equal(accountProfileSchema.safeParse({}).success, false);
});

test("site, template and guest schemas accept Sinhala and Tamil and refuse client-set event fields", () => {
  const site = { groomName: SINHALA, brideName: TAMIL, weddingDate: "", weddingTime: "", venueName: "ගාල්ල", venueAddress: "", googleMapsUrl: "", dressCode: "", weddingDescription: TAMIL, content: DEFAULT_WEDDING_CONTENT };
  assert.ok(weddingInputSchema.safeParse(site).success);
  const birthday = { ...site, groomName: "", brideName: "", eventTitle: TAMIL, hostName: SINHALA, eventDate: "2027-01-02", eventTime: "6:00 PM", eventDescription: SINHALA, contactName: SINHALA, contactPhone: "+94 77 123 4567" };
  assert.ok(weddingInputSchema.safeParse(birthday).success);
  assert.equal(weddingInputSchema.safeParse({ ...birthday, contactPhone: "call me" }).success, false);
  for (const field of ["eventType", "category", "price", "accessStatus", "coupleId"]) {
    assert.equal(weddingInputSchema.safeParse({ ...site, [field]: field === "price" ? 0 : "active" }).success, false, field);
  }
  const template = normalizeTemplate({ ...DEFAULT_WEDDING_TEMPLATES[0], name: SINHALA, description: TAMIL, eventLabel: SINHALA, inviteMessage: "ආදරණීය {guestName}," });
  assert.ok(weddingTemplateSchema.safeParse(template).success);
  assert.ok(guestInputSchema.safeParse({ guestType: "couple", primaryGuestName: SINHALA, secondaryGuestName: TAMIL }).success);
  const imported = checkGuestCsv(`Name,Type\n${SINHALA},individual\n${TAMIL},individual`);
  assert.ok("rows" in imported);
  assert.deepEqual(imported.rows.map((row) => row.status), ["ok", "ok"]);
});

test("template preview tab titles follow the event, never the wedding default", () => {
  assert.equal(templatePreviewTitle({ name: "Royal Maroon", eventType: "wedding" }), "Royal Maroon Wedding Invitation Template");
  assert.equal(templatePreviewTitle({ name: "Golden Birthday", eventType: "birthday" }), "Golden Birthday Invitation Template");
  assert.equal(templatePreviewTitle({ name: "Executive Annual Dinner", eventType: "annual_dinner" }), "Executive Annual Dinner Invitation Template");
  assert.equal(templatePreviewTitle({ name: "Lotus Blessings", eventType: "religious_event", eventLabel: "Blessing Ceremony" }), "Lotus Blessings Invitation Template");
  assert.equal(templatePreviewTitle({ name: "Gala Night", eventType: "other", eventLabel: "Client Appreciation Dinner" }), "Gala Night — Client Appreciation Dinner Invitation Template");
  assert.equal(templatePreviewTitle({ name: "Golden Reunion", eventType: "reunion", eventLabel: "Golden Jubilee Reunion" }), "Golden Reunion Invitation Template");
  assert.equal(templatePreviewTitle({ name: "Countdown Party", eventType: "new_year_party" }), "Countdown Party Invitation Template");
  assert.equal(templatePreviewTitle({ name: "Innovation Launch", eventType: "product_launch" }), "Innovation Launch Invitation Template");
  assert.equal(templatePreviewTitle({ name: "Client Night", eventType: "other", eventLabel: "Client Appreciation Dinner" }), "Client Night — Client Appreciation Dinner Invitation Template");
  assert.equal(templatePreviewTitle({ name: "Gala Night", eventType: "other" }), "Gala Night Invitation Template");
  assert.equal(templatePreviewTitle(null), "Invitation Template");
  for (const title of [templatePreviewTitle({ name: "Golden Birthday", eventType: "birthday" })]) assert.doesNotMatch(title, /Celebration of Love/);
});

test("one display name for a guest everywhere: rows, notifications, emails and the import preview", () => {
  const family = { guestType: "family", primaryGuestName: "Chathura", familyName: "Silva" };
  assert.equal(guestDisplayName(family), "Silva Family");
  assert.equal(guestDisplayName(family), invitationGuestName(family));
  assert.equal(guestDisplayName({ guestType: "family", primaryGuestName: "Ruwan", familyName: "Perera Family" }), "Perera Family");
  assert.equal(guestDisplayName({ guestType: "couple", primaryGuestName: "Dilan", secondaryGuestName: "Sachini" }), "Dilan & Sachini");
  assert.equal(guestDisplayName({ guestType: "individual", primaryGuestName: "Amal" }), "Amal");
  assert.equal(guestDisplayName({ primaryGuestName: "" }), "A guest");
  for (const name of [guestDisplayName(family)]) assert.doesNotMatch(name, /and Family|&\s*Silva/);
  // The import preview shows exactly the same name the list will.
  const preview = checkGuestCsv("Type,Name,Second name / family\nfamily,Chathura,Silva\ncouple,Dilan,Sachini\n");
  assert.deepEqual(preview.rows.map((row) => row.name), ["Silva Family", "Dilan & Sachini"]);
  // The invitation greeting uses the same family name; without one, the classic wording stays.
  assert.equal(createGreeting(family), "Dear Silva Family,");
  assert.equal(createGreeting({ guestType: "family", primaryGuestName: "Chathura" }), "Dear Chathura and Family,");
});

test("custom event previews use a host that suits their category, never a couple or a generic community centre", () => {
  assert.deepEqual(sampleEvent({ eventType: "other", eventLabel: "Client Appreciation Dinner", category: "corporate" }), { eventTitle: "Client Appreciation Dinner 2027", hostName: "ABC Holdings" });
  assert.equal(sampleEvent({ eventType: "other", eventLabel: "Pirith Ceremony", category: "religious" }).hostName, "The Perera Family");
  assert.equal(sampleEvent({ eventType: "other", category: "other" }).hostName, "Your Organization");
  for (const category of ["celebration", "party", "corporate", "religious", "seasonal", "social", "other"]) {
    assert.doesNotMatch(sampleEvent({ eventType: "other", eventLabel: "X", category }).hostName, /Community Centre|Groom|Bride/);
  }
});

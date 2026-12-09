import assert from "node:assert/strict";
import test from "node:test";
import { createGreeting } from "../lib/guests/greetings.ts";
import { createInvitationToken, hashInvitationToken } from "../lib/guests/token.ts";
import { DEFAULT_WEDDING_CONTENT } from "../lib/wedding/default-content.ts";
import { weddingPageContentSchema } from "../lib/validations/wedding.ts";
import { weddingTemplateSchema } from "../lib/validations/template.ts";
import { guestWeddingFilter } from "../lib/guests/scope.ts";

test("creates the expected guest greetings", () => {
  assert.equal(createGreeting({ guestType: "individual", primaryGuestName: "Mahesh" }), "Dear Mahesh,");
  assert.equal(createGreeting({ guestType: "family", primaryGuestName: "Mahesh" }), "Dear Mahesh and Family,");
  assert.equal(
    createGreeting({ guestType: "couple", primaryGuestName: "Mahesh", secondaryGuestName: "Amaya" }),
    "Dear Mahesh & Amaya,",
  );
});

test("invitation tokens are unique and stored as one-way SHA-256 hashes", () => {
  const first = createInvitationToken();
  const second = createInvitationToken();
  assert.match(first, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(first, second);
  assert.match(hashInvitationToken(first), /^[a-f0-9]{64}$/);
  assert.notEqual(hashInvitationToken(first), first);
  assert.equal(hashInvitationToken(first), hashInvitationToken(first));
});

test("default wedding page content validates and rejects unsafe media URLs", () => {
  assert.equal(weddingPageContentSchema.safeParse(DEFAULT_WEDDING_CONTENT).success, true);

  const roseTemplate = structuredClone(DEFAULT_WEDDING_CONTENT);
  roseTemplate.design.template = "rose";
  roseTemplate.site.pageTitle = "Our Wedding";
  assert.equal(weddingPageContentSchema.safeParse(roseTemplate).success, true);

  const invalidTemplate = structuredClone(DEFAULT_WEDDING_CONTENT);
  invalidTemplate.design.template = "unlisted";
  assert.equal(weddingPageContentSchema.safeParse(invalidTemplate).success, false);

  const unsafeImage = structuredClone(DEFAULT_WEDDING_CONTENT);
  unsafeImage.hero.imageUrl = "http://example.com/image.jpg";
  assert.equal(weddingPageContentSchema.safeParse(unsafeImage).success, false);

  const unsafeSocialLink = structuredClone(DEFAULT_WEDDING_CONTENT);
  unsafeSocialLink.footer.instagramUrl = "javascript:alert(1)";
  assert.equal(weddingPageContentSchema.safeParse(unsafeSocialLink).success, false);

  const tooManyEvents = structuredClone(DEFAULT_WEDDING_CONTENT);
  tooManyEvents.story.events = Array.from({ length: 13 }, (_, index) => ({
    ...DEFAULT_WEDDING_CONTENT.story.events[0],
    id: `event-${index}`,
  }));
  assert.equal(weddingPageContentSchema.safeParse(tooManyEvents).success, false);
});

test("admin templates validate editable section layouts", () => {
  const template = {
    id: "modern-garden",
    name: "Modern Garden",
    description: "Story first",
    theme: "garden",
    sections: ["hero", "story", "details", "invitation"],
  };
  assert.equal(weddingTemplateSchema.safeParse(template).success, true);
  assert.equal(weddingTemplateSchema.safeParse({ ...template, sections: ["hero", "hero"] }).success, false);
  assert.equal(weddingTemplateSchema.safeParse({ ...template, sections: [] }).success, false);
});

test("legacy wedding guest records stay scoped to the primary site", () => {
  assert.deepEqual(guestWeddingFilter("primary"), {
    $or: [{ weddingId: "primary" }, { weddingId: { $exists: false } }],
  });
  assert.deepEqual(guestWeddingFilter("wedding-123"), { weddingId: "wedding-123" });
});

test("calendar times, CSV safety, WhatsApp links and photo types", async () => {
  const { parseTime, icsFile } = await import("../lib/wedding/calendar.ts");
  const { csvCell } = await import("../lib/guests/csv.ts");
  const { whatsAppUrl } = await import("../lib/guests/share.ts");
  const { detectImageType } = await import("../lib/server/image-type.ts");
  assert.deepEqual(parseTime("4:30 PM"), { hours: 16, minutes: 30 });
  assert.deepEqual(parseTime("12 am"), { hours: 0, minutes: 0 });
  assert.equal(parseTime("evening"), null);
  assert.match(icsFile({ title: "A, B", date: "2027-06-15", time: "", location: "" }), /DTSTART;VALUE=DATE:20270615/);
  assert.equal(csvCell("=1+1"), '"\'=1+1"');
  const wedding = { groomName: "A", brideName: "B" };
  assert.match(whatsAppUrl("+94 77 123 4567", wedding, "x"), /wa\.me\/94771234567\?/);
  assert.match(whatsAppUrl("077 123 4567", wedding, "x"), /wa\.me\/\?/);
  assert.equal(detectImageType(new TextEncoder().encode("<svg></svg>")), null);
});

test("venue coordinates are read from links and typed text", async () => {
  const { pointFromText } = await import("../lib/wedding/location.ts");
  const expected = { lat: 6.9271, lng: 79.8612 };
  assert.deepEqual(pointFromText("https://www.google.com/maps/place/X/@6.9271,79.8612,17z"), expected);
  assert.deepEqual(pointFromText("https://maps.google.com/?q=6.9271,79.8612"), expected);
  assert.deepEqual(pointFromText("6.9271, 79.8612"), expected);
  assert.equal(pointFromText("https://maps.google.com/?q=Colombo"), null);
  assert.equal(pointFromText("999, 999"), null);
});

test("photo checks explain what is wrong", async () => {
  const { checkPhotoFile, checkPhotoSize } = await import("../lib/wedding/photo-rules.ts");
  assert.equal(checkPhotoFile({ type: "image/jpeg", size: 1000 }), "");
  assert.match(checkPhotoFile({ type: "image/heic", size: 1000 }), /HEIC/);
  assert.match(checkPhotoFile({ type: "image/png", size: 16 * 1024 * 1024 }), /15 MB/);
  assert.equal(checkPhotoSize(1200, 800), "");
  assert.match(checkPhotoSize(200, 800), /blurry/);
  assert.match(checkPhotoSize(9000, 9000), /too large/);
});

test("spreadsheet import reads quoted, semicolon and exported files", async () => {
  const { parseCsv, rowsToGuests } = await import("../lib/guests/import.ts");
  assert.deepEqual(parseCsv('\uFEFFName,Phone\r\n"Perera, Nimal","a ""b"""\r\n\r\n'), [["Name", "Phone"], ["Perera, Nimal", 'a "b"']]);
  assert.deepEqual(parseCsv("Name;Type\nA;couple"), [["Name", "Type"], ["A", "couple"]]);
  const [guest] = rowsToGuests(parseCsv("Phone,Name,Type,Second name / family\n'+94771,Kamal,Couple,Sunethra"));
  assert.deepEqual(guest, { guestType: "couple", primaryGuestName: "Kamal", secondaryGuestName: "Sunethra", email: "", phone: "+94771" });
  assert.equal(rowsToGuests([["Nimal"]]), null);
});

test("every built-in template, including its animation settings, is valid", async () => {
  const { weddingTemplateSchema } = await import("../lib/validations/template.ts");
  const source = await (await import("node:fs/promises")).readFile(new URL("../lib/wedding/default-templates.ts", import.meta.url), "utf8");
  const templates = JSON.parse(source.slice(source.indexOf("= [") + 2).trim().replace(/;$/, ""));
  assert.equal(new Set(templates.map((template) => template.id)).size, templates.length);
  for (const template of templates) assert.ok(weddingTemplateSchema.safeParse(template).success, template.id);
  assert.equal(weddingTemplateSchema.safeParse({ ...templates[0], style: { cover: "explode" } }).success, false);
});

test("authenticator codes match the RFC 6238 test vector and refuse replays", async () => {
  const { codeAt, matchTotp } = await import("../lib/server/totp.ts");
  const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  assert.equal(codeAt(secret, 1), "287082");
  const now = 59_000;
  assert.equal(matchTotp(secret, "287082", 0, now), 1);
  assert.equal(matchTotp(secret, "287082", 1, now), null, "a used step must not work twice");
  assert.equal(matchTotp(secret, "123456", 0, now), null);
  assert.equal(matchTotp(secret, "28708", 0, now), null);
});

test("wedding times and dress codes read and write cleanly", async () => {
  const { parseTime, formatTime, toClockInput, fromClockInput } = await import("../lib/wedding/time.ts");
  assert.deepEqual(parseTime("4:30 PM"), { hour: 4, minute: 30, period: "PM" });
  assert.deepEqual(parseTime("16:05"), { hour: 4, minute: 5, period: "PM" });
  assert.deepEqual(parseTime("23"), { hour: 11, minute: 0, period: "PM" });
  assert.deepEqual(parseTime("12 am"), { hour: 12, minute: 0, period: "AM" });
  for (const bad of ["", "soon", "25:00", "13 pm", "4:75"]) assert.equal(parseTime(bad), null, bad);
  assert.equal(formatTime({ hour: 9, minute: 5, period: "AM" }), "9:05 AM");
  assert.equal(toClockInput({ hour: 12, minute: 0, period: "AM" }), "00:00");
  assert.equal(toClockInput({ hour: 4, minute: 30, period: "PM" }), "16:30");
  assert.deepEqual(fromClockInput("00:15"), { hour: 12, minute: 15, period: "AM" });

  const { parseDressCode, formatDressCode } = await import("../lib/wedding/dress-code.ts");
  const cases = [
    { style: "Formal", custom: "", colors: ["Ivory", "Gold"] },
    { style: "Other", custom: "Garden party", colors: [] },
    { style: "", custom: "", colors: ["Teal"] },
    { style: "", custom: "", colors: [] },
  ];
  for (const code of cases) assert.deepEqual(parseDressCode(formatDressCode(code)), code);
  assert.equal(formatDressCode(cases[0]), "Formal · Colours: Ivory, Gold");
  assert.deepEqual(parseDressCode("Black tie and bow ties"), { style: "Other", custom: "Black tie and bow ties", colors: [] });
});

test("every free-text wedding field refuses markup", async () => {
  const { weddingInputSchema } = await import("../lib/validations/wedding.ts");
  const ok = { groomName: "A", brideName: "B", weddingDate: "", weddingTime: "4:00 PM", venueName: "", venueAddress: "", googleMapsUrl: "", dressCode: "Formal · Colours: Ivory", weddingDescription: "Join us!", content: DEFAULT_WEDDING_CONTENT };
  assert.equal(weddingInputSchema.safeParse(ok).success, true);
  for (const field of ["groomName", "brideName", "weddingTime", "venueName", "venueAddress", "dressCode", "weddingDescription"]) {
    assert.equal(weddingInputSchema.safeParse({ ...ok, [field]: "<script>alert(1)</script>" }).success, false, field);
  }
});

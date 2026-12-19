import assert from "node:assert/strict";
import test from "node:test";
import { siteTextFields } from "../../lib/wedding/legacy.ts";
import { weddingInputSchema, withoutEventType } from "../../lib/validations/wedding.ts";
import { DEFAULT_WEDDING_CONTENT } from "../../lib/wedding/default-content.ts";
import { editableSite } from "../../lib/wedding/events.ts";

// An organizer site saved before venue/date fields had defaults: those keys are missing entirely.
const legacy = { id: "w1", slug: "old", templateId: "golden-birthday", eventType: "birthday", eventTitle: "Nimal's 30th", hostName: "Nimal" };

test("a legacy record with missing optional fields still round-trips through the editor's save schema", () => {
  const site = { ...legacy, ...siteTextFields(legacy), groomName: "", brideName: "", eventDate: "", eventTime: "", eventDescription: "", contactName: "", contactPhone: "", language: "en", venueLatitude: null, venueLongitude: null, content: DEFAULT_WEDDING_CONTENT };
  for (const key of ["weddingDate", "weddingTime", "venueName", "venueAddress", "googleMapsUrl", "dressCode", "weddingDescription"]) {
    assert.equal(site[key], "", `${key} is an empty string, not undefined`);
  }
  const { templateId: _t, id: _i, slug: _s, ...sent } = editableSite(site);
  const echo = withoutEventType(sent, "birthday");
  assert.ok("input" in echo);
  const parsed = weddingInputSchema.safeParse(echo.input);
  assert.equal(parsed.success, true, parsed.success ? "" : JSON.stringify(parsed.error.issues[0]));
});

import assert from "node:assert/strict";
import test from "node:test";
import { isGoogleMapsUrl, placeFromMapsUrl, venueMap } from "../../lib/wedding/location.ts";
import { fillPinFromLink, resolveMapsLink } from "../../lib/server/maps-link.ts";
import { coupleAlert, pushMessage, securityAlert } from "../../lib/realtime/messages.ts";

const FULL = "https://www.google.com/maps/place/Earl's+Regency+Hotel/@7.2906,80.6337,17z/data=!3m1";

test("any ONE way of giving the venue is enough for the invitation map", () => {
  // 1. pin or typed coordinates
  const pin = venueMap({ venueLatitude: 7.29, venueLongitude: 80.63 });
  assert.equal(pin.source, "pin");
  assert.match(pin.embedUrl, /openstreetmap\.org\/export\/embed/);
  assert.match(pin.directionsUrl, /7\.29%2C80\.63/);
  // 2a. a full Google link with coordinates
  const link = venueMap({ googleMapsUrl: FULL });
  assert.equal(link.source, "pin");
  assert.equal(link.directionsUrl, FULL);
  // 2b. a Google link naming a place
  const named = venueMap({ googleMapsUrl: "https://www.google.com/maps/place/Cinnamon+Grand+Colombo/" });
  assert.equal(named.source, "link");
  assert.match(named.embedUrl, /^https:\/\/www\.google\.com\/maps\?q=Cinnamon%20Grand%20Colombo&output=embed$/);
  // 3. venue name and address only
  const address = venueMap({ venueName: "Grand Ballroom", venueAddress: "Kandy" });
  assert.equal(address.source, "address");
  assert.match(address.embedUrl, /q=Grand%20Ballroom%20Kandy/);
  // Nothing at all: no broken map, no directions
  assert.deepEqual(venueMap({}), { source: null, embedUrl: null, directionsUrl: null });
  // A short link alone: Directions works, the map waits until the link is read on save
  const short = venueMap({ googleMapsUrl: "https://maps.app.goo.gl/abc123" });
  assert.equal(short.embedUrl, null);
  assert.equal(short.directionsUrl, "https://maps.app.goo.gl/abc123");
  // The pin always wins over a link or an address
  assert.equal(venueMap({ venueLatitude: 6.9, venueLongitude: 79.8, venueName: "X", googleMapsUrl: "https://www.google.com/maps/place/Y/" }).source, "pin");
});

test("Google Maps links are recognised and read safely", () => {
  assert.ok(isGoogleMapsUrl(FULL));
  assert.ok(isGoogleMapsUrl("https://maps.app.goo.gl/abc"));
  for (const bad of ["http://www.google.com/maps", "https://google.com.evil.example/maps", "https://goo.gl/xyz", "javascript:alert(1)"]) assert.ok(!isGoogleMapsUrl(bad), bad);
  assert.equal(placeFromMapsUrl(FULL), "Earl's Regency Hotel");
  assert.equal(placeFromMapsUrl("https://www.google.com/maps?q=Kandy+City+Centre"), "Kandy City Centre");
  assert.equal(placeFromMapsUrl("https://www.google.com/maps?q=7.29,80.63"), null, "coordinates are not a place name");
});

test("short links are followed only to Google Maps, and their place becomes the pin", async (t) => {
  const real = globalThis.fetch;
  t.after(() => { globalThis.fetch = real; });
  const seen = [];
  const redirectTo = (location) => new Response(null, { status: 302, headers: { location } });
  globalThis.fetch = async (url) => {
    seen.push(String(url));
    if (String(url).endsWith("/good")) return redirectTo(FULL);
    if (String(url).endsWith("/evil")) return redirectTo("http://169.254.169.254/latest/meta-data");
    return new Response("", { status: 404 });
  };
  const good = await resolveMapsLink("https://maps.app.goo.gl/good");
  assert.deepEqual(good.point, { lat: 7.2906, lng: 80.6337 });
  assert.equal(good.place, "Earl's Regency Hotel");
  assert.equal(await resolveMapsLink("https://maps.app.goo.gl/evil"), null, "redirect away from Google is refused");
  assert.equal(seen.filter((url) => url.includes("169.254")).length, 0, "never requested");
  assert.equal(await resolveMapsLink("https://example.com/x"), null);

  const filled = await fillPinFromLink({ googleMapsUrl: "https://maps.app.goo.gl/good", venueLatitude: null, venueLongitude: null });
  assert.equal(filled.venueLatitude, 7.2906);
  const kept = await fillPinFromLink({ googleMapsUrl: "https://maps.app.goo.gl/good", venueLatitude: 1, venueLongitude: 2 });
  assert.equal(kept.venueLatitude, 1, "a pin the person placed is never overwritten");
  globalThis.fetch = async () => { throw new Error("offline"); };
  const offline = await fillPinFromLink({ googleMapsUrl: "https://maps.app.goo.gl/x" });
  assert.equal(offline.venueLatitude, undefined, "a link that cannot be read never breaks the save");
});

test("new notifications: sending results, security alerts, suspended sites", () => {
  assert.match(coupleAlert({ event: "send.completed", data: { sent: 5 } }).text, /all 5 went out/);
  const failed = coupleAlert({ event: "send.failed", data: { sent: 3, failed: 2 } });
  assert.equal(failed.tone, "error");
  assert.match(failed.text, /3 sent, 2 could not be sent/);
  assert.equal(pushMessage({ event: "send.failed", data: { sent: 3, failed: 2 } }).title, "Some invitations failed");
  assert.equal(securityAlert({ event: "security.alert", data: { text: "Too many failed sign-in attempts." } }), "Security alert: Too many failed sign-in attempts.");
  assert.deepEqual(pushMessage({ event: "security.alert", data: { action: "login_locked", text: "Locked" } }), { title: "Security alert", body: "Locked", url: "/admin/security", tag: "security-login_locked" });
  assert.equal(coupleAlert({ event: "site.suspended", data: {} }).tone, "error");
});

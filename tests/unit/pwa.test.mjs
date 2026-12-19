import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import test from "node:test";
import manifest from "../../app/manifest.ts";
import { pushMessage } from "../../lib/realtime/messages.ts";
import { isPushEndpoint, pushSubscribeSchema } from "../../lib/validations/push.ts";

test("only real browser push services are accepted as push addresses (no server-side request forgery)", () => {
  for (const good of [
    "https://fcm.googleapis.com/fcm/send/abc",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/QH0x",
    "https://wns2-par02p.notify.windows.com/w/?token=abc",
  ]) assert.ok(isPushEndpoint(good), good);
  for (const bad of [
    "http://fcm.googleapis.com/fcm/send/abc",
    "https://fcm.googleapis.com.evil.example/x",
    "https://evil.example/?fcm.googleapis.com",
    "https://user:pass@fcm.googleapis.com/x",
    "https://127.0.0.1/x",
    "https://169.254.169.254/latest/meta-data",
    "https://localhost:8443/x",
    "file:///etc/passwd",
    "not a url",
  ]) assert.ok(!isPushEndpoint(bad), bad);
  assert.ok(isPushEndpoint("https://localhost:8443/x", ["localhost:8443"]), "explicit test host");
});

test("subscriptions must be well formed and say who they are for", () => {
  const subscription = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", expirationTime: null, keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" } };
  assert.equal(pushSubscribeSchema().safeParse({ as: "couple", subscription }).success, true);
  assert.equal(pushSubscribeSchema().safeParse({ as: "root", subscription }).success, false);
  assert.equal(pushSubscribeSchema().safeParse({ as: "admin", subscription: { ...subscription, keys: { p256dh: "<script>", auth: "x" } } }).success, false);
  assert.equal(pushSubscribeSchema().safeParse({ as: "admin", subscription, ownerId: "someone-else" }).success, false);
});

test("push texts match the spec and point to the right page", () => {
  assert.deepEqual(pushMessage({ event: "payment.submitted", data: { couple: "Kasun & Nadeesha", paymentId: "p1" } }), { title: "New Payment Received", body: "Kasun & Nadeesha selected a template.", url: "/admin/payments", tag: "payment-p1" });
  assert.deepEqual(pushMessage({ event: "payment.submitted", data: { couple: "Kasun & Nadeesha", template: "Royal Maroon", eventType: "Wedding", paymentId: "p1" } }).body, "Kasun & Nadeesha selected Royal Maroon Wedding Template.");
  const approved = pushMessage({ event: "payment.approved", data: { template: "Royal Maroon" } });
  assert.equal(approved.title, "Payment approved");
  assert.equal(approved.url, "/couple/dashboard");
  assert.match(approved.body, /Royal Maroon/);
  assert.equal(pushMessage({ event: "rsvp.received", data: { guest: "Sandun", attending: false } }).title, "New RSVP");
  assert.equal(pushMessage({ event: "unknown", data: {} }), null);
});

test("the app manifest is installable", () => {
  const app = manifest();
  assert.equal(app.display, "standalone");
  assert.ok(app.name && app.short_name && app.start_url && app.theme_color && app.background_color);
  const sizes = app.icons.map((icon) => icon.sizes);
  assert.ok(sizes.includes("192x192") && sizes.includes("512x512"));
  assert.ok(app.icons.some((icon) => icon.purpose === "maskable"));
  for (const icon of app.icons) assert.ok(existsSync(`public${icon.src}`), icon.src);
});

test("the service worker never caches private pages or API answers", () => {
  const sw = readFileSync("public/sw.js", "utf8");
  assert.ok(sw.includes(String.raw`const PRIVATE = /^\/(api|admin|couple|invite)(\/|$)/;`), "private areas are listed");
  assert.match(sw, /if \(request\.method !== "GET"\) return;/);
  assert.match(sw, /startsWith\("\/"\)/, "notification clicks only open pages on this site");
});

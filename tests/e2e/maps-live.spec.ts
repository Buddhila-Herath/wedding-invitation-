import { expect, request as playwrightRequest, test } from "@playwright/test";
import sharp from "sharp";
import { ADMIN, E2E_PORT } from "./env";
/** Opt-in (MAPS=1): needs an unrestricted internet connection. Loads the real Google and OpenStreetMap embeds on a live site and checks they draw. */
test.skip(!process.env.MAPS, "set MAPS=1 on an unrestricted connection");
const BASE = `http://localhost:${E2E_PORT}`;
const VARIANTS = [
  ["google-address", { venueName: "Galle Face Hotel", venueAddress: "2 Galle Rd, Colombo 00300", googleMapsUrl: "" }],
  ["osm-pin", { venueName: "Galle Face Hotel", venueAddress: "2 Galle Rd, Colombo", googleMapsUrl: "", venueLatitude: 6.9271, venueLongitude: 79.8451 }],
  ["google-link", { venueName: "Galle Face Hotel", venueAddress: "Colombo", googleMapsUrl: "https://www.google.com/maps/place/Galle+Face+Hotel/@6.9271,79.8451,17z" }],
] as const;
for (const [name, extra] of VARIANTS) {
  test(`map ${name}`, async ({ browser }) => {
    test.setTimeout(120000);
    const email = `map-${name}-${Date.now()}@example.test`;
    const api = await playwrightRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE } });
    const admin = await playwrightRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE } });
    await admin.post("/api/auth/login", { data: { email: ADMIN.email, password: ADMIN.password } });
    await api.post("/api/couple-auth/register", { data: { groomName: "Kasun", brideName: "Nadeesha", email, password: "Map-check-2027x", confirmPassword: "Map-check-2027x" } });
    await api.post("/api/account/wedding", { data: { templateId: "classic-gold" } });
    const receipt = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();
    const payment = (await (await api.post("/api/account/payments", { data: receipt, headers: { "content-type": "image/jpeg" } })).json()).data.payment;
    await admin.post(`/api/admin/payments/${payment.id}/approve`, { data: {} });
    const current = (await (await api.get("/api/couple/me/wedding")).json()).data.wedding;
    const put = await api.put("/api/couple/me/wedding", { data: { ...current, weddingDate: "2027-06-15", weddingTime: "4:00 PM", ...extra } });
    console.log(name, "save", put.status());
    const created = await api.post("/api/couple/me", { data: { guestType: "individual", primaryGuestName: "Sandun" } });
    expect(created.status()).toBe(201);
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
    const problems: string[] = [];
    page.on("console", (m) => { if (/Content Security Policy|refused|blocked|Failed to load/i.test(m.text())) problems.push(m.text().slice(0, 160)); });
    page.on("requestfailed", (r) => problems.push(`failed ${r.url().slice(0, 100)} ${r.failure()?.errorText}`));
    await page.goto(`/weddings/${current.slug}`);
    await page.getByRole("button", { name: /open invitation/i }).first().click().catch(() => undefined);
    await page.waitForTimeout(2500);
    const frame = page.locator("iframe").first();
    await frame.scrollIntoViewIfNeeded();
    await page.waitForTimeout(6000);
    const info = await Promise.all(page.frames().filter((f) => f !== page.mainFrame()).map(async (f) => ({ url: f.url().slice(0, 110), text: (await f.evaluate(() => document.body?.innerText.length).catch(() => -1)), tiles: await f.evaluate(() => document.querySelectorAll("img").length).catch(() => -1) })));
    console.log(name, "iframe src:", await frame.getAttribute("src"));
    console.log(name, "frames:", JSON.stringify(info));
    console.log(name, "problems:", JSON.stringify(problems));
    expect(problems).toEqual([]);
    expect(info.some((f) => /google\.com\/maps\/embed|openstreetmap\.org\/export\/embed/.test(f.url) && f.text > 20)).toBe(true);
    await page.locator(".wedding-map-wrapper").first().screenshot({ path: `e2e-results/maps/${name}.png` });
  });
}

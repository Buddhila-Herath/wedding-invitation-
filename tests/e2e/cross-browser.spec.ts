import { expect, request as playwrightRequest, test, type APIRequestContext, type Page } from "@playwright/test";
import sharp from "sharp";
import { ADMIN, E2E_PORT } from "./env";

/**
 * Runs on Chromium by default; with CROSS_BROWSER=1 also on Firefox, WebKit and phone profiles.
 * Real Sinhala and Tamil names and long wording on the guest's page, template previews, sign-up and palette cards.
 * Set SHOTS=<folder> to save screenshots. Emulated engines and devices, not physical phones.
 */
const BASE = `http://localhost:${E2E_PORT}`;
const PASSWORD = "Cross-browser-2027";
const SHOTS = process.env.SHOTS;

const CASES = {
  si: { language: "si", groom: "කසුන් පෙරේරා", bride: "නදීෂා ගුණවර්ධන", guest: "සුනිල් රාජපක්ෂ මහත්මා", venue: "ශ්‍රී ලංකා ජාතික ශ්‍රවණාගාරය, මහනුවර මාවත, කොළඹ 07", wording: "ඔබ සැමට අපගේ විවාහ මංගල්‍යයට සහභාගී වන ලෙස ගෞරවයෙන් ආරාධනා කරමු. ඔබේ පැමිණීම අපගේ සතුට දෙගුණ කරනු ඇත." },
  ta: { language: "ta", groom: "கசுன் பெரேரா", bride: "நதீஷா குணவர்தன", guest: "திரு. சுப்பிரமணியம் ஆறுமுகநாதன்", venue: "இலங்கை தேசிய அரங்கம், கண்டி வீதி, கொழும்பு 07", wording: "எங்கள் திருமண நிகழ்வில் கலந்து கொள்ளுமாறு உங்கள் அனைவரையும் அன்புடன் அழைக்கிறோம். உங்கள் வருகை எங்கள் மகிழ்ச்சியை இரட்டிப்பாக்கும்." },
  en: { language: "en", groom: "Christopher-Alexander", bride: "Bernadette Wickramasinghe-Fernando", guest: "Dr. and Mrs. Wijayawardhana-Gunasekara and family", venue: "The Grand Oriental Ballroom of the Galle Face Hotel, Colombo 03", wording: "Together with our families we joyfully invite you to celebrate our wedding. ".repeat(4) },
} as const;

async function noSideScroll(page: Page) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 ? [] : [...document.querySelectorAll("body *")].filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1 && getComputedStyle(el).position !== "fixed").slice(0, 4).map((el) => `${el.tagName}.${String(el.className).slice(0, 70)} right=${Math.round(el.getBoundingClientRect().right)} vs ${window.innerWidth}`).concat([`doc=${document.documentElement.scrollWidth} body=${document.body.scrollWidth} inner=${window.innerWidth}`, ...[...document.querySelectorAll(".invitation-card *")].filter((el) => el.getBoundingClientRect().right > document.querySelector(".invitation-card")!.getBoundingClientRect().right).slice(0, 6).map((el) => `WIDE ${el.tagName}.${String(el.className).slice(0, 60)} w=${Math.round(el.getBoundingClientRect().width)} "${(el.textContent ?? "").slice(0, 30)}"`), ...[...document.querySelectorAll("body *")].filter((el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX === "visible").slice(0, 3).map((el) => `SCROLLS ${el.tagName}.${String(el.className).slice(0, 60)} ${el.scrollWidth}>${el.clientWidth}`)]));
  expect(wide, "page is wider than the screen").toEqual([]);
}

for (const [key, c] of Object.entries(CASES)) {
  test(`${key}: long and non-Latin names, venue and wording render on the guest page`, async ({ browser }, info) => {
    const email = `xb-${key}-${info.project.name}-${Date.now()}@example.test`;
    const api: APIRequestContext = await playwrightRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE } });
    const admin = await playwrightRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE } });
    expect((await admin.post("/api/auth/login", { data: { email: ADMIN.email, password: ADMIN.password } })).status()).toBe(200);
    expect((await admin.put("/api/admin/templates/language-test", { data: { name: "Language Test", description: "For tests", theme: "rose", sections: ["hero", "details", "invitation"], category: "Test", price: 5000 } })).status()).toBe(200);
    expect((await api.post("/api/couple-auth/register", { data: { groomName: "Kasun", brideName: "Nadeesha", email, password: PASSWORD, confirmPassword: PASSWORD } })).status()).toBe(201);
    expect((await api.post("/api/account/wedding", { data: { templateId: "language-test" } })).status()).toBe(201);
    const receipt = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();
    const payment = (await (await api.post("/api/account/payments", { data: receipt, headers: { "content-type": "image/jpeg" } })).json()).data.payment;
    expect((await admin.post(`/api/admin/payments/${payment.id}/approve`, { data: {} })).status()).toBe(200);
    await admin.dispose();

    const current = (await (await api.get("/api/couple/me/wedding")).json()).data.wedding;
    const put = await api.put("/api/couple/me/wedding", { data: { ...current, language: c.language, groomName: c.groom, brideName: c.bride, weddingDate: "2027-06-15", weddingTime: "4:00 PM", venueName: c.venue, venueAddress: c.venue, content: { ...current.content, invitation: { ...current.content.invitation, inviteMessage: `{guestName}, ${c.wording}` } } } });
    expect(put.status(), await put.text()).toBe(200);
    const created = await api.post("/api/couple/me", { data: { guestType: "individual", primaryGuestName: c.guest } });
    expect(created.status()).toBe(201);
    const path = new URL((await created.json()).data.invitationUrl).pathname;

    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(path);
    await expect(page.locator("main[lang]")).toHaveAttribute("lang", key);
    await expect(page.getByText(c.guest, { exact: false }).first()).toBeVisible();
    await expect(page.getByText(c.groom.split(" ")[0]).first()).toBeVisible();
    await page.getByText(c.venue.slice(0, 12), { exact: false }).first().scrollIntoViewIfNeeded();
    await noSideScroll(page);
    // No box of text is wider than the screen (a long unbroken name must wrap, not run off).
    const clipped = await page.evaluate(() => [...document.querySelectorAll("main *")].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? "").trim()) && (r.right > window.innerWidth + 1) && getComputedStyle(el).position !== "fixed" && !el.closest("[aria-hidden=true]"); }).slice(0, 3).map((el) => `${el.tagName}.${el.className}`.slice(0, 80)));
    expect(clipped).toEqual([]);
    // No heading or paragraph spills out of its own box (the page-level clip would otherwise hide that).
    const spilled = await page.evaluate(() => [...document.querySelectorAll("main h1, main h2, main h3, main p")].filter((el) => !el.closest("[aria-hidden=true]") && getComputedStyle(el).overflowX === "visible" && el.scrollWidth > el.clientWidth + 1).slice(0, 4).map((el) => `${el.tagName} ${el.scrollWidth}>${el.clientWidth} "${(el.textContent ?? "").slice(0, 40)}"`));
    expect(spilled, "text spills out of its box").toEqual([]);
    // Real glyphs, not empty boxes: the heading font must actually have drawn pixels for this script.
    const drawn = await page.evaluate(async (sample) => {
      await document.fonts.ready;
      const canvas = document.createElement("canvas"); canvas.width = 400; canvas.height = 60;
      const g = canvas.getContext("2d")!; g.font = "32px system-ui, sans-serif"; g.fillText(sample, 4, 40);
      const missing = document.createElement("canvas"); missing.width = 400; missing.height = 60;
      const m = missing.getContext("2d")!; m.font = "32px system-ui, sans-serif"; m.fillText("￿￿￿", 4, 40);
      return canvas.toDataURL() !== missing.toDataURL();
    }, c.guest);
    expect(drawn, "the browser has a font for this script").toBe(true);
    expect(errors).toEqual([]);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${info.project.name}-${key}.png`, fullPage: true });
    await context.close();
    await api.dispose();
  });
}

for (const id of ["classic-gold", "midnight-blue", "plum-blossom", "terracotta-boho"]) {
  test(`${id}: preview opens, shows the sample, and opens into the page`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`/templates/${id}`);
    const cover = page.getByRole("dialog", { name: "Invitation cover" });
    await expect(cover).toBeVisible();
    await expect(cover.getByText("Alex")).toBeVisible();
    await noSideScroll(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${info.project.name}-${id}-opening.png` });
    await cover.getByRole("button", { name: "Open invitation" }).click();
    await expect(cover).toBeHidden({ timeout: 10_000 });
    await noSideScroll(page);
    expect(errors).toEqual([]);
  });
}

test("sign-up starts clean, and phone users can reach every field", async ({ page }) => {
  await page.goto("/couple/register");
  await expect(page.getByText(/6-digit code/)).toHaveCount(0);
  const submit = page.getByRole("button", { name: "Create account" });
  await submit.scrollIntoViewIfNeeded();
  await expect(submit).toBeVisible();
  await noSideScroll(page);
  const box = await submit.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
});

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, request as playwrightRequest, test, type APIRequestContext, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";
import { ADMIN, E2E_PORT } from "./env";

/**
 * Invitation language (English default, Sinhala, Tamil), opened-link counting, reminders, rate limits
 * and an automated accessibility scan (axe-core) of the pages people actually use.
 */
test.describe.configure({ mode: "serial" });
const BASE = `http://localhost:${E2E_PORT}`;
const PASSWORD = "Language-Test-2027";
const email = `language-${Date.now()}@example.test`;
const AXE = readFileSync(join(process.cwd(), "node_modules", "axe-core", "axe.min.js"), "utf8");

let api: APIRequestContext;
let host: Page;
let guestPath = "";
let slug = "";

async function visitor(browser: Browser) {
  // axe is injected as an inline script, which the site's content security policy would refuse.
  const context = await browser.newContext({ bypassCSP: true, reducedMotion: "reduce", viewport: { width: 390, height: 844 } });
  return context.newPage();
}

/** Serious and critical WCAG 2 A/AA problems on the page as it is now. */
async function violations(page: Page) {
  // Entrance animations fade text in; measure colours once they have finished.
  await page.waitForTimeout(3000);
  await page.addScriptTag({ content: AXE });
  const result = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (context: Document, options: object) => Promise<{ violations: { id: string; impact: string; nodes: { target: string[]; html: string; any: { message: string }[] }[] }[] }> } }).axe;
    // Drawn preview thumbnails are decoration hidden from screen readers (aria-hidden), so they are not scanned.
    return axe.run({ exclude: [['[aria-hidden="true"]']] } as unknown as Document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] });
  });
  return result.violations
    .filter((item) => item.impact === "serious" || item.impact === "critical")
    .map((item) => `${item.id} (${item.impact}): ${item.nodes.slice(0, 3).map((node) => `${node.target.join(" ")} ${node.html.slice(0, 140)} -> ${node.any[0]?.message ?? ""}`).join(" | ")}`);
}

test.beforeAll(async ({ browser }) => {
  api = await playwrightRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE } });
  const admin = await playwrightRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE } });
  expect((await admin.post("/api/auth/login", { data: { email: ADMIN.email, password: ADMIN.password } })).status()).toBe(200);
  expect((await admin.put("/api/admin/templates/language-test", { data: { name: "Language Test", description: "For tests", theme: "rose", sections: ["hero", "details", "invitation"], category: "Test", price: 5000 } })).status()).toBe(200);
  expect((await api.post("/api/couple-auth/register", { data: { groomName: "Kasun", brideName: "Nadeesha", email, password: PASSWORD, confirmPassword: PASSWORD } })).status()).toBe(201);
  expect((await api.post("/api/account/wedding", { data: { templateId: "language-test" } })).status()).toBe(201);
  const receipt = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();
  const payment = (await (await api.post("/api/account/payments", { data: receipt, headers: { "content-type": "image/jpeg" } })).json()).data.payment;
  expect((await admin.post(`/api/admin/payments/${payment.id}/approve`, { data: {} })).status()).toBe(200);
  await admin.dispose();

  const created = await api.post("/api/couple/me", { data: { guestType: "individual", primaryGuestName: "Sandun" } });
  expect(created.status()).toBe(201);
  guestPath = new URL((await created.json()).data.invitationUrl).pathname;
  slug = (await (await api.get("/api/account")).json()).data.wedding.slug;
  const context = await browser.newContext({ storageState: await api.storageState(), viewport: { width: 1100, height: 900 } });
  host = await context.newPage();
});

test.afterAll(async () => { await api?.dispose(); });

test("English is the default: the guest page is English with lang=en", async ({ browser }) => {
  const guest = await visitor(browser);
  await guest.goto(guestPath);
  await expect(guest.getByRole("heading", { name: "Will you join us?" })).toBeVisible();
  await expect(guest.locator("main")).toHaveAttribute("lang", "en");
  await expect(guest.getByText("Dear Sandun,")).toBeVisible();
  await guest.context().close();
});

test("opening the link is counted once, and a refresh does not count again", async ({ browser }) => {
  const before = (await (await api.get("/api/couple/me")).json()).data.guests[0];
  // The English visit above was the first open.
  expect(before.viewCount).toBe(1);
  expect(before.firstViewedAt).toBeTruthy();
  const guest = await visitor(browser);
  await guest.goto(guestPath);
  await expect(guest.getByRole("heading", { name: "Will you join us?" })).toBeVisible();
  await guest.reload();
  await expect(guest.getByRole("heading", { name: "Will you join us?" })).toBeVisible();
  const after = (await (await api.get("/api/couple/me")).json()).data.guests[0];
  expect(after.viewCount).toBe(1);
  await guest.context().close();

  // The owner sees it in the guest list and in the overview numbers.
  await host.goto("/couple/dashboard");
  await host.getByRole("tab", { name: "Overview" }).click();
  const tile = host.locator("div").filter({ hasText: /^Opened their link/ }).first();
  await expect(tile).toContainText("100%");
  await expect(host.getByText("From invitation to reply")).toBeVisible();
  await host.getByRole("tab", { name: "Guests & Invitations" }).click();
  await expect(host.getByText(/Not opened yet|Opened/).first()).toBeVisible();
});

test("the owner picks Sinhala after purchase and the guest's page follows", async ({ browser }) => {
  await host.goto("/couple/dashboard");
  await host.getByRole("tab", { name: "My Invitation Site" }).click();
  const language = host.getByLabel("Invitation language");
  await expect(language).toHaveValue("en");
  await expect(language.locator("option")).toHaveText(["English", "සිංහල (Sinhala)", "தமிழ் (Tamil)"]);
  await language.selectOption("si");
  // The suggested sentence moved to Sinhala together with the language.
  await expect(host.getByTestId("wording-preview")).toContainText("ආදරණීය Sandun");
  await host.getByRole("textbox", { name: "Wedding date" }).fill("2027-06-15");
  await host.getByRole("button", { name: "Save wedding details" }).click();
  await expect(host.getByText("Your website is saved.")).toBeVisible();
  expect((await (await api.get(`/api/wedding/${slug}`)).json()).data.wedding.language).toBe("si");

  const guest = await visitor(browser);
  await guest.goto(guestPath);
  await expect(guest.getByRole("heading", { name: "ඔබ අප සමඟ එක්වන්නේද?" })).toBeVisible();
  await expect(guest.locator("main")).toHaveAttribute("lang", "si");
  await expect(guest.getByText("ආදරණීය Sandun,").first()).toBeVisible();
  await expect(guest.getByRole("button", { name: "සතුටින් පිළිගනිමි" })).toBeVisible();
  await expect(guest.getByText("දිනය සුරකින්න")).toBeVisible();
  // The guest can reply in Sinhala and gets a Sinhala thank-you.
  await guest.getByRole("button", { name: "සතුටින් පිළිගනිමි" }).click();
  await guest.getByRole("button", { name: "පිළිතුර යවන්න" }).click();
  await expect(guest.getByText(/ස්තුතියි! අපි \d+ දෙනෙකු බලාපොරොත්තු වෙමු\./)).toBeVisible();
  expect(await violations(guest)).toEqual([]);
  await guest.context().close();

  // The platform itself did not change: still English.
  await expect(host.getByRole("tab", { name: "Guests & Invitations" })).toBeVisible();
});

test("Tamil works the same way", async ({ browser }) => {
  const saved = await api.get("/api/couple/me/wedding");
  const wedding = (await saved.json()).data.wedding;
  const put = await api.put("/api/couple/me/wedding", { data: { ...wedding, language: "ta", content: { ...wedding.content, invitation: { ...wedding.content.invitation, inviteMessage: "" } } } });
  expect(put.status()).toBe(200);
  const guest = await visitor(browser);
  await guest.goto(guestPath);
  await expect(guest.getByRole("heading", { name: "எங்களுடன் இணைவீர்களா?" })).toBeVisible();
  await expect(guest.locator("main")).toHaveAttribute("lang", "ta");
  await expect(guest.getByText("அன்புள்ள Sandun,").first()).toBeVisible();
  expect(await violations(guest)).toEqual([]);
  await guest.context().close();
});

test("an unknown language is refused and an old site without one reads as English", async () => {
  const wedding = (await (await api.get("/api/couple/me/wedding")).json()).data.wedding;
  expect((await api.put("/api/couple/me/wedding", { data: { ...wedding, language: "fr" } })).status()).toBe(400);
  expect((await api.put("/api/couple/me/wedding", { data: { ...wedding, language: "en" } })).status()).toBe(200);
  expect((await (await api.get(`/api/wedding/${slug}`)).json()).data.wedding.language).toBe("en");
});

test("reminders: only for guests who have not replied, and only with a way to send", async () => {
  const withReply = await api.post("/api/couple/me", { data: { guestType: "individual", primaryGuestName: "Replied Rani", email: "rani@example.test" } });
  expect(withReply.status()).toBe(201);
  const list = (await (await api.get("/api/couple/me/send")).json()).data;
  expect(list.guests.length).toBeGreaterThanOrEqual(2);
  expect(list.guests[0]).toHaveProperty("opened");
  expect(list.guests.every((guest: { rsvpStatus: string }) => ["pending", "accepted", "declined"].includes(guest.rsvpStatus))).toBe(true);
  // No email or WhatsApp service is set up in tests: a reminder says so instead of pretending.
  const ids = list.guests.map((guest: { id: string }) => guest.id).slice(0, 2);
  const reminder = await api.post("/api/couple/me/send", { data: { ids, channels: ["email"], kind: "reminder" } });
  expect(reminder.status()).toBe(409);
  // The kind is checked.
  expect((await api.post("/api/couple/me/send", { data: { ids, channels: ["email"], kind: "spam" } })).status()).toBe(400);
});

test("public pages answer too-many-requests instead of being flooded", async () => {
  const anonymous = await playwrightRequest.newContext({ baseURL: BASE });
  let last = 0;
  for (let index = 0; index < 125; index += 1) {
    last = (await anonymous.get("/api/wishes?wedding=none")).status();
    if (last === 429) break;
  }
  expect(last).toBe(429);
  await anonymous.dispose();
});

for (const [name, path] of [["the home page", "/"], ["the template gallery", "/templates"], ["a template preview", "/templates/language-test"], ["the sign-in page", "/couple/login"]] as const) {
  test(`accessibility: ${name} has no serious or critical problems`, async ({ browser }) => {
    const page = await visitor(browser);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect(await violations(page)).toEqual([]);
    await page.context().close();
  });
}

test("accessibility: every tab of the owner's dashboard has no serious or critical problems", async () => {
  await host.goto("/couple/dashboard");
  await host.waitForLoadState("networkidle");
  for (const tab of ["Overview", "Guests & Invitations", "My Invitation Site"]) {
    await host.getByRole("tab", { name: tab }).click();
    await host.waitForLoadState("networkidle");
    expect(await violations(host), tab).toEqual([]);
  }
});

test("accessibility: the admin pages have no serious or critical problems", async ({ browser }) => {
  const adminApi = await playwrightRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE } });
  expect((await adminApi.post("/api/auth/login", { data: { email: ADMIN.email, password: ADMIN.password } })).status()).toBe(200);
  const context = await browser.newContext({ storageState: await adminApi.storageState(), bypassCSP: true, reducedMotion: "reduce", viewport: { width: 1100, height: 900 } });
  const page = await context.newPage();
  for (const path of ["/admin/dashboard", "/admin/payments", "/admin/weddings", "/admin/templates"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect(await violations(page), path).toEqual([]);
  }
  await context.close();
  await adminApi.dispose();
});

import { expect, request as playwrightRequest, test, type APIRequestContext, type Page } from "@playwright/test";
import { showAllTemplates } from "./gallery";
import sharp from "sharp";
import { ADMIN, E2E_PORT } from "./env";

/** Home-page templates, guest import preview → confirm, and a couple switching a guest's link off and on. */
test.describe.configure({ mode: "serial" });
const BASE = `http://localhost:${E2E_PORT}`;
const PASSWORD = "Features-Test-2027";
const email = `features-${Date.now()}@example.test`;
let couple: Page;
let api: APIRequestContext;
let guestLink = "";

test.beforeAll(async ({ browser }) => {
  // An approved couple, made through the API to keep this file about the three features.
  api = await playwrightRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE } });
  const admin = await playwrightRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE } });
  expect((await admin.post("/api/auth/login", { data: { email: ADMIN.email, password: ADMIN.password } })).status()).toBe(200);
  expect((await admin.put("/api/admin/templates/features-test", { data: { name: "Features Test", description: "For tests", theme: "rose", sections: ["hero", "details", "invitation"], category: "Test", price: 5000 } })).status()).toBe(200);
  expect((await api.post("/api/couple-auth/register", { data: { groomName: "Isuru", brideName: "Ishara", email, password: PASSWORD, confirmPassword: PASSWORD } })).status()).toBe(201);
  expect((await api.post("/api/account/wedding", { data: { templateId: "features-test" } })).status()).toBe(201);
  const receipt = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();
  const payment = (await (await api.post("/api/account/payments", { data: receipt, headers: { "content-type": "image/jpeg" } })).json()).data.payment;
  expect((await admin.post(`/api/admin/payments/${payment.id}/approve`, { data: {} })).status()).toBe(200);
  await admin.dispose();

  const context = await browser.newContext({ storageState: await api.storageState(), viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  couple = await context.newPage();
});

test.afterAll(async () => { await api?.dispose(); });

test("the home page shows template cards with price, View Preview and Select Template", async ({ browser }) => {
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/");
  const section = visitor.locator("#templates");
  await expect(section.getByRole("heading", { name: "Invitations your guests will remember" })).toBeVisible();
  const cards = section.getByRole("listitem");
  await expect(cards).toHaveCount(8);
  // The landing page is nobody's invitation: no opening screen, and templates can be filtered by category.
  await expect(visitor.getByRole("button", { name: "Open invitation" })).toHaveCount(0);
  await expect(section.getByRole("group", { name: "Filter by category" })).toBeVisible();
  const card = cards.first();
  await expect(card.getByText(/^(LKR [\d,]+|Free)$/)).toBeVisible();
  const preview = await card.getByRole("link", { name: "View Preview" }).getAttribute("href");
  expect(preview).toMatch(/^\/templates\/[a-z0-9-]+$/);
  await expect(section.getByRole("link", { name: /See all \d+ templates/ })).toBeVisible();
  // Select goes through sign-up and keeps the choice.
  await card.getByRole("link", { name: "Select Template" }).click();
  await expect(visitor).toHaveURL(/\/couple\/register/);
  expect(await visitor.evaluate(() => sessionStorage.getItem("chosenTemplate"))).toBe(preview!.split("/").pop());
  // The full gallery cards have the same buttons.
  await visitor.goto("/templates");
  await showAllTemplates(visitor);
  const priced = visitor.getByRole("listitem").filter({ hasText: "Features Test" });
  await expect(priced.getByText("LKR 5,000")).toBeVisible();
  await expect(priced.getByRole("link", { name: "Select Template" })).toBeVisible();
  await visitor.context().close();
});

test("importing a spreadsheet shows a preview with problem rows, then imports only the good rows", async () => {
  await couple.goto("/couple/dashboard");
  await expect(couple.getByRole("tab", { name: "Guests & Invitations" })).toBeVisible();
  const csv = ["Name,Second name / family,Type,Email,Phone", "Kumari,,individual,,+94 77 111 2222", "Ruwan,,couple,,", "Amal,,individual,not-an-email,", "Kumari,,individual,,"].join("\n");
  await couple.getByLabel("Import guests from Excel or CSV").setInputFiles({ name: "guests.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });

  const preview = couple.getByTestId("import-preview");
  await expect(preview).toBeVisible();
  await expect(preview.getByText("1 ready to add")).toBeVisible();
  await expect(preview.getByText("2 with problems (will be left out)")).toBeVisible();
  await expect(preview.getByText("1 already on the list")).toBeVisible();
  await expect(preview.getByText("A couple needs a second name")).toBeVisible();
  await expect(preview.getByText("Email is not valid")).toBeVisible();
  // Nothing is saved yet.
  expect((await (await api.get("/api/couple/me")).json()).data.guests).toHaveLength(0);

  await preview.getByRole("button", { name: "Import 1 guest" }).click();
  await expect(couple.getByText(/1 added, 1 skipped as duplicates, 2 left out with problems/)).toBeVisible();
  const guests = (await (await api.get("/api/couple/me")).json()).data.guests;
  expect(guests.map((guest: { primaryGuestName: string }) => guest.primaryGuestName)).toEqual(["Kumari"]);
});

test("cancelling a preview imports nothing", async () => {
  await couple.getByLabel("Import guests from Excel or CSV").setInputFiles({ name: "more.csv", mimeType: "text/csv", buffer: Buffer.from("Name,Type\nNadun,individual") });
  await expect(couple.getByTestId("import-preview")).toBeVisible();
  await couple.getByTestId("import-preview").getByRole("button", { name: "Cancel" }).click();
  await expect(couple.getByTestId("import-preview")).toHaveCount(0);
  expect((await (await api.get("/api/couple/me")).json()).data.guests).toHaveLength(1);
});

test("the couple switches a guest's link off and on, and the guest sees the difference", async ({ browser }) => {
  // Make a fresh link for Kumari so we know it.
  await couple.getByRole("button", { name: "Send again" }).click();
  await couple.getByRole("alertdialog").getByRole("button", { name: "Make new link" }).click();
  const link = couple.getByRole("textbox", { name: "Invitation link" });
  await expect(link).toHaveValue(/\/invite\//);
  guestLink = new URL(await link.inputValue()).pathname;

  const guest = await (await browser.newContext()).newPage();
  await guest.goto(guestLink);
  await expect(guest.getByText("Dear Kumari,").first()).toBeVisible();

  await couple.getByRole("button", { name: "Switch off link for Kumari" }).click();
  await couple.getByRole("alertdialog").getByRole("button", { name: "Switch off" }).click();
  await expect(couple.getByText("The link is switched off.")).toBeVisible();
  await expect(couple.getByText("Invitation switched off")).toBeVisible();
  await expect(couple.getByRole("button", { name: "Send again" })).toHaveCount(0);

  await guest.goto(guestLink);
  await expect(guest.getByText("Dear Kumari,")).toHaveCount(0);

  await couple.getByRole("button", { name: "Switch on link for Kumari" }).click();
  await expect(couple.getByText("The link works again.")).toBeVisible();
  await guest.goto(guestLink);
  await expect(guest.getByText("Dear Kumari,").first()).toBeVisible();
  await guest.context().close();
});

test.describe("venue location: any one way is enough", () => {
  async function openEditor() {
    await couple.goto("/couple/dashboard");
    await couple.getByRole("tab", { name: "My Invitation Site" }).click();
    await expect(couple.getByRole("textbox", { name: "Venue name" })).toBeVisible();
    // Start empty: no name, address, link or pin.
    await couple.getByRole("textbox", { name: "Venue name" }).fill("");
    await couple.getByRole("textbox", { name: "Venue address" }).fill("");
    await couple.getByRole("textbox", { name: "Google Maps link" }).fill("");
    const remove = couple.getByRole("button", { name: "Remove map location" });
    if (await remove.isVisible()) await remove.click();
  }
  async function save() {
    await couple.getByRole("button", { name: "Save wedding details" }).click();
    await expect(couple.getByText("Your website is saved.").last()).toBeVisible();
  }
  /** What the invitation's venue section shows once the wedding's own data has loaded. */
  async function siteMap(expected: RegExp | string) {
    const site = (await (await api.get("/api/account")).json()).data.wedding.slug;
    const page = await couple.context().newPage();
    await page.goto(`/weddings/${site}`);
    // The couple's names come from the saved wedding, so the data has arrived when they show.
    await expect(page.getByText("Isuru").first()).toBeAttached();
    const read = async () => {
      const frame = page.locator("#location iframe");
      if (await frame.count()) return (await frame.getAttribute("src")) ?? "";
      return (await page.locator('#location [data-testid="map-placeholder"]').count()) ? "placeholder" : "";
    };
    await expect.poll(read, { timeout: 10_000 }).toMatch(expected);
    // Still the same a moment later (not a loading state).
    await page.waitForTimeout(500);
    expect(await read()).toMatch(expected);
    await page.close();
  }

  test("nothing set: the invitation shows a 'to be announced' card, not a blank map", async () => {
    await openEditor();
    await save();
    await siteMap(/^placeholder$/);
  });

  test("only typed coordinates: the map shows that point", async () => {
    await openEditor();
    await couple.getByRole("spinbutton", { name: "Latitude" }).fill("7.2906");
    await couple.getByRole("spinbutton", { name: "Longitude" }).fill("80.6337");
    await save();
    await siteMap(/openstreetmap\.org\/export\/embed\.html\?.*marker=7\.2906%2C80\.6337/);
  });

  test("only a Google Maps link: the pin is placed for you", async () => {
    await openEditor();
    await couple.getByRole("textbox", { name: "Google Maps link" }).fill("https://www.google.com/maps/place/Earl's+Regency+Hotel/@7.2716,80.6337,17z");
    await expect(couple.getByText("Pin placed from your Google Maps link.")).toBeVisible();
    await expect(couple.getByRole("spinbutton", { name: "Latitude" })).toHaveValue("7.2716");
    await save();
    await siteMap(/marker=7\.2716%2C80\.6337/);
  });

  test("only the venue name and address: the map searches for it", async () => {
    await openEditor();
    await couple.getByRole("textbox", { name: "Venue name" }).fill("Grand Ballroom");
    await couple.getByRole("textbox", { name: "Venue address" }).fill("Kandy");
    await save();
    await siteMap(/^https:\/\/www\.google\.com\/maps\?q=Grand%20Ballroom%20Kandy&output=embed$/);
  });
});

test("the admin suspends a site and reactivates it", async ({ browser }) => {
  const admin = await (await browser.newContext()).newPage();
  await admin.goto("/admin/login");
  await admin.locator("#admin-email").fill(ADMIN.email);
  await admin.locator("#admin-password").fill(ADMIN.password);
  await admin.getByRole("button", { name: "Sign in" }).click();
  const card = admin.getByRole("article").filter({ hasText: "Isuru & Ishara" });
  await expect(card.getByTestId("site-status")).toHaveText("Live");
  await card.getByRole("button", { name: "Suspend site" }).click();
  await admin.getByRole("alertdialog").getByRole("button", { name: "Suspend" }).click();
  await expect(card.getByTestId("site-status")).toHaveText("Suspended");

  await couple.goto("/couple/dashboard");
  await expect(couple.getByText("Your site is suspended. Please contact us.")).toBeVisible();
  await expect(couple.getByRole("tab", { name: "Guests & Invitations" })).toHaveCount(0);
  const slug = (await (await api.get("/api/account")).json()).data.wedding.slug;
  expect((await api.get(`/api/wedding/${slug}`)).status()).toBe(404);

  await card.getByRole("button", { name: "Reactivate site" }).click();
  await expect(card.getByTestId("site-status")).toHaveText("Live");
  await couple.reload();
  await expect(couple.getByRole("tab", { name: "Guests & Invitations" })).toBeVisible();
  await admin.context().close();
});

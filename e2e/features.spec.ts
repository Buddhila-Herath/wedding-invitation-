import { expect, request as playwrightRequest, test, type APIRequestContext, type Page } from "@playwright/test";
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

test("the home page shows template cards with price, View Preview and Select This Template", async ({ browser }) => {
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/");
  const section = visitor.locator("#templates");
  await expect(section.getByRole("heading", { name: "Make your own wedding website" })).toBeVisible();
  const cards = section.getByRole("listitem");
  await expect(cards).toHaveCount(8);
  const card = cards.first();
  await expect(card.getByText(/^(LKR [\d,]+|Free)$/)).toBeVisible();
  const preview = await card.getByRole("link", { name: "View Preview" }).getAttribute("href");
  expect(preview).toMatch(/^\/templates\/[a-z0-9-]+$/);
  await expect(section.getByRole("link", { name: /See all \d+ templates/ })).toBeVisible();
  // Select goes through sign-in and keeps the choice.
  await card.getByRole("link", { name: "Select This Template" }).click();
  await expect(visitor).toHaveURL(/\/couple\/login/);
  expect(await visitor.evaluate(() => sessionStorage.getItem("chosenTemplate"))).toBe(preview!.split("/").pop());
  // The full gallery cards have the same buttons.
  await visitor.goto("/templates");
  const priced = visitor.getByRole("listitem").filter({ hasText: "Features Test" });
  await expect(priced.getByText("LKR 5,000")).toBeVisible();
  await expect(priced.getByRole("link", { name: "Select This Template" })).toBeVisible();
  await visitor.context().close();
});

test("importing a spreadsheet shows a preview with problem rows, then imports only the good rows", async () => {
  await couple.goto("/couple/dashboard");
  await expect(couple.getByRole("tab", { name: "Guests and invitations" })).toBeVisible();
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

  await couple.getByRole("button", { name: "Switch off Kumari's link" }).click();
  await couple.getByRole("alertdialog").getByRole("button", { name: "Switch off" }).click();
  await expect(couple.getByText("The link is switched off.")).toBeVisible();
  await expect(couple.getByText("Invitation switched off")).toBeVisible();
  await expect(couple.getByRole("button", { name: "Send again" })).toHaveCount(0);

  await guest.goto(guestLink);
  await expect(guest.getByText("Dear Kumari,")).toHaveCount(0);

  await couple.getByRole("button", { name: "Switch on Kumari's link" }).click();
  await expect(couple.getByText("The link works again.")).toBeVisible();
  await guest.goto(guestLink);
  await expect(guest.getByText("Dear Kumari,").first()).toBeVisible();
  await guest.context().close();
});

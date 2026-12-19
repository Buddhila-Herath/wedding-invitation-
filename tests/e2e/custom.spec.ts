import { expect, test, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";
import { ADMIN } from "./env";

/** "Other / Custom Event": build it yourself, ask for a template, ask for a website; and keep each account's things private. */
test.describe.configure({ mode: "serial" });

const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const password = "CustomEvent-2027";
const templateName = `Art Night ${Date.now()}`;
let admin: Page;
let builder: Page;
let asker: Page;
let other: Page;
let requestId = "";
let fileUrl = "";

async function openPage(browser: Browser, options = {}) {
  return (await browser.newContext(options)).newPage();
}

/** The page's own session and origin, as the dashboard would call the API. */
async function api(page: Page, url: string, method = "GET", body?: object) {
  return page.request.fetch(url, { method, headers: { origin: new URL(page.url()).origin, ...(body ? { "content-type": "application/json" } : {}) }, data: body });
}

async function register(page: Page, name: string) {
  await page.goto("/couple/register");
  await page.getByText("Event Organizer", { exact: true }).click();
  await page.locator("input[name=organizerName]").fill(name);
  await page.locator("input[name=email]").fill(`${name.toLowerCase().replace(/\W+/g, "-")}-${Date.now()}@example.test`);
  await page.locator("input[name=password]").fill(password);
  await page.locator("input[name=confirmPassword]").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Choose your template" })).toBeVisible();
}

async function fillEvent(page: Page, name: string, kind: string) {
  await page.getByRole("textbox", { name: "Event name" }).fill(name);
  await page.getByRole("textbox", { name: "Kind of event" }).fill(kind);
  await page.getByRole("textbox", { name: "What is it about?" }).fill("An evening for our community.");
}

test.beforeAll(async ({ browser }) => {
  admin = await openPage(browser);
  builder = await openPage(browser, PHONE);
  asker = await openPage(browser, PHONE);
  other = await openPage(browser);
  await admin.goto("/admin/login");
  await admin.locator("#admin-email").fill(ADMIN.email);
  await admin.locator("#admin-password").fill(ADMIN.password);
  await admin.getByRole("button", { name: "Sign in" }).click();
  await expect(admin.getByRole("link", { name: "Requests" })).toBeVisible();
});

test("the home page offers three separate custom-event choices", async () => {
  await builder.goto("/");
  await builder.getByRole("button", { name: "Other / Custom Event" }).click();
  for (const name of ["Build My Own Website", "Request a Custom Template", "Request a Complete Website"]) {
    await expect(builder.getByRole("link", { name: new RegExp(name) })).toBeVisible();
  }
});

test("Build My Own Website: a custom event gets its own locked site at the starter price", async () => {
  await register(builder, "Galle Arts Circle");
  await builder.goto("/couple/custom?path=build");
  await fillEvent(builder, "Galle Art Walk", "Art exhibition");
  await builder.getByRole("button", { name: "Create my website" }).click();
  await expect(builder.getByRole("heading", { name: "Pay for your template" })).toBeVisible();
  await expect(builder.getByText("Art exhibition")).toBeVisible();
  await expect(builder.getByText("LKR 8,000").first()).toBeVisible();
  // Custom details belong to custom-event templates only.
  const refused = await api(builder, "/api/account/wedding", "POST", { templateId: "candle-wish", custom: { eventName: "Xx", eventType: "Yy", description: "Zz" } });
  expect(refused.status()).toBe(400);
});

test("a request with a reference image reaches the admin", async () => {
  await register(asker, "Lanka Food Fair");
  await asker.goto("/couple/custom?path=template");
  await fillEvent(asker, "Street Food Fair 2027", "Food festival");
  await asker.getByRole("textbox", { name: "Colours you like" }).fill("Orange and green");
  const image = await sharp({ create: { width: 60, height: 60, channels: 3, background: "#cc6600" } }).png().toBuffer();
  await asker.locator("input[name=files]").setInputFiles({ name: "idea.png", mimeType: "image/png", buffer: image });
  await asker.getByRole("button", { name: "Send request" }).click();
  await expect(asker.getByText("Street Food Fair 2027").first()).toBeVisible();
  await expect(asker.getByTestId("request-status")).toHaveText("Pending");
  fileUrl = (await asker.getByRole("link", { name: "File 1" }).getAttribute("href"))!;
  requestId = fileUrl.split("/")[4];

  await admin.goto("/admin/requests");
  await expect(admin.getByRole("heading", { name: "Street Food Fair 2027" })).toBeVisible();
  await expect(admin.getByText("Orange and green")).toBeVisible();
  expect((await api(admin, `/api/admin/requests/${requestId}/files/${fileUrl.split("/").pop()}`)).status()).toBe(200);
});

test("another account cannot see or touch the request or its file, and nobody can set their own price", async () => {
  await register(other, "Somebody Else");
  expect((await api(other, fileUrl)).status()).toBe(404);
  expect((await api(other, `/api/account/requests/${requestId}`, "POST", { text: "let me in" })).status()).toBe(404);
  expect(await (await api(other, "/api/account/requests")).text()).not.toContain("Street Food Fair");
  expect((await api(other, `/api/admin/requests/${requestId}`, "PATCH", { status: "approved", quotedPrice: 1 })).status()).toBe(401);
  expect((await api(asker, `/api/admin/requests/${requestId}`, "PATCH", { quotedPrice: 1 })).status()).toBe(401);
  expect((await api(asker, `/api/account/requests/${requestId}`, "POST", { text: "cheaper please", status: "approved" })).status()).toBe(400);
});

test("the admin quotes, makes a private template from a copy and assigns it; the quote is what is charged", async () => {
  const card = admin.getByRole("listitem").filter({ hasText: "Street Food Fair 2027" });
  // Approving needs a price.
  await card.getByRole("combobox", { name: "Status" }).selectOption("approved");
  await card.getByRole("button", { name: "Save" }).click();
  await expect(admin.getByText("Set a price to approve this request.")).toBeVisible();
  await card.getByRole("spinbutton").fill("12500");
  await card.getByRole("textbox", { name: "Message to the user" }).fill("We can do this.");
  await card.getByRole("button", { name: "Save" }).click();
  await expect(asker.getByTestId("request-status")).toHaveText("Approved");
  await expect(asker.getByText("We can do this.")).toBeVisible();

  // A built-in template must not become private.
  expect((await api(admin, `/api/admin/requests/${requestId}/assign`, "POST", { templateId: "candle-wish" })).status()).toBe(409);
  await admin.goto("/admin/templates");
  await admin.getByRole("button", { name: /^Candle Wish/ }).click();
  await admin.getByRole("button", { name: "Copy selected template" }).click();
  await admin.getByRole("textbox", { name: "Template name" }).fill(templateName);
  await admin.getByRole("button", { name: "Save template" }).click();
  await expect(admin.getByText("Template saved.")).toBeVisible();

  await admin.goto("/admin/requests");
  await card.getByRole("combobox", { name: "Design for this request" }).selectOption({ label: templateName });
  await card.getByRole("button", { name: "Assign to user" }).click();
  await expect(admin.getByText("Assigned. The user can now pay.")).toBeVisible();

  await asker.reload();
  await expect(asker.getByRole("heading", { name: "Pay for your template" })).toBeVisible();
  await expect(asker.getByText("LKR 12,500").first()).toBeVisible();

  // Private: not in the gallery, and not open to anyone else.
  const templateId = templateName.toLowerCase().replace(/\s+/g, "-");
  expect(await (await api(other, "/api/templates")).text()).not.toContain(templateName);
  expect((await api(other, `/api/templates/${templateId}`)).status()).toBe(404);
  expect((await api(other, "/api/account/wedding", "POST", { templateId })).status()).toBe(404);
  expect((await api(asker, `/api/templates/${templateId}`)).status()).toBe(200);
});

test("paying and approving unlocks the requested site", async () => {
  const receipt = await sharp({ create: { width: 300, height: 400, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();
  await asker.locator("#receipt").setInputFiles({ name: "slip.jpg", mimeType: "image/jpeg", buffer: receipt });
  await expect(asker.getByText(/Pending verification/)).toBeVisible();
  await admin.goto("/admin/payments");
  const payment = admin.getByRole("listitem").filter({ hasText: "Lanka Food Fair" });
  await expect(payment).toContainText("12,500");
  await payment.getByRole("button", { name: "View payment" }).click();
  await admin.getByRole("button", { name: "Approve Payment" }).click();
  await admin.getByRole("alertdialog").getByRole("button", { name: "Approve" }).click();
  await expect(asker.getByRole("tab", { name: "Guests & Invitations" })).toBeVisible();
});

test("Request a Complete Website: assigned on the starter design", async () => {
  await other.goto("/couple/custom?path=website");
  await fillEvent(other, "Charity Night Walk", "Fundraiser");
  await other.getByRole("button", { name: "Send request" }).click();
  await admin.goto("/admin/requests");
  const card = admin.getByRole("listitem").filter({ hasText: "Charity Night Walk" });
  await card.getByRole("combobox", { name: "Status" }).selectOption("approved");
  await card.getByRole("spinbutton").fill("40000");
  await card.getByRole("button", { name: "Save" }).click();
  await card.getByRole("button", { name: "Assign to user" }).click();
  await expect(card.getByRole("link", { name: /website workspace/ })).toBeVisible();
  await other.reload();
  await expect(other.getByText("LKR 40,000").first()).toBeVisible();
});

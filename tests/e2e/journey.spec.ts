import { expect, test, type Browser, type Page } from "@playwright/test";
import { showAllTemplates } from "./gallery";
import sharp from "sharp";
import { ADMIN } from "./env";

/**
 * The full marketplace journey, as real people would click through it:
 * admin prices a template → couple picks it, signs up and pays → admin rejects, couple resubmits,
 * admin approves → couple edits the site and adds a guest → guest opens the invitation and replies
 * → couple sees the reply. Plus the safety checks around it.
 */
test.describe.configure({ mode: "serial" });

const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const couple = { groom: "Kasun", bride: "Nadeesha", email: `kasun-${Date.now()}@example.test`, password: "OurWedding-2027" };
let receipt: Buffer;
let admin: Page;
let couplePage: Page;
let guestLink = "";
let siteSlug = "";
const consoleErrors: string[] = [];

async function openPage(browser: Browser, options = {}) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(`${page.url()}: ${message.text()} (${message.location().url})`); });
  return page;
}

test.beforeAll(async ({ browser }) => {
  receipt = await sharp({ create: { width: 600, height: 800, channels: 3, background: "#f4f4f4" } })
    .composite([{ input: Buffer.from('<svg width="600" height="800"><text x="40" y="100" font-size="40">BANK SLIP LKR 15,000</text></svg>') }])
    .jpeg().toBuffer();
  admin = await openPage(browser);
  couplePage = await openPage(browser, PHONE);
});

test("admin signs in, prices a template and sets bank details", async () => {
  await admin.goto("/admin/login");
  await admin.locator("#admin-email").fill(ADMIN.email);
  await admin.locator("#admin-password").fill(ADMIN.password);
  await admin.getByRole("button", { name: "Sign in" }).click();
  await expect(admin.getByRole("link", { name: "Payments" })).toBeVisible();

  await admin.getByRole("link", { name: "Payments" }).click();
  await admin.getByRole("tab", { name: "Bank details" }).click();
  await admin.getByRole("textbox", { name: "Account name" }).fill("Wedding Studio Pvt Ltd");
  await admin.getByRole("textbox", { name: "Bank name" }).fill("Bank of Ceylon");
  await admin.getByRole("textbox", { name: "Account number" }).fill("0071 2345 6789");
  await admin.getByRole("textbox", { name: "Payment reference instructions" }).fill("Use your names as the reference.");
  await admin.getByRole("button", { name: "Save bank details" }).click();
  await expect(admin.getByText("Bank details saved.")).toBeVisible();

  await admin.goto("/admin/templates");
  await admin.getByRole("button", { name: /^Royal Maroon/ }).click();
  await expect(admin.getByRole("textbox", { name: "Template name" })).toHaveValue("Royal Maroon");
  await admin.getByRole("spinbutton", { name: "Price (0 = free)" }).fill("15000");
  await admin.getByRole("button", { name: "Save template" }).click();
  await expect(admin.getByText("Template saved.")).toBeVisible();
});

test("a visitor sees the price, selects the template and signs up", async () => {
  await couplePage.goto("/templates");
  await showAllTemplates(couplePage);
  await expect(couplePage.getByText("LKR 15,000").first()).toBeVisible();
  await couplePage.getByRole("button", { name: /Royal Maroon/ }).click();
  await couplePage.getByRole("dialog").getByRole("link", { name: "Select Template" }).click();
  await expect(couplePage).toHaveURL(/\/couple\/register/);

  await couplePage.locator("input[name=groomName]").fill(couple.groom);
  await couplePage.locator("input[name=brideName]").fill(couple.bride);
  await couplePage.locator("input[name=email]").fill(couple.email);
  await couplePage.locator("input[name=password]").fill("short");
  await couplePage.locator("input[name=confirmPassword]").fill("short");
  // The browser's own minlength check stops a weak password before it is sent.
  await couplePage.getByRole("button", { name: "Create account" }).click();
  await expect(couplePage).toHaveURL(/\/couple\/register/);

  await couplePage.locator("input[name=password]").fill(couple.password);
  await couplePage.locator("input[name=confirmPassword]").fill(couple.password);
  await couplePage.getByRole("button", { name: "Create account" }).click();
  await expect(couplePage.getByRole("heading", { name: "Pay for your template" })).toBeVisible();
  await expect(couplePage.getByText("LKR 15,000").first()).toBeVisible();
  await expect(couplePage.getByText("0071 2345 6789")).toBeVisible();
  await expect(couplePage.getByRole("link", { name: "My Invitation Site" })).toHaveCount(0);
});

test("the unpaid site is not public", async ({ request }) => {
  const account = await (await couplePage.request.get("/api/account")).json();
  siteSlug = account.data.wedding.slug;
  expect((await request.get(`/api/wedding/${siteSlug}`)).status()).toBe(404);
  expect((await request.get(`/weddings/${siteSlug}`)).status()).toBe(200); // the page shell loads, the data does not
});

test("the couple uploads a receipt and waits for verification", async () => {
  await couplePage.locator("#receipt").setInputFiles({ name: "slip.jpg", mimeType: "image/jpeg", buffer: receipt });
  await expect(couplePage.getByText(/Pending verification/)).toBeVisible();
});

test("the admin rejects with a reason, the couple sees it and resubmits", async () => {
  await admin.goto("/admin/payments");
  await expect(admin.getByRole("tab", { name: /waiting/ })).toBeVisible();
  await admin.getByRole("listitem").filter({ hasText: `${couple.groom} & ${couple.bride}` }).getByRole("button", { name: "View payment" }).click();
  await expect(admin.getByRole("img", { name: "Payment receipt" })).toBeVisible();
  await admin.getByRole("button", { name: "Reject Payment" }).click();
  await expect(admin.getByText(/Write why the payment is rejected/)).toBeVisible();
  await admin.getByRole("textbox", { name: "Note (required to reject)" }).fill("The slip is unclear.");
  await admin.getByRole("button", { name: "Reject Payment" }).click();
  await expect(admin.getByText(/Payment rejected/)).toBeVisible();

  await couplePage.reload();
  await expect(couplePage.getByText(/not accepted: The slip is unclear/)).toBeVisible();
  await couplePage.locator("#receipt").setInputFiles({ name: "slip2.jpg", mimeType: "image/jpeg", buffer: receipt });
  await expect(couplePage.getByText(/Pending verification/)).toBeVisible();
});

test("the admin approves and the site unlocks", async ({ request }) => {
  await admin.goto("/admin/payments");
  await admin.getByRole("listitem").filter({ hasText: `${couple.groom} & ${couple.bride}` }).getByRole("button", { name: "View payment" }).click();
  await admin.getByRole("button", { name: "Approve Payment" }).click();
  await admin.getByRole("alertdialog").getByRole("button", { name: "Approve" }).click();
  await expect(admin.getByText(/Payment approved/)).toBeVisible();

  await couplePage.reload();
  await expect(couplePage.getByText(/Royal Maroon template is unlocked/)).toBeVisible();
  await expect(couplePage.getByRole("link", { name: "My Invitation Site" })).toBeVisible();
  expect((await request.get(`/api/wedding/${siteSlug}`)).status()).toBe(200);
});

test("the couple edits the website and uploads a photo", async ({ request }) => {
  await couplePage.getByRole("tab", { name: "My Invitation Site" }).click();
  await expect(couplePage.getByRole("combobox", { name: /Invitation template/ })).toBeDisabled();
  await couplePage.getByRole("textbox", { name: "Wedding date" }).fill("2027-03-14");
  await couplePage.getByRole("textbox", { name: "Venue name" }).fill("Earl's Regency");
  await couplePage.getByText("Navigation and hero").click();
  await couplePage.locator("input[aria-label='Upload Hero image']").setInputFiles({ name: "hero.jpg", mimeType: "image/jpeg", buffer: receipt });
  await expect(couplePage.locator("#hero-imageUrl")).toHaveValue(/^\/api\/images\/[a-f0-9]{24}$/);
  await couplePage.getByRole("button", { name: "Save wedding details" }).click();
  await expect(couplePage.getByText("Your website is saved.")).toBeVisible();

  const site = (await (await request.get(`/api/wedding/${siteSlug}`)).json()).data.wedding;
  expect(site.venueName).toBe("Earl's Regency");
  expect(site.weddingDate).toBe("2027-03-14");
  expect(site.templateId).toBe("royal-maroon");
});

test("every section is ticked at first; an unticked one leaves the website and its menu", async ({ browser }) => {
  const boxes = couplePage.getByRole("group", { name: "Sections to show" }).getByRole("checkbox");
  for (const box of await boxes.all()) await expect(box).toBeChecked();

  const countdown = couplePage.getByRole("checkbox", { name: "Countdown", exact: true });
  await countdown.uncheck();
  await couplePage.getByRole("button", { name: "Save wedding details" }).click();
  const visitor = await openPage(browser, PHONE);
  await visitor.goto(`/weddings/${siteSlug}`);
  await expect(visitor.locator("#story")).toBeAttached();
  await expect(visitor.locator("#countdown")).toHaveCount(0);
  await expect(visitor.locator('a[href="#countdown"]')).toHaveCount(0);

  await countdown.check();
  await couplePage.getByRole("button", { name: "Save wedding details" }).click();
  await expect.poll(async () => { await visitor.reload(); return visitor.locator("#countdown").count(); }).toBe(1);
  await visitor.context().close();
});

test("the couple adds a guest and gets a private link", async () => {
  await couplePage.getByRole("tab", { name: "Guests & Invitations" }).click();
  await couplePage.getByRole("textbox", { name: "Guest name" }).fill("Sandun");
  await couplePage.getByRole("textbox", { name: /WhatsApp number/ }).fill("+94 71 234 5678");
  await couplePage.getByRole("button", { name: "Add and create invitation" }).click();
  const link = couplePage.getByRole("textbox", { name: "Invitation link" });
  await expect(link).toHaveValue(/\/invite\/[A-Za-z0-9_-]{43}$/);
  guestLink = new URL(await link.inputValue()).pathname;
  await expect(couplePage.getByRole("link", { name: "Send on WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/94712345678\?/);
});

test("the guest opens the personal invitation and replies", async ({ browser }) => {
  const guest = await openPage(browser, PHONE);
  await guest.goto(guestLink);
  await expect(guest.getByText("Dear Sandun,").first()).toBeVisible();
  await guest.getByRole("button", { name: "Open invitation" }).click();
  const saved = guest.waitForEvent("download");
  await guest.getByRole("button", { name: "Download invitation as PDF" }).click();
  const card = await saved;
  expect(card.suggestedFilename()).toBe("invitation.pdf");
  await card.saveAs("e2e-results/invitation-card.pdf");
  await guest.getByRole("spinbutton", { name: "How many people are coming?" }).fill("2");
  await guest.getByRole("textbox", { name: /Message for the couple/ }).fill("Congratulations! We will be there.");
  await guest.getByRole("button", { name: "Send reply" }).click();
  await expect(guest.getByText(/We are expecting 2/)).toBeVisible();
  await guest.context().close();

  await couplePage.reload();
  await expect(couplePage.getByText("Congratulations! We will be there.").first()).toBeVisible();
  await expect(couplePage.getByRole("definition").filter({ hasText: /^2$/ }).first()).toBeVisible();
});

test("another couple cannot see this couple's guests, site or receipts", async ({ browser }) => {
  const other = await openPage(browser, PHONE);
  await other.goto("/couple/register");
  await other.locator("input[name=groomName]").fill("Other");
  await other.locator("input[name=brideName]").fill("Couple");
  await other.locator("input[name=email]").fill(`other-${Date.now()}@example.test`);
  await other.locator("input[name=password]").fill(couple.password);
  await other.locator("input[name=confirmPassword]").fill(couple.password);
  await other.getByRole("button", { name: "Create account" }).click();
  await expect(other.getByRole("heading", { name: "Choose your template" })).toBeVisible();
  expect((await other.request.get("/api/couple/me")).status()).toBe(404);
  expect((await other.request.get("/api/couple/me/wedding")).status()).toBe(403);
  expect((await other.request.get("/api/admin/payments")).status()).toBe(401);
  await other.context().close();
});

test("signing out ends the couple session", async () => {
  await couplePage.getByRole("button", { name: "Sign out" }).click();
  await expect(couplePage).toHaveURL(/\/couple\/login/);
  await couplePage.goto("/couple/dashboard");
  await expect(couplePage).toHaveURL(/\/couple\/register/);
});

test("no browser errors were logged along the way", () => {
  // Failed loads we cause on purpose (401/403/404 checks) show up as resource errors; anything else is a bug.
  const unexpected = consoleErrors.filter((line) => !/status of (401|403|404)/.test(line));
  expect(unexpected).toEqual([]);
});

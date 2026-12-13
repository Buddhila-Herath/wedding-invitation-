import { expect, test, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";
import { ADMIN } from "./env";

/**
 * The same journey for an event that is not a wedding: an Event Organizer picks Golden Birthday
 * from the Celebration tab, pays, is approved, fills in Birthday Details (no groom or bride),
 * adds a guest, and the guest reads one personal line and replies.
 */
test.describe.configure({ mode: "serial" });

const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const organizer = { name: "Nadeesha", email: `nadeesha-${Date.now()}@example.test`, password: "OurBirthday-2027" };
let admin: Page;
let host: Page;
let guestLink = "";
let siteSlug = "";
const consoleErrors: string[] = [];

async function openPage(browser: Browser, options = {}) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(`${page.url()}: ${message.text()}`); });
  return page;
}

test.beforeAll(async ({ browser }) => {
  admin = await openPage(browser);
  host = await openPage(browser, PHONE);
  await admin.goto("/admin/login");
  await admin.locator("#admin-email").fill(ADMIN.email);
  await admin.locator("#admin-password").fill(ADMIN.password);
  await admin.getByRole("button", { name: "Sign in" }).click();
  await expect(admin.getByRole("link", { name: "Payments" })).toBeVisible();
});

test("the Celebration tab shows Golden Birthday and keeps the choice in the address", async () => {
  await host.goto("/templates");
  await host.getByRole("group", { name: "Filter by category" }).getByRole("button", { name: "Celebration" }).click();
  await expect(host).toHaveURL(/[?&]category=celebration/);
  await expect(host.getByRole("button", { name: "Golden Birthday details" })).toBeVisible();
  await expect(host.getByRole("button", { name: "Royal Maroon details" })).toHaveCount(0);
  await expect(host.getByText(/Celebration · Birthday/).first()).toBeVisible();

  // Opening the address again restores the tab.
  await host.goto("/templates?category=party");
  await expect(host.getByRole("button", { name: "Party", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(host.getByRole("button", { name: "Neon Night details" })).toBeVisible();
});

test("an Event Organizer selects the template and signs up without groom or bride", async () => {
  await host.goto("/templates?category=celebration");
  await host.getByRole("button", { name: "Golden Birthday details" }).click();
  await expect(host).toHaveURL(/[?&]template=golden-birthday/);
  await host.getByRole("dialog").getByRole("link", { name: "Select Template" }).click();
  await expect(host).toHaveURL(/\/couple\/login/);
  await host.getByRole("link", { name: "Create an account" }).click();

  // The chosen Birthday template makes "Event Organizer" the default.
  await expect(host.getByRole("radio", { name: "Event Organizer" })).toBeChecked();
  await expect(host.locator("input[name=groomName]")).toHaveCount(0);
  await host.locator("input[name=organizerName]").fill(organizer.name);
  await host.locator("input[name=email]").fill(organizer.email);
  await host.locator("input[name=password]").fill(organizer.password);
  await host.locator("input[name=confirmPassword]").fill(organizer.password);
  await host.getByRole("button", { name: "Create account" }).click();

  await expect(host.getByRole("heading", { name: "Pay for your template" })).toBeVisible();
  await expect(host.getByText("Your event")).toBeVisible();
  const payCard = host.locator("section").filter({ has: host.getByRole("heading", { name: "Pay for your template" }) });
  await expect(payCard.getByText("Golden Birthday")).toBeVisible();
  await expect(payCard.getByText("Celebration")).toBeVisible();
  await expect(payCard.getByText("Birthday", { exact: true })).toBeVisible();
  siteSlug = (await (await host.request.get("/api/account")).json()).data.wedding.slug;
});

test("the organizer pays and the admin approves a Birthday payment", async () => {
  const receipt = await sharp({ create: { width: 300, height: 400, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();
  await host.locator("#receipt").setInputFiles({ name: "slip.jpg", mimeType: "image/jpeg", buffer: receipt });
  await expect(host.getByText(/Pending verification/)).toBeVisible();

  await admin.goto("/admin/payments");
  const row = admin.getByRole("listitem").filter({ hasText: organizer.name }).filter({ hasText: "Golden Birthday" });
  await expect(row.getByText(/Birthday/).first()).toBeVisible();
  await row.getByRole("button", { name: "View payment" }).click();
  await admin.getByRole("button", { name: "Approve Payment" }).click();
  await admin.getByRole("alertdialog").getByRole("button", { name: "Approve" }).click();
  await expect(admin.getByText(/Payment approved/)).toBeVisible();

  await host.reload();
  await expect(host.getByRole("link", { name: "My Invitation Site" })).toBeVisible();
});

test("the editor shows Birthday Details, not wedding fields", async ({ request }) => {
  await host.getByRole("tab", { name: "My Invitation Site" }).click();
  await expect(host.getByRole("heading", { name: "Birthday Details" })).toBeVisible();
  await expect(host.getByRole("textbox", { name: "Groom's name" })).toHaveCount(0);
  await expect(host.getByText("Public contact number shown to guests")).toBeVisible();
  await expect(host.getByText("Leave empty to keep it private.")).toBeVisible();
  await host.getByRole("textbox", { name: "Event title" }).fill("Nadeesha's 30th Birthday");
  await host.getByRole("textbox", { name: "Host or organization name" }).fill("Nadeesha");
  await host.getByRole("textbox", { name: "Event date" }).fill("2027-05-01");
  await host.getByRole("textbox", { name: "Venue name" }).fill("Galle Face Hotel");
  await expect(host.getByTestId("wording-preview")).toHaveText("Dear Sandun, you are invited to Nadeesha's Birthday Celebration.");
  await host.getByRole("button", { name: "Save event details" }).click();
  await expect(host.getByText("Your website is saved.")).toBeVisible();

  const site = (await (await request.get(`/api/wedding/${siteSlug}`)).json()).data.wedding;
  expect(site.eventType).toBe("birthday");
  expect(site.eventTitle).toBe("Nadeesha's 30th Birthday");
  expect(site.eventDate).toBe("2027-05-01");
});

test("the organizer adds a guest and the guest reads one personal line, then replies", async ({ browser }) => {
  await host.getByRole("tab", { name: "Guests & Invitations" }).click();
  await host.getByRole("textbox", { name: "Guest name" }).fill("Sandun");
  await host.getByRole("button", { name: "Add and create invitation" }).click();
  const link = host.getByRole("textbox", { name: "Invitation link" });
  await expect(link).toHaveValue(/\/invite\/[A-Za-z0-9_-]{43}$/);
  guestLink = new URL(await link.inputValue()).pathname;

  const guest = await openPage(browser, PHONE);
  await guest.goto(guestLink);
  await expect(guest).toHaveTitle(/Nadeesha's 30th Birthday — Invitation/);
  await guest.getByRole("button", { name: "Open invitation" }).click();
  await expect(guest.getByTestId("invite-message")).toHaveText("Dear Sandun, you are invited to Nadeesha's Birthday Celebration.");
  await expect(guest.getByText(/Groom|Bride/)).toHaveCount(0);
  await guest.getByRole("spinbutton", { name: "How many people are coming?" }).fill("1");
  await guest.getByRole("textbox", { name: /Message for the host/ }).fill("Happy birthday!");
  await guest.getByRole("button", { name: "Send reply" }).click();
  await expect(guest.getByText(/We are expecting 1/)).toBeVisible();
  await guest.context().close();

  await host.reload();
  await expect(host.getByText("Happy birthday!").first()).toBeVisible();
});

test("no browser errors were logged along the way", () => {
  const unexpected = consoleErrors.filter((line) => !/status of (401|403|404)/.test(line));
  expect(unexpected).toEqual([]);
});

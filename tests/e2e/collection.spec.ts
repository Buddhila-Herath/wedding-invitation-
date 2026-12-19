import { expect, test, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";
import { ADMIN } from "./env";

/**
 * The template collection, end to end: one full organizer journey per new category (select → pay
 * → approve → edit → guest link → opening experience → RSVP), every opening experience played from
 * the admin picker with the keyboard and with a tap, and reduced motion.
 */
test.describe.configure({ mode: "serial" });

const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const PASSWORD = "Collection-2027-pass";
let admin: Page;
let receipt: Buffer;
const consoleErrors: string[] = [];

async function openPage(browser: Browser, options = {}) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(`${page.url()}: ${message.text()}`); });
  return page;
}

/** No sideways scrolling and the main button is big enough to tap. */
async function expectMobileFriendly(page: Page, button: ReturnType<Page["getByRole"]>) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const box = await button.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
}

test.beforeAll(async ({ browser }) => {
  receipt = await sharp({ create: { width: 300, height: 400, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();
  admin = await openPage(browser);
  await admin.goto("/admin/login");
  await admin.locator("#admin-email").fill(ADMIN.email);
  await admin.locator("#admin-password").fill(ADMIN.password);
  await admin.getByRole("button", { name: "Sign in" }).click();
  await expect(admin.getByRole("link", { name: "Payments" })).toBeVisible();
});

type Activation = "enter" | "space" | "click" | "tap";
const JOURNEYS: { category: string; tab: string; template: string; id: string; opening: string; organizer: string; title: string; heading: string; typeName: string; wording: string; activate: Activation }[] = [
  { category: "celebration", tab: "Celebration", template: "Candle Wish", id: "candle-wish", opening: "candle-reveal", organizer: "Nadeesha", title: "Nadeesha's 30th Birthday", heading: "Birthday Details", typeName: "Birthday", activate: "enter",
    wording: "Dear Sandun, you are invited to Nadeesha's Birthday Celebration." },
  { category: "corporate", tab: "Corporate", template: "Executive Annual Dinner", id: "executive-annual-dinner", opening: "champagne-pop", organizer: "ABC Holdings", title: "Annual Dinner 2027", heading: "Event Details", typeName: "Annual Dinner", activate: "click",
    wording: "Dear Sandun, ABC Holdings cordially invites you to the Annual Dinner 2027." },
  { category: "religious", tab: "Religious", template: "Lotus Blessings", id: "lotus-blessings", opening: "petal-bloom", organizer: "The Perera Family", title: "House Blessing", heading: "Blessing Ceremony Details", typeName: "Blessing Ceremony", activate: "space",
    wording: "Dear Sandun, with gratitude, The Perera Family invites you to join us for the House Blessing." },
  { category: "seasonal", tab: "Seasonal", template: "Christmas Sparkle", id: "christmas-sparkle", opening: "gift-unwrap", organizer: "The Jayasinghe Family", title: "Christmas Evening", heading: "Christmas Party Details", typeName: "Christmas Party", activate: "tap",
    wording: "Dear Sandun, you are invited to The Jayasinghe Family's Christmas Party." },
  { category: "social", tab: "Social", template: "Golden Reunion", id: "golden-reunion", opening: "projector-slides", organizer: "Old Boys' Association", title: "Class of 2007 Reunion", heading: "Golden Jubilee Reunion Details", typeName: "Golden Jubilee Reunion", activate: "enter",
    wording: "Dear Sandun, it's been too long! Old Boys' Association invites you to the Class of 2007 Reunion." },
];

for (const journey of JOURNEYS) {
  test(`${journey.tab}: ${journey.template} from gallery to RSVP`, async ({ browser }) => {
    const host = await openPage(browser, PHONE);

    // Gallery → template → sign up as an Event Organizer.
    await host.goto(`/templates?category=${journey.category}`);
    await host.getByRole("button", { name: `${journey.template} details` }).click();
    await host.getByRole("dialog").getByRole("link", { name: "Select Template" }).click();
    await expect(host).toHaveURL(/\/couple\/register/);
    await expect(host.getByRole("radio", { name: "Event Organizer" })).toBeChecked();
    await host.locator("input[name=organizerName]").fill(journey.organizer);
    await host.locator("input[name=email]").fill(`${journey.id}-${Date.now()}@example.test`);
    await host.locator("input[name=password]").fill(PASSWORD);
    await host.locator("input[name=confirmPassword]").fill(PASSWORD);
    await host.getByRole("button", { name: "Create account" }).click();

    // Pay for it.
    const payCard = host.locator("section").filter({ has: host.getByRole("heading", { name: "Pay for your template" }) });
    await expect(payCard.getByText(journey.template, { exact: true })).toBeVisible();
    await expect(payCard.getByText(journey.tab, { exact: true })).toBeVisible();
    await expect(payCard.getByText(journey.typeName, { exact: true })).toBeVisible();
    await host.locator("#receipt").setInputFiles({ name: "slip.jpg", mimeType: "image/jpeg", buffer: receipt });
    await expect(host.getByText(/Pending verification/)).toBeVisible();

    // The admin approves.
    await admin.goto("/admin/payments");
    const row = admin.getByRole("listitem").filter({ hasText: journey.organizer }).filter({ hasText: journey.template });
    await row.getByRole("button", { name: "View payment" }).click();
    await admin.getByRole("button", { name: "Approve Payment" }).click();
    await admin.getByRole("alertdialog").getByRole("button", { name: "Approve" }).click();
    await expect(admin.getByText(/Payment approved/)).toBeVisible();

    // The organizer fills in the event, with the right heading and no wedding fields.
    await host.reload();
    await host.getByRole("tab", { name: "My Invitation Site" }).click();
    await expect(host.getByRole("heading", { name: journey.heading })).toBeVisible();
    await expect(host.getByRole("textbox", { name: "Groom's name" })).toHaveCount(0);
    await expect(host.getByRole("textbox", { name: "Host or organization name" })).toHaveValue(journey.organizer);
    await host.getByRole("textbox", { name: "Event title" }).fill(journey.title);
    await host.getByRole("textbox", { name: "Event date" }).fill("2027-12-20");
    await expect(host.getByTestId("wording-preview")).toHaveText(journey.wording);
    await host.getByRole("button", { name: "Save event details" }).click();
    await expect(host.getByText("Your website is saved.")).toBeVisible();

    // A guest link.
    await host.getByRole("tab", { name: "Guests & Invitations" }).click();
    await host.getByRole("textbox", { name: "Guest name" }).fill("Sandun");
    await host.getByRole("button", { name: "Add and create invitation" }).click();
    const link = host.getByRole("textbox", { name: "Invitation link" });
    await expect(link).toHaveValue(/\/invite\/[A-Za-z0-9_-]{43}$/);
    const guestLink = new URL(await link.inputValue()).pathname;

    // The guest sees the template's opening, opens it their own way, reads one line and replies.
    const guest = await openPage(browser, PHONE);
    await guest.goto(guestLink);
    const opening = guest.getByTestId("opening");
    await expect(opening).toHaveAttribute("data-opening", journey.opening);
    await expect(opening).toHaveAttribute("data-reduced", "false");
    const openButton = guest.getByRole("button", { name: "Open invitation" });
    await expectMobileFriendly(guest, openButton);
    if (journey.activate === "enter") { await openButton.focus(); await guest.keyboard.press("Enter"); }
    if (journey.activate === "space") { await opening.focus(); await guest.keyboard.press(" "); }
    if (journey.activate === "click") await openButton.click();
    if (journey.activate === "tap") await opening.tap({ position: { x: 20, y: 20 } });
    await expect(opening).toHaveCount(0, { timeout: 5000 });
    await expect(guest.getByTestId("invite-message")).toHaveText(journey.wording);
    await expect(guest.getByText(/\b(Groom|Bride)\b/)).toHaveCount(0);
    expect(await guest.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await guest.getByRole("spinbutton", { name: "How many people are coming?" }).fill("1");
    await guest.getByRole("textbox", { name: /Message for the host/ }).fill(`See you at ${journey.title}`);
    await guest.getByRole("button", { name: "Send reply" }).click();
    await expect(guest.getByText(/We are expecting 1/)).toBeVisible();
    await guest.context().close();

    await host.reload();
    await expect(host.getByText(`See you at ${journey.title}`).first()).toBeVisible();
    await host.context().close();
  });
}

test("every opening experience plays from the admin picker and opens with the keyboard or a tap", async () => {
  await admin.goto("/admin/templates");
  await admin.getByRole("button", { name: /^Candle Wish/ }).click();
  await expect(admin.getByRole("textbox", { name: "Template name" })).toHaveValue("Candle Wish");
  const picker = admin.getByRole("radiogroup", { name: "Opening experience" });
  await expect(picker.getByRole("radio", { name: "Candle light" })).toHaveAttribute("aria-checked", "true");
  const options = await picker.locator("[data-opening-option]").evaluateAll((items) => items.map((item) => item.getAttribute("data-opening-option")));
  expect(options).toHaveLength(24);

  for (const [index, id] of options.entries()) {
    await picker.locator(`[data-opening-option="${id}"]`).click();
    await admin.getByRole("button", { name: /^Play (preview|again)$/ }).click();
    const preview = admin.getByTestId("opening-preview");
    const opening = preview.getByTestId("opening");
    await expect(opening).toHaveAttribute("data-opening", id!);
    await expect(opening).toHaveAttribute("data-reduced", "false");
    if (index % 3 === 0) { await opening.focus(); await admin.keyboard.press("Enter"); }
    else if (index % 3 === 1) { await opening.focus(); await admin.keyboard.press(" "); }
    else await opening.click({ position: { x: 12, y: 12 } });
    await expect(opening).toHaveCount(0, { timeout: 4000 });
  }

  // Reduced-motion preview: a plain fade, no burst pieces, quick.
  await picker.locator('[data-opening-option="fireworks-reveal"]').click();
  await admin.getByRole("checkbox", { name: "Preview with reduced motion" }).check();
  const calm = admin.getByTestId("opening-preview").getByTestId("opening");
  await expect(calm).toHaveAttribute("data-reduced", "true");
  await expect(calm).toHaveAttribute("data-exit", "fade");
  await expect(calm.locator(".op-burst")).toHaveCount(0);
  await calm.getByRole("button", { name: "Open invitation" }).click();
  await expect(calm).toHaveCount(0, { timeout: 1000 });
  // Nothing was saved by previewing.
  await expect(admin.getByText("Template saved.")).toHaveCount(0);
});

test("the device's reduced-motion setting turns every opening into a simple fade", async ({ browser }) => {
  const page = await openPage(browser, { ...PHONE, reducedMotion: "reduce" });
  for (const id of ["countdown-party", "red-carpet-awards", "balloon-confetti"]) {
    await page.goto(`/templates/${id}`);
    const opening = page.getByTestId("opening");
    await expect(opening).toHaveAttribute("data-reduced", "true");
    await expect(opening).toHaveAttribute("data-exit", "fade");
    await expect(opening.locator(".op-burst")).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(opening).toHaveCount(0, { timeout: 1000 });
  }
  // Ambient effects are off too.
  await expect(page.locator(".wedding-particles")).toBeHidden();
  await page.context().close();
});

test("wedding templates open with their own opening: a registered experience, or the card/curtain/lift cover", async ({ browser }) => {
  const page = await openPage(browser, PHONE);
  // Classic Gold: gatefold. Royal Maroon keeps its curtain cover, which is not a registered opening.
  await page.goto("/templates/classic-gold");
  await expect(page.getByTestId("opening")).toBeVisible();
  await page.goto("/templates/royal-maroon");
  await expect(page.getByRole("dialog", { name: "Invitation cover" })).toBeVisible();
  await expect(page.getByTestId("opening")).toHaveCount(0);
  await page.context().close();
});

test("template previews carry an event-aware tab title", async ({ page }) => {
  for (const [id, title] of [
    ["royal-maroon", "Royal Maroon Wedding Invitation Template"],
    ["golden-birthday", "Golden Birthday Invitation Template"],
    ["executive-annual-dinner", "Executive Annual Dinner Invitation Template"],
    ["lotus-blessings", "Lotus Blessings Invitation Template"],
    ["tropical-pool-party", "Tropical Pool Party Invitation Template"],
    ["golden-reunion", "Golden Reunion Invitation Template"],
    ["countdown-party", "Countdown Party Invitation Template"],
    ["innovation-launch", "Innovation Launch Invitation Template"],
  ]) {
    await page.goto(`/templates/${id}`);
    await expect(page).toHaveTitle(title);
  }
});

test("built-in wedding templates are paid: choosing one asks for payment and keeps the site locked", async ({ browser }) => {
  const couple = await (await browser.newContext(PHONE)).newPage();
  await couple.goto("/couple/register");
  await couple.getByText("Wedding Couple", { exact: true }).click();
  await couple.locator("input[name=groomName]").fill("Price");
  await couple.locator("input[name=brideName]").fill("Check");
  await couple.locator("input[name=email]").fill(`price-${Date.now()}@example.test`);
  await couple.locator("input[name=password]").fill(PASSWORD);
  await couple.locator("input[name=confirmPassword]").fill(PASSWORD);
  await couple.getByRole("button", { name: "Create account" }).click();
  const choice = couple.getByRole("listitem").filter({ hasText: "Winter Silver" });
  await expect(choice.getByText(/LKR\s?8,000/)).toBeVisible();
  await expect(couple.getByText(/^Free$/)).toHaveCount(0);
  await choice.getByRole("button", { name: "Select" }).click();
  await expect(couple.getByRole("heading", { name: "Pay for your template" })).toBeVisible();
  await expect(couple.getByText(/LKR\s?8,000/).first()).toBeVisible();
  await expect(couple.getByRole("tab", { name: "Guests & Invitations" })).toHaveCount(0);
  await couple.reload();
  await expect(couple).toHaveTitle("Wedding Dashboard | Invitation Sites");
  await couple.context().close();
});

test("unknown and hidden template previews are not found for the public; the admin still sees a hidden one", async ({ browser }) => {
  const visitor = await (await browser.newContext()).newPage();
  const unknown = await visitor.goto("/templates/no-such-template");
  expect(unknown?.status()).toBe(404);
  await expect(visitor.getByText(/G&B|Wedding date to be announced/)).toHaveCount(0);

  const origin = new URL(admin.url()).origin;
  const current = (await (await admin.request.get("/api/admin/templates")).json()).data.templates.find((item: { id: string }) => item.id === "time-capsule");
  const hide = await admin.request.put("/api/admin/templates/time-capsule", { headers: { origin }, data: { ...current, isPublic: false } });
  expect(hide.ok()).toBeTruthy();
  try {
    const hidden = await visitor.goto("/templates/time-capsule");
    expect(hidden?.status()).toBe(404);
    await expect(visitor.getByText("Time Capsule")).toHaveCount(0);
    const seen = await admin.goto("/templates/time-capsule");
    expect(seen?.status()).toBe(200);
    expect(seen?.headers()["cache-control"]).toMatch(/no-store/);
    await expect(admin).toHaveTitle(/Time Capsule/);
  } finally {
    await admin.request.put("/api/admin/templates/time-capsule", { headers: { origin }, data: { ...current, isPublic: true } });
  }
  expect((await visitor.goto("/templates/time-capsule"))?.status()).toBe(200);
  await visitor.context().close();
});

test("no browser errors were logged along the way", () => {
  const unexpected = consoleErrors.filter((line) => !/status of (401|403|404)/.test(line));
  expect(unexpected).toEqual([]);
});

import { expect, test, type Page } from "@playwright/test";
import { ADMIN } from "./env";

/** Regression checks for the preview flash, premature verification box, template handoff, differentiation and palette cards. */

const WEDDING_TEMPLATES = ["classic-gold", "rose-garden", "garden-editorial", "ivory-arch", "lotus-saffron", "royal-maroon", "sage-leaf", "midnight-blue", "winter-silver", "lavender-dream", "terracotta-boho", "plum-blossom"];

/** Records every distinct piece of text the page ever shows, from before the first paint. */
async function watchText(page: Page) {
  await page.addInitScript(() => {
    const seen = new Set<string>();
    (window as unknown as { __seen: Set<string> }).__seen = seen;
    const grab = () => seen.add(document.body?.innerText ?? "");
    new MutationObserver(grab).observe(document, { subtree: true, childList: true, characterData: true });
    document.addEventListener("DOMContentLoaded", grab);
  });
  return () => page.evaluate(() => [...(window as unknown as { __seen: Set<string> }).__seen].join("\n"));
}

for (const id of WEDDING_TEMPLATES) {
  test(`${id}: preview opens on its own design with no default invitation flash`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error" && !/status of (401|403|404|429)/.test(message.text())) errors.push(message.text()); });
    const seen = await watchText(page);
    await page.goto(`/templates/${id}`);
    await expect(page.getByRole("dialog", { name: "Invitation cover" })).toBeVisible();
    const text = await seen();
    expect(text).not.toMatch(/date to be announced/i);
    expect(text).not.toContain("Loading…\nLoading…");
    expect(errors, "no hydration or runtime errors").toEqual([]);
    // No sideways scrolling from the opening or the page behind it.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test("registration starts at step one, with no verification box", async ({ page }) => {
  await page.goto("/couple/register");
  await expect(page.getByRole("button", { name: "Create account" })).toBeVisible();
  await expect(page.getByText(/6-digit code/)).toHaveCount(0);
  await expect(page.getByLabel("Verification code")).toHaveCount(0);
  await page.getByRole("radio", { name: "Event Organizer" }).check({ force: true });
  await expect(page.getByText(/6-digit code/)).toHaveCount(0);
});

test("a template chosen while signed out survives register, the switch to sign in, and arrives at the dashboard", async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/couple/dashboard?template=rose-garden");
  await expect(page).toHaveURL(/\/couple\/register\?.*template=rose-garden/);
  await page.getByRole("link", { name: "Sign in", exact: true }).last().click();
  await expect(page).toHaveURL(/\/couple\/login\?.*template=rose-garden/);
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page).toHaveURL(/template=rose-garden/);
  const stamp = Date.now();
  await page.locator("input[name=groomName]").fill("Kasun");
  await page.locator("input[name=brideName]").fill("Nadeesha");
  await page.locator("input[name=email]").fill(`handoff-${stamp}@example.test`);
  await page.locator("input[name=password]").fill("Handoff-test-2027");
  await page.locator("input[name=confirmPassword]").fill("Handoff-test-2027");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Pay for your template" })).toBeVisible();
  await expect(page.getByText("Rose Garden").first()).toBeVisible();
  await context.close();
});

test("the wedding templates are genuinely different from each other", async ({ request }) => {
  const designs = new Set<string>();
  for (const id of WEDDING_TEMPLATES) {
    const body = await (await request.get(`/api/templates/${id}`)).json();
    const s = body.data.template.style;
    designs.add(JSON.stringify([s.layout, s.variant, s.opening ?? s.cover, s.heroLayout, s.ornament, s.particles, s.headingFont]));
  }
  expect(designs.size).toBe(12);
});

test("palette cards: pick, see it instantly, keep other settings, reset", async ({ page }) => {
  await page.goto("/admin/login");
  await page.locator("#admin-email").fill(ADMIN.email);
  await page.locator("#admin-password").fill(ADMIN.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("link", { name: "Payments" })).toBeVisible();
  await page.goto("/admin/templates");
  await page.getByRole("button", { name: /Classic Gold/ }).first().click();
  const group = page.getByRole("radiogroup", { name: "Colour palette" });
  await expect(group).toBeVisible();
  const sample = page.getByTestId("live-sample");
  const burgundy = group.getByRole("radio", { name: "Burgundy" });
  await burgundy.click();
  await expect(burgundy).toHaveAttribute("aria-checked", "true");
  await expect(sample).toHaveCSS("background-color", "rgb(251, 241, 230)");
  // Keyboard: focus lands on a card and Space selects it.
  const rose = group.getByRole("radio", { name: "Rose Gold" });
  await rose.focus();
  await page.keyboard.press("Space");
  await expect(rose).toHaveAttribute("aria-checked", "true");
  await expect(burgundy).toHaveAttribute("aria-checked", "false");
  await group.getByRole("radio", { name: "Template default" }).click();
  await expect(group.getByRole("radio", { name: "Template default" })).toHaveAttribute("aria-checked", "true");
  // The opening choice is untouched by colour changes.
  await expect(page.getByRole("radio", { name: /Gatefold/ }).first()).toHaveAttribute("aria-checked", "true");
});

for (const width of [320, 390]) {
  test(`palette and font cards fit a ${width}px phone without sideways scrolling`, async ({ browser }) => {
    const page = await (await browser.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true })).newPage();
    await page.goto("/admin/login");
    await page.locator("#admin-email").fill(ADMIN.email);
    await page.locator("#admin-password").fill(ADMIN.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("link", { name: "Payments" })).toBeVisible();
    await page.goto("/admin/templates");
    await page.getByRole("button", { name: /Classic Gold/ }).first().click();
    const group = page.getByRole("radiogroup", { name: "Colour palette" });
    await group.scrollIntoViewIfNeeded();
    await group.getByRole("radio", { name: "Emerald Green" }).tap();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const box = await group.getByRole("radio", { name: "Emerald Green" }).boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  });
}

/** Every built-in template, not just the wedding ones: a server/browser mismatch in any opening or page design shows up as a console error. */
test("every built-in template previews without hydration or runtime errors", async ({ page, request }) => {
  test.setTimeout(240_000);
  const list: { id: string }[] = [];
  for (let pageNumber = 1; ; pageNumber += 1) {
    const data = (await (await request.get(`/api/templates?category=all&page=${pageNumber}&size=24`)).json()).data;
    list.push(...data.templates);
    if (list.length >= data.total || !data.templates.length) break;
  }
  expect(list.length).toBeGreaterThan(50);
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => { if (message.type() === "error" && !/status of (401|403|404|429)/.test(message.text())) problems.push(message.text().slice(0, 160)); });
  for (const { id } of list) {
    const before = problems.length;
    await page.goto(`/templates/${id}`);
    await page.waitForLoadState("networkidle");
    if (problems.length > before) problems[before] = `${id}: ${problems[before]}`;
  }
  expect(problems).toEqual([]);
});

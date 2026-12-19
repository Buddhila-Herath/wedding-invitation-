import { expect, test, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";
import { ADMIN } from "./env";

/**
 * Start to end with a real paid account for every page design: sign up from the template, pay,
 * admin approval, edit the site, hide a section, add a guest, and the guest opens the link,
 * replies and leaves a wish. Set SHOTS=<folder> to save the guest's page.
 */
const DESIGNS = [
  "birthday-stories", "keepsake-grid", "gig-poster", "backstage-pass", "annual-report", "launch-board",
  "pilgrim-path", "sacred-journal", "festive-stories", "holiday-poster", "boarding-reunion", "years-together",
];
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" as const };
const SHOTS = process.env.SHOTS;
let admin: Page;

async function openPage(browser: Browser, errors: string[], options = {}) {
  const page = await (await browser.newContext(options)).newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  // Twelve accounts from one address in a minute can reach the live-updates token limit; that one is expected.
  page.on("console", (message) => {
    if (message.type() !== "error" || /status of (401|403|404)/.test(message.text())) return;
    if (message.location().url.includes("/api/realtime/token") && message.text().includes("429")) return;
    errors.push(message.text());
  });
  return page;
}

test.beforeAll(async ({ browser }) => {
  admin = await openPage(browser, []);
  await admin.goto("/admin/login");
  await admin.locator("#admin-email").fill(ADMIN.email);
  await admin.locator("#admin-password").fill(ADMIN.password);
  await admin.getByRole("button", { name: "Sign in" }).click();
  await expect(admin.getByRole("link", { name: "Payments" })).toBeVisible();
});

for (const id of DESIGNS) {
  test(`${id}: sign up, pay, approve, edit, invite, reply and wish`, async ({ browser }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    const host = await openPage(browser, errors, PHONE);
    const name = `Host ${id} ${Date.now()}`;

    // 1. Choose the template and sign up.
    await host.goto(`/templates?template=${id}`);
    await host.getByRole("dialog").getByRole("link", { name: "Select Template" }).click();
    await host.locator("input[name=organizerName]").fill(name);
    await host.locator("input[name=email]").fill(`${id}-${Date.now()}@example.test`);
    await host.locator("input[name=password]").fill("Designs-journey-2027");
    await host.locator("input[name=confirmPassword]").fill("Designs-journey-2027");
    await host.getByRole("button", { name: "Create account" }).click();
    await expect(host.getByRole("heading", { name: "Pay for your template" })).toBeVisible();

    // 2. Pay, and the admin approves.
    const receipt = await sharp({ create: { width: 300, height: 400, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();
    await host.locator("#receipt").setInputFiles({ name: "slip.jpg", mimeType: "image/jpeg", buffer: receipt });
    await expect(host.getByText(/Pending verification/)).toBeVisible();
    await admin.goto("/admin/payments");
    await admin.getByRole("listitem").filter({ hasText: name }).getByRole("button", { name: "View payment" }).click();
    await admin.getByRole("button", { name: "Approve Payment" }).click();
    await admin.getByRole("alertdialog").getByRole("button", { name: "Approve" }).click();
    await expect(admin.getByText(/Payment approved/).first()).toBeVisible();

    // 3. Fill in the event and save.
    await host.reload();
    await host.getByRole("tab", { name: "My Invitation Site" }).click();
    await host.getByRole("textbox", { name: "Event title" }).fill(`Evening ${id}`);
    await host.getByRole("textbox", { name: "Host or organization name" }).fill(name);
    await host.getByRole("textbox", { name: "Event date" }).fill("2027-08-20");
    await host.getByRole("textbox", { name: "Venue name" }).fill("Galle Fort Hall");
    await host.getByRole("button", { name: /^Save .*details$/ }).click();
    await expect(host.getByText("Your website is saved.").first()).toBeVisible();

    // 4. Change wording, add photos, a programme and a gift, and hide the story: as the dashboard saves it.
    const headers = { origin: new URL(host.url()).origin };
    const site = (await (await host.request.get("/api/couple/me/wedding")).json()).data.wedding;
    const content = site.content;
    content.navigation.wedding = "Where We Meet";
    content.details.titleLineOne = "Our Own";
    content.details.titleLineTwo = "Heading";
    content.details.description = "Edited details wording.";
    content.footer.instagramUrl = "https://instagram.com/example";
    content.gallery.photos = ["/images/sample-1.jpg", "/images/sample-2.jpg", "/images/sample-3.jpg"];
    content.schedule.items = [{ time: "6:00 PM", label: "Doors open" }];
    content.gift.details = "Bank of Example 123";
    content.design.hidden = ["story"];
    const saved = await host.request.put("/api/couple/me/wedding", { headers, data: site });
    expect(saved.status(), await saved.text()).toBe(200);

    // 5. Add a guest.
    await host.reload();
    await host.getByRole("tab", { name: "Guests & Invitations" }).click();
    await host.getByRole("textbox", { name: "Guest name" }).fill("Sandun");
    await host.getByRole("button", { name: "Add and create invitation" }).click();
    const link = host.getByRole("textbox", { name: "Invitation link" });
    await expect(link).toHaveValue(/\/invite\/[A-Za-z0-9_-]{43}$/);

    // 6. The guest opens, reads, replies and leaves a wish.
    const guest = await openPage(browser, errors, PHONE);
    await guest.goto(new URL(await link.inputValue()).pathname);
    const opening = guest.locator(".opening");
    await opening.click();
    await expect(opening).toHaveCount(0);
    await expect(guest.locator("[data-layout]")).toBeVisible();
    await expect(guest.getByTestId("invite-message")).toContainText("Sandun");
    await expect(guest.getByText(`Evening ${id}`).filter({ visible: true }).first()).toBeVisible();
    await expect(guest.getByText("Galle Fort Hall").first()).toBeAttached();
    await expect(guest.getByText("Doors open").first()).toBeAttached();
    await expect(guest.locator("section#story")).toHaveCount(0);
    await expect(guest.getByRole("link", { name: "Instagram" })).toHaveAttribute("href", "https://instagram.com/example");
    await guest.getByRole("button", { name: "Open gift box" }).click();
    await expect(guest.getByText("Bank of Example 123")).toBeVisible();
    await guest.getByRole("button", { name: "Enlarge photo 1" }).click();
    await guest.getByRole("button", { name: "Close photo" }).click();
    await guest.getByRole("spinbutton", { name: "How many people are coming?" }).fill("1");
    await guest.getByRole("button", { name: "Send reply" }).click();
    await expect(guest.getByText(/We are expecting 1/)).toBeVisible();
    await guest.locator("#wish-message").fill("Have a lovely evening!");
    await guest.getByRole("button", { name: "Send wish" }).click();
    await expect(guest.locator("#wishes li").getByText("Have a lovely evening!")).toBeVisible();
    expect(await guest.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    if (SHOTS) await guest.screenshot({ path: `${SHOTS}/${id}-real-guest.png` });

    // 7. The full site shows the edited headings and menu name.
    const preview = await openPage(browser, errors, { viewport: { width: 1366, height: 800 }, reducedMotion: "reduce" });
    await preview.goto(`/weddings/${site.slug}`);
    const previewOpening = preview.locator(".opening");
    await previewOpening.click();
    await expect(previewOpening).toHaveCount(0);
    await expect(preview.locator("section#details")).toContainText(/Our Own Heading|Edited details wording/);
    await expect(preview.getByTestId("notes-details")).toContainText("Edited details wording.");
    // Some menus start closed.
    const menu = preview.getByRole("navigation", { name: "Sections" });
    const opener = menu.getByRole("button", { name: /^(Menu|Contents)$/ });
    if (await opener.count()) await opener.click();
    await expect(menu.getByRole("link", { name: /Where We Meet/ })).toHaveCount(1);
    await expect(preview.locator("section#story")).toHaveCount(0);

    expect(errors).toEqual([]);
    await Promise.all([host, guest, preview].map((page) => page.context().close()));
  });
}

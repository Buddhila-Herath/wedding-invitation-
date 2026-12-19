import { expect, test, type Page } from "@playwright/test";
import { defaultContentFor } from "../../lib/wedding/default-content";

/**
 * The 12 page designs: each preview renders its own design at phone, tablet and desktop width with
 * no sideways scrolling or browser errors, and a guest's link works on it.
 * Set SHOTS=<folder> to also save screenshots.
 */
const DESIGNS = {
  "birthday-stories": "stories-a", "keepsake-grid": "bento-a", "gig-poster": "poster-a", "backstage-pass": "pass-a",
  "annual-report": "magazine-a", "launch-board": "bento-b", "pilgrim-path": "timeline-a", "sacred-journal": "magazine-b",
  "festive-stories": "stories-b", "holiday-poster": "poster-b", "boarding-reunion": "pass-b", "years-together": "timeline-b",
};
const SIZES = { phone: { width: 390, height: 844 }, tablet: { width: 820, height: 1180 }, desktop: { width: 1366, height: 800 } };
const SHOTS = process.env.SHOTS;

test.use({ contextOptions: { reducedMotion: "reduce" } });

async function openInvitation(page: Page) {
  const opening = page.locator(".opening");
  if (await opening.waitFor({ timeout: 4000 }).then(() => true, () => false)) {
    await opening.click();
    await expect(opening).toHaveCount(0);
  }
}

/** Sections scrolled into view so lazy photos load before a screenshot. */
async function loadPhotos(page: Page) {
  for (const section of await page.locator("section[id]").all()) await section.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => [...document.images].every((image) => image.complete));
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
}

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const [id, design] of Object.entries(DESIGNS)) {
  test(`${id} previews cleanly and works as a guest's invitation`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });

    await page.setViewportSize(SIZES.phone);
    await page.goto(`/templates/${id}`);
    await expect(page.locator(`[data-layout="${design}"]`)).toBeVisible();
    await openInvitation(page);
    for (const section of ["home", "couple", "story", "countdown", "details", "invitation", "schedule", "gallery", "gift"]) {
      await expect(page.locator(`section#${section}`), section).toHaveCount(1);
    }
    for (const [size, viewport] of Object.entries(SIZES)) {
      await page.setViewportSize(viewport);
      expect(await overflow(page), `${size} scrolls sideways`).toBeLessThanOrEqual(0);
      if (!SHOTS) continue;
      await loadPhotos(page);
      await page.screenshot({ path: `${SHOTS}/${id}-${size}.png` });
      if (size !== "tablet") await page.screenshot({ path: `${SHOTS}/${id}-${size}-full.png`, fullPage: true });
    }

    // A guest's link, with the invitation data answered here so no accounts are needed.
    const { data } = await (await page.request.get(`/api/templates/${id}`)).json();
    const content = defaultContentFor(data.template);
    content.design = { template: data.template.theme, sections: data.template.sections, style: data.template.style };
    content.invitation.inviteMessage = "Dear {guestName}, please join us.";
    content.schedule = { title: "Programme", items: [{ time: "7:00 PM", label: "Guests arrive" }] };
    content.wishes = { enabled: true, title: "Leave a Wish" };
    const wedding = { id: "000000000000000000000000", groomName: "", brideName: "", weddingDate: "", weddingTime: "", venueName: "The Grand Hall", venueAddress: "Galle", googleMapsUrl: "", dressCode: "", weddingDescription: "", eventType: data.template.eventType, eventTitle: "Test Evening", hostName: "Test Host", eventDate: "2027-06-15", content };
    await page.route("**/api/invitations/test-guest", (route) => route.fulfill({ json: { success: true, data: { guest: { guestType: "individual", greeting: "Dear Sandun,", guestName: "Sandun", rsvpStatus: "pending", rsvpCount: 0, rsvpMessage: "" }, wedding } } }));
    await page.setViewportSize(SIZES.phone);
    await page.goto("/invite/test-guest");
    await openInvitation(page);
    await expect(page.locator(`[data-layout="${design}"]`)).toBeVisible();
    await expect(page.getByTestId("invite-message")).toHaveText("Dear Sandun, please join us.");
    await expect(page.getByRole("button", { name: /Calendar/ }).or(page.getByRole("link", { name: /Calendar/ })).first()).toBeVisible();
    await expect(page.locator("#wish-message")).toBeVisible();
    await expect(page.locator("section#couple")).toHaveCount(0);
    expect(await overflow(page), "guest page scrolls sideways").toBeLessThanOrEqual(0);
    if (SHOTS) { await loadPhotos(page); await page.screenshot({ path: `${SHOTS}/${id}-guest-full.png`, fullPage: true }); }
    expect(errors).toEqual([]);
  });
}

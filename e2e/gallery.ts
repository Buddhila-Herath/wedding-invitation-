import { expect, type Page } from "@playwright/test";

/** Presses "View more" until the full gallery shows every card. */
export async function showAllTemplates(page: Page) {
  const cards = page.getByRole("button", { name: / details$/ });
  await expect(cards.first()).toBeVisible();
  const more = page.getByRole("button", { name: "View more" });
  while (await more.isVisible()) {
    const before = await cards.count();
    await more.click();
    await expect.poll(() => cards.count()).toBeGreaterThan(before);
  }
}

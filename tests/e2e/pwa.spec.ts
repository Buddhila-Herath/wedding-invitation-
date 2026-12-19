import { expect, test } from "@playwright/test";
import { ADMIN } from "./env";

/** The installable app: manifest, service worker, offline behaviour and the notification switch. */
test("the app can be installed: manifest and icons are served", async ({ request }) => {
  const response = await request.get("/manifest.webmanifest");
  expect(response.ok()).toBeTruthy();
  const manifest = await response.json();
  expect(manifest).toMatchObject({ display: "standalone", name: "Invitation Sites", short_name: "Invitations", theme_color: "#302B22" });
  for (const icon of manifest.icons) expect((await request.get(icon.src)).ok(), icon.src).toBeTruthy();
  const sw = await request.get("/sw.js");
  expect(sw.headers()["cache-control"]).toContain("no-cache");
});

test("the service worker installs, keeps public pages for offline, and never shows private pages offline", async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/templates");
  await expect(page.getByRole("heading", { name: "Invitation templates" })).toBeVisible();
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  // The first page load happened before the worker took control; load once more so it is cached.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Invitation templates" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Invitation templates" })).toBeVisible();
  await page.goto("/couple/dashboard");
  await expect(page.getByRole("heading", { name: "You are offline" })).toBeVisible();
  await page.goto("/admin/payments");
  await expect(page.getByRole("heading", { name: "You are offline" })).toBeVisible();
  const cached = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (key) => (await (await caches.open(key)).keys()).map((item) => new URL(item.url).pathname)))).flat());
  expect(cached.filter((path) => /^\/(api|admin|couple|invite)(\/|$)/.test(path))).toEqual([]);
  await context.setOffline(false);
  await context.close();
});

test("the admin can turn on notifications for this device", async ({ browser, browserName }) => {
  const context = await browser.newContext();
  await context.grantPermissions(["notifications"]);
  const page = await context.newPage();
  await page.goto("/admin/login");
  await page.locator("#admin-email").fill(ADMIN.email);
  await page.locator("#admin-password").fill(ADMIN.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("link", { name: "Payments" })).toBeVisible();
  await page.goto("/admin/payments");
  // Headless Chromium reports notifications as blocked and has no push service, so this checks that the
  // switch appears and reacts sensibly. Real delivery is covered by the integration test with a fake push service.
  const enable = page.getByRole("button", { name: "Enable notifications" });
  const blocked = page.getByText("Notifications are blocked for this site.");
  await expect(enable.or(blocked)).toBeVisible();
  if (await enable.isVisible()) {
    await enable.click();
    await expect(page.getByRole("button", { name: /Notifications on/ }).or(page.getByRole("alert")).or(blocked)).toBeVisible();
  }
  test.info().annotations.push({ type: "browser", description: browserName });
  await context.close();
});

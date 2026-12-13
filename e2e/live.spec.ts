import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { ADMIN } from "./env";

/**
 * Live notifications: with both dashboards open and never reloaded, the admin hears about a new
 * receipt and the couple hears about the approval, through the WebSocket server.
 */
test.describe.configure({ mode: "serial" });
const password = "LiveTest-2027-pass";
let admin: Page;
let couple: Page;

test.beforeAll(async ({ browser }) => {
  admin = await (await browser.newContext()).newPage();
  couple = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
});

test("both dashboards connect live", async () => {
  await admin.goto("/admin/login");
  await admin.locator("#admin-email").fill(ADMIN.email);
  await admin.locator("#admin-password").fill(ADMIN.password);
  await admin.getByRole("button", { name: "Sign in" }).click();
  await expect(admin.getByRole("link", { name: "Payments" })).toBeVisible();
  // A free template would unlock straight away, so make sure the one we pick has a price.
  const saved = await admin.request.put("/api/admin/templates/sage-leaf", { headers: { origin: new URL(admin.url()).origin }, data: { name: "Sage Leaf", description: "", theme: "garden", sections: ["hero", "details", "invitation"], category: "Nature", price: 9000 } });
  expect(saved.ok()).toBeTruthy();
  await admin.goto("/admin/payments");
  await expect(admin.getByTestId("live-status")).toHaveText(/Live updates on/);

  await couple.goto("/couple/register");
  await couple.locator("input[name=groomName]").fill("Ravi");
  await couple.locator("input[name=brideName]").fill("Dilini");
  await couple.locator("input[name=email]").fill(`ravi-${Date.now()}@example.test`);
  await couple.locator("input[name=password]").fill(password);
  await couple.locator("input[name=confirmPassword]").fill(password);
  await couple.getByRole("button", { name: "Create account" }).click();
  await expect(couple.getByRole("heading", { name: "Choose your template" })).toBeVisible();
  await couple.getByRole("listitem").filter({ hasText: "Sage Leaf" }).getByRole("button", { name: "Select" }).click();
  await expect(couple.getByRole("heading", { name: "Pay for your template" })).toBeVisible();
  await expect(couple.getByTestId("live-status")).toHaveText(/Live updates on/);
});

test("the admin sees a new receipt at once, without reloading", async () => {
  const receipt = await sharp({ create: { width: 300, height: 400, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();
  await couple.locator("#receipt").setInputFiles({ name: "slip.jpg", mimeType: "image/jpeg", buffer: receipt });
  await expect(admin.getByText("New Payment Received. Ravi & Dilini selected Sage Leaf Wedding Template.")).toBeVisible();
  await expect(admin.getByRole("tab", { name: /waiting/ })).toBeVisible();
  await expect(admin.getByRole("listitem").filter({ hasText: "Ravi & Dilini" })).toBeVisible();
  // The pop-up's own "View Payment" button opens that payment's review straight away.
  await admin.getByRole("status").filter({ hasText: "Ravi & Dilini" }).getByRole("link", { name: "View Payment" }).click();
  await expect(admin.getByRole("dialog", { name: "Ravi & Dilini" })).toBeVisible();
  await expect(admin.getByRole("dialog").getByRole("img", { name: "Payment receipt" })).toBeVisible();
  await admin.getByRole("dialog").getByRole("button", { name: "Close" }).click();
});

test("the couple sees the approval at once, without reloading", async () => {
  await admin.getByRole("listitem").filter({ hasText: "Ravi & Dilini" }).getByRole("button", { name: "View payment" }).click();
  await admin.getByRole("button", { name: "Approve Payment" }).click();
  await admin.getByRole("alertdialog").getByRole("button", { name: "Approve" }).click();
  await expect(couple.getByText("Your payment has been approved. Your “Sage Leaf” wedding template is now unlocked.")).toBeVisible();
  await expect(couple.getByRole("tab", { name: "Guests & Invitations" })).toBeVisible();
});

test("the sound setting is remembered and the test button works", async () => {
  const toggle = couple.getByRole("checkbox", { name: "Enable notification sound" });
  await expect(toggle).toBeChecked();
  await toggle.uncheck();
  await couple.reload();
  await expect(couple.getByRole("checkbox", { name: "Enable notification sound" })).not.toBeChecked();
  await couple.getByRole("checkbox", { name: "Enable notification sound" }).check();
  await couple.getByRole("button", { name: "Test sound" }).click();
  await expect(couple.getByText(/blocked the sound/)).toHaveCount(0);
});

test("guest replies and wishes appear on the open dashboard at once, with one reload each", async ({ browser }) => {
  // Wishes on, a guest added; from here the couple's page is never reloaded.
  const wall = couple.getByRole("checkbox", { name: /Show a wishes wall/ });
  if (!await wall.isChecked()) await wall.click();
  await expect(wall).toBeChecked();
  await couple.getByRole("textbox", { name: "Guest name" }).fill("Live Guest");
  await couple.getByRole("button", { name: "Add and create invitation" }).click();
  const link = await couple.getByRole("textbox", { name: "Invitation link" }).inputValue();
  await expect(couple.getByRole("button", { name: "Coming (0)", exact: true })).toBeVisible();

  let reloads = 0;
  couple.on("request", (request) => { if (request.method() === "GET" && new URL(request.url()).pathname === "/api/couple/me") reloads += 1; });

  const guest = await (await browser.newContext()).newPage();
  await guest.goto(link);
  const open = guest.getByRole("button", { name: /open/i }).first();
  if (await open.isVisible().catch(() => false)) await open.click();
  const form = guest.locator("form").filter({ has: guest.getByRole("button", { name: "Send reply" }) });
  await form.getByRole("button", { name: "Joyfully accept" }).click();
  await form.getByLabel(/Message for the couple/).fill("See you there!");
  await form.getByRole("button", { name: "Send reply" }).click();
  await expect(guest.getByText(/Your reply is saved/)).toBeVisible();

  // Counts, the guest's row and the message update without a reload.
  await expect(couple.getByRole("button", { name: "Coming (1)", exact: true })).toBeVisible();
  await expect(couple.getByRole("button", { name: "No reply (0)", exact: true })).toBeVisible();
  await expect(couple.getByText("“See you there!”")).toHaveCount(2);
  await expect.poll(() => reloads).toBe(1);

  const wish = guest.getByRole("textbox", { name: /wish/i }).first();
  await wish.fill("Wishing you both every happiness!");
  await guest.getByRole("button", { name: /wish/i }).last().click();
  await expect(couple.getByText("“Wishing you both every happiness!”")).toBeVisible();
  await expect.poll(() => reloads).toBe(2);
  // No loop: nothing else reloads afterwards.
  await couple.waitForTimeout(1500);
  expect(reloads).toBe(2);
  await guest.context().close();
});

import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { ADMIN } from "./env";

/** Sign-up first, the business dashboard's numbers, and the owner's guest overview. */
test.describe.configure({ mode: "serial" });
const SHOTS = process.env.SHOTS;
const account = { name: "Chart Host", email: `charts-${Date.now()}@example.test`, password: "Charts-and-graphs-2027" };
let admin: Page;
let host: Page;
let before = { revenue: 0, sales: 0 };

const numbers = async () => (await (await admin.request.get("/api/admin/analytics")).json()).data;

test.beforeAll(async ({ browser }) => {
  admin = await (await browser.newContext()).newPage();
  host = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await admin.goto("/admin/login");
  await admin.locator("#admin-email").fill(ADMIN.email);
  await admin.locator("#admin-password").fill(ADMIN.password);
  await admin.getByRole("button", { name: "Sign in" }).click();
  await expect(admin.getByRole("link", { name: "Dashboard" })).toBeVisible();
  before = await numbers();
});

test("a new visitor who selects a template or a custom path is asked to create an account", async () => {
  await host.goto("/couple/custom?path=build");
  await expect(host).toHaveURL(/\/couple\/register/);
  await host.goto("/templates?template=gig-poster");
  await host.getByRole("dialog").getByRole("link", { name: "Select Template" }).click();
  await expect(host.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await expect(host.getByRole("link", { name: "Sign in" })).toBeVisible();
  await host.getByText("Event Organizer", { exact: true }).click();
  await host.locator("input[name=organizerName]").fill(account.name);
  await host.locator("input[name=email]").fill(account.email);
  await host.locator("input[name=password]").fill(account.password);
  await host.locator("input[name=confirmPassword]").fill(account.password);
  await host.getByRole("button", { name: "Create account" }).click();
  await expect(host.getByRole("heading", { name: "Pay for your template" })).toBeVisible();
});

test("signing up again with the same email says to sign in, and keeps the email", async ({ browser }) => {
  const again = await (await browser.newContext()).newPage();
  await again.goto("/couple/register");
  await again.getByText("Event Organizer", { exact: true }).click();
  await again.locator("input[name=organizerName]").fill("Someone");
  await again.locator("input[name=email]").fill(account.email);
  await again.locator("input[name=password]").fill(account.password);
  await again.locator("input[name=confirmPassword]").fill(account.password);
  await again.getByRole("button", { name: "Create account" }).click();
  await expect(again.getByText("You already have an account.")).toBeVisible();
  await again.getByRole("link", { name: "Sign in to continue" }).click();
  await expect(again.locator("input[name=email]")).toHaveValue(account.email);
  await again.context().close();
});

test("an approved payment shows in the business dashboard", async () => {
  const receipt = await sharp({ create: { width: 300, height: 400, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();
  await host.locator("#receipt").setInputFiles({ name: "slip.jpg", mimeType: "image/jpeg", buffer: receipt });
  await expect(host.getByText(/Pending verification/)).toBeVisible();
  await admin.goto("/admin/payments");
  await admin.getByRole("listitem").filter({ hasText: account.name }).getByRole("button", { name: "View payment" }).click();
  await admin.getByRole("button", { name: "Approve Payment" }).click();
  await admin.getByRole("alertdialog").getByRole("button", { name: "Approve" }).click();
  await expect(admin.getByText(/Payment approved/).first()).toBeVisible();

  const after = await numbers();
  expect(after.sales).toBe(before.sales + 1);
  expect(after.revenue).toBe(before.revenue + 12000);
  await admin.goto("/admin/dashboard");
  await expect(admin.getByRole("heading", { name: "Business dashboard" })).toBeVisible();
  await expect(admin.getByRole("region", { name: "Best-selling templates" })).toContainText("Gig Poster");
  await admin.getByRole("combobox", { name: "Period" }).selectOption("30");
  await expect(admin.getByText("Money received", { exact: true })).toBeVisible();
  if (SHOTS) await admin.screenshot({ path: `${SHOTS}/dashboard-admin.png`, fullPage: true });
  // Owners and strangers cannot read the business numbers.
  expect((await host.request.get("/api/admin/analytics")).status()).toBe(401);
});

test("the owner sees accepted, declined and waiting guests", async ({ browser }) => {
  await host.reload();
  const headers = { origin: new URL(host.url()).origin };
  const links: string[] = [];
  for (const name of ["Asha", "Binu", "Chamari"]) {
    const added = await host.request.post("/api/couple/me", { headers, data: { guestType: "individual", primaryGuestName: name } });
    expect(added.status(), await added.text()).toBe(201);
    links.push((await added.json()).data.invitationUrl.split("/").pop());
  }
  const guest = await (await browser.newContext()).newPage();
  for (const [token, attending] of [[links[0], "accepted"], [links[1], "declined"]]) {
    const reply = await guest.request.post(`/api/invitations/${token}/rsvp`, { headers, data: { attending: attending === "accepted", count: 1, message: "" } });
    expect(reply.status(), await reply.text()).toBe(200);
  }
  await guest.context().close();

  await host.getByRole("tab", { name: "Overview" }).click();
  const replies = host.getByRole("region", { name: "Replies", exact: true });
  await expect(replies).toContainText("Accepted1");
  await expect(replies).toContainText("Declined1");
  await expect(replies).toContainText("No reply yet1");
  expect(await host.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  if (SHOTS) await host.screenshot({ path: `${SHOTS}/dashboard-owner.png`, fullPage: true });
});

test("the owner's guest list comes a page at a time, with totals for everyone", async () => {
  const headers = { origin: new URL(host.url()).origin };
  for (let index = 0; index < 20; index += 1) {
    const added = await host.request.post("/api/couple/me", { headers, data: { guestType: "individual", primaryGuestName: `Paged Guest ${index}` } });
    expect(added.status()).toBe(201);
  }
  await host.reload();
  const pages = host.getByRole("navigation", { name: "Pages" });
  await expect(pages).toContainText("Page 1 of 2");
  await expect(host.getByRole("button", { name: "All (23)" })).toBeVisible();
  await pages.getByRole("button", { name: "Next" }).click();
  await expect(pages).toContainText("Page 2 of 2");
  // Asha was added first, so sits on the last page; searching finds her from anywhere.
  await pages.getByRole("button", { name: "Previous" }).click();
  await host.getByRole("textbox", { name: "Search guests", exact: true }).fill("Asha");
  await expect(host.getByRole("button", { name: "Edit Asha" })).toBeVisible();
  await expect(host.getByRole("button", { name: /^Edit Paged/ })).toHaveCount(0);
});

/** Four minutes of stereo sound, far over the 4 MB limit until it is compressed. */
function longWav(seconds: number) {
  const data = seconds * 44100 * 4;
  const wav = Buffer.alloc(44 + data);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + data, 4); wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(44100, 24);
  wav.writeUInt32LE(44100 * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(data, 40);
  for (let at = 44; at < wav.length; at += 4) wav.writeInt16LE(Math.round(Math.sin(at / 50) * 8000), at);
  return wav;
}

test("a big song is compressed in the browser, and a big photo is shrunk by the server", async () => {
  const { data } = await (await admin.request.get("/api/admin/weddings")).json();
  await admin.goto(`/admin/weddings/${data.weddings[0].id}`);
  test.setTimeout(180_000);
  await admin.getByRole("button", { name: "Wedding details" }).click();
  await admin.getByText("Photo gallery and music").click();
  const saved = admin.waitForResponse((response) => response.url().endsWith("/api/admin/audio"));
  await admin.getByLabel(/Or upload your own song/).setInputFiles({ name: "long.mp3", mimeType: "audio/mpeg", buffer: longWav(150) });
  const reply = await saved;
  expect(reply.status(), await reply.text()).toBe(201);
  const file = await admin.request.get((await reply.json()).data.url);
  expect(file.headers()["content-type"]).toBe("audio/mpeg");
  const size = (await file.body()).length;
  expect(size).toBeLessThan(4 * 1024 * 1024);
  // 150 seconds at 128 kbit/s is about 2.4 MB; the source was 25 MB.
  expect(size).toBeGreaterThan(1024 * 1024);

  const big = await sharp({ create: { width: 4000, height: 3000, channels: 3, background: "#336699" } }).jpeg().toBuffer();
  const uploaded = await admin.request.post("/api/admin/images", { headers: { origin: new URL(admin.url()).origin, "content-type": "image/jpeg" }, data: big });
  expect(uploaded.status()).toBe(201);
  const url: string = (await uploaded.json()).data.url;
  const meta = await sharp(await (await admin.request.get(url)).body()).metadata();
  expect([meta.width, meta.height]).toEqual([1600, 1200]);
});

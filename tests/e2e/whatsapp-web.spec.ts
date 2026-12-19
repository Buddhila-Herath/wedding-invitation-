import { expect, request as playwrightRequest, test, type APIRequestContext, type Page } from "@playwright/test";
import mongoose from "mongoose";
import sharp from "sharp";
import { ADMIN, E2E_DB_URI, E2E_PORT } from "./env";

/**
 * WhatsApp through the linked number: the admin page (worker off, QR code, linked), the default wording,
 * and a couple's journey (queue a message, see it waiting, write their own wording, see it sent).
 * The worker itself is not started; the test plays its part by writing the same records it would.
 */
test.describe.configure({ mode: "serial" });
const BASE = `http://localhost:${E2E_PORT}`;
const PASSWORD = "Whatsapp-Test-2027";
const email = `whatsapp-${Date.now()}@example.test`;
const LIMITS = { dailyCap: 100, avgGapS: 60, restEvery: 15, restAvgS: 450, sendFrom: 8, sendUntil: 21, timeZone: "Asia/Colombo" };

let admin: APIRequestContext;
let couple: APIRequestContext;
let adminPage: Page;
let couplePage: Page;
let beat: NodeJS.Timeout | undefined;
let guestId = "";

const sessions = () => mongoose.connection.db!.collection("whatsapp_session");
const jobs = () => mongoose.connection.db!.collection("whatsapp_jobs");
/** The worker's records, as the worker would write them. */
const session = (fields: Record<string, unknown>) => sessions().updateOne({ _id: "primary" as never }, { $set: { heartbeatAt: new Date(), limits: LIMITS, ...fields } }, { upsert: true });

test.beforeAll(async ({ browser }) => {
  await mongoose.connect(E2E_DB_URI);
  admin = await playwrightRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE } });
  expect((await admin.post("/api/auth/login", { data: { email: ADMIN.email, password: ADMIN.password } })).status()).toBe(200);
  expect((await admin.put("/api/admin/templates/whatsapp-test", { data: { name: "WhatsApp Test", description: "For tests", theme: "rose", sections: ["hero", "details", "invitation"], category: "Test", price: 5000 } })).status()).toBe(200);

  couple = await playwrightRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE } });
  expect((await couple.post("/api/couple-auth/register", { data: { groomName: "Kasun", brideName: "Nadeesha", email, password: PASSWORD, confirmPassword: PASSWORD } })).status()).toBe(201);
  expect((await couple.post("/api/account/wedding", { data: { templateId: "whatsapp-test" } })).status()).toBe(201);
  const receipt = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();
  const payment = (await (await couple.post("/api/account/payments", { data: receipt, headers: { "content-type": "image/jpeg" } })).json()).data.payment;
  expect((await admin.post(`/api/admin/payments/${payment.id}/approve`, { data: {} })).status()).toBe(200);
  const created = await couple.post("/api/couple/me", { data: { guestType: "individual", primaryGuestName: "Sandun", phone: "+94771234567" } });
  expect(created.status()).toBe(201);
  guestId = (await created.json()).data.guest.id;

  adminPage = await (await browser.newContext({ storageState: await admin.storageState(), viewport: { width: 1100, height: 900 } })).newPage();
  couplePage = await (await browser.newContext({ storageState: await couple.storageState(), viewport: { width: 1100, height: 1000 } })).newPage();
});

test.afterAll(async () => {
  if (beat) clearInterval(beat);
  await sessions().deleteMany({});
  await mongoose.disconnect();
  await admin?.dispose();
  await couple?.dispose();
});

test("the admin page says the worker is off, then shows the QR code, then the linked number", async () => {
  await adminPage.goto("/admin/whatsapp");
  await expect(adminPage.getByRole("heading", { name: "WhatsApp" })).toBeVisible();
  await expect(adminPage.getByText("Use a number you can afford to lose.")).toBeVisible();
  await expect(adminPage.getByText("Sending worker is not running")).toBeVisible();
  await expect(adminPage.getByText("npm run whatsapp:local")).toBeVisible();

  // The worker starts and asks for a scan. The code is a one-time image for this signed-in admin only.
  await session({ state: "qr", qr: "2@e2e-fake-qr", qrAt: new Date() });
  await expect(adminPage.getByRole("img", { name: "WhatsApp link QR code" })).toBeVisible({ timeout: 20_000 });
  await expect(adminPage.getByText("Link a device")).toBeVisible();
  expect(await adminPage.content()).not.toContain("e2e-fake-qr");

  // Scanned: the code goes away and the number shows.
  await sessions().updateOne({ _id: "primary" as never }, { $set: { state: "ready", number: "94770000000", heartbeatAt: new Date() }, $unset: { qr: "", qrAt: "" } });
  await expect(adminPage.getByText("Linked and sending")).toBeVisible({ timeout: 20_000 });
  await expect(adminPage.getByText("+94770000000")).toBeVisible();
  await expect(adminPage.getByRole("img", { name: "WhatsApp link QR code" })).toHaveCount(0);
  await expect(adminPage.getByText("08:00–21:00")).toBeVisible();

  // Pausing is a request the worker acts on.
  await adminPage.getByRole("button", { name: "Pause sending" }).click();
  await expect(adminPage.getByText("Pausing…")).toBeVisible();
  await expect.poll(async () => (await sessions().findOne({ _id: "primary" as never }))?.command).toBe("pause");
  await sessions().updateOne({ _id: "primary" as never }, { $unset: { command: "" }, $set: { state: "ready" } });
});

test("the admin sets the default wording per language, with a preview, and bad wording is refused", async () => {
  await adminPage.goto("/admin/whatsapp");
  await adminPage.getByRole("tab", { name: "Message wording" }).click();
  const box = adminPage.getByLabel("Invitation message (English)");
  await box.fill("Greetings {guest}, join {couple}: {link}");
  await expect(adminPage.getByLabel("Message preview").first()).toContainText("Greetings Sandun, join Kasun & Nadeesha: https://your-site.com/invite/");
  await adminPage.getByRole("button", { name: "Save wording" }).click();
  await expect(adminPage.getByText("WhatsApp wording saved.")).toBeVisible();

  await box.fill("This one forgot the link");
  await adminPage.getByRole("button", { name: "Save wording" }).click();
  await expect(adminPage.getByText(/must include \{link\}/)).toBeVisible();

  // The saved wording comes back after a reload; Sinhala keeps its own built-in text.
  await adminPage.reload();
  await adminPage.getByRole("tab", { name: "Message wording" }).click();
  await expect(adminPage.getByLabel("Invitation message (English)")).toHaveValue("Greetings {guest}, join {couple}: {link}");
  await adminPage.getByRole("tab", { name: /සිංහල/ }).click();
  await expect(adminPage.getByLabel(/Invitation message \(සිංහල/)).toHaveValue("");
});

test("a couple queues a WhatsApp message, writes their own wording, and sees it go out", async () => {
  beat = setInterval(() => { void session({ state: "ready", number: "94770000000" }); }, 5000);
  await session({ state: "ready", number: "94770000000" });
  await couplePage.goto("/couple/dashboard");
  await couplePage.getByRole("tab", { name: "Guests & Invitations" }).click();
  await couplePage.getByRole("button", { name: "Send invitations or reminders" }).click();
  await expect(couplePage.getByText(/WhatsApp messages go out one at a time, between 08:00 and 21:00/)).toBeVisible();
  await expect(couplePage.getByRole("radio", { name: "WhatsApp" })).toBeEnabled();

  // Their own words first, so the queued message uses them.
  await couplePage.getByRole("button", { name: "Edit my WhatsApp message wording" }).click();
  await expect(couplePage.getByLabel("Invitation message", { exact: true })).toHaveAttribute("placeholder", /Greetings \{guest\}, join \{couple\}: \{link\}/);
  await couplePage.getByLabel("Invitation message", { exact: true }).fill("With love from {couple} to {guest}: {link}");
  await expect(couplePage.getByLabel("Invitation message preview")).toContainText("With love from Kasun & Nadeesha to Sandun: https://your-site.com/invite/");
  await couplePage.getByRole("button", { name: "Save my wording" }).click();
  await expect(couplePage.getByText(/Your WhatsApp wording is saved/)).toBeVisible();

  await couplePage.getByRole("checkbox", { name: /Sandun/ }).check();
  await couplePage.getByRole("button", { name: "Send to 1 of 1 selected" }).click();
  await expect(couplePage.getByText(/go out one at a time with pauses/)).toBeVisible();
  await couplePage.getByRole("button", { name: "Queue" }).click();
  await expect(couplePage.getByText(/WhatsApp: 0 sent, 1 queued, 0 failed/)).toBeVisible();
  await expect(couplePage.getByText("WhatsApp queued").first()).toBeVisible();
  await expect(couplePage.getByText(/1 of yours is waiting/)).toBeVisible();

  const job = await jobs().findOne({ guestId });
  expect(job?.status).toBe("queued");
  expect(job?.text).toMatch(/^With love from Kasun & Nadeesha to Sandun: https?:\/\//);

  // The worker sends it: the same records it writes. The open page notices on its own.
  await jobs().updateOne({ _id: job!._id }, { $set: { status: "sent", text: "", finishedAt: new Date() } });
  await mongoose.connection.db!.collection("guests").updateOne({ _id: new mongoose.Types.ObjectId(guestId) }, { $set: { whatsAppSentTo: "+94771234567" }, $unset: { whatsAppQueuedTo: "" } });
  await expect(couplePage.getByText("WhatsApp sent").first()).toBeVisible({ timeout: 30_000 });
  await expect(couplePage.getByText("WhatsApp queued")).toHaveCount(0);
});

test("while the number is not linked, WhatsApp is switched off and says why", async () => {
  if (beat) clearInterval(beat);
  beat = undefined;
  await sessions().updateOne({ _id: "primary" as never }, { $set: { state: "disconnected", heartbeatAt: new Date() } });
  await couplePage.goto("/couple/dashboard");
  await couplePage.getByRole("tab", { name: "Guests & Invitations" }).click();
  await couplePage.getByRole("button", { name: "Send invitations or reminders" }).click();
  await expect(couplePage.getByText(/WhatsApp is not linked right now/)).toBeVisible();
  await expect(couplePage.getByRole("radio", { name: "WhatsApp" })).toHaveCount(0);
  await expect(couplePage.getByRole("button", { name: /^Send to/ })).toHaveCount(0);
});

import { expect, request as playwrightRequest, test, type APIRequestContext } from "@playwright/test";
import sharp from "sharp";
import { ADMIN, E2E_PORT } from "./env";

/**
 * Access control, role by role: anonymous visitor, couple A, couple B, unpaid couple C, guest of A,
 * and the admin. Every ID and private link of couple A is collected, then every other role tries to
 * read or change it by putting that ID in a URL, a query string or a request body.
 */
test.describe.configure({ mode: "serial" });

const BASE = `http://localhost:${E2E_PORT}`;
const PASSWORD = "Access-Test-2027";
const stamp = Date.now();
type Actor = { api: APIRequestContext; email: string };
const A = { email: `a-${stamp}@example.test`, groom: "Asanka", bride: "Amaya" };
const B = { email: `b-${stamp}@example.test`, groom: "Bimal", bride: "Bhagya" };
const C = { email: `c-${stamp}@example.test`, groom: "Chamara", bride: "Chathu" };

let admin: APIRequestContext;
let anon: APIRequestContext;
let a: Actor;
let b: Actor;
let c: Actor;
const ids: Record<string, string> = {};
let receipt: Buffer;

// Test helper: API answers are checked field by field below, so they are left untyped here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const json = async (response: Awaited<ReturnType<APIRequestContext["get"]>>): Promise<any> => {
  try { return await response.json(); } catch { return null; }
};
const newApi = () => playwrightRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE } });

async function signUp(person: typeof A): Promise<Actor> {
  const api = await newApi();
  const response = await api.post("/api/couple-auth/register", { data: { groomName: person.groom, brideName: person.bride, email: person.email, password: PASSWORD, confirmPassword: PASSWORD } });
  expect(response.status(), "sign up").toBe(201);
  return { api, email: person.email };
}

async function buyTemplate(actor: Actor, approve: boolean) {
  expect((await actor.api.post("/api/account/wedding", { data: { templateId: "access-test" } })).status()).toBe(201);
  const upload = await actor.api.post("/api/account/payments", { data: receipt, headers: { "content-type": "image/jpeg" } });
  expect(upload.status(), "receipt").toBe(201);
  const payment = (await json(upload)).data.payment;
  if (approve) expect((await admin.post(`/api/admin/payments/${payment.id}/approve`, { data: {} })).status()).toBe(200);
  return payment.id as string;
}

test.beforeAll(async () => {
  receipt = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#eeeeee" } }).jpeg().toBuffer();
  admin = await newApi();
  expect((await admin.post("/api/auth/login", { data: { email: ADMIN.email, password: ADMIN.password } })).status()).toBe(200);
  expect((await admin.put("/api/admin/templates/access-test", { data: { name: "Access Test", description: "", theme: "classic", sections: ["hero", "details", "invitation"], category: "Test", price: 15000 } })).status()).toBe(200);
  anon = await newApi();

  a = await signUp(A);
  b = await signUp(B);
  c = await signUp(C);
  ids.paymentA = await buyTemplate(a, true);
  ids.paymentB = await buyTemplate(b, true);
  ids.paymentC = await buyTemplate(c, false);

  const accountA = (await json(await a.api.get("/api/account"))).data;
  ids.weddingA = accountA.wedding.id;
  ids.slugA = accountA.wedding.slug;
  ids.coupleA = accountA.couple.id;
  const accountC = (await json(await c.api.get("/api/account"))).data;
  ids.weddingC = accountC.wedding.id;
  ids.slugC = accountC.wedding.slug;
  const payments = (await json(await admin.get("/api/admin/payments?status=all"))).data.payments;
  ids.receiptA = payments.find((item: { id: string }) => item.id === ids.paymentA).receiptUrl;

  // Couple A: a guest, wishes switched on, a wish from that guest, and a photo.
  const guest = (await json(await a.api.post("/api/couple/me", { data: { guestType: "individual", primaryGuestName: "Sandun", email: "", phone: "" } }))).data;
  ids.guestA = guest.guest.id;
  ids.guestTokenA = new URL(guest.invitationUrl).pathname.split("/").pop()!;
  expect((await a.api.patch("/api/couple/me", { data: { wishesEnabled: true } })).status()).toBe(200);
  const guestApi = await newApi();
  expect((await guestApi.post(`/api/invitations/${ids.guestTokenA}/wish`, { data: { message: "Congratulations!" } })).status()).toBe(200);
  ids.wishA = (await json(await a.api.get("/api/couple/me"))).data.wishes[0].id;
  // Couple B also has a guest, to check B's list stays B's.
  ids.guestB = (await json(await b.api.post("/api/couple/me", { data: { guestType: "individual", primaryGuestName: "Bandula", email: "", phone: "" } }))).data.guest.id;
  // Receipt ids live only on the server; the couple's own receipt route uses them.
  const receiptRecord = await admin.get(ids.receiptA);
  expect(receiptRecord.status()).toBe(200);
});

test.afterAll(async () => {
  for (const context of [admin, anon, a?.api, b?.api, c?.api]) await context?.dispose();
});

test("anonymous visitors cannot reach any private data, whatever ID they put in the URL", async () => {
  const denied = [
    ["/api/account", 401], ["/api/couple/me", 404], ["/api/couple/me/wedding", 403], ["/api/couple/me/export", 404],
    ["/api/admin/payments", 401], ["/api/admin/couples", 401], ["/api/admin/weddings", 401],
    [`/api/admin/weddings/${ids.weddingA}`, 401], [`/api/admin/guests?weddingId=${ids.weddingA}`, 401],
    [`/api/admin/guests/${ids.guestA}?weddingId=${ids.weddingA}`, 401], [ids.receiptA, 401],
    ["/api/admin/payment-settings", 401], ["/api/admin/security", 401], ["/api/realtime/token", 401],
  ] as const;
  for (const [path, status] of denied) expect((await anon.get(path)).status(), path).toBe(status);
  expect((await anon.post(`/api/admin/payments/${ids.paymentC}/approve`, { data: {} })).status()).toBe(401);
  expect((await anon.delete(`/api/couple/me/wishes/${ids.wishA}`)).status()).toBe(403);
});

test("couple B cannot read or change couple A's guests, wishes, receipts or site by changing IDs", async () => {
  // Couple routes never take a wedding from the URL or body: B always gets B.
  for (const path of [`/api/couple/me?weddingId=${ids.weddingA}`, `/api/couple/me?wedding=${ids.weddingA}`, `/api/couple/${ids.weddingA}`]) {
    const body = await json(await b.api.get(path));
    expect(JSON.stringify(body ?? {}), path).not.toContain("Sandun");
  }
  const guestPath = `/api/couple/me/guests/${ids.guestA}`;
  expect((await b.api.patch(guestPath, { data: { guestType: "individual", primaryGuestName: "Hacked", email: "", phone: "" } })).status()).toBe(404);
  expect((await b.api.post(guestPath)).status(), "new link for A's guest").toBe(404);
  expect((await b.api.delete(guestPath)).status()).toBe(404);
  expect((await b.api.delete(`/api/couple/me/wishes/${ids.wishA}`)).status()).toBe(404);
  expect((await b.api.get(`/api/account/receipts/${ids.paymentA}`)).status()).toBe(404);
  expect((await b.api.get(ids.receiptA)).status(), "admin receipt route").toBe(401);

  // Smuggling A's IDs into B's own website save changes only B.
  const own = (await json(await b.api.get("/api/couple/me/wedding"))).data.wedding;
  // Unknown ownership fields are refused outright ...
  expect((await b.api.put("/api/couple/me/wedding", { data: { ...own, _id: ids.weddingA, coupleId: ids.coupleA, venueName: "Changed by B" } })).status()).toBe(400);
  // ... and the id / slug the form carries are ignored: the wedding always comes from B's session.
  const sneaky = { ...own, id: ids.weddingA, slug: ids.slugA, templateId: "classic-gold", venueName: "Changed by B" };
  expect((await b.api.put("/api/couple/me/wedding", { data: sneaky })).status()).toBe(200);
  const siteA = (await json(await anon.get(`/api/wedding/${ids.slugA}`))).data.wedding;
  expect(siteA.venueName).not.toBe("Changed by B");
  expect((await json(await b.api.get("/api/couple/me/wedding"))).data.wedding.venueName).toBe("Changed by B");

  // A's guest is untouched and A still sees exactly their own list.
  const listA = (await json(await a.api.get("/api/couple/me"))).data;
  expect(listA.guests.map((guest: { primaryGuestName: string }) => guest.primaryGuestName)).toEqual(["Sandun"]);
  expect(JSON.stringify(listA)).not.toContain("Bandula");
});

test("couples cannot use admin routes, even with their own session or a forged role", async () => {
  for (const path of ["/api/admin/payments", "/api/admin/couples", `/api/admin/weddings/${ids.weddingA}`, `/api/admin/guests?weddingId=${ids.weddingA}`]) {
    expect((await b.api.get(path)).status(), path).toBe(401);
  }
  expect((await c.api.post(`/api/admin/payments/${ids.paymentC}/approve`, { data: {} })).status(), "approve own payment").toBe(401);
  expect((await b.api.put("/api/admin/templates/access-test", { data: { name: "x", description: "", theme: "classic", sections: ["hero"], price: 0 } })).status()).toBe(401);
  expect((await b.api.patch(`/api/admin/couples/${ids.coupleA}`, { data: { status: "blocked" } })).status()).toBe(401);

  // A couple's signed token placed in the admin cookie is still refused (role is checked, not just the signature).
  const state = await b.api.storageState();
  const coupleToken = state.cookies.find((cookie) => /wedding_couple_access$/.test(cookie.name))!.value;
  const forged = await playwrightRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE, cookie: `__Host-wedding_admin_access=${coupleToken}; wedding_admin_access=${coupleToken}` } });
  expect((await forged.get("/api/admin/payments")).status()).toBe(401);
  await forged.dispose();
});

test("couples cannot pay less, unlock themselves or take another account's fields when signing up", async () => {
  const sneaky = await newApi();
  const response = await sneaky.post("/api/couple-auth/register", { data: { groomName: "X", brideName: "Y", email: `x-${stamp}@example.test`, password: PASSWORD, confirmPassword: PASSWORD, status: "active", weddingId: ids.weddingA } });
  expect(response.status(), "extra fields refused").toBe(400);
  await sneaky.dispose();

  // The unpaid couple stays locked whatever they try.
  expect((await c.api.get("/api/couple/me")).status()).toBe(404);
  expect((await c.api.put("/api/couple/me/wedding", { data: {} })).status()).toBe(403);
  expect((await c.api.post("/api/couple/me/images", { data: receipt, headers: { "content-type": "image/jpeg" } })).status()).toBe(403);
  expect((await c.api.post("/api/account/wedding", { data: { templateId: "classic-gold" } })).status(), "switch while pending").toBe(409);
  // The amount always comes from the template price, never from the request.
  const payments = (await json(await admin.get("/api/admin/payments?status=all"))).data.payments;
  expect(payments.find((item: { id: string }) => item.id === ids.paymentC).amount).toBe(15000);
});

test("unpaid sites and their data stay hidden from the public", async () => {
  expect((await anon.get(`/api/wedding/${ids.slugC}`)).status()).toBe(404);
  expect((await anon.get(`/api/wishes?wedding=${ids.weddingC}`)).status()).toBe(200);
  expect((await json(await anon.get(`/api/wishes?wedding=${ids.weddingC}`))).data.wishes).toEqual([]);
  expect((await anon.get(`/api/wedding/${ids.slugA}`)).status(), "paid site is public").toBe(200);
});

test("guest links: only the exact secret link works, and it shows only that wedding", async () => {
  const guest = await newApi();
  const mine = await json(await guest.get(`/api/invitations/${ids.guestTokenA}`));
  expect(mine.data.guest.greeting).toBe("Dear Sandun,");
  const altered = ids.guestTokenA.slice(0, -1) + (ids.guestTokenA.endsWith("A") ? "B" : "A");
  for (const token of [altered, ids.guestA, ids.weddingA, "x".repeat(43)]) {
    expect((await guest.get(`/api/invitations/${token}`)).status(), token).toBe(404);
    expect((await guest.post(`/api/invitations/${token}/rsvp`, { data: { attending: true, count: 1, message: "" } })).status()).toBe(404);
  }
  // A guest cannot steer their wish to another wedding.
  expect((await guest.post(`/api/invitations/${ids.guestTokenA}/wish`, { data: { message: "Hi", weddingId: ids.weddingC } })).status()).toBe(400);
  await guest.dispose();
});

test("public answers never include secrets or internal ownership fields", async () => {
  const texts = [
    JSON.stringify(await json(await anon.get(`/api/wedding/${ids.slugA}`))),
    JSON.stringify(await json(await anon.get(`/api/invitations/${ids.guestTokenA}`))),
    JSON.stringify(await json(await anon.get("/api/templates"))),
    JSON.stringify(await json(await a.api.get("/api/account"))),
    JSON.stringify(await json(await a.api.get("/api/couple/me"))),
  ];
  for (const text of texts) {
    for (const secret of ["passwordHash", "password", "coupleAccessHash", "invitationTokenHash", "refreshHash", "receiptFileId", "totpSecret", "keys", "VAPID", "SESSION_SECRET"]) {
      expect(text, secret).not.toContain(secret);
    }
  }
  // The public site does not reveal who owns it or its payment state.
  expect(texts[0]).not.toContain("coupleId");
  expect(texts[0]).not.toContain(ids.coupleA);
  expect(texts[0]).not.toContain("accessStatus");
});

test("in the browser, changing the URL never opens someone else's area", async ({ browser }) => {
  const context = await browser.newContext({ storageState: await b.api.storageState() });
  const page = await context.newPage();
  // B's own dashboard shows B, and its address carries no IDs.
  await page.goto("/couple/dashboard");
  await expect(page.getByRole("heading", { name: `${B.groom} & ${B.bride}` })).toBeVisible();
  expect(page.url()).toBe(`${BASE}/couple/dashboard`);
  // Adding A's wedding ID to the address changes nothing.
  await page.goto(`/couple/dashboard?weddingId=${ids.weddingA}&wedding=${ids.weddingA}`);
  await expect(page.getByRole("heading", { name: `${B.groom} & ${B.bride}` })).toBeVisible();
  await expect(page.getByText(A.groom)).toHaveCount(0);
  // Admin pages send a couple to the admin sign-in.
  await page.goto(`/admin/weddings/${ids.weddingA}`);
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.goto("/admin/payments");
  await expect(page).toHaveURL(/\/admin\/login/);
  // Guessed private links show "not found / not active", never data.
  await page.goto(`/couple/${ids.weddingA}`);
  await expect(page.getByText(A.groom)).toHaveCount(0);
  await page.goto(`/invite/${ids.guestA}`);
  await expect(page.getByText("Sandun")).toHaveCount(0);
  await page.goto(`/weddings/${ids.slugC}`);
  await expect(page.getByText(C.groom)).toHaveCount(0);
  await context.close();
});

test("the guest's link carries no name, phone or database ID", () => {
  expect(ids.guestTokenA).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(ids.guestTokenA).not.toContain(ids.guestA);
  expect(ids.guestTokenA.toLowerCase()).not.toContain("sandun");
});

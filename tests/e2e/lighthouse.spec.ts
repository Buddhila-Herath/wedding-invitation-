import { test, chromium, request as playwrightRequest } from "@playwright/test";
import sharp from "sharp";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ADMIN, E2E_PORT } from "./env";

/**
 * Lighthouse audits of the important pages, signed in where the page needs it. Opt-in: LH=1 npx playwright test tests/e2e/lighthouse.spec.ts
 * Needs `npm i --no-save lighthouse`. Runs against the production build and the throwaway test database.
 * Writes a summary to e2e-results/lighthouse/summary.txt and one JSON report per page.
 */
test.skip(!process.env.LH, "set LH=1 to run Lighthouse");
test.describe.configure({ mode: "serial" });
const BASE = `http://localhost:${E2E_PORT}`;
const OUT = path.join("e2e-results", "lighthouse");
let guestPath = "";
let weddingId = "";
const coupleLogin = { email: `lh-${Date.now()}@example.test`, password: "Lighthouse-2027x" };

test.beforeAll(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const api = await playwrightRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE } });
  const admin = await playwrightRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE } });
  await admin.post("/api/auth/login", { data: { email: ADMIN.email, password: ADMIN.password } });
  await api.post("/api/couple-auth/register", { data: { groomName: "Kasun", brideName: "Nadeesha", email: coupleLogin.email, password: coupleLogin.password, confirmPassword: coupleLogin.password } });
  await api.post("/api/account/wedding", { data: { templateId: "classic-gold" } });
  const receipt = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();
  const payment = (await (await api.post("/api/account/payments", { data: receipt, headers: { "content-type": "image/jpeg" } })).json()).data.payment;
  await admin.post(`/api/admin/payments/${payment.id}/approve`, { data: {} });
  const created = await api.post("/api/couple/me", { data: { guestType: "individual", primaryGuestName: "Sandun" } });
  guestPath = new URL((await created.json()).data.invitationUrl).pathname;
  const list = await (await admin.get("/api/admin/weddings")).json().catch(() => ({}));
  const first = (list?.data?.weddings ?? list?.data ?? [])[0];
  weddingId = first?.id ?? "";
  await api.dispose(); await admin.dispose();
});

type Row = { name: string; form: string; perf: number; a11y: number; bp: number; seo: number; lcp: number; tbt: number; cls: number; fails: string[] };
const rows: Row[] = [];

async function audit(role: "public" | "couple" | "admin", pages: [string, string][]) {
  const port = 9300 + Math.floor(Math.random() * 500);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lh-"));
  const context = await chromium.launchPersistentContext(dir, { args: [`--remote-debugging-port=${port}`, "--mute-audio"] });
  const api = context.request;
  if (role === "couple") await api.post(`${BASE}/api/couple-auth/login`, { data: coupleLogin, headers: { origin: BASE } });
  if (role === "admin") await api.post(`${BASE}/api/auth/login`, { data: { email: ADMIN.email, password: ADMIN.password }, headers: { origin: BASE } });
  // Named through variables so the project builds without Lighthouse installed.
  const lhName = "lighthouse", desktopName = "lighthouse/core/config/desktop-config.js";
  type Lhr = { categories: Record<string, { score: number | null }>; audits: Record<string, { score: number | null; scoreDisplayMode: string; id: string; numericValue?: number }> };
  const lh = ((await import(lhName)) as { default: (url: string, flags: object, config?: object) => Promise<{ lhr: Lhr } | undefined> }).default;
  const desktop = ((await import(desktopName)) as { default: object }).default;
  for (const [name, url] of pages) {
    for (const form of ["mobile", "desktop"] as const) {
      const run = await lh(`${BASE}${url}`, { port, output: "json", logLevel: "error", disableStorageReset: true, onlyCategories: ["performance", "accessibility", "best-practices", "seo"] }, form === "desktop" ? desktop : undefined);
      const r = run!.lhr;
      const score = (id: string) => Math.round((r.categories[id]?.score ?? 0) * 100);
      const num = (id: string) => r.audits[id]?.numericValue ?? 0;
      const fails = Object.values(r.audits).filter((a) => a.score !== null && a.score < 0.9 && a.scoreDisplayMode !== "informative" && a.scoreDisplayMode !== "notApplicable" && a.scoreDisplayMode !== "manual").map((a) => `${a.id} (${a.score})`);
      rows.push({ name, form, perf: score("performance"), a11y: score("accessibility"), bp: score("best-practices"), seo: score("seo"), lcp: Math.round(num("largest-contentful-paint")), tbt: Math.round(num("total-blocking-time")), cls: Math.round(num("cumulative-layout-shift") * 1000) / 1000, fails });
      fs.writeFileSync(path.join(OUT, `${name.replace(/\W+/g, "-")}-${form}.json`), JSON.stringify(r));
    }
  }
  await context.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

test("public and guest pages", async () => {
  test.setTimeout(900_000);
  await audit("public", [["Landing", "/"], ["Template gallery", "/templates"], ["Template preview classic-gold", "/templates/classic-gold"], ["Template preview plum-blossom", "/templates/plum-blossom"], ["Guest invitation", guestPath], ["Couple login", "/couple/login"], ["Couple register", "/couple/register"], ["Admin login", "/admin/login"], ["Terms", "/terms"]]);
});
test("buyer dashboard", async () => {
  test.setTimeout(600_000);
  await audit("couple", [["Buyer dashboard", "/couple/dashboard"], ["Buyer custom request", "/couple/custom"]]);
});
test("admin pages", async () => {
  test.setTimeout(900_000);
  const pages: [string, string][] = [["Admin dashboard", "/admin/dashboard"], ["Admin payments", "/admin/payments"], ["Admin requests", "/admin/requests"], ["Admin templates", "/admin/templates"], ["Admin weddings", "/admin/weddings"], ["Admin security", "/admin/security"], ["Admin logs", "/admin/logs"]];
  if (weddingId) pages.push(["Admin wedding detail", `/admin/weddings/${weddingId}`]);
  await audit("admin", pages);
});
test.afterAll(() => {
  const lines = rows.map((r) => `${r.name.padEnd(32)} ${r.form.padEnd(8)} perf ${String(r.perf).padStart(3)} a11y ${String(r.a11y).padStart(3)} bp ${String(r.bp).padStart(3)} seo ${String(r.seo).padStart(3)} | LCP ${r.lcp}ms TBT ${r.tbt}ms CLS ${r.cls} | ${r.fails.join(", ")}`);
  fs.writeFileSync(path.join(OUT, "summary.txt"), lines.join("\n"));
  console.log("\n" + lines.join("\n"));
});

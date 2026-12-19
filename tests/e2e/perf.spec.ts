import { test, request as playwrightRequest, type Browser, type BrowserContext } from "@playwright/test";
import sharp from "sharp";
import { ADMIN, E2E_PORT } from "./env";

/**
 * Lab measurements of Core Web Vitals on a production build. Opt-in: PERF=1 npx playwright test tests/e2e/perf.spec.ts
 * Cold load each time (new browser context), three runs, the median is reported. These are laboratory numbers on this
 * computer, not field data from real visitors.
 */
test.skip(!process.env.PERF, "set PERF=1 to measure");
test.describe.configure({ mode: "serial" });
const BASE = `http://localhost:${E2E_PORT}`;
const RUNS = 3;

let guestPath = "";
test.beforeAll(async () => {
  const api = await playwrightRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE } });
  const admin = await playwrightRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE } });
  await admin.post("/api/auth/login", { data: { email: ADMIN.email, password: ADMIN.password } });
  await admin.put("/api/admin/templates/language-test", { data: { name: "Language Test", description: "For tests", theme: "rose", sections: ["hero", "details", "invitation"], category: "Test", price: 5000 } });
  const email = `perf-${Date.now()}@example.test`;
  await api.post("/api/couple-auth/register", { data: { groomName: "Kasun", brideName: "Nadeesha", email, password: "Perf-measure-2027", confirmPassword: "Perf-measure-2027" } });
  await api.post("/api/account/wedding", { data: { templateId: "classic-gold" } });
  const receipt = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();
  const payment = (await (await api.post("/api/account/payments", { data: receipt, headers: { "content-type": "image/jpeg" } })).json()).data.payment;
  await admin.post(`/api/admin/payments/${payment.id}/approve`, { data: {} });
  const created = await api.post("/api/couple/me", { data: { guestType: "individual", primaryGuestName: "Sandun" } });
  guestPath = new URL((await created.json()).data.invitationUrl).pathname;
  await api.dispose(); await admin.dispose();
});

type Sample = { ttfb: number; fcp: number; lcp: number; cls: number; inp: number; jsKB: number; imgKB: number; totalKB: number; el?: string };

async function measure(browser: Browser, path: string, mobile: boolean, interact?: string): Promise<Sample> {
  const context: BrowserContext = await browser.newContext(mobile ? { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36" } : { viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  if (mobile) {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    // "Slow 4G" as used by Lighthouse mobile: 1.6 Mbps down, 750 Kbps up, 150 ms latency.
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  }
  await page.addInitScript(() => {
    const w = window as unknown as { __m: { lcp: number; cls: number; inp: number; fcp: number } };
    w.__m = { lcp: 0, cls: 0, inp: 0, fcp: 0, el: "" } as never;
    new PerformanceObserver((list) => { for (const e of list.getEntries() as unknown as { startTime: number; element?: Element; url?: string; size: number }[]) { w.__m.lcp = e.startTime; (w.__m as unknown as { el: string }).el = `${e.element?.tagName}.${String(e.element?.className).slice(0, 50)} ${e.url ? "url=" + e.url.slice(-40) : ""} size=${e.size} text="${(e.element?.textContent ?? "").slice(0, 25)}"`; } }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => { for (const e of list.getEntries() as unknown as { hadRecentInput: boolean; value: number }[]) if (!e.hadRecentInput) w.__m.cls += e.value; }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((list) => { for (const e of list.getEntries()) if (e.name === "first-contentful-paint") w.__m.fcp = e.startTime; }).observe({ type: "paint", buffered: true });
    new PerformanceObserver((list) => { for (const e of list.getEntries() as unknown as { interactionId?: number; duration: number }[]) if (e.interactionId) w.__m.inp = Math.max(w.__m.inp, e.duration); }).observe({ type: "event", durationThreshold: 16, buffered: true } as PerformanceObserverInit);
  });
  await page.goto(`${BASE}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(mobile ? 6000 : 3500);
  if (interact) { await page.getByRole("button", { name: interact }).first().click().catch(() => undefined); await page.waitForTimeout(2500); }
  const result = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
    const res = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    const kb = (items: PerformanceResourceTiming[]) => Math.round(items.reduce((sum, r) => sum + (r.encodedBodySize || 0), 0) / 1024);
    const m = (window as unknown as { __m: { lcp: number; cls: number; inp: number; fcp: number; el: string } }).__m;
    return { ttfb: Math.round(nav.responseStart), fcp: Math.round(m.fcp), lcp: Math.round(m.lcp), cls: Math.round(m.cls * 1000) / 1000, inp: Math.round(m.inp), jsKB: kb(res.filter((r) => r.name.endsWith(".js"))), imgKB: kb(res.filter((r) => r.initiatorType === "img" || /\.(jpe?g|png|webp|avif)(\?|$)/.test(r.name) || r.name.includes("/_next/image"))), el: m.el, totalKB: kb(res) + Math.round((nav.encodedBodySize || 0) / 1024) };
  });
  await context.close();
  return result;
}
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

const PAGES: [string, () => string, string | undefined][] = [
  ["Landing page", () => "/", undefined],
  ["Template gallery", () => "/templates", undefined],
  ["Template preview (Classic Gold)", () => "/templates/classic-gold", "Open invitation"],
  ["Template preview (Plum Blossom, stories)", () => "/templates/plum-blossom", "Open invitation"],
  ["Guest invitation", () => guestPath, "Open invitation"],
];

for (const mobile of [false, true]) {
  for (const [label, path, interact] of PAGES) {
    test(`${mobile ? "mobile (4x CPU, slow 4G)" : "desktop"}: ${label}`, async ({ browser }) => {
      test.setTimeout(180_000);
      const runs: Sample[] = [];
      for (let i = 0; i < RUNS; i += 1) runs.push(await measure(browser, path(), mobile, interact));
      const pick = (key: Exclude<keyof Sample, "el">) => median(runs.map((r) => r[key] as number));
      console.log(`PERF|${mobile ? "mobile" : "desktop"}|${label}|TTFB ${pick("ttfb")}ms|FCP ${pick("fcp")}ms|LCP ${pick("lcp")}ms|CLS ${pick("cls")}|INP ${pick("inp")}ms|JS ${pick("jsKB")}KB|img ${pick("imgKB")}KB|total ${pick("totalKB")}KB|LCP runs ${runs.map((r) => r.lcp).join("/")}|LCP element ${runs[0].el}`);
    });
  }
}

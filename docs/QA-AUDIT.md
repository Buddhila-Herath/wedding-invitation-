# QA audit — what was checked, found, fixed, and what remains

Verified on 2026-12-19 (final run after all changes) against a production build with an isolated test database. Emulated engines and devices only; no physical phones.

## How it was tested
| Layer | Result |
|---|---|
| Unit tests (`npm test`) | 92 pass |
| Type check, lint | clean (3 pre-existing warnings) |
| Chromium end-to-end (`npx playwright test`) | 140 pass (opt-in performance, Lighthouse and map specs skipped unless enabled) |
| Firefox, WebKit (Safari engine), iPhone 13, Pixel 7 profiles (`CROSS_BROWSER=1 npx playwright test tests/e2e/cross-browser.spec.ts --project=firefox --project=webkit --project=mobile-safari --project=mobile-chrome`) | 40 pass |
| Sinhala, Tamil, long English names on the guest page (visual check of screenshots in WebKit mobile and Firefox) | glyphs shaped correctly, wrapping inside cards |

## Defects found and fixed
| Area | Defect | Fix |
|---|---|---|
| Preview | Default invitation flashed before the chosen template loaded (client re-fetched what the server already had) | Template passed from the server; neutral loading and retry state |
| Registration | Verification-code box showed on first load (`"" === ""`) | Requires a real address that a code was sent to |
| Editor | "Invalid" on save for older records missing text fields | Missing fields read as empty strings |
| Handoff | Chosen template lost when signed out in a new tab or with blocked storage | Template id travels in the URL through register/sign-in |
| Guest page, phones | Long hyphenated or Sinhala/Tamil names overflowed the screen | Length-aware heading size and wrapping |
| Guest page, iPhone | Tamil page scrolled sideways (decorative shapes counted by WebKit) | Section paint containment and horizontal clip |
| Guest page, phones | Tamil "Save the date" word ran past its card | Wrapping rule and smaller size for non-Latin scripts |
| Accessibility | Low-contrast text in the new live sample | Text uses the palette's text colour |
| Site | No branded 404 or page-level error screen | `app/not-found.tsx`, `app/error.tsx` |
| Editor | No warning when leaving with unsaved edits | Saved/unsaved indicator and browser prompt |

## Security review of state-changing API routes
Every POST/PUT/PATCH/DELETE route checks the request origin, directly or through a shared helper; admin routes call `requireAdmin`; customer routes use the signed-in session. No route was weakened. A separate independent security review is still recommended before launch.

## Remaining gaps (not fixed)
0. **Independent security review: still pending.** An internal review of the latest changes (state-changing routes, the server-rendered invitation, redirect parameters, error page) found no new vulnerability; it is not a substitute for an outside review before launch.
1. **Default page copy is English on Sinhala and Tamil invitations.** The invitation-language setting translates the RSVP, calendar, buttons and the suggested sentence, but stored default wording ("You're Invited!", "reception to follow", the closing line, "'s Wedding" calendar title) stays English unless the owner edits it. Needs professionally reviewed Sinhala and Tamil translations, so it was not machine-translated. Priority: high for Sri Lankan customers.
2. **No physical-device testing.** Emulated Safari and Chrome only; test one iPhone and one Android before launch.
3. **Phone loading: resolved for the public pages** (see Performance). Still open: the buyer and admin dashboards measure about 3.5–3.8 s in Lighthouse's phone simulation because their figures load after the page; fixing that means rendering them on the server.
4. **Dashboard and payment-status wording** was not redesigned; the existing banners (pending, approved, rejected with the admin's note) work and pass accessibility checks.
5. **Sage Leaf test interference:** `live.spec.ts` saves a template override into the shared test database; the new spec therefore runs first.

## Navigation (analysis only, nothing changed)
The public pages use a minimal header, admin has its own navigation, and the customer dashboard uses tabs. That is enough today. A full navbar would add little on the landing page and would distract on invitations, previews and the editor, which should stay distraction-free. The most useful future addition is a compact customer area switcher (Guests, Overview, My Invitation Site) that stays visible while scrolling on phones, not a site-wide navbar. Admin does not need a redesign.

## Performance (lab measurements, 2026-12-19)
Production build, local server, isolated database, Chromium. Cold load in a fresh browser context, 3 runs per page, median shown. Reproduce with `PERF=1 npx playwright test tests/e2e/perf.spec.ts` (prints `PERF|...` lines). Mobile profile: Pixel 7 viewport, 4x CPU slowdown, Lighthouse "slow 4G" (1.6 Mbps, 150 ms). These are laboratory numbers from one computer, not field data from real visitors, and a local server has almost no network delay, so desktop numbers flatter reality.

| Page | Profile | TTFB | FCP | LCP | CLS | INP | JS (compressed) |
|---|---|---|---|---|---|---|---|
| Landing | desktop | 9 ms | 148 ms | 148 ms | 0 | n/a | 197 KB |
| Gallery | desktop | 7 ms | 128 ms | 128 ms | 0 | n/a | 197 KB |
| Preview: Classic Gold | desktop | 33 ms | 316 ms | 320 ms | 0 | 96 ms | 282 KB |
| Preview: Plum Blossom | desktop | 13 ms | 164 ms | 164 ms | 0 | 48 ms | 282 KB |
| Guest invitation | desktop | 9 ms | 100 ms | 220 ms | 0 | 56 ms | 272 KB |
| Landing | phone, throttled | 152 ms | 1440 ms | 1440 ms | 0 | n/a | 197 KB |
| Gallery | phone, throttled | 152 ms | 1400 ms | 1400 ms | 0 | n/a | 197 KB |
| Preview: Classic Gold | phone, throttled | 151 ms | 1412 ms | 2160 ms (was 3280 ms before the hero preload fix) | 0 | 64 ms | 282 KB |
| Preview: Plum Blossom | phone, throttled | 151 ms | 1544 ms | 1596 ms | 0 | 40 ms | 282 KB |
| Guest invitation | phone, throttled | 151 ms | 1388 ms | 1468 ms (was 3272 ms before the invitation was drawn on the server) | 0 | 32 ms | 272 KB |

Status against the targets (LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1): **all public pages now pass**. CLS is 0 and INP is under 100 ms everywhere. The two pages that failed on first measurement were fixed:
- Guest invitation: 3.27 s -> 1.47 s on a throttled phone, by drawing English invitations on the server instead of a spinner followed by a second request.
- Classic Gold preview: 3.28 s -> 2.16 s, by removing a duplicate full-size (3840 px) hero preload and marking the phone-size photo high priority.

Caveats: the numbers above for the other rows are from the first measurement round and were not repeated after every later change (the later spot checks matched). The gallery's reported LCP is its heading, not the cards. INP came from a single tap on "Open invitation". Not measured: real devices, real networks, repeat visits.

### Follow-up performance notes
- English guest invitations are now drawn on the server; Sinhala and Tamil ones are still drawn in the browser, because some browsers' locale data formats those dates differently from the server and would mismatch while hydrating.
- Classic Gold was bandwidth-bound (about 530 KB on a 1.6 Mbps link) with two copies of the hero photo competing; fixed, see the last section. Starting the hero fade earlier made no difference and was reverted.
- The reported Firefox crash could not be reproduced; Firefox passes the cross-browser spec. Maps were later verified live (last section).

## Lighthouse (production build, throwaway database, signed in where needed)
Run with `npm i --no-save lighthouse` then `LH=1 npx playwright test tests/e2e/lighthouse.spec.ts` (mobile and desktop for every page below; report JSON in `e2e-results/lighthouse/`).
Pages: landing, template gallery, two template previews, guest invitation, couple login and register, admin login, terms, buyer dashboard, custom request, and the admin dashboard, payments, requests, templates, sites, security, logs and site detail.

Fixed after the first run:
- Accessibility: gallery card labels used the template accent on its background (contrast 2.6); the Plum Blossom "Open invitation" button (contrast 3.3, lighter plum accent); the admin template editor skipped a heading level; the admin "Sign out" button had no name on phones.
- Layout shift: the buyer dashboard jumped (0.27) when the guest list loaded; the notification row jumped when the browser answered (admin pages).
- Result: accessibility 100 on every page, both sizes. Performance 89–100 everywhere; layout shift 0 except admin payments on desktop (0.12, the list replacing "Loading…").

Left as is, with reasons:
- Mobile "total blocking time" varies from 0 to about 300 ms between runs of the same page (simulated 4x CPU); scores stay 93–100.
- Buyer and admin dashboards: mobile LCP about 3.5–3.8 s in Lighthouse's simulation, because the figures are fetched after the page loads. Real load on this computer is fast; fixing it means rendering the dashboards on the server.
- SEO: "no meta description" is a Lighthouse artifact. Next.js sends metadata after the head to normal browsers; WhatsApp, Facebook, Twitter and similar share crawlers get it in the head (checked). Guest, buyer and login pages are deliberately not indexable.
- Best practices 96 on some pages: a Content-Security-Policy console issue with no listed items.

## Classic Gold on a phone, and venue maps
- Classic Gold preview, throttled phone (4x CPU, slow 4G, median of 3): largest paint 3.3 s -> 2.16 s. The hero photo was preloaded at its largest size (3840 px) as well as at phone size, so two copies fought the scripts for the slow link. The hero image is now marked high priority without the extra preload. Other pages unchanged (Plum Blossom 1.58 s, guest invitation 1.55 s).
- Tried and dropped: loading below-the-fold sections as separate code (slower, 4.6 s); turning off all font preloading (faster on some pages but it made text shift, CLS 0.03).
- Maps, checked in a real browser on an unrestricted connection (`MAPS=1 npx playwright test tests/e2e/maps-live.spec.ts`): the Google embed (venue name and address) and the OpenStreetMap embed (pin, or coordinates inside a Google link) both draw a real map with no Content-Security-Policy errors and no blocked requests. The address check redirects inside google.com, which the policy allows. A tester behind a network that blocks google.com or openstreetmap.org will still see an empty box; the Directions link keeps working there.

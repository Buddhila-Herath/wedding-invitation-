# QA audit — what was checked, found, fixed, and what remains

Verified on 2026-12-19 against a production build with an isolated test database. Emulated engines and devices only; no physical phones.

## How it was tested
| Layer | Result |
|---|---|
| Unit tests (`npm test`) | 92 pass |
| Type check, lint | clean (3 pre-existing warnings) |
| Chromium end-to-end (`npx playwright test`) | 139 pass |
| Firefox, WebKit (Safari engine), iPhone 13, Pixel 7 profiles (`CROSS_BROWSER=1 npx playwright test e2e/cross-browser.spec.ts --project=firefox --project=webkit --project=mobile-safari --project=mobile-chrome`) | 32 pass |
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
1. **Default page copy is English on Sinhala and Tamil invitations.** The invitation-language setting translates the RSVP, calendar, buttons and the suggested sentence, but stored default wording ("You're Invited!", "reception to follow", the closing line, "'s Wedding" calendar title) stays English unless the owner edits it. Needs professionally reviewed Sinhala and Tamil translations, so it was not machine-translated. Priority: high for Sri Lankan customers.
2. **No physical-device testing.** Emulated Safari and Chrome only; test one iPhone and one Android before launch.
3. **Two phone pages miss the 2.5 s LCP target under throttling** (see Performance below). Nothing was changed to improve this, so no improvement is claimed.
4. **Dashboard and payment-status wording** was not redesigned; the existing banners (pending, approved, rejected with the admin's note) work and pass accessibility checks.
5. **Sage Leaf test interference:** `live.spec.ts` saves a template override into the shared test database; the new spec therefore runs first.

## Navigation (analysis only, nothing changed)
The public pages use a minimal header, admin has its own navigation, and the customer dashboard uses tabs. That is enough today. A full navbar would add little on the landing page and would distract on invitations, previews and the editor, which should stay distraction-free. The most useful future addition is a compact customer area switcher (Guests, Overview, My Invitation Site) that stays visible while scrolling on phones, not a site-wide navbar. Admin does not need a redesign.

## Performance (lab measurements, 2026-12-19)
Production build, local server, isolated database, Chromium. Cold load in a fresh browser context, 3 runs per page, median shown. Reproduce with `PERF=1 npx playwright test e2e/perf.spec.ts` (prints `PERF|...` lines). Mobile profile: Pixel 7 viewport, 4x CPU slowdown, Lighthouse "slow 4G" (1.6 Mbps, 150 ms). These are laboratory numbers from one computer, not field data from real visitors, and a local server has almost no network delay, so desktop numbers flatter reality.

| Page | Profile | TTFB | FCP | LCP | CLS | INP | JS (compressed) |
|---|---|---|---|---|---|---|---|
| Landing | desktop | 9 ms | 148 ms | 148 ms | 0 | n/a | 197 KB |
| Gallery | desktop | 7 ms | 128 ms | 128 ms | 0 | n/a | 197 KB |
| Preview: Classic Gold | desktop | 33 ms | 316 ms | 320 ms | 0 | 96 ms | 282 KB |
| Preview: Plum Blossom | desktop | 13 ms | 164 ms | 164 ms | 0 | 48 ms | 282 KB |
| Guest invitation | desktop | 9 ms | 100 ms | 220 ms | 0 | 56 ms | 272 KB |
| Landing | phone, throttled | 152 ms | 1440 ms | 1440 ms | 0 | n/a | 197 KB |
| Gallery | phone, throttled | 152 ms | 1400 ms | 1400 ms | 0 | n/a | 197 KB |
| Preview: Classic Gold | phone, throttled | 151 ms | 1724 ms | **3280 ms** | 0 | 64 ms | 282 KB |
| Preview: Plum Blossom | phone, throttled | 151 ms | 1544 ms | 1596 ms | 0 | 40 ms | 282 KB |
| Guest invitation | phone, throttled | 151 ms | 1388 ms | **3272 ms** | 0 | 32 ms | 272 KB |

Against the targets (LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1): CLS is 0 and INP is under 100 ms everywhere. LCP passes everywhere except two throttled-phone pages.

What the two slow LCPs are (measured with the LCP element): on the guest invitation it is the "You're Invited!" heading, which belongs to the page's deliberate entrance animation (card reveal about 1.4 s, then staggered text), so LCP lands once it is visible; on the Classic Gold preview it is the 71 KB hero photo behind the opening cover, which appears after the cover and page hydrate under 4x CPU. Both are driven by design choices (entrance animation, opening cover) plus slow-CPU hydration (about 270 KB of compressed JavaScript), not by a loading fault.

Caveats: the gallery thumbnails load after the first paint, so the gallery's reported LCP is its heading, not the cards. INP was taken from the single tap on "Open invitation" and is a thin sample. Not measured: real devices, real networks, repeat visits.

Options if the target matters (not done, each trades design for speed): start the guest heading visible and animate only decorative parts; preload the hero photo with an explicit `fetchpriority`; split the animation library so it loads after first paint.

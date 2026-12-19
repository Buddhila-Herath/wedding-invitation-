# Invitation Platform: What Is Implemented

Snapshot of everything built so far: roles, flows, every form and its fields, data columns, and every place content can be customized. Source of truth is the code; paths are given so you can jump to it.

Stack: Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, MongoDB/Mongoose, zod, jose, bcryptjs, gsap. Tests: node test runner, API integration script, Playwright (browser).

A multi-tenant, template-based invitation management system for weddings and other events. Weddings stay the main category; birthdays, parties, corporate, religious, seasonal and social events use the same pipeline (template → pay → approve → edit → guests → RSVP). See section 15.

Last updated after the **multi-event phase** (on top of phase D: couple accounts, paid templates, payment approval, couple dashboard, live notifications, installable app and push notifications).

---

## 1. Roles and access

| Role | How they get in | What they can do |
| --- | --- | --- |
| **Admin** (one only) | `/admin/login` (email + password, optional 2FA). Account created once via `npm run admin:init` | Everything: all weddings, templates, guests, security |
| **Couple account** | Signs up at `/couple/register` (email + password), signs in at `/couple/login` | Pick and pay for a template; after admin approval edit their own website and manage their own guests |
| **Couple** (private link, older way) | Private link `/couple/<token>` created by admin (token hash stored, revocable) | Manage only their own guest list, send invitations, read wishes, switch template |
| **Guest** | Private link `/invite/<token>` | View personal invitation, RSVP, send a wish, add to calendar, directions, share |
| **Public visitor** | `/`, `/weddings/<slug>`, `/templates`, `/templates/<id>` | See active wedding sites and template previews with prices. Draft, unpaid and suspended sites are hidden |

---

## 2. Route map

### Pages
| Route | Purpose |
| --- | --- |
| `/` | Landing page: templates by category (preview, price, select) and how it works. No couple's invitation is shown here |
| `/weddings/[slug]` | Public site of one couple |
| `/invite/[token]` | Guest's personalised invitation |
| `/couple/[token]` | Couple's guest dashboard via private link |
| `/couple/register`, `/couple/login` | Couple sign up / sign in |
| `/couple/dashboard` | Couple account: choose template, pay, then Guests and Wedding website tabs |
| `/templates`, `/templates/[id]` | Public template gallery and preview (shareable) |
| `/admin/login` | Admin sign in |
| `/admin` | Primary wedding workspace (guests + wedding details) |
| `/admin/weddings` | List/create couple workspaces |
| `/admin/weddings/[id]` | One couple's workspace |
| `/admin/templates` | Template builder |
| `/admin/security` | 2FA, password, sessions, activity |
| `/admin/payments` | Payment review (approve/reject), couple accounts, bank details |

### API (all `{success, data}` JSON; admin routes need session cookie + same-origin)
- **Auth:** `/api/auth/login | logout | me | refresh`
- **Admin guests:** `/api/admin/guests` (GET list, POST create), `/[id]` (GET/PATCH/DELETE), `/[id]/revoke`, `/[id]/reactivate`, `/[id]/new-link`, `/export`, `/import`, `/send`, `/whatsapp`
- **Admin weddings:** `/api/admin/weddings` (GET/POST), `/[id]` (GET/PUT/DELETE), `/[id]/couple-link`, `/[id]/home`; legacy `/api/admin/wedding`
- **Admin templates:** `/api/admin/templates`, `/[id]`
- **Admin media:** `/api/admin/images`, `/images/unused` (cleanup), `/audio`
- **Admin wishes:** `/api/admin/wishes/[id]`
- **Admin security:** `/api/admin/security` (+ `/2fa/setup|enable|disable`, `/password`, `/sessions`, `/activity`)
- **Couple (private link or account):** `/api/couple/[token]` (+ `/guests/[id]`, `/import`, `/export`, `/send`, `/whatsapp`). Token `me` = the signed-in couple account's own active wedding.
- **Couple account only:** `/api/couple/me/wedding` (GET/PUT website), `/images`, `/audio`, `/wishes/[id]`
- **Couple auth:** `/api/couple-auth/register | login | logout | refresh`
- **Couple account:** `/api/account` (status, wedding, latest payment, bank details), `/wedding` (choose template), `/payments` (upload receipt), `/receipts/[id]`
- **Admin payments:** `/api/admin/payments` (list + pending count), `/[id]/approve`, `/[id]/reject`, `/[id]/receipt`; `/api/admin/payment-settings`; `/api/admin/couples`, `/[id]` (block/unblock)
- **Public:** `/api/wedding`, `/api/wedding/[slug]`, `/api/templates`, `/api/templates/[id]`, `/api/invitations/[token]` (+ `/rsvp`, `/wish`), `/api/wishes`, `/api/images/[id]`, `/api/health`

---

## 3. Database collections and columns

### Wedding (`models/Wedding.ts`)
| Column | Notes |
| --- | --- |
| `_id` | `"primary"` for legacy site, otherwise generated |
| `slug` | unique, kebab-case, used in `/weddings/<slug>` |
| `content.design.hidden` | sections the owner switched off under "Sections to show"; empty = everything shown |
| `showOnHome` | bool, this wedding is served at `/` |
| `coupleAccessHash` | hash of couple link token (hidden) |
| `templateId` | default `classic-gold` |
| `coupleId` | owning couple account (accounts only) |
| `accessStatus` | draft / payment_pending / active / suspended (missing = active, older weddings) |
| `groomName`, `brideName` | required, max 100 |
| `weddingDate` | `YYYY-MM-DD` or blank |
| `weddingTime` | text, max 40 (e.g. "4:30 PM") |
| `venueName` (150), `venueAddress` (300) | text |
| `googleMapsUrl` | https, only google/maps.app.goo.gl hosts |
| `venueLatitude`, `venueLongitude` | numbers, set by map picker |
| `dressCode` | one line, e.g. `Formal · Colours: Ivory, Gold` |
| `weddingDescription` | max 2000 |
| `content` | big nested object, see section 6 |

### Guest (`models/Guest.ts`)
`weddingId`, `guestType` (individual / family / couple), `primaryGuestName`, `secondaryGuestName` (couple only, required then), `familyName` (family only), `email`, `phone`, `emailSentTo`, `emailFailedTo`, `whatsAppSentTo`, `whatsAppFailedTo`, `invitationTokenHash` (SHA-256, unique, hidden), `invitationStatus` (active / revoked), `rsvpStatus` (pending / accepted / declined), `rsvpCount` (0-20), `rsvpMessage` (500), `rsvpAt`, timestamps.

### Other collections
| Model | Columns |
| --- | --- |
| **WeddingTemplate** | `_id` (slug), `name`, `description`, `category`, `theme` (classic/rose/garden), `style`, `sections[]`, `price` (0 = free) |
| **CoupleAccount** | `_id`, `groomName`, `brideName`, `email` (unique), `passwordHash` (bcrypt, hidden), `phone`, `weddingId`, `status` (active/blocked) |
| **CoupleSession** | `coupleId`, `refreshHash`, `previousRefreshHash`, `rotatedAt`, `idleExpiresAt`, `expiresAt` (TTL) |
| **PaymentRequest** | `coupleId`, `weddingId`, `templateId`, `templateNameSnapshot`, `amount`, `currency`, `receiptFileId`, `status` (pending/approved/rejected), `adminNote`, `submittedAt`, `reviewedAt`, `reviewedBy` |
| **Receipt** | `coupleId`, `data`, `contentType` (jpeg/png/webp/pdf). Private: only the owner and admin can read it |
| **PaymentSettings** | `_id: "primary"`, `accountName`, `bankName`, `accountNumber`, `branch`, `instructions`, `currency` (default LKR) |
| **Wish** | `weddingId`, `guestId` (unique, one wish per guest), `name`, `message` (300) |
| **Image** | `data` (Buffer), `contentType` (jpeg/png/webp/mp3/mp4 audio); photos and songs are stored in MongoDB |
| **Admin** | `_id: "primary"`, `name`, `email`, `password` (bcrypt), `totpEnabled`, `totpSecret`, `totpPendingSecret`, `totpLastStep`, `recoveryCodeHashes` |
| **AdminSession** | `adminId`, `refreshHash`, `previousRefreshHash`, `rotatedAt`, `idleExpiresAt`, `expiresAt` (TTL) |
| **AuditEvent** | `at`, `actor`, `action`, `outcome` (success/failure/blocked), `weddingId`, `ip`, `detail`; auto-deleted after 180 days |

---

## 4. Admin flow

1. **Setup:** `npm run admin:init` creates the only admin (refuses to run twice).
2. **Sign in** (`AdminLoginForm`): fields **Email**, **Password**, **Code** (6-digit app code or recovery code, when 2FA on). Limit: 5 attempts / 15 min per email and per IP. Access cookie 15 min, refresh cookie rotated each use (idle 8 h, max 7 days); reuse of a refresh token ends that session.
3. **Wedding sites** (`/admin/weddings`, `WeddingSitesManager`):
   - **Start a wedding site** form: Groom name, Bride name, Template (dropdown of all templates).
   - Existing sites list (paginated): status (Live / Suspended / Not paid yet / Payment waiting), **Suspend site** / **Reactivate site**, open workspace, open public page, copy link, **Show on home page**, **Create/stop couple guest-list link**, **Delete** (type-to-confirm dialog).
   - **Template previews to share:** preview link and copy link for each template.
4. **Workspace** (`/admin/weddings/[id]`, `AdminDashboard`) has two tabs:
   - **Guests tab:** stats, Import, Send invitations panel, Guest list, Add/Edit guest dialog.
   - **Wedding tab:** Wedding information form, Template picker, Content editor, Media, Extras.
5. **Templates** (`/admin/templates`, `WeddingTemplateManager`): create/edit/delete reusable templates and set their price.
6. **Payments** (`/admin/payments`, `PaymentsManager`): see 5.2.
7. **Security** (`/admin/security`): 2FA, password, sessions, activity.

### 4.1 Guest tab

**Add / Edit guest form (`GuestEditor`)**
| Field | Rule |
| --- | --- |
| Guest type | Individual / Couple / Family |
| Primary guest name | required, max 100, plain text |
| Second guest name | couple only, required |
| Family name | family only, optional |
| Email | optional, valid email |
| Phone | optional, max 40 (needs international form for WhatsApp) |

A new guest's invitation URL is shown **once** (only the hash is stored). Lost link = use "New link".

**Guest list (`GuestList`)**
- Columns: Guest, Type, Contact, Invitation, Reply, Actions.
- Search, filter by type / invitation status / reply status, paging (limit up to 100).
- Per-guest actions: Edit, Revoke / Reactivate link, New link, Delete (in-app confirm dialog), WhatsApp share.
- Stats: totals, accepted, declined, pending, people attending.

**Import (`GuestImport`)**: CSV or Excel (.xlsx via read-excel-file).
Accepted headings (any order, only Name required): `Name` / `Guest name`, `Second name / family` / `Second name` / `Family name`, `Type`, `Email`, `Phone` / `Mobile`. Every row is validated like a normal guest.

**Export:** CSV with BOM for Excel: `Name, Second name / family, Type, Email, Phone, Invitation, Reply, People attending, Message`. Cells beginning with `=,+,-,@` are neutralised with an apostrophe.

**Send invitations (`SendInvitations`)**
- Pick guests (batch limit `SEND_BATCH`) and channels: **Email** (Brevo) and/or **WhatsApp**: either Meta's Cloud API (approved template with `{{1}}` guest, `{{2}}` couple, `{{3}}` link) or a linked WhatsApp number sending free text one message at a time (section 27). `WHATSAPP_PROVIDER` picks which.
- Sending issues a **new link** (old link replaced only if at least one message is accepted).
- Per-guest status shown (sent to / failed to, reply status). Panel refreshes itself when guests are added, edited or imported.
- Daily cap per wedding per channel: `SEND_DAILY_CAP` (default 300). Channels are disabled when their env keys are missing; manual WhatsApp share link still works.

### 4.2 Wedding tab, forms

**Wedding information (`WeddingDetailsForm`)**
| Field | Control |
| --- | --- |
| Groom name, Bride name | text, required |
| Wedding date | date |
| Wedding time | **TimePicker** (AM/PM, free text parsed: "4:30 PM", "16:30", "4pm") |
| Venue name | text, with **venue suggestions** |
| Venue address | text |
| Google Maps link | https Google/maps.app.goo.gl only; coordinates auto-read from full links or "lat, lng" |
| Venue location | **LocationPicker** map: click to place marker, drag to move, or type lat/lng; a pasted Google Maps link (also short `maps.app.goo.gl`) places the pin automatically. Any one of link / pin / coordinates / name+address is enough for the invitation map; nothing set shows "Venue to be announced" |
| Dress code | **DressCodeField**: style dropdown + custom text for "Other" + colour swatches |
| Description | textarea, max 2000 |
| Template | dropdown + "Manage template layouts" link |

Dress styles: Formal, Semi-formal, Black tie, Cocktail, Smart casual, Casual, Traditional / cultural, Saree and suit, Other.
Dress colours (16): White, Ivory, Champagne, Gold, Blush pink, Rose, Red, Maroon, Peach, Lavender, Sage green, Emerald, Sky blue, Navy, Silver, Black.

**Content editor (`WeddingContentEditor`)** is a set of collapsible sections, listed fully in section 6.

**Media (`MediaFields`, `PhotoField`)**: gallery (up to 12 photos, reorder up/down, remove), song (upload, or secure HTTPS link, default `/music/music-box.wav`), photo upload with size/format rules (`photo-rules.ts`, jpeg/png/webp, resized by sharp), **PhotoCleanup** to delete unused uploaded images.

**Extras (`ExtrasFields`)**
- **Schedule:** heading + up to 15 items (Time via TimePicker, What happens).
- **Wishes:** enable toggle, heading, list of received wishes with delete.
- **Gift:** heading, note to guests, details, QR code image.

**Style (`StyleFields`)** see section 7.

### 4.3 Template builder (`/admin/templates`)
Fields: **Name**, **Id** (kebab-case slug, auto from name), **Description**, **Event type** (picking one suggests its category), **Category** (Wedding, Celebration, Party, Corporate, Religious, Seasonal, Social, Other), **Event name shown to customers** (optional label, e.g. "Client Appreciation Dinner" for type Other), **Design style label** (e.g. Floral), **Public** (unticked = hidden from the gallery and new purchases only), **Preview image** (optional upload; otherwise a drawn preview), **Default invitation wording** (with placeholders, "Use default for this event type" button), **Price** (0 = free), **Theme** (classic / rose / garden), **Sections** (add/remove/reorder, unique, 1-6), **Style** (all style fields). The list shows category · event type, a Hidden badge and the number of active sites on each template. Delete only if no site uses it. Library edits do not change existing wedding sites; re-select the template on the wedding to apply.

Section blocks available: `hero`, `couple`, `story`, `countdown`, `details`, `invitation`.

Built-in templates (12 weddings and Golden Birthday; each wedding template has its own opening, layout, fonts and colours, section 26): Golden Birthday (Celebration / Birthday, LKR 8,000), Classic Gold (Classic), Rose Garden (Floral), Garden Editorial (Minimal, reduced motion), Ivory Arch (Minimal), Lotus Saffron (Traditional), Royal Maroon (Traditional), Sage Leaf (Nature), Midnight Blue (Modern), Winter Silver (Modern), Lavender Dream (Floral), Terracotta Boho (Nature).

### 4.4 Security (`SecurityPanel`)
- **Two-step sign-in:** set up (QR / secret), enable with code (gets recovery codes), disable (needs password + current code). TOTP RFC 6238, replay-protected by `totpLastStep`.
- **Password change:** current + new (12+ chars, letters and a number). Ends other sessions.
- **Signed-in browsers:** count, "Sign out all other browsers".
- **Recent security activity:** last audit events.

---

## 5. Couple account flow (`/couple/register` → `/couple/dashboard`)

1. Visitor opens `/templates` (tabs All, Wedding, Celebration, Party, Corporate, Religious, Seasonal, Social; `?category=` and `?template=` kept in the address), sees category · event type and price on each card, clicks **Select Template** (choice kept through sign-up).
2. **Register form** (`CoupleAuthForm`): "I am a" **Wedding Couple** (Groom name, Bride name) or **Event Organizer** (Your name or organization), defaulted from the chosen template; Email, Password (12+, letters and a number), Confirm password, Phone (optional). 10 sign-ups / hour per address. Sign-in limit 5 tries / 15 min per email and address.
3. Dashboard shows the next step: choose template → **Pay for your template** card (template, category, event type, amount, account name, bank, account number, branch, reference = couple or organizer name, admin instructions). Choosing a wedding template without both names opens **Complete your wedding details** (Groom, Bride) first; the server answers `409 profile_incomplete` until they are set (`PATCH /api/account`). → **Upload payment receipt** (JPG/PNG/WebP/PDF, 5 MB; photos re-encoded, PDFs with scripts or attachments refused). Status becomes *Pending verification*; the site is not public.
4. Every built-in template has a price; all 12 wedding templates default to LKR 8,000 and the admin can change each one. A wedding template is free only if the admin saves its price as 0, and only free templates unlock straight away. A receipt alone never unlocks a site: it stays locked (`payment_pending`) until approval. An admin's saved edit without a price keeps the built-in price.
5. After approval: tabs **Guests & Invitations** (same tools as the private-link page) and **My Invitation Site** (the full admin editor). The template and section layout stay as purchased; colours, fonts, effects, wording, photos and music can change. Switching to another paid template needs a matching approved payment.
6. Sign out ends the session on the server. Blocked accounts are signed out everywhere.

### 5.2 Admin payment review (`/admin/payments`)
- **Payments** tab: filter (waiting / approved / rejected / all), card per request with couple names, email, phone, template, amount, sent time. Pending count also shows as a red badge on the **Payments** link in the admin header.
- **View payment**: receipt image preview (PDF opens in a new tab), **Approve Payment** (confirm dialog) or **Reject Payment** (reason required, shown to the couple). Only a pending request can be decided; approving twice at once approves once.
- **Couple accounts** tab: list with site status, Block / Unblock.
- **Bank details** tab: account name, bank, account number, branch, currency, payment reference instructions.

## 5.3 Couple private-link flow (`/couple/[token]`)

Admin generates the link in Wedding sites ("Create couple guest-list link"); can stop access any time (token invalidated).

Couple page (`CoupleGuests`, `CoupleTemplates`):
- Header with names, stat tiles: Invitations, People coming, Accepted, Not coming, Waiting.
- **Add a guest / Edit guest form:** Invitation for (One person / A couple / A family), Guest name, Partner's name (couple), Family name optional (family), WhatsApp number optional, Email optional.
- New guest link shown with Copy and WhatsApp share buttons.
- Guest list: search, filter by reply (All / Accepted / Not coming / Waiting), per row: copy new link, Edit, Remove.
- Import with **preview** (ready / problem rows with reasons / already on the list) then **Import N guests** (only good rows) or Cancel; export CSV/Excel; send by email / WhatsApp (same rules and caps as admin).
- Per guest: **Switch off link** / **Switch on link** (revoke / reactivate), new link, edit, remove.
- **Messages and wishes:** list of RSVP messages and wishes, wishes toggle.
- **Template switcher:** expandable list, couple can pick another template for their site.
- Every couple action is audited as `couple:<weddingId>`.

---

## 6. Guest flow (`/invite/[token]`, `InvitationPage`, `GuestActions`)

1. Link resolves only if token hash exists and invitation is `active`. Revoked/unknown tokens return the same not-found page (custom messages editable, see below).
2. Personalised greeting (individual / "A & B" / family) on the template's sections, opening cover, music, countdown, details, map, schedule, gift, gallery, wishes.
3. **RSVP form:** Attending yes/no, **Number of guests** (1-20, defaults 2 for couples), **Message** (max 500). Can change reply later. Thank-you text shown after.
4. **Save the Date card:** date, names and venue with "Add to Calendar" and Apple / Outlook (.ics). A wedding is saved as "Groom & Bride's Wedding". Directions (Google Maps) sits under the RSVP.
5. **Wish form** (when enabled): name + message (max 300), one wish per guest.
6. WhatsApp share button.

Rate limits apply per link for RSVP and wishes. All free text is plain-text only (HTML, `javascript:` and control characters rejected).

---

## 7. Every customization place

Couple accounts edit the same fields through their **Wedding website** tab (except the template and section order).

### 7.1 Wedding content (`content` object, stored per wedding, all validated)

| Group | Fields |
| --- | --- |
| **site** | pageTitle, pageDescription, shareImageUrl, invitationLoadingMessage, invitationUnavailableTitle / Message, invitationErrorTitle / Message, invitationHomeLabel |
| **navigation** | brandKicker, brandScript, home, story, wedding, countdown, location, invitation (menu labels) |
| **hero** | titleLineOne, titleLineTwo, imageUrl, imageAlt, invitationLabel, weddingDateFallback |
| **couple** | eyebrow, title, description, groomRole, groomSubtitle, groomBio, groomImageUrl, groomImageAlt, brideRole, brideSubtitle, brideBio, brideImageUrl, brideImageAlt, quote, attribution |
| **story** | eyebrow, titleLineOne/Two, description, chapterLabel, memoryLabel, closingEyebrow, closingTitle, closingDescription, closingSignature, **events[]** (max 12): id, year, title, subtitle, description, imageUrl, imageAlt, side (left/right), icon (graduation/book/heart/sparkles) |
| **countdown** | eyebrow, title, accentTitle, description, saveDateLabel, dateFallback, dateAnnouncementFallback, days/hours/minutes/secondsLabel, weddingDayMessage, weddingDayCaption, closingMessage |
| **details** | eyebrow, titleLineOne/Two, description, date/time/venue/dressCode Label + Fallback, venueAddressFallback, timeSubtitle, dressCodeSubtitle, venueEyebrow, venueTitleLineOne/Two, directionsLabel, mapTitle, bottomQuote, bottomNote |
| **invitation** | eyebrow, title, description, familyLine, inviteLine, joiner, receptionLine, dateFallback, timeFallback, venueFallback, venueAddressFallback, closingMessage, closingDatePrefix, detailsUnavailable |
| **footer** | eyebrow, exploreLabel, socialLabel, instagramUrl, instagramLabel, websiteUrl, websiteLabel, craftedMessage, copyrightSuffix, backToTopLabel |
| **gallery** | title, photos[] (max 12) |
| **music** | url |
| **schedule** | title, items[] (time, label; max 15) |
| **wishes** | enabled, title |
| **gift** | title, note, details, qrImageUrl |
| **design** | template (classic/rose/garden), sections[] order, style |

Limits: short text 300 chars, long text 2000. Images: HTTPS URL, `/images/...` path, or uploaded `/api/images/<id>`. Links: HTTPS or `#anchor`.

Defaults live in `lib/wedding/default-content.ts` (a university-love-story sample).

### 7.2 Style options (`design.style`, all optional; missing = theme default)
| Setting | Choices |
| --- | --- |
| Colour palette | 14 palette cards (accent, background and text together) with a "Template default" reset; the editor shows which one is active |
| Accent / Background / Text colour | hex `#RRGGBB` pickers, under "Custom colours" |
| Heading / Body / Decorative font | Font cards: Cormorant, Playfair Display, Lora, Montserrat, Poppins, Great Vibes, Dancing Script |
| Text size | Small, Normal, Large, Extra large |
| First screen (hero layout) | Save the date with one photo; Names inside a frame; Two tilted photos; Photo in an envelope |
| Opening screen (cover) | None; Card that fades away; Curtains that part; Card that lifts up (used when no opening experience is chosen) |
| Opening experience | One of 24 animated openings (section 16); a palette change never alters it |
| Decoration (ornament) | None; Corner flowers; Leaf branches; Golden arch; Lotus border; Art deco lines |
| Falling effect | Nothing, Petals, Hearts, Leaves, Sparkles, Snow |
| Photo animation | Still, Slow zoom, Gentle float, Soft focus in |
| Scroll animations | on / off |

---

## 8. Public site sections (`components/wedding/sections`)
Navbar, Hero (4 layouts), Couple profiles, Our Story timeline, Countdown, Wedding Details (+ map and directions), Invitation card, Gallery, Day extras (Schedule, Gift, Wishes), Footer, MonthCalendar, plus effects (cover, particles, ornaments). Section order and presence come from the template or the wedding's own `design.sections`.

---

## 9. Security features implemented
- bcrypt passwords, signed jose cookies (HttpOnly, Secure in prod, SameSite), server-side sessions with rotation and reuse detection.
- Optional TOTP 2FA with recovery codes; password policy 12+ chars.
- Guest and couple tokens are random, only SHA-256 hashes stored, revocable.
- Couple accounts: bcrypt passwords, own cookies and JWT role (cannot act as admin), rotated refresh tokens with reuse detection, every couple route resolves the wedding from the session, never from the request.
- Payment receipts stored apart from public images and served with a sandbox CSP; approval is atomic.
- CSP with per-request script nonce (`proxy.ts`), so every page renders per request.
- Same-origin check on mutating requests, zod `.strict()` validation everywhere, plain-text-only inputs, CSV formula neutralising.
- Rate limits stored in MongoDB (login, RSVP, wishes, send caps); audit log with 180 day TTL; security alert email (`SECURITY_ALERT_EMAIL`).
- CI: lint, typecheck, tests, gitleaks secret scan (`.github/workflows/ci.yml`), Dependabot.

---

## 9.1 Live notifications (phase C)
| Event | Who hears it | What they see |
| --- | --- | --- |
| Receipt sent / corrected receipt | Admin (`admin` channel) | Toast "New payment receipt received. Kasun & Nadeesha selected “Royal Maroon”.", chime, Payments badge and list update |
| Payment approved / rejected | That couple only (`couple-<id>`) | Toast with the template or the reason, dashboard updates |
| Guest RSVP / wish | The owning couple | Toast "Sandun replied: coming (2)." / "… left you a wish."; counts, guest rows, messages and wishes reload by themselves (events close together cause one reload) |

- Provider chosen with `REALTIME_PROVIDER`: **ws** (own server, `realtime-server/`, Node + `ws`, deployable on Render/Railway/VPS), **ably** (Ably REST publish + server-signed token, browsers use Ably's SSE endpoint, no SDK), **none** (default). If the connection fails or is `none`, dashboards check every 30 s instead.
- `/api/realtime/token` gives a signed-in admin or couple a 1-hour ticket for **its own channel only**. The WebSocket server checks the ticket, accepts publishes only with `REALTIME_SERVER_SECRET`, drops dead connections every 30 s. CSP `connect-src` allows only the configured service.
- **Enable notification sound** switch, **Test sound** button and live status on the admin Payments page. The receipt chime and pop-up work on every signed-in admin page, also when checking every 30 seconds. The couple dashboard has no sound. The chime is made with Web Audio (no file); browsers only allow it after one click or tap.

## 9.2 Installable app and push notifications (phase D)
- **Install:** `app/manifest.ts` (name "Wedding Invitations", standalone, theme `#302B22`, icons 192/512 + maskable, shortcuts to "My wedding" and "Admin payments"), Apple touch icon and web-app meta. **Install app** button on Android/desktop Chrome and Edge; on iPhone a hint: Share → "Add to Home Screen". Icons are drawn by `scripts/make-icons.mjs`.
- **Service worker** (`public/sw.js`, registered in production only): `/offline` page; build files and icons cached; public pages (home, templates, wedding sites) fresh when online and last copy when offline. **Never cached:** `/admin`, `/couple`, `/invite` and every `/api` call (personal data and private links); offline they show the offline page.
- **Push:** **Enable notifications** button (admin Payments page, couple dashboard) asks permission and saves the device (`PushSubscription`: `ownerType`, `ownerId`, `endpoint`, `keys`, `deviceLabel`), owner always from the session, up to 10 devices each, Turn off removes it. On iPhone this works only from the installed app (iOS 16.4+).
- Every event in 9.1 is also sent as a push: admin "New Wedding Payment — Kasun & Nadeesha uploaded a payment receipt." (opens Payments); couple "Payment approved", "Receipt needs attention", "New RSVP", "New wish" (opens the dashboard). Devices the push service reports as gone are deleted.
- Safety: the server sends only to real push services (Google, Mozilla, Apple, Microsoft), so a subscription cannot make it call other addresses; push is signed (VAPID) and encrypted.
- API: `/api/push/key` (public key), `/api/push/subscribe` (POST save, DELETE remove).

## 10. UI helpers
In-app **ConfirmDialog** (replaces browser confirms), **Toast** notifications, **TimePicker**, pointer cursors, venue suggestions, map picker.

---

## 11. Environment variables
`MONGODB_URI`, `SESSION_SECRET` (32+ bytes), `PAYMENT_CURRENCY` (default currency, LKR), `REALTIME_PROVIDER` (ws/ably/none), `REALTIME_SERVER_URL`, `REALTIME_PUBLIC_URL`, `REALTIME_SERVER_SECRET`, `ABLY_API_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `APP_URL` (required in production), `DEV_ALLOWED_ORIGINS`, `ADMIN_NAME/EMAIL/PASSWORD` (setup only), `BREVO_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE` (`wedding_invitation`), `WHATSAPP_TEMPLATE_LANG` (`en`), `WHATSAPP_REMINDER_TEMPLATE` (optional, enables WhatsApp reminders), `SEND_DAILY_CAP` (300), `SECURITY_ALERT_EMAIL`.

## 12. Commands
`npm run dev | dev:all | build | start | lint | typecheck | test | test:integration | test:e2e | db:local | realtime:local | push:keys | admin:init | wedding:seed:local`

- `dev:all` starts the realtime server and `next dev` together (it stops both on Ctrl+C). If port 3000 is taken by another dev server, only the realtime half starts.
- `realtime:local` runs the WebSocket server on :4100 using `.env.local` (`cd realtime-server && npm install` once).

- `db:local` runs a real MongoDB on 127.0.0.1:27017 without installing it (data in `.local-db/`).
- `test:e2e` also has opt-in runs (cross-browser, performance, Lighthouse, live maps); see `docs/QA-AUDIT.md`.
- `test:integration` and `test:e2e` need `db:local` running and a fresh `npm run build`. `test:e2e` drives Chromium through the full admin → couple → guest journey (`tests/e2e/journey.spec.ts`).

## 13. Known limits / notes
- Photos and songs live in MongoDB (free Atlas tier = 512 MB).
- Templates compose only the 6 built-in section types; no custom components.
- Guest links cannot be re-shown after creation; use "New link" or Send (which re-issues).
- Library template edits do not propagate to existing wedding sites automatically.
- Local run needs MongoDB: use `npm run db:local`.
- No online payment gateway: couples pay by bank transfer and upload a receipt.

## 14. Still open
- Meta WhatsApp: submit the generic template (section 15) and try one real Wedding and one Birthday message with `WHATSAPP_TEMPLATE_STYLE=generic`.
- Invitation languages are done (section 23). Not translated yet: the decorative labels inside the page designs (for example "Boarding pass", "Admit one", "Spec sheet"), WhatsApp messages (they follow the approved Meta template) and the platform screens, which stay in English by design.
- Ably has been tested only by unit tests (token signing); try it with a real `ABLY_API_KEY`.
- Push delivery is tested against a fake push service and the button in Chromium; confirm once on a real phone (Android Chrome, and iPhone from the installed app).

## 15. Weddings and other events

**Vocabulary** (`lib/wedding/events.ts`): fixed categories (wedding, celebration, party, corporate, religious, seasonal, social, other) and 22 event types (wedding, engagement, birthday, anniversary, baby_shower, housewarming, christmas_party, new_year_party, office_party, annual_dinner, team_outing, workshop, seminar, conference, product_launch, shop_opening, religious_event, charity_event, reunion, graduation, farewell, other). A new kind of event needs no code: use type `other` with an admin label.

**Where the event type comes from:** always the template, on the server, for couple- and admin-created sites alike. Editors never send `eventType`, `category`, `price`, `accessStatus` or `coupleId`; the strict schemas refuse them. Old sites and templates without an event type are weddings.

**Site fields** (`models/Wedding.ts`, all optional, default ""): `eventType` (default `wedding`), `eventTitle`, `hostName`, `eventDate`, `eventTime`, `eventDescription`, `contactName`, `contactPhone`. Weddings need groom and bride; other events need an event title and a host.

**Editor** (`WeddingDetailsForm`): heading by type ("Wedding Details", "Birthday Details", "{label} Details", "Event Details"). Events show Event title, Host or organization, Event date, Event time, venue, Contact name, **Public contact number shown to guests** ("Leave empty to keep it private."), Event description and dress code. **Invitation wording** with a live preview for the sample guest "Sandun".

**Wording placeholders:** `{guestName}` `{groomName}` `{brideName}` `{hostName}` `{eventTitle}` `{organizationName}`. `{guestName}` is the guest's name only: "Sandun", "Sandun & Samantha", "Perera Family". Empty wording keeps the classic wedding layout.

**Hidden templates:** absent from the public lists and not selectable for new purchases. People already on one keep editing, previewing, publishing and resubmitting receipts; the admin can still approve. `/templates/<id>` and its API answer 404 for unknown templates, and for hidden ones unless you are the admin or the owner of a site on it; signed-in previews are never cached.

**Ownership:** `Wedding.coupleId` decides who owns a site; `CoupleAccount.weddingId` is only the current-site pointer. One site per account for now (`MAX_SITES_PER_ACCOUNT`).

**Addresses:** one helper (`lib/wedding/slug.ts`) for every new site: `kasun-nadeesha-xxxxxxxx`, `nadeesha-s-birthday-xxxxxxxx`; names in Sinhala/Tamil give `wedding-xxxxxxxx` / `event-xxxxxxxx`.

**Messages:** admin alert "New Payment Received. Kasun & Nadeesha selected Royal Maroon Wedding Template."; WhatsApp share, email and calendar titles follow the event. Automatic WhatsApp uses `WHATSAPP_TEMPLATE_STYLE`: `couple` (default, weddings only) or `generic`, one Meta template for all events:

```text
Hello {{1}},

You are invited to {{2}}.

View your personal invitation here:
{{3}}
```

**Family names:** one helper (`guestDisplayName`) is used by invitation text, import preview, dashboard rows, live notifications, email and WhatsApp ("Silva Family"). The invitation greeting says "Dear Silva Family,"; a family without a family name keeps the classic "Dear X and Family,".

**Names in the interface:** shared screens say Invitation Site, Event Dashboard and Organizer; the installed app is "Invitation Sites". Wedding sites and invitations keep their wedding wording.

**Admin-made event templates** preview with a sample host that suits the category (for example "ABC Holdings" for Corporate) and show the event title in the hero.

**Old template categories** ("Floral", "Modern", …) become `styleTag` with category Wedding, on read and before every save. Optional one-off clean-up: `npm run templates:migrate` (safe to run again; a second run converts 0).

## 16. Premium template collection and opening experiences

- **35 built-in event templates** next to the 12 wedding templates and Golden Birthday (`lib/wedding/event-templates.ts`): 6 each in Celebration, Party, Corporate, Religious, Seasonal and Social. Each has its own colours, fonts, ornament, particles, sections, default wording and opening. Prices are LKR 8,000 (premium LKR 12,000), and the admin can change them by saving the template. All are public by default.
- **24 opening experiences** (`lib/wedding/openings.ts`, `components/wedding/effects/Opening.tsx`): scroll-unroll, petal-bloom, lantern-glow, gatefold-open, bell-ripple, envelope-open, candle-reveal, balloon-pop, capsule-reveal, vinyl-reveal, pinata-reveal, ticket-tear, clapperboard-flash, vault-open, champagne-pop, locker-open, projector-slides, time-capsule, map-journey, gift-unwrap, bonfire-light, basket-open, fog-wipe, fireworks-reveal. Each is built from CSS and inline SVG, with no images, audio or permissions.
- A template picks one through `style.opening`, which accepts only registered IDs (`z.enum`). Unknown IDs get a 400 on save. Old records holding an unknown ID are cleaned on read and fall back to the classic cover.
- Tap, click, Enter or Space opens the invitation. Under reduced motion (device setting or the admin's preview toggle) every opening becomes a 200 ms fade with no particles.
- Admin: Template editor → Style → "Opening experience" is a labelled visual picker with Play preview and "Preview with reduced motion". The old cover styles are still available when no opening is chosen.
- New event types: `party`, `award_ceremony`, `seasonal_event`.
- `COUPLE_REGISTER_LIMIT` (default 10 per window, maximum 100) is the account sign-up rate limit. The e2e suite raises it.

## 17. Other / Custom Event

The "Other / Custom Event" tab (home page and `/templates`) offers three separate paths, all on `/couple/custom` after sign in:

1. **Build My Own Website**: event name, type and description create a site on the `custom-starter` template. Normal payment and approval.
2. **Request a Custom Template**: the admin quotes a price, then assigns a private template to that account.
3. **Request a Complete Website**: the admin quotes a price, assigns a draft site, and builds it in the site editor after payment.

- **Statuses**: pending, under review, needs info, approved, rejected, completed. Up to 3 open requests and 3 reference files each.
- **Data**: `CustomRequest` collection; `Wedding.eventLabel` and `Wedding.quotedPrice` (charged instead of the template price); `WeddingTemplate.ownerCoupleId` (private template, hidden from everyone but its owner and the admin).
- **User API**: `/api/account/requests`, `/[id]`, `/[id]/files`, `/[id]/files/[fileId]`, always limited to the signed-in account.
- **Admin**: `/admin/requests` page and `/api/admin/requests` (status, private note, message, price, assign). New requests sound the admin alert.
- **Assigning** needs an approved, priced request. It is refused if the account has a paid site or a receipt waiting for review.

## 18. Page designs

`style.layout` + `style.variant` give a template a whole page of its own (`components/wedding/layouts`). Without `layout`, a site uses the classic page, so all earlier templates are unchanged.

| Layout | First version | Second version |
|---|---|---|
| stories | Birthday Stories | Festive Stories |
| bento | Keepsake Grid | Launch Board |
| poster | Gig Poster | Holiday Poster |
| pass | Backstage Pass | Boarding Reunion |
| magazine | Annual Report | Sacred Journal |
| timeline | Pilgrim Path | Years Together |

- `shared.tsx` holds the data, section order, section tick boxes, wishes, gift box, photo viewer and countdown. Each design file holds only looks and composition.
- A guest's link shows the invitation, RSVP and calendar, countdown, programme, gallery, gifts and wishes in the same design.
- Admins can pick "Page design" and "Design version" in the template and site style fields.
- Every non-wedding category now has eight templates.
- `tests/e2e/layouts.spec.ts` checks all 12 at phone, tablet and desktop width.
- The new designs use the owner's editable wording (menu names, headings, descriptions, footer links). Non-wedding previews use drawn sample pictures in `public/images/samples`, chosen by category.
- `tests/e2e/designs-journey.spec.ts` runs sign-up to guest wish for each design with a real paid account.

## 19. Dashboards, sign-up, email notices and logs

- **Admin > Dashboard**: money received, templates sold, approvals and rejections, with charts and a "Show as table" view.
- **Account > Overview**: the owner's guest and reply charts.
- A signed-out visitor who picks a template or a custom event choice sees **Create account** first. An already registered email shows a "Sign in to continue" message.
- **Email notices** (Brevo; needs `BREVO_API_KEY` and `EMAIL_FROM`, links need `APP_URL`):
  - Owner: welcome, receipt received, payment approved or rejected, request received or updated, site suspended or restored.
  - Admin: new or corrected receipt, new request or reply. Sent to `ADMIN_NOTIFY_EMAIL`, else the admin sign-in email.
  - Guest replies and wishes are not emailed, to keep the daily quota for invitations.
- **Admin > Logs**: activity records, filtered by type, result and date, one page at a time.
- Payments, organizer accounts and custom requests lists are paged and searchable.

## 20. Files: compression, safety and cleanup

- Photos are shrunk in the browser and again by the server (1600px; receipts 2400px). Songs are compressed to MP3 in the browser (30 MB in, 4 MB stored, about 8 minutes).
- Receipts and request files are private. PDFs with scripts, attachments or a password are refused.
- New photo and song links are random and cannot be guessed. Anyone holding a link can open it, so guests can see the invitation without signing in.
- Once a day, when an admin opens the dashboard or payments: unused photos and songs (after 7 days), and files of payments rejected or requests closed 180 days ago, are deleted. Approved and waiting receipts are kept.

## 21. Email check and account deletion

- Sign-up refuses an email whose domain cannot receive mail. With email sending set up, it also emails a 6-digit code (15 minutes, 5 tries) and creates the account only after it is typed back. Existing accounts are not affected.
- **Delete my account** (bottom of the customer dashboard, needs the password): removes sites, guests, wishes, requests and sign-ins. Refused while a receipt is waiting. Approved payments and receipts are kept.

## 22. Forgot password

Sign in > **Forgot password?** emails a 6-digit code (15 minutes, 5 tries) and sets a new password, signing out other devices. The answer is the same whether or not the email has an account. Needs email sending to be set up; until then the page asks the customer to contact you.

## 23. Invitation language (English, Sinhala, Tamil)

- **Only the invitation is translated.** Admin, dashboards, sign-in and legal pages stay in English. English is the default for every site, old and new.
- **Who chooses:** the owner, after purchase, in the dashboard: **My Invitation Site > Invitation language** (a dropdown: English, සිංහල (Sinhala), தமிழ் (Tamil)). It is saved with the site details, and only sites that are paid and active can be saved, so it is an after-purchase option. The admin sees the same dropdown when editing a site for a customer. Stored as `Wedding.language` (`en` | `si` | `ta`, missing = `en`); anything else is refused.
- **What changes for the guest:** the greeting ("Dear X," / "ආදරණීය X," / "அன்புள்ள X,"), family names, the opening cover button and hint, music button, reply form (all labels, buttons, thank-you texts), Save the Date and calendar buttons, countdown units, gift box, wish form, PDF button, photo viewer labels, month names, weekday names and dates (`si-LK`, `ta-LK`), plus the invitation email and reminder email. The page is marked `lang="si"` or `lang="ta"` so screen readers use the right voice.
- **What the owner writes themself:** names, headings, descriptions, story, schedule and other wording are the owner's own text. They can type Sinhala or Tamil there (all text is Unicode-safe). Choosing a language also fills the **Invitation wording** with a translated starting sentence when it is empty or still a suggestion; wording the owner wrote is never replaced. Standard English countdown unit names switch with the language; unit names the owner edited are kept.
- **Fonts:** Noto Sans/Serif Sinhala and Tamil are loaded only when a page shows those letters. The design's own fonts keep the English letters. Letter-spacing is switched off for these languages because it breaks joined letters.
- **Where the words live:** `lib/i18n/messages.ts` (guest page), `lib/i18n/email.ts` (emails), `defaultInviteMessage(..., language)` in `lib/wedding/events.ts`. Adding a language means adding it to `LANGUAGES` and the three dictionaries; a unit test fails if any dictionary is missing a message or has a blank.
- **Not translated:** the decorative labels inside the page designs (for example "Boarding pass", "Admit one"), WhatsApp messages (they follow the approved Meta template; `WHATSAPP_TEMPLATE_LANG` sets its language), and text typed by the owner.
- Translations were written for this app; have a native Sinhala and Tamil reader check the wording before launch.

## 24. Invitation analytics and reminders

- **Opens:** each guest's private link counts a visit when it is opened. A refresh or coming back within 30 minutes is the same visit. Stored on the guest: `viewCount`, `firstViewedAt`, `lastViewedAt` (and `reminderSentAt`, `reminderCount`). Tracking never blocks the invitation if it fails. Nothing else about the guest (device, address) is recorded.
- **Owner > Overview:** new tiles **Opened their link** (rate), **Opened, no reply** (the best people to remind), **Never opened**, and the chart **From invitation to reply** (Invited, Opened, Replied, Coming). A guest who replied counts as opened, even from before opens were counted. Cancelled links are left out (`lib/guests/insights.ts`).
- **Guest lists:** the owner's list shows "Opened 3 times, last 5 Mar" or "Not opened yet" and when a reminder went out; the admin list shows "Opened" or "Not opened yet".
- **Reminders:** in **Send invitations or reminders**, switch to **Reminders**. Only guests who have **not replied** are listed and sent to (the server checks again), and nobody is reminded more than once in 24 hours. Choose email, WhatsApp or both. Like invitations, a reminder gives the guest a new link, so the old one stops working. The email says it is a reminder and opens straight to the reply form, in the invitation's language. Logged as `reminders_send`.
- **WhatsApp reminders** need their own approved Meta template (same three values as the invitation template). Set `WHATSAPP_REMINDER_TEMPLATE` to its name; without it the WhatsApp choice is switched off for reminders and email still works.
- The same daily email and WhatsApp caps per site apply to reminders.

## 25. Rate limits and accessibility

- **Rate limits** (stored in MongoDB, per address and, where it matters, per link): RSVP 20 per hour per link and 100 per hour per address; wishes 10 per hour per link and 60 per address; reading an invitation 120 per minute; reading wishes 120 per minute. Added now: public site and template reads (`/api/wedding`, `/api/wedding/[slug]`, `/api/templates`, `/api/templates/[id]`) 600 per minute per address. Photos and songs are not limited because they are cached for a year and a page loads many. Over the limit the answer is 429.
- **Accessibility checks:** `tests/e2e/language-a11y.spec.ts` runs axe-core (WCAG 2 A and AA, serious and critical only) on the home page, template gallery, a template preview, sign-in, the guest invitation in Sinhala and Tamil, every tab of the owner's dashboard and the admin pages. Drawn template thumbnails are decoration hidden from screen readers and are not scanned. Fixed while adding it: muted text colours that were too light (`#81796C` to `#6F675B`, `#777777` to `#666666`, gold text `#A88739` and `#9A7934` to `#80651F`), template card names that did not contain their visible text, "Switch off link for X" button names, and the page language for screen readers.
- The invitation colours an owner picks (accent, text, background) are the owner's choice and are not checked for contrast.

## 26. Template design, palettes and customising (latest changes)

- **The 12 wedding templates now differ from each other**: their own openings (classic-gold gatefold, rose-garden petal bloom, garden-editorial projector slides, lotus-saffron lantern glow, sage-leaf basket, midnight-blue candle reveal, winter-silver fog wipe, lavender-dream bell ripple, terracotta-boho scroll, plum-blossom envelope; ivory-arch and royal-maroon keep their covers), layouts (magazine, poster, bento, stories), fonts, colours and ornaments. Sites already bought keep their saved design; only new choices see the new defaults. `tests/unit/openings.test.mjs` enforces distinct design signatures.
- **No flash of wrong content**: template previews and public wedding pages are read on the server and handed to the page, so the first paint is the real template. A short neutral "Loading…" appears only if the data is not supplied, with a Try again button on failure.
- **Colour palettes** (`lib/wedding/palettes.ts`, 14 palettes): the editor, shared by admin and customer, shows palette cards (radio group, keyboard and screen-reader friendly, checkmark on the active one, "Template default" reset, live sample) and font cards; the raw colour inputs stay under "Custom colours". Picking a palette never changes the opening.
- **Unsaved changes**: the customer editor tracks changes, warns before leaving and shows "You have unsaved changes" or "All changes saved. Guests see your latest version." The toast text stays "Your website is saved."
- **"Invalid" save error fixed**: older wedding records missing text fields (date, time, venue, address, map link, dress code, description) are filled with empty text when read (`lib/wedding/legacy.ts`, used by `safeWedding`), so saving them validates.
- **Sign-up**: the verification-code box shows only after a code was sent to the email typed; the chosen template survives register, login and the switch link between them (also through the dashboard redirect).
- **Guest pages**: English invitations are drawn on the server (`lib/server/invitation.ts`), so there is no spinner and no second request before content; the view is counted by a background call to the API only. Sinhala and Tamil pages are still drawn in the browser because browser locale data for those dates can differ from the server's. Long names wrap on phones.
- **Branded 404 and error pages** (`app/not-found.tsx`, `app/error.tsx`; the error page's button is `retry`, as this Next.js version names it).
- **Performance**: the hero photo is high priority without an extra full-size preload (Classic Gold on a throttled phone 3.3 s to 2.2 s). Lighthouse accessibility is 100 on the checked pages; layout shift fixed on the buyer dashboard and admin notification row.
- **Known gaps**: default stored wording on Sinhala and Tamil pages ("You're Invited!", "reception to follow", closing line) stays English until a native speaker reviews a translation; dashboard and payment wording was left alone on purpose; no physical-phone testing; no full independent security review.

## 27. WhatsApp through a linked number (free, one message at a time)

An alternative to Meta's Cloud API: the admin links one ordinary WhatsApp or WhatsApp Business number by scanning a QR code (like WhatsApp Web), and the platform sends invitations and reminders from it. No template approval, free text, wording the admin and each couple control.

- **Switch:** `WHATSAPP_PROVIDER=web` (linked number), `cloud` (Meta; the default when `WHATSAPP_TOKEN` is set) or `none`. The Cloud API path is unchanged and stays available as a fallback.
- **Risk, said plainly:** this automates WhatsApp Web with the unofficial `whatsapp-web.js` library, which WhatsApp's terms do not allow. A number can be banned however slowly it sends. Use a number you can afford to lose, message only people who know the couple, pin the library version (it is pinned in `whatsapp-worker/package.json`; WhatsApp Web changes can break it).
- **Parts:** the web app only **queues** messages (`whatsapp_jobs` collection, `models/WhatsAppJob.ts`). A separate program, `whatsapp-worker/` (own `package.json`; Chromium never enters the Vercel build), runs on any computer, logs in to WhatsApp Web and sends them. The two meet only in MongoDB, so the worker needs no public address: it makes outbound connections only. Messages wait in the queue while the worker is off.
- **Run it:** `cd whatsapp-worker && npm install` (once; downloads Chromium), then from the project root `npm run whatsapp:local`. It reads `MONGODB_URI` from `.env.local`. The login is kept in `whatsapp-worker/.wwebjs_auth/` (git-ignored, treat as a password); `WHATSAPP_SESSION_DIR` moves it. The worker uses the browser puppeteer downloaded, else a Chrome or Edge already installed (so the ~170 MB download can be skipped with `PUPPETEER_SKIP_DOWNLOAD=1`); `PUPPETEER_EXECUTABLE_PATH` forces one. It presents the real version of that browser to WhatsApp Web (the library's built-in identity makes WhatsApp Web hang); `WHATSAPP_USER_AGENT` overrides it. Checked against the live WhatsApp Web up to the QR code (a phone scan is the one step not tested here).
- **Linking:** admin → **WhatsApp** (`/admin/whatsapp`). While linking, the page shows the QR code (a one-time image for the signed-in admin only; never cached; hidden after 90 s and once linked). On the phone: Settings → Linked devices → Link a device. The page shows state (worker off / waiting for scan / linked / paused), the number, sent today, the queue and its estimated time, with **Pause**, **Resume** and **Log out** (requests the worker acts on within seconds).
- **Pacing (never a blast):** strictly one message at a time; random gap of 30-90 s (`WHATSAPP_MIN_DELAY_S`, `WHATSAPP_MAX_DELAY_S`; cannot go below 15 s); a 5-10 min rest after every 15 (`WHATSAPP_REST_EVERY`); at most 100 a day for the whole number (`WHATSAPP_DAILY_CAP`, hard maximum 300; resets at midnight in `WHATSAPP_TIMEZONE`, default Asia/Colombo); only inside `WHATSAPP_SEND_HOURS` (default 08:00-21:00). "Typing..." is shown for 3-8 s before each message. A number not on WhatsApp is skipped without sending. After 3 failed sends in a row the worker **pauses itself** until the admin resumes. A message left mid-send by a crash is marked failed and never resent automatically. The per-site daily cap (`SEND_DAILY_CAP`) still applies when messages are queued.
- **Links:** sending issues a new link as before, but for a WhatsApp-only send the guest's old link keeps working until the message is really delivered; then the worker switches it. If email also succeeded, the switch happens at once. The finished message (with the private link) is blanked in the queue as soon as it is sent or failed; old jobs are removed after 7 days. A guest already waiting in the queue is not queued twice.
- **Wording (no approval):** placeholders `{guest}`, `{couple}`, `{event}`, `{link}` (required). Built-in English, Sinhala and Tamil text for invitations and reminders, for weddings and other events (`lib/i18n/whatsapp.ts`). The admin sets a default per language (admin → WhatsApp → Message wording); each couple can write their own in the sending panel ("Edit my WhatsApp message wording"); couple beats admin beats built-in. Saved wording that no longer passes the checks is skipped, so a bad record cannot stop a send. Guest names cannot inject placeholders or control characters.
- **Statuses:** guests show WhatsApp **queued / sent / failed**. The sending panel shows "N of yours are waiting (about X)" and checks the queue every 10 s while it has messages, refreshing the guest list when something goes out. Hand-sent single links from the guest list are queued too.
- **API:** admin `GET/POST /api/admin/whatsapp` (status + QR, commands), `GET/PUT /api/admin/whatsapp/templates`; couple `GET/PUT /api/couple/[token]/whatsapp/message`; `GET .../send?queue=1` (cheap queue check, admin and couple). A couple sees only their own queued count; never the whole queue or the sender's number.
- **Tests:** `tests/unit/whatsapp-web.test.mjs` (wording, safe limits, hours, gaps), `tests/unit/whatsapp-queue.test.mjs` (the worker against a real in-memory MongoDB and a fake WhatsApp), `tests/integration/test-whatsapp-web.mjs` (`npm run test:whatsapp`: the real app end to end with a fake worker), `tests/e2e/whatsapp-web.spec.ts` (admin page, QR, wording, a couple's journey).
- **Not built (v1):** a number per couple, incoming replies, delivery/read receipts, a notification when a queue finishes (the open page just updates), Docker/server packaging for the worker.

Security	🟡 Independent review pending
--------------------------------------

- Complete independent security review.
  Your QA document still contains historical performance issues that have subsequently been resolved. Update those sections so future developers understand the current statu

# The Invitation Platform: The Whole Story

*How the system works, told as one journey from the admin's first template to a guest's RSVP. Each chapter says what the person sees, what happens behind the screen, and which technology does the work. File and folder names are given so you can jump straight to the code.*

---

## Contents

1. [The idea in one paragraph](#1-the-idea-in-one-paragraph)
2. [The cast: who uses the system](#2-the-cast-who-uses-the-system)
3. [The toolbox: technology and why each piece is there](#3-the-toolbox-technology-and-why-each-piece-is-there)
4. [The building: how the parts fit together](#4-the-building-how-the-parts-fit-together)
5. [Chapter 1: The admin opens the shop](#5-chapter-1-the-admin-opens-the-shop)
6. [Chapter 2: A couple walks in and looks around](#6-chapter-2-a-couple-walks-in-and-looks-around)
7. [Chapter 3: The couple creates an account](#7-chapter-3-the-couple-creates-an-account)
8. [Chapter 4: Choosing a template and paying](#8-chapter-4-choosing-a-template-and-paying)
9. [Chapter 5: The admin hears about it instantly](#9-chapter-5-the-admin-hears-about-it-instantly)
10. [Chapter 6: Approve or reject](#10-chapter-6-approve-or-reject)
11. [Chapter 7: The couple builds their website](#11-chapter-7-the-couple-builds-their-website)
12. [Chapter 8: The guest list](#12-chapter-8-the-guest-list)
13. [Chapter 9: Every guest gets their own secret link](#13-chapter-9-every-guest-gets-their-own-secret-link)
14. [Chapter 10: Sending the invitations](#14-chapter-10-sending-the-invitations)
15. [Chapter 11: The guest opens the invitation](#15-chapter-11-the-guest-opens-the-invitation)
16. [Chapter 12: The replies come back](#16-chapter-12-the-replies-come-back)
17. [Chapter 13: An app on the phone](#17-chapter-13-an-app-on-the-phone)
18. [Behind the scenes: live notifications](#18-behind-the-scenes-live-notifications)
19. [Behind the scenes: push notifications](#19-behind-the-scenes-push-notifications)
20. [Behind the scenes: the data](#20-behind-the-scenes-the-data)
21. [Behind the scenes: keeping everyone&#39;s data safe](#21-behind-the-scenes-keeping-everyones-data-safe)
22. [Behind the scenes: how we know it works (testing)](#22-behind-the-scenes-how-we-know-it-works-testing)
23. [Running it: setup, settings and commands](#23-running-it-setup-settings-and-commands)
24. [Taking it live: deployment](#24-taking-it-live-deployment)
25. [The older way: private couple links](#25-the-older-way-private-couple-links)
26. [Weddings and other events](#26-weddings-and-other-events)
27. [What is not built yet](#27-what-is-not-built-yet)
28. [Map of the code](#28-map-of-the-code)

---

## 1. The idea in one paragraph

*In one line: a multi-tenant, template-based invitation management system for weddings and other events. Weddings are the main category; the same journey serves birthdays, parties, corporate, religious, seasonal and social events (chapter 26). Below, "couple" also means an Event Organizer.*

The admin designs beautiful wedding invitation website templates and sells them. A couple picks one, pays by bank transfer and uploads the receipt. The admin checks the receipt and approves it, and at that moment the template is unlocked for that couple. The couple fills in their wedding details, photos and story, then adds their guests. Every guest gets a personal, secret link that greets them by name. Guests open it, see the wedding website, and reply (coming or not, how many people, a message). The couple watches the replies arrive. The admin and the couple are told about important events instantly, on screen and, if they allow it, as phone notifications, and both can install the site as an app.

```text
Admin makes and prices templates
   → Couple browses, signs up, picks a template
   → Couple pays by bank and uploads the receipt          (status: Pending verification)
   → Admin is notified instantly, reviews, approves        (template unlocks)
   → Couple is notified, edits the website, adds guests
   → Every guest gets a secret personal link
   → Guest opens the invitation, sends an RSVP
   → Couple sees the RSVP numbers and messages
```

---

## 2. The cast: who uses the system

| Role                                  | How they get in                                                                                                                               | What they can do                                                                                                                                          | What they can never do                                                                                                |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| **Platform admin** (one person) | `/admin/login` with email + password, plus an optional 6-digit authenticator code. The account is created once with `npm run admin:init`. | Build and price templates, set bank details, review receipts, approve or reject payments, block couples, manage every wedding site, see the security log. | Nothing is closed to the admin, but every important action is recorded in the audit log.                              |
| **Wedding couple** (many)       | Sign up at `/couple/register`, sign in at `/couple/login`, work at `/couple/dashboard`.                                                 | Choose and pay for a template; after approval, edit their own website and manage their own guests, replies and wishes.                                    | See or change another couple's anything; use admin pages; approve their own payment; use a template they did not buy. |
| **Guest** (many per wedding)    | Only through their personal link `/invite/<secret>`. No account, no password.                                                               | See the invitation, add the date to a calendar, get directions, reply, leave a wish.                                                                      | See other guests, other weddings, or anything private.                                                                |
| **Public visitor**              | Anyone on the internet.                                                                                                                       | Browse templates and previews, see live (paid) wedding sites.                                                                                             | See unpaid, draft or suspended sites, or anything private.                                                            |

---

## 3. The toolbox: technology and why each piece is there

| Piece                                                              | Version    | What it does here                                                                                                                                                                               |
| ------------------------------------------------------------------ | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Next.js** (App Router, Turbopack)                          | 16.4       | The whole web app: pages and the server API live in one project (`app/`). Every page is rendered on the server per request, which keeps the security policy (CSP nonce) fresh for each visit. |
| **React**                                                    | 19.3       | The user interface: dashboards, forms, the invitation page.                                                                                                                                     |
| **TypeScript**                                               | 5          | Types across the whole code base, checked by `npm run typecheck`.                                                                                                                             |
| **Tailwind CSS**                                             | 4          | All styling, directly in the components.                                                                                                                                                        |
| **MongoDB** with **Mongoose**                          | Mongoose 9 | The database. Weddings, guests, accounts, payments, photos, receipts, sessions and logs are all stored here.                                                                                    |
| **zod**                                                      | 4          | Checks every piece of incoming data. Schemas are "strict", so unexpected fields are refused.                                                                                                    |
| **bcryptjs**                                                 | 3          | Turns passwords into one-way hashes. Passwords are never stored.                                                                                                                                |
| **jose**                                                     | 6          | Signs and checks the short sign-in tokens (JWT, HS256) for the admin, couples and the live-notification tickets.                                                                                |
| **sharp**                                                    | 0.35       | Re-draws every uploaded photo and receipt picture. This removes hidden data (GPS location, camera details, hidden scripts) and rejects fake images. Also draws the app icons.                   |
| **read-excel-file**                                          | 9          | Reads Excel guest lists in the browser.                                                                                                                                                         |
| **qrcode**                                                   | 1.5        | Makes QR codes (gift section, two-step sign-in setup).                                                                                                                                          |
| **gsap** + **@gsap/react**                             | 3.15       | The animations: opening curtains, falling petals, scroll effects.                                                                                                                               |
| **lucide-react**                                             | 1.x        | The icons.                                                                                                                                                                                      |
| **web-push**                                                 | 3.6        | Sends phone and desktop notifications (Web Push, signed with VAPID keys, encrypted).                                                                                                            |
| **ws** (in `realtime-server/`)                             | 8          | Our own small WebSocket server for live notifications.                                                                                                                                          |
| **Ably** (optional service)                                  | REST + SSE | A hosted alternative to our WebSocket server. No Ably SDK is shipped to the browser.                                                                                                            |
| **Brevo** (service)                                          | REST       | Sends invitation and security-alert emails.                                                                                                                                                     |
| **Meta WhatsApp Cloud API** (service)                        | REST       | Sends invitations by WhatsApp template message.                                                                                                                                                 |
| **OpenStreetMap / Photon** (services)                        | —         | The map picker and venue suggestions.                                                                                                                                                           |
| **Playwright**                                               | 1.66       | Drives a real Chromium browser through the whole journey in the tests.                                                                                                                          |
| **mongodb-memory-server**                                    | 10         | Runs a real MongoDB on your computer without installing it (`npm run db:local`).                                                                                                              |
| **Node test runner**                                         | built-in   | Unit tests (`npm test`).                                                                                                                                                                      |
| **ESLint**                                                   | 9          | Code style and React rules (`npm run lint`).                                                                                                                                                  |
| **GitHub Actions**, **gitleaks**, **Dependabot** | —         | CI: lint, types, tests and a secret scan on every push; dependency updates.                                                                                                                     |

---

## 4. The building: how the parts fit together

```mermaid
flowchart LR
  subgraph Browser
    A[Admin dashboard]
    C[Couple dashboard]
    G[Guest invitation]
    SW[Service worker<br/>offline + push]
  end
  subgraph "Next.js app (Vercel or any Node host)"
    P[proxy.ts<br/>security headers, CSP]
    PG[Pages<br/>app/...]
    API[API routes<br/>app/api/...]
    N[notify.ts]
  end
  DB[(MongoDB)]
  RT[Realtime:<br/>our WS server or Ably]
  PS[Browser push services<br/>Google / Apple / Mozilla / Microsoft]
  EM[Brevo email]
  WA[WhatsApp Cloud API]

  A & C & G --> P --> PG
  A & C & G --> API
  API --> DB
  API --> N
  N --> RT --> A & C
  N --> PS --> SW
  API --> EM & WA
```

- **Pages** (`app/`) draw what people see. Private pages first check the sign-in on the server and send people to sign in if needed.
- **API routes** (`app/api/`) do the work. Every one that changes data checks that the request came from this site (same-origin), checks who is asking, validates the data with zod, and only then touches the database.
- **`proxy.ts`** runs before every page. It adds a fresh security policy with a one-time "nonce", so only the site's own scripts can run.
- **`lib/server/notify.ts`** is the single place that tells people about events. It sends the live message and the push notification together.
- **`realtime-server/`** is a separate small program, because platforms like Vercel cannot keep connections open.

---

## 5. Chapter 1: The admin opens the shop

**What the admin sees.** The admin signs in at `/admin/login`. With two-step sign-in on, they also type the 6-digit code from their authenticator app. They land on **Wedding sites** (`/admin/weddings`). The header has links to **Payments** (with a red number when receipts are waiting), **Security**, **Template library** and **Sign out**.

**Building templates** (`/admin/templates`, `components/admin/WeddingTemplateManager.tsx`). For each template the admin sets:

- name, id (made from the name), description, gallery category
- **price for couples** (every built-in wedding template starts at LKR 8,000; 0 means free, and only if the admin chooses it)
- visual style (classic, rose, garden)
- colours, fonts and text size
- first screen (hero) layout, opening animation (card, curtains, lifting card), decoration, falling effect, photo animation, scroll animations
- which sections appear and in what order (hero, couple, story, countdown, details, invitation)

Twelve templates come built in (`lib/wedding/default-templates.ts`), including Classic Gold, Rose Garden, Royal Maroon and Lotus Saffron. Saving a template stores the admin's version in MongoDB (`WeddingTemplate`), which overrides the built-in one with the same id.

**Bank details** (`/admin/payments` → **Bank details**). Account name, bank, account number, branch, currency and payment reference instructions are stored in one record (`PaymentSettings`). Couples see exactly this on their payment page.

**Behind the screen.**

- Sign-in: `app/api/auth/login` checks the password with bcrypt and, if two-step sign-in is on, the TOTP code (RFC 6238). Each code works only once. After 5 wrong tries in 15 minutes (per email and per address) sign-in is locked and the admin gets an alert email.
- The session is two cookies. The **access cookie** is a 15-minute signed token. The **refresh cookie** rotates on every use and is only sent to `/api/auth`. Both point at a session record in the database, so "sign out everywhere" and password changes work instantly. If an old refresh token is ever used again, that session is ended and an alert is sent.

---

## 6. Chapter 2: A couple walks in and looks around

**What the couple sees.** The **home page** shows eight templates under "Make your own wedding website" with **See all templates**; `/templates` shows them all with category filters. Every card shows a preview, name, category, short description, **price** (for example "LKR 15,000" or "Free") and two buttons: **View Preview** and **Select This Template**. Clicking the card itself opens more details. The preview (`/templates/<id>`) shows the full website design with sample content and can be shared.

**Behind the screen.** `app/api/templates` lists the built-in templates merged with the admin's saved ones, and adds the currency from the bank settings. Previews are public; using a template needs an account and an approved payment.

When the couple clicks **Select This Template**, the choice is kept in the browser (`sessionStorage`) and in the address (`/couple/dashboard?template=royal-maroon`). Signing up does not lose it.

---

## 7. Chapter 3: The couple creates an account

**What the couple sees.** Not signed in yet, they land on **Couple sign in** and choose **Create an account**. The form (`components/account/CoupleAuthForm.tsx`) asks for:

| Field                  | Rule                                                     |
| ---------------------- | -------------------------------------------------------- |
| Groom name, Bride name | Required, up to 100 characters, plain text only          |
| Email address          | Valid email, stored in lower case, one account per email |
| Password               | At least 12 characters, letters and at least one number  |
| Confirm password       | Must match                                               |
| Phone number           | Optional                                                 |

After sign-up they are signed in straight away and taken to their dashboard, where the template they picked is already selected.

**Behind the screen.**

- `app/api/couple-auth/register` validates with zod (`lib/validations/couple.ts`). Extra fields such as `status` or `weddingId` make the request fail, so nobody can sign up "already approved".
- The password is hashed with bcrypt (cost 12) into `CoupleAccount.passwordHash`, which is never sent back.
- At most 10 sign-ups per hour from one address. Sign-in shares the admin's lock-out rules.
- Couple sessions (`lib/server/couple-auth.ts`, `CoupleSession`) work like the admin's: a 15-minute access token and a rotating refresh token. They use **different cookie names** and the token says `role: "couple"`, so a couple's token can never act as an admin's, even if someone copies it into the admin cookie. The tests check exactly this.
- Sign-out (`/api/couple-auth/logout`) deletes the session on the server.

---

## 8. Chapter 4: Choosing a template and paying

**What the couple sees.** The dashboard (`/couple/dashboard`) always shows the next step in a coloured banner:

1. **Choose your template**: a list of all templates with prices, Preview and Select buttons.
2. **Pay for your template**: a card with the template, the amount, the bank account name, bank, account number, branch, the reference to use (their names) and the admin's instructions.
3. **Upload payment receipt**: a JPG, PNG, WebP or PDF of the bank slip, up to 4 MB (large photos are made smaller first).
4. The banner changes to **"Pending verification"**. The site cannot be edited yet and is not visible to the public.

A free template (price 0) skips payment and unlocks at once.

**Behind the screen.**

- `app/api/account/wedding` creates the couple's wedding the first time (status `draft`, linked to their account) with the chosen template's design. Two quick clicks cannot make two weddings. The template can be changed while nothing is pending.
- `app/api/account/payments` takes the receipt:
  - The file type is decided from the file's own bytes, never from its name.
  - Photos are re-drawn with sharp.
  - PDFs must really be PDFs and must not contain scripts, launch actions or attachments.
  - The receipt goes into its own private collection (`Receipt`), separate from public photos.
  - A `PaymentRequest` is created with the **amount taken from the template price** (the couple cannot choose it), the currency and a snapshot of the template name.
  - The wedding becomes `payment_pending`.
  - A second receipt is refused while one is waiting.
- The admin is told instantly (next chapter).

---

## 9. Chapter 5: The admin hears about it instantly

**What the admin sees.** If the admin has the dashboard open, without reloading:

- a message pops up: *"New payment receipt received. Kasun & Nadeesha selected “Royal Maroon”."* with a **View Payment** button that opens that payment's review straight away
- a short chime plays
- the **Payments** badge goes up and the list refreshes

If the dashboard is closed but the admin turned on notifications on their phone or computer, a notification appears instead: **"New Wedding Payment — Kasun & Nadeesha uploaded a payment receipt."** Tapping it opens the Payments page.

**Behind the screen.** After saving the payment, the server calls `notifyAdmin("payment.submitted", …)`. That sends the event to the live channel `admin` and a push to every admin device. See [live notifications](#18-behind-the-scenes-live-notifications) and [push notifications](#19-behind-the-scenes-push-notifications).

**Sound rules.** Browsers only allow sound after the person has clicked or tapped the page once. The dashboard therefore has an **Enable notification sound** switch, a **Test sound** button and a status line ("● Live updates on" or "Checking every 30 seconds"). The chime is drawn with Web Audio, so no sound file is needed (`components/realtime/sound.ts`).

---

## 10. Chapter 6: Approve or reject

**What the admin sees** (`/admin/payments`, `components/admin/PaymentsManager.tsx`). Three tabs:

- **Payments**: filter (waiting / approved / rejected / all). Each card shows the couple's names, email, phone, template, amount and when it was sent. **View payment** opens the review window: the receipt itself (photo shown in place, PDF opened in a new tab), all details, a note box, and two buttons:
  - **Approve Payment** (asks "Approve this payment?" first)
  - **Reject Payment** (a reason is required; the couple will see it)
- **Couple accounts**: every couple with their site status, and **Block / Unblock**. Blocking signs them out everywhere at once.
- **Bank details**: see Chapter 1.

**When approved:**

- The payment becomes `approved`, and the wedding becomes `active` with the paid template's design.
- The couple is told instantly: *"Your payment has been approved. Your “Royal Maroon” wedding template is now unlocked."* (on screen, or as a push notification).
- Their dashboard opens up the website editor and the guest list.
- The site becomes visible to the public.

**When rejected:**

- The payment becomes `rejected` with the admin's reason, and the wedding goes back to `draft`.
- The couple is told and sees: *"Your last receipt was not accepted: <reason></reason>. Please upload a corrected receipt."*
- They upload a new receipt, and the admin gets "Corrected receipt received".

**Behind the screen.** Approve and reject only change a payment that is still `pending`, in one database step (`lib/server/payments.ts`). Two clicks, or two admins, at the same moment approve it only once; the tests send two approvals at once to prove it. Every decision is written to the audit log. The receipt is served with a "sandbox" security policy, so a file can never run anything inside the site.

---

## 11. Chapter 7: The couple builds their website

**What the couple sees.** After approval the dashboard has two tabs: **Guests and invitations** and **Wedding website**. The website tab is the same full editor the admin uses (`components/account/CoupleWebsiteEditor.tsx` reusing `components/admin/WeddingDetailsForm.tsx`):

- **Wedding information:** names, date, time (clock picker that understands "4:30 PM", "16:30", "4pm"), venue name with suggestions, address, Google Maps link, a map where they click to place the venue pin, dress code (style plus colour swatches), description.
- **The venue, in any ONE way:** (1) paste a Google Maps link, full or short (`maps.app.goo.gl/…`), and the pin is placed for you; (2) search or click the map; or (3) type the latitude and longitude. Even just the venue name and address is enough. The invitation map then shows, in this order: the pin (exact, OpenStreetMap), the place named in the Google link, or a search for the name and address (Google map). With nothing set it shows a "Venue to be announced" card instead of an empty map. Short links are opened by the server (only ever to Google Maps addresses, at most 4 redirects) and, on save, a link without a pin fills in the pin (`lib/wedding/location.ts` `venueMap`, `lib/server/maps-link.ts`, `/api/maps/resolve`).
- **Style:** colours, fonts, text size, first-screen layout, opening animation, decoration, falling effect, photo animation, scroll animations.
- **Content:** page title and share text, menu labels, hero text and photo, bride and groom profiles, the love story timeline, countdown wording, invitation wording, gallery (up to 12 photos), background music (upload or built-in music box), day schedule, gift details with QR code, the wishes wall, footer links.

The template field is locked to the template they bought. **Save wedding details** saves everything and the public site updates.

**Behind the screen.**

- Everything goes through `/api/couple/me/wedding`. The word `me` means "the signed-in couple's own wedding". The server looks it up from the session; an ID typed into the request is ignored or refused.
- The **template and the section layout** always stay as the admin built them. Colours, fonts, effects, wording, photos and music can change. Choosing a different paid template needs a matching approved payment (otherwise "402").
- Photos go to `/api/couple/me/images` and are re-drawn with sharp. Songs (MP3/M4A, up to 4 MB) go to `/api/couple/me/audio`. Both are stored in MongoDB (`Image`) and served from `/api/images/<id>`.
- All text is checked as plain text: HTML tags, `javascript:` links and control characters are refused.

---

## 12. Chapter 8: The guest list

**What the couple sees** (Guests tab, `components/couple/CoupleGuests.tsx`):

- Numbers at the top: **Invitations, People coming, Accepted, Not coming, No reply**.
- **Add a guest**: invitation for one person, a couple or a family; guest name; partner's name (couple); family name (family); WhatsApp number (optional); email (optional).
- **Import from a spreadsheet**: an Excel (.xlsx) or CSV file. Accepted headings in any order: `Name`/`Guest name`, `Second name`/`Family name`, `Type`, `Email`, `Phone`/`Mobile`. **Example file** shows the layout. Choosing a file first shows a **preview**: how many rows are ready, which rows have problems (with the row number and the reason, such as "A couple needs a second name" or "Email is not valid") and which are already on the list. Nothing is saved until **Import N guests** is pressed; rows with problems are left out and can be fixed and imported later. **Cancel** imports nothing.
- **Download list for Excel**: an export with names, type, contact, invitation and reply status, number attending and message.
- The list: search, filter by reply, and for each guest **Send again** (new link), **Switch off link** / **Switch on link**, **Edit** and **Remove**.
- **Messages and wishes**: every RSVP message and wish, plus the switch for the public wishes wall.

**Behind the screen.**

- Import has three modes (`lib/server/import-guests.ts`, rows checked by `lib/guests/import-check.ts`): `preview` checks and reports every row and saves nothing; `valid` adds only the good rows (used after the preview is confirmed); the default adds all rows or none if any row has a problem. Up to 300 rows per file.
- The export (`lib/server/export-guests.ts`) adds a mark so Excel opens it correctly. Any cell starting with `=`, `+`, `-` or `@` gets an apostrophe so it cannot run as a formula ("CSV injection").
- A list holds up to 1000 guests.

---

## 13. Chapter 9: Every guest gets their own secret link

**What happens.** Whether added by hand or imported, every guest gets a link like:

```text
https://yourdomain.com/invite/LzWR1xCiL7Z1LThz_aaKTioc-VOD836KL5aGuO5vdIs
```

When Sandun opens his link, the invitation says **"Dear Sandun,"**. Samantha's says **"Dear Samantha,"**. A couple guest sees "Dear A & B,", a named family sees "Dear Perera Family,".

**Behind the screen** (`lib/guests/token.ts`):

- The link is 43 random characters (256 bits). It contains **no name, no phone number and no database ID**, so it cannot be guessed or worked out.
- The database stores only a **SHA-256 hash** of it. Even someone with a copy of the database cannot rebuild the links.
- That is why a new guest's link is **shown once**. If it is lost, **Send again** makes a new one and the old one stops working.
- The couple (and the admin) can **switch a link off** ("revoke": the guest sees "not found", their reply is kept) and **switch it on** again. `/api/couple/me/guests/<id>/revoke` and `/reactivate` look the guest up only inside the couple's own wedding.
- The couple can copy the link, open WhatsApp with a ready message (`https://wa.me/<number>?text=…`), or send by email.

---

## 14. Chapter 10: Sending the invitations

**What the couple sees.** **Send invitations** opens a panel: pick guests and channels (**Email** and/or **WhatsApp**) and send. Each guest then shows "sent to …" or "failed to …".

**Behind the screen** (`lib/server/send.ts`):

- **Email** goes through Brevo (`lib/server/email.ts`, needs `BREVO_API_KEY` and `EMAIL_FROM`).
- **WhatsApp** goes through the Meta Cloud API using an approved template with `{{1}}` the guest, `{{2}}` the couple and `{{3}}` the link (`lib/server/whatsapp.ts`, needs `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID`).
- Sending makes a **fresh link**. The old link is replaced only if at least one message was accepted, so a failed send never leaves a guest without a working link.
- At most `SEND_DAILY_CAP` messages per wedding per channel per day (default 300).
- Without the service keys a channel is simply switched off; copying and sharing by WhatsApp still work.
- When a send finishes, the couple who owns the wedding is told (on the dashboard and by push): *"Invitations sent: all 5 went out."* or *"Invitations: 3 sent, 2 could not be sent. Open your guest list to see which and try again."*

---

## 15. Chapter 11: The guest opens the invitation

**What the guest sees** (`components/invitation/InvitationPage.tsx`). On the phone, in the couple's template:

1. An opening cover (for example curtains that part) with **"Dear Sandun,"**, the couple's names and **Open invitation**.
2. The wedding website: hero, the couple, their story, a countdown, the details (date, time, venue, dress code), a map with **Directions**, the day schedule, gallery, gift details, wishes wall, background music.
3. **Add to calendar**: Google Calendar, or an `.ics` file for Apple and Outlook.
4. **The RSVP form**: Joyfully accept / Sadly decline, how many people (1–20; 2 by default for a couple), a message for the couple (up to 500 characters). The guest can change the reply later.
5. **Leave a wish** (when the couple turned the wishes wall on): one wish per guest, up to 300 characters.
6. A WhatsApp share button.

**Behind the screen.**

- `/api/invitations/<secret>` hashes the link and looks it up. Unknown, revoked or wrong links, and links to unpaid or suspended weddings, all give the same "not found".
- The guest's name comes from the database, never from the link.
- RSVP: 20 changes per hour per link. Wishes are limited too.
- The wish form takes only a message. The name comes from the guest record, and any extra field (such as a different wedding) is refused.

---

## 16. Chapter 12: The replies come back

**What the couple sees.** The moment Sandun replies, the couple's open dashboard shows *"Sandun replied: coming (2)."* on screen, or they get a **"New RSVP"** push on their phone. The numbers update. Messages appear under **Messages and wishes**. A new wish shows *"Sandun left you a wish."*

**Behind the screen.** The RSVP and wish routes find which couple owns the wedding and call `notifyCouple(...)`. Only that couple's channel and devices get it.

---

## 17. Chapter 13: An app on the phone

**What people see.**

- On Android and desktop Chrome or Edge: an **Install app** button. On iPhone: *"Install: tap Share, then “Add to Home Screen”."*
- The installed app opens full screen with its own icon (two rings and a heart on dark brown) and the name "Weddings". App shortcuts go to "My wedding" and "Admin payments".
- **Enable notifications** asks permission and remembers this device. The button then reads **Notifications on · Turn off**. On iPhone this works only from the installed app (iOS 16.4 or later).
- Offline, public pages opened before (home, templates, wedding sites) still show. Everything else shows a friendly **"You are offline"** page (`app/offline/page.tsx`).

**Behind the screen.**

- `app/manifest.ts` describes the app (name, colours, icons 192/512 and a "maskable" one, shortcuts). Icons are drawn by `scripts/make-icons.mjs`.
- `public/sw.js` is the **service worker**. It is registered only in the production build:
  - build files and icons are cached
  - public pages: fresh when online, the last copy when offline
  - **never cached:** `/admin`, `/couple`, `/invite` and every `/api` call, because they hold personal data and private links
  - it also shows push notifications and opens the right page when one is tapped (only pages on this site)

---

## 18. Behind the scenes: live notifications

One setting, `REALTIME_PROVIDER`, picks how live messages travel:

| Value              | How it works                                                                                                                                            | Needs                                                                                                                            |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `ws`             | Our own WebSocket server (`realtime-server/server.mjs`, Node + `ws`). The app POSTs events to it; dashboards keep a connection open to it.          | Somewhere to host it that allows long connections (Render, Railway, a VPS). `REALTIME_SERVER_URL`, `REALTIME_SERVER_SECRET`. |
| `ably`           | Ably, a hosted service. The app publishes with Ably's REST API; browsers listen through Ably's server-sent-events address. No Ably code in the browser. | `ABLY_API_KEY`.                                                                                                                |
| `none` (default) | No live connection; dashboards check every 30 seconds.                                                                                                  | Nothing.                                                                                                                         |

**The flow:**

```text
Couple uploads receipt
  → API saves PaymentRequest in MongoDB
  → notifyAdmin("payment.submitted", {couple, template})
      → realtime: publish to channel "admin"
      → push: send to every admin device
  → Admin dashboard (useLiveEvents) receives it
  → toast + chime + badge + list refresh
```

**Tickets.** A dashboard first asks `/api/realtime/token` for a ticket:

- The admin gets a ticket for channel `admin`; a couple only for `couple-<their id>`.
- Nobody can ask for someone else's channel.
- For `ws` the ticket is a 1-hour signed token; the WebSocket server checks the signature and channel before letting anyone listen. Only the app, which knows the secret, can publish.
- For `ably` the server signs an Ably token request that allows **subscribe only** on that one channel; the Ably key never leaves the server.

If the connection drops, the dashboard reconnects with growing waits (2 s, 4 s, 8 s … up to a minute) and checks every 30 seconds in the meantime, so nothing is lost, only delayed. The security policy (`proxy.ts`) allows connections only to the configured realtime address.

**Events:** `payment.submitted`, `payment.resubmitted`, `security.alert` → admin; `payment.approved`, `payment.rejected`, `rsvp.received`, `wish.received`, `send.completed`, `send.failed`, `site.suspended`, `site.reactivated` → the couple. Security alerts are sent at most once per kind per hour (also by email when email is set up). The wording lives in `lib/realtime/messages.ts`.

---

## 19. Behind the scenes: push notifications

1. The person clicks **Enable notifications**. The browser asks permission.
2. The browser makes a "subscription": a personal address at its push service (Google, Apple, Mozilla or Microsoft) plus encryption keys. It is created with the site's public **VAPID key** from `/api/push/key`.
3. `/api/push/subscribe` saves it as a `PushSubscription` for the signed-in admin or couple. The owner always comes from the session, never from the request. Up to 10 devices per person.
4. When something happens, `notifyAdmin`/`notifyCouple` builds the message (`pushMessage` in `lib/realtime/messages.ts`) and `lib/server/push.ts` sends it with **web-push**, signed with the VAPID private key and encrypted for that device only.
5. The service worker shows it. Tapping opens the right page.
6. If a push service answers "gone" (404/410), that device is deleted.

**Safety:** the server only sends to the real push services. A subscription pointing anywhere else (for example an internal address) is refused, so nobody can use the server to call other addresses.

| Notification                                                                                                       | Who    | Opens                 |
| ------------------------------------------------------------------------------------------------------------------ | ------ | --------------------- |
| New Wedding Payment — *Kasun & Nadeesha uploaded a payment receipt.*                                            | Admin  | `/admin/payments`   |
| Corrected payment receipt                                                                                          | Admin  | `/admin/payments`   |
| Payment approved                                                                                                   | Couple | `/couple/dashboard` |
| Receipt needs attention                                                                                            | Couple | `/couple/dashboard` |
| New RSVP / New wish                                                                                                | Couple | `/couple/dashboard` |
| Invitations sent / Some invitations failed                                                                         | Couple | `/couple/dashboard` |
| Site suspended / Site live again                                                                                   | Couple | `/couple/dashboard` |
| Security alert (e.g. sign-in locked after failed attempts, old token reused, password or two-step sign-in changed) | Admin  | `/admin/security`   |

---

## 20. Behind the scenes: the data

All in MongoDB, one model file each in `models/`.

| Collection                 | What it holds                | Important fields                                                                                                                                                                                                                                                                                                    |
| -------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Wedding**          | One wedding website          | `slug` (public address), `coupleId` (owner), `accessStatus` (draft / payment_pending / active / suspended), `templateId`, names, date, time, venue, map pin, dress code, description, `content` (all wording, photos, style, sections), `coupleAccessHash` (older private link, hidden), `showOnHome` |
| **WeddingTemplate**  | Admin's templates            | `_id` (id), name, description, category, theme, style, sections, **price**                                                                                                                                                                                                                                  |
| **CoupleAccount**    | A couple's sign-in           | names, email (unique), `passwordHash` (hidden), phone, `weddingId`, `status` (active / blocked)                                                                                                                                                                                                               |
| **CoupleSession**    | A signed-in couple browser   | `coupleId`, `refreshHash`, `previousRefreshHash`, `rotatedAt`, `idleExpiresAt`, `expiresAt` (deleted automatically)                                                                                                                                                                                     |
| **PaymentRequest**   | One receipt for one template | `coupleId`, `weddingId`, `templateId`, `templateNameSnapshot`, `amount`, `currency`, `receiptFileId`, `status` (pending / approved / rejected), `adminNote`, `submittedAt`, `reviewedAt`, `reviewedBy`                                                                                      |
| **Receipt**          | The receipt file (private)   | `coupleId`, `data`, `contentType` (jpeg / png / webp / pdf)                                                                                                                                                                                                                                                   |
| **PaymentSettings**  | Bank details (one record)    | account name, bank, account number, branch, instructions, currency                                                                                                                                                                                                                                                  |
| **Guest**            | One invitation               | `weddingId`, type, names, email, phone, `invitationTokenHash` (hidden), `invitationStatus`, `rsvpStatus`, `rsvpCount`, `rsvpMessage`, `rsvpAt`, send results                                                                                                                                          |
| **Wish**             | A guest's wish               | `weddingId`, `guestId` (one per guest), name, message                                                                                                                                                                                                                                                           |
| **Image**            | Uploaded photos and songs    | `data`, `contentType`                                                                                                                                                                                                                                                                                           |
| **PushSubscription** | A device for notifications   | `ownerType` (admin / couple), `ownerId`, `endpoint`, `keys`, `deviceLabel`                                                                                                                                                                                                                                |
| **Admin**            | The one admin                | name, email, password hash, two-step secrets (encrypted), recovery code hashes                                                                                                                                                                                                                                      |
| **AdminSession**     | A signed-in admin browser    | like CoupleSession                                                                                                                                                                                                                                                                                                  |
| **AuditEvent**       | The security log             | time, who, what, result, wedding, address, detail (deleted after 180 days)                                                                                                                                                                                                                                          |
| `login_attempts`         | Rate-limit counters          | deleted automatically                                                                                                                                                                                                                                                                                               |

**A wedding's life:**

```mermaid
stateDiagram-v2
  [*] --> draft: couple picks a paid template
  [*] --> active: couple picks a free template
  draft --> payment_pending: receipt uploaded
  payment_pending --> active: admin approves
  payment_pending --> draft: admin rejects
  active --> suspended: admin "Suspend site"
  suspended --> active: admin "Reactivate site"
```

On **Wedding sites** each site shows its status (Live, Suspended, Not paid yet, Payment waiting) and live sites have **Suspend site** (with a confirm), suspended ones **Reactivate site** (`/api/admin/weddings/<id>/status`). A suspended site is hidden from the public and guests, its couple cannot manage it (neither through the account nor a private link) and is told. Reactivating never unlocks an unpaid site. Only **active** weddings (and older ones made before accounts existed) are visible to the public and to guests.

---

## 21. Behind the scenes: keeping everyone's data safe

**"Can someone change an ID in the address and see another couple's data?"** No, and an automated test tries exactly that (`tests/e2e/access-control.spec.ts`):

- Couple pages and couple API routes **never take a wedding ID from the address or the request**. They always use the signed-in couple's own wedding (`me`). Putting another wedding's ID in the address, a query string or the request body changes nothing.
- Guest, wish and receipt lookups always include the owner as well as the ID. Another couple's guest ID simply gives "not found".
- Admin pages and routes need the admin's session. A couple's session, even disguised as an admin cookie, is refused.
- Guest links are 256-bit random codes, stored only as hashes. Changing one character gives "not found".
- Public answers never contain passwords, hashes, private-link codes, receipt references or who owns a site.
- Unpaid, draft and suspended sites and their wishes are hidden.

**Other protections:**

| Area           | Protection                                                                                                                                                                                                     |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Passwords      | bcrypt hashes; 12+ characters with letters and a number; lock-out after repeated failures; alert email                                                                                                         |
| Sessions       | short signed tokens, rotating refresh tokens, server-side session records, reuse detection, "sign out everywhere"                                                                                              |
| Admin          | optional two-step sign-in (TOTP) with one-time recovery codes                                                                                                                                                  |
| Forms and APIs | zod "strict" checks everywhere; plain text only; request size limits; same-origin check on every change (stops cross-site forgery)                                                                             |
| Database       | queries never take raw request objects; no risky operators                                                                                                                                                     |
| Pages          | Content-Security-Policy with a fresh nonce per request; `X-Frame-Options`, `nosniff`, HSTS, `Referrer-Policy` (private links never leak through the Referer); private pages `no-store` and `noindex` |
| Uploads        | type from the file's bytes; photos re-drawn by sharp (drops hidden data, refuses "decompression bombs"); PDFs with scripts or attachments refused; receipts private and sandboxed                              |
| Exports        | spreadsheet formula injection neutralised                                                                                                                                                                      |
| Push           | only real push services; signed and encrypted                                                                                                                                                                  |
| Live           | per-channel tickets; publish needs the shared secret                                                                                                                                                           |
| Offline        | private pages and API answers never cached                                                                                                                                                                     |
| Rate limits    | sign-in, sign-up, RSVP, wishes, uploads, sending, tickets (stored in MongoDB)                                                                                                                                  |
| Audit          | sign-ins, payments, approvals, blocks, exports, imports and sends are logged for 180 days                                                                                                                      |
| CI             | lint, types, tests and a gitleaks secret scan on every push; Dependabot                                                                                                                                        |

---

## 22. Behind the scenes: how we know it works (testing)

| Layer                               | Command                      | What it covers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Unit tests** (92)           | `npm test`                 | Validation rules, payment state rules, receipt checks, guest greetings, CSV safety, realtime channels and Ably signing, a real WebSocket server (only signed tickets connect, each hears only its own channel), push endpoint allowlist, manifest, service worker rules, and code-wide security rules (every changing route checks origin, every admin route checks the admin, no unsafe HTML, no secrets in browser code)                                                                                                                                                                   |
| **Integration**               | `npm run test:integration` | Starts the real app against a fresh database, plus the realtime server and a fake HTTPS push service, and calls the API like an attacker and like real users: sign-in and lock-outs, two-step sign-in, headers, uploads, injection and XSS, sizes, audit, guests and links, couple accounts, receipts, reject → resubmit → approve, double approval, isolation between couples, blocking, the couple dashboard, live events on the right channels, signed and encrypted push, cleanup of gone devices                                                                                      |
| **Browser (end to end)** (about 140) | `npm run test:e2e`         | A real Chromium browser: the full journey (admin → couple sign-up → payment → reject → resubmit → approve → website edit → guest → guest reply → couple sees it → isolation → sign out, no console errors); both dashboards updating live without reloading and the sound setting; the installable app, offline behaviour and the notification switch; the role-by-role access-control attack suite; and the home-page templates, the guest import preview switching a guest's link off and on; the venue set in each of the ways; suspending a site; and the View Payment button |

The browser suite is now about 140 tests and the unit suite 92. Extra opt-in runs cover Firefox, WebKit and phone profiles (with Sinhala and Tamil pages), Core Web Vitals, Lighthouse on public, buyer and admin pages, and the real Google and OpenStreetMap embeds; results are in `docs/QA-AUDIT.md`.

Each browser run uses its own throwaway database (`wi_e2e`) and the production build. Before them run `npm run db:local` and `npm run build`.

---

## 23. Running it: setup, settings and commands

**First time on a computer:**

```bash
npm install
cd realtime-server && npm install && cd ..   # only if you use our WebSocket server
npm run db:local                              # terminal 1: MongoDB on 127.0.0.1:27017
npm run admin:init                            # once: makes the admin from ADMIN_* settings
npm run dev                                   # terminal 2: http://localhost:3000
npm run realtime:local                        # terminal 3 (optional): live updates on :4100
```

**Settings** (`.env.local` on your computer, the hosting dashboard in production; `.env.example` lists them all):

| Setting                                                                                             | Needed        | Purpose                                                                |
| --------------------------------------------------------------------------------------------------- | ------------- | ---------------------------------------------------------------------- |
| `MONGODB_URI`                                                                                     | yes           | the database                                                           |
| `SESSION_SECRET`                                                                                  | yes           | 32+ random bytes; signs sign-in tokens                                 |
| `APP_URL`                                                                                         | in production | the site's real https address (used in links sent to guests)           |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`                                                 | once          | for `npm run admin:init`                                             |
| `PAYMENT_CURRENCY`                                                                                | no            | default currency (LKR)                                                 |
| `BREVO_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME`                                              | for email     | invitations and alerts by email                                        |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE`, `WHATSAPP_TEMPLATE_LANG` | for WhatsApp  | invitations by WhatsApp                                                |
| `SEND_DAILY_CAP`                                                                                  | no            | messages per wedding per channel per day (300)                         |
| `SECURITY_ALERT_EMAIL`                                                                            | no            | where security alerts go (defaults to the admin)                       |
| `REALTIME_PROVIDER`                                                                               | no            | `ws`, `ably` or `none`                                           |
| `REALTIME_SERVER_URL`, `REALTIME_PUBLIC_URL`, `REALTIME_SERVER_SECRET`                        | with `ws`   | our WebSocket server                                                   |
| `ABLY_API_KEY`                                                                                    | with `ably` | Ably key                                                               |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`                                      | for push      | make the keys with `npm run push:keys`; subject is `mailto:you@…` |
| `DEV_ALLOWED_ORIGINS`, `LOGIN_ATTEMPT_LIMIT`                                                    | no            | development helpers                                                    |

**Commands:**

| Command                                  | Does                                                                 |
| ---------------------------------------- | -------------------------------------------------------------------- |
| `npm run dev`                          | development server                                                   |
| `npm run build` / `npm start`        | production build and server (service worker and push work only here) |
| `npm run lint` / `npm run typecheck` | code checks                                                          |
| `npm test`                             | unit tests                                                           |
| `npm run test:integration`             | API tests (needs `db:local` and a build)                           |
| `npm run test:e2e`                     | browser tests (needs `db:local` and a build)                       |
| `npm run db:local`                     | local MongoDB without installing it                                  |
| `npm run realtime:local`               | our WebSocket server on :4100                                        |
| `npm run push:keys`                    | make a VAPID key pair                                                |
| `npm run admin:init`                   | create the admin (refuses to run twice)                              |
| `npm run wedding:seed:local`           | sample wedding for local work                                        |

---

## 24. Taking it live: deployment

1. **Database:** MongoDB Atlas (the free tier has 512 MB; photos, songs and receipts are stored in it).
2. **The app:** Vercel or any Node host. Set every setting from section 23, especially `APP_URL` (https), `SESSION_SECRET` and `MONGODB_URI`.
3. **Live notifications**, choose one:
   - **Ably:** set `REALTIME_PROVIDER=ably` and `ABLY_API_KEY`. Nothing else to host.
   - **Our server:** deploy `realtime-server/` on Render, Railway or a VPS with `REALTIME_SERVER_SECRET` (same as the app), `PORT`, and `ALLOWED_ORIGINS=https://yourdomain.com`. Then set `REALTIME_PROVIDER=ws`, `REALTIME_SERVER_URL` and `REALTIME_PUBLIC_URL` (its https address) in the app.
4. **Push:** set the three `VAPID_*` settings. Push needs https.
5. **Email / WhatsApp:** set the Brevo and WhatsApp settings. The WhatsApp template must be approved by Meta.
6. **In the admin panel:** enter the bank details and set template prices.
7. **Check on real devices:** install the app on Android and iPhone, turn on notifications, upload a test receipt, approve it.

---

## 25. The older way: private couple links

Before couple accounts existed, the admin made each wedding and could give the couple a private link (`/couple/<token>`) to manage only their guest list. This still works for weddings the admin creates by hand (**Wedding sites → Create couple guest-list link**, and **Stop** to switch it off). These links can manage guests but **cannot** edit the website or upload files; those are for signed-in couple accounts only. The admin can also run everything for a couple from their workspace (`/admin/weddings/<id>`).

---

## 26. Weddings and other events

The same pipeline works for any event, because **the template decides what kind of event a site is**.

```text
Admin creates templates (category + event type, price, wording, public or hidden)
   → Wedding Couple or Event Organizer selects one and pays
   → Admin verifies the receipt and unlocks it
   → Organizer builds the site: Wedding Details, Birthday Details, Event Details …
   → Adds or imports guests (individual, couple, family)
   → Every guest gets a personal secret link
   → Sends by WhatsApp, email or copied link
   → Guests view the invitation and RSVP
   → Organizer tracks replies, attendance, messages and wishes
```

1. **The admin** sets each template's *category* (Wedding, Celebration, Party, Corporate, Religious, Seasonal, Social) and *event type* (birthday, christmas_party, annual_dinner, … or `other` with a label such as "Client Appreciation Dinner"). Unticking **Public** hides a template from the gallery and new buyers only; people already using it keep everything.
2. **The visitor** filters the gallery by category. Golden Birthday is the first non-wedding template.
3. **Signing up**, they say whether they are a Wedding Couple or an Event Organizer. A wedding template always needs the groom's and bride's names; if they are missing, the dashboard asks for them before the pay card.
4. **The server** copies the event type from the template into the site and the payment (snapshots for category and event type), and again on approval. Nothing the browser sends can change it.
5. **The editor** shows the right fields: groom and bride for weddings; event title, host, date, time, contact and description for everything else. The public contact number is shown to guests only if filled in.
6. **The guest** reads one personal line, e.g. "Dear Sandun, you are invited to Nadeesha's Birthday Celebration." `{guestName}` is only the name ("Sandun & Samantha", "Perera Family"), never "Dear …".
7. **Messages** follow the event: the admin sees "New Payment Received. Nadeesha selected Golden Birthday Template."; emails, WhatsApp text and calendar entries use the event's title. Automatic WhatsApp for events needs the generic Meta template (`WHATSAPP_TEMPLATE_STYLE=generic`).

**Opening experiences.** Beyond the wedding templates and Golden Birthday, 35 event templates come built in, and a template can choose one of 24 opening animations (envelope, candle, balloon, gift and more) that plays when the guest taps. Guests who ask for reduced motion get a simple fade. See FEATURES.md, section 16.

**Previews and live updates.** An unknown template preview, or a hidden one seen by the public, is a "not found" page. When a guest replies or sends a wish, the organizer's counts, rows and messages refresh without reloading.

Old sites, links and templates keep working unchanged: anything without an event type is a wedding, and old style categories ("Floral") become the template's style label.

---

## 27. What is not built yet

From the original plan, these are still open:

| Item                                 | Today                                                                                                                                                                                                                      |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sinhala / Tamil default page wording | Invitations can be written in Sinhala and Tamil (section 23 of FEATURES). The stored default phrases ("You're Invited!", "reception to follow", the closing line) stay English until a native speaker reviews translations |
| Online card payments                 | Bank transfer and receipt only, by design for now                                                                                                                                                                          |

Also still to try on real devices: Ably with a real key, and push on a real Android phone and iPhone.

---

## 28. Map of the code

```text
app/
  page.tsx, weddings/[slug], templates/, invite/[token]      public pages
  couple/register, couple/login, couple/dashboard            couple account
  couple/[token]                                             older private guest-list link
  admin/ (login, weddings, templates, payments, security)    admin
  offline/, manifest.ts                                      installable app
  api/
    auth/            admin sign-in, refresh, sign-out
    couple-auth/     couple sign-up, sign-in, refresh, sign-out
    account/         couple status, choose template, upload receipt, own receipt
    couple/[token]/  guests, import, export, send, whatsapp, wishes ("me" = own wedding)
                     wedding, images, audio (accounts only)
    admin/           weddings, guests, templates, payments, couples, bank details, images, security
    invitations/     a guest's invitation, RSVP, wish
    realtime/token   live-notification ticket
    push/            push key, subscribe / unsubscribe
    templates, wedding, wishes, images, health               public reads
components/
  account/   couple sign-in, dashboard, workspace tabs, website editor
  admin/     admin dashboard, editors, guest list, payments, security
  couple/    guest list (shared by account and private link)
  guests/    send invitations panel
  invitation/ guest invitation page and actions
  wedding/   the public website sections, effects, template gallery
  realtime/  live events hook, chime, sound switch
  pwa/       service-worker registration, enable notifications, install app
  ui/        toasts, confirm dialog, time picker
lib/
  server/    auth, couple-auth, payments, notify, push, realtime, uploads, rate limits, audit, email, whatsapp …
  validations/ zod schemas (guest, wedding, couple, push, receipt …)
  realtime/  shared channel rules and notification wording
  guests/    tokens, greetings, CSV, sharing
  wedding/   templates, styles, default content, calendar, maps
models/      MongoDB collections (section 20)
proxy.ts     security headers and Content-Security-Policy
public/sw.js service worker            public/icons/  app icons
realtime-server/  our WebSocket server (separate package)
scripts/     tools: local DB, admin setup, icons, seed
tests/       unit/ (quick tests), integration/ (API against a test DB), e2e/ (browser tests)
docs/        FEATURES.md (feature reference), SYSTEM-STORY.md (this story)
```

---

## Latest changes (quality pass)

- Previews and public pages load already filled in (no generic placeholder flash); English guest invitations are drawn on the server.
- The 12 wedding templates look and open differently; customers pick colours from palette cards and fonts from font cards; the editor warns about unsaved changes.
- Sign-up no longer shows the code box early and remembers the chosen template; older wedding records save without the "Invalid" error.
- Branded not-found and error pages; `npm run dev:all` starts everything needed for live notifications.
- Tested in Chromium, Firefox, WebKit and emulated phones, with Lighthouse and speed measurements; accessibility scores 100 on the checked pages. Details and remaining gaps: `docs/QA-AUDIT.md`.

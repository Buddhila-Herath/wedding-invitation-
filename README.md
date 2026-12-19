# Invitation Platform for Weddings and Events

A multi-tenant, template-based invitation management system for weddings and other events, built with Next.js App Router, TypeScript, MongoDB, and Mongoose. Weddings are the main category; birthdays, parties, corporate, religious, seasonal and social events use the same flow. The admin creates templates, verifies payments and unlocks them; each Wedding Couple or Event Organizer sees only their own site, guests, links, RSVPs and payments.

Journey: admin creates templates → organizer selects and pays → admin verifies and unlocks → organizer builds the site → adds or imports guests → each guest gets a personal link → sent by WhatsApp, email or copied link → guests view and RSVP → organizer tracks replies, attendance, messages and wishes.

One private admin manages separate invitation workspaces, reusable templates, and each organizer’s guest list. Guest links use random tokens while only their SHA-256 hashes are stored.

## Project structure

```text
app/                    Routes only: pages and API route handlers
components/
  admin/                Admin dashboard, guest list, editors, managers
  invitation/           Guest invitation page
  wedding/              Wedding page provider and section renderer
    sections/           Navbar, Hero, Couple and other page sections
lib/
  guests/               Greetings, invitation tokens, per-wedding scoping
  server/               Auth, database connection, HTTP helpers, rate limiting
  validations/          Zod input schemas
  wedding/              Default content, templates, page metadata
  api-client.ts         Browser fetch helper
  types.ts              Shared types
models/                 Mongoose models
public/                 Static assets
scripts/                Tools you run yourself: admin setup, local database, local seed, dev:all
tests/                  All automated tests, in three folders:
  unit/                 Quick unit tests (npm test)
  integration/          The whole API against a throwaway database (npm run test:integration, npm run test:whatsapp)
  e2e/                  Browser tests (Playwright), plus opt-in performance, Lighthouse, map and cross-browser runs
docs/                   FEATURES, SECURITY, SYSTEM-STORY and QA-AUDIT (latest test and audit results)
```

## Requirements

- Node.js 22.6 or newer
- npm
- MongoDB Community Server (local) or a MongoDB Atlas cluster

## Install and configure

```bash
npm install
cp .env.example .env.local
```

Set the following values in `.env.local`:

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string |
| `SESSION_SECRET` | At least 32 random bytes, used to sign admin sessions |
| `APP_URL` | Required in production (your public `https://` address; the site refuses to build invitation links without it). Optional locally |
| `DEV_ALLOWED_ORIGINS` | Optional. Extra dev-server hosts, comma separated |
| `ADMIN_NAME` | Name for the one-time initial admin setup |
| `ADMIN_EMAIL` | Email for the one-time initial admin setup |
| `ADMIN_PASSWORD` | Initial password; use at least 12 characters |

Generate a session secret with `openssl rand -base64 32`. Do not commit `.env.local` or share its contents.

### Local MongoDB

Install and start MongoDB Community Server, then use a local connection string such as:

```text
MONGODB_URI=mongodb://127.0.0.1:27017/wedding_invitation
```

### MongoDB Atlas

Create a cluster, a database user with a strong password, and allow connections from the application host in Atlas Network Access. Copy the application connection string from **Connect → Drivers**, replace the username/password/database placeholders, and URL-encode special characters in credentials. Do not use an unrestricted `0.0.0.0/0` rule in production.

## Initialize the admin account

The site has no public registration API. Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in the environment, then run:

```bash
npm run admin:init
```

The script hashes the password with bcrypt, creates the unique email index, and uses a fixed singleton ID so only one admin can be inserted. The script refuses to run again after an admin exists. Remove the initialization-only `ADMIN_*` values from deployment secrets after setup.

## Run and validate

```bash
npm run dev        # web app only
npm run dev:all    # web app plus the realtime server (live notifications)
npm run test
npm run test:integration
npm run typecheck
npm run lint
npm run build
```

`npm run typecheck` generates Next.js route types before running TypeScript, so it works from a fresh checkout without a prior build.

Visit `http://localhost:3000`. The home page is the platform landing page with the templates. Each managed couple has a separate public page at `/weddings/<slug>`; an individual invitation is served at `/invite/<token>`.

The private admin dashboard is at `/admin`; sign in at `/admin/login` with the account created by `npm run admin:init`. Guests have no sign-up or sign-in page, and the admin sign-in is not linked from the public wedding site.

Use `/admin/weddings` to create and manage a separate workspace for each couple. Share template examples from the preview links, choose the couple’s template, edit their wedding information and copy, and manage their guest invitations from that workspace. Each couple gets an independent public URL and guest list.

Use `/admin/templates` to create, edit, and reuse templates without changing code. The builder lets the admin choose a visual style and add, remove, or reorder the supported page sections. The starter library includes Classic Gold, Rose Garden, and Garden Editorial (reduced motion). Existing wedding sites keep their saved layout when a library template is edited; reselect the template on a wedding to apply its latest layout. The builder can compose supported sections but does not create entirely new kinds of components or custom effects. Image URLs must use HTTPS or a local path under `/images/`; uploads are not currently supported. A new guest's invitation URL is displayed only once when created, so copy and save it at that time.

For local development only, `npm run wedding:seed:local` creates clearly labeled sample wedding details if the configured MongoDB host is localhost and no wedding record exists. It refuses to connect to remote MongoDB hosts and never overwrites an existing record. Start a local MongoDB service and set `MONGODB_URI=mongodb://127.0.0.1:27017/wedding_invitation` before running it.

`npm run test:integration` starts the production app against a temporary, uniquely named database within the configured MongoDB server, then cleans up only the test records it creates. Run it only against a local/development cluster; never point integration tests at production data.

## API

All responses use `{ "success": true, "data": ... }` on success and a generic error message on failure. Admin routes require the `wedding_admin_session` HTTP-only cookie created by login. Mutating requests also require a same-origin `Origin` header.

### Authentication

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Sign in with email and password |
| `POST` | `/api/auth/logout` | Clear the admin session |
| `GET` | `/api/auth/me` | Return the current admin identity |

Login requests are limited to five attempts per 15-minute window by both normalized email and source IP. In production, configure the trusted reverse proxy to overwrite `X-Forwarded-For`; do not accept a client-supplied forwarding header as the source address.

### Guest management (admin)

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/admin/guests` | Create guest for a `weddingId` and return its invitation URL once |
| `GET` | `/api/admin/guests?weddingId=<id>` | List guests for a wedding; supports `search`, `guestType`, `invitationStatus`, `page`, `limit` |
| `GET` | `/api/admin/guests/:id` | Retrieve one guest |
| `PATCH` | `/api/admin/guests/:id` | Update guest details |
| `DELETE` | `/api/admin/guests/:id` | Delete guest |
| `POST` | `/api/admin/guests/:id/revoke` | Revoke the public invitation URL |
| `POST` | `/api/admin/guests/:id/reactivate` | Reactivate the existing URL |

Create a guest by sending a JSON body such as:

```json
{
  "weddingId": "the-wedding-id-from-the-admin-workspace",
  "guestType": "couple",
  "primaryGuestName": "Mahesh",
  "secondaryGuestName": "Amaya",
  "email": "mahesh@example.com"
}
```

The response contains the guest record and an `invitationUrl`. The plaintext token is not saved and cannot be retrieved again. Save or share the URL from that response; if it is lost, delete the guest and create a replacement. For an individual use `guestType: "individual"`; for a family use `guestType: "family"` and `primaryGuestName` for the greeting.

### Wedding and invitations

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/wedding` | Public wedding configuration for homepage display |
| `GET` | `/api/wedding/:slug` | Public configuration for a managed wedding site |
| `GET` | `/api/invitations/:token` | Resolve active invitation into public greeting and wedding details |
| `GET` | `/api/admin/weddings` | List couple workspaces |
| `POST` | `/api/admin/weddings` | Create a couple workspace from a template |
| `GET` | `/api/admin/weddings/:id` | Retrieve wedding configuration (admin) |
| `PUT` | `/api/admin/weddings/:id` | Update a couple’s wedding configuration |
| `GET` | `/api/admin/templates` | List built-in and saved templates |
| `POST` | `/api/admin/templates` | Create a reusable template |
| `PUT` | `/api/admin/templates/:id` | Edit a reusable template |
| `DELETE` | `/api/admin/templates/:id` | Delete an unassigned custom template |
| `GET` | `/api/templates/:id` | Retrieve a public template preview |

Wedding input fields include `groomName`, `brideName`, `weddingDate` (`YYYY-MM-DD`, blank until known), `weddingTime`, `venueName`, `venueAddress`, `googleMapsUrl`, `dressCode`, `weddingDescription`, and a nested `content` object. `content.design` stores the visual style and saved section order; `content.site` stores page metadata and invitation loading/error messages. `content.story.events` supports up to 12 editable entries. Content and image URLs are validated before saving. The existing `/api/admin/wedding` routes remain for the primary-site configuration.

Invitation tokens are generated using a cryptographically secure random source. MongoDB stores only the SHA-256 token hash and a unique index prevents collisions. Revoked or unknown tokens return the same not-found response. The public invitation endpoint excludes IDs, contact details, token hashes, and admin data.

### Templates and pricing

Built in: 13 wedding templates (LKR 8,000 each), Golden Birthday and 35 event templates (LKR 8,000; premium LKR 12,000), many with their own opening animation. The admin can edit any price; a template is free only when its price is saved as 0. Choosing a paid template never unlocks a site before the admin approves the payment. See [docs/FEATURES.md](docs/FEATURES.md).

Optional setting: `COUPLE_REGISTER_LIMIT` (sign-ups per hour per address, default 10, maximum 100).

## WhatsApp through a linked number (optional, free)

Besides Meta's Cloud API (approved templates), invitations and reminders can go out from an ordinary WhatsApp number you link by QR code, one message at a time, with wording you and each couple control (no template approval).

1. Set `WHATSAPP_PROVIDER=web` in the web app's environment (see `.env.example`).
2. On the computer that will send (needs Node 20+ and internet): `cd whatsapp-worker && npm install` (first time; downloads Chromium), then `npm run whatsapp:local` from the project root. It uses the same `MONGODB_URI`.
3. Open **Admin → WhatsApp**, scan the QR code with the phone (WhatsApp → Settings → Linked devices → Link a device).
4. Send as usual from the guest list: messages are queued and go out roughly one a minute, only in daytime hours, up to 100 a day. Pause or log out on the same admin page.

This automates WhatsApp Web, which WhatsApp does not officially allow: use a number you can afford to lose. Details, limits and risks: `docs/FEATURES.md` section 27 and `docs/SECURITY.md`. Tests: `npm run test:whatsapp`.

## Security notes

- Admin sessions are short-lived signed jose tokens in HTTP-only, `SameSite=Lax` cookies; `Secure` is enabled in production.
- Admin passwords are bcrypt-hashed. Admin and guest API serializers never return password or token hashes.
- `SESSION_SECRET` must be long, random, and private. Rotating it signs everyone out and makes saved two-step secrets unreadable: sign in with a recovery code, then set two-step up again.
- Sign-in uses a 15-minute access cookie plus a refresh cookie that is replaced on every use (idle 8 hours, at most 7 days). Both are HttpOnly and Secure; the refresh cookie is SameSite=Strict and only sent to `/api/auth`. Sessions are stored on the server, so signing out, changing the password, or "Sign out all other browsers" (Admin → Security) takes effect immediately. A refresh token used twice is treated as stolen and ends that session.
- Turn on two-step sign-in in Admin → Security (authenticator app), and keep the recovery codes somewhere safe.
- Every page is rendered per request so it can carry a one-time script nonce (`proxy.ts`); only scripts with that nonce can run. If you add third-party scripts, images, frames or APIs, allow them in the policy in `proxy.ts`.
- Limits: 5 sign-ins per 15 minutes (per email and per address), per-link limits on replies and wishes, and a daily cap on emails and WhatsApp messages per wedding (`SEND_DAILY_CAP`, default 300 each). Address-based limits read `X-Forwarded-For` counting from the right: the last entry by default, or set `TRUSTED_PROXY_HOPS` to the number of proxies you run in front of the app (Vercel: 1). Behind a CDN such as Cloudflare, also set it to count the CDN, or every visitor shares one limit.
- Admin API operations require an authenticated session. There is intentionally no admin registration endpoint.
- Login throttle state is stored in MongoDB rather than process memory so it persists across app instances.

## Before going live

1. Host the app somewhere that runs Node (for example Vercel) and set `MONGODB_URI`, the session secret and `APP_URL` (your public `https://` address) there. Use `.env.example` for the exact names.
2. Create a new admin with a strong password. Do not reuse a development password.
3. Limit database access in MongoDB Atlas where your host allows it, and turn on backups.
4. Watch database size: photos and songs are stored in MongoDB (the free tier holds 512 MB).
5. On a real iPhone and Android phone, check one private invitation link: the opening screen, music, photo gallery, RSVP, calendar buttons, directions and WhatsApp sharing.
6. Upload only photos and music you have permission to use.

## Browser, performance and map checks

`npm run test:e2e` runs the full Chromium suite (about 140 tests, 7 minutes) against a production build and a throwaway database. Opt-in extras, all documented in `docs/QA-AUDIT.md`:

```bash
CROSS_BROWSER=1 npx playwright test tests/e2e/cross-browser.spec.ts   # Firefox, WebKit, iPhone 13, Pixel 7; Sinhala, Tamil and long names
PERF=1 npx playwright test tests/e2e/perf.spec.ts                      # Core Web Vitals, desktop and throttled phone
npm i --no-save lighthouse && LH=1 npx playwright test tests/e2e/lighthouse.spec.ts   # Lighthouse on public, buyer and admin pages
MAPS=1 npx playwright test tests/e2e/maps-live.spec.ts                 # real Google and OpenStreetMap embeds (needs open internet)
```

These are laboratory measurements on one computer with emulated devices, not physical phones.

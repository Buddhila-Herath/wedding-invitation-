# Security checklist and runbook

Target: OWASP ASVS 5.0 Level 2 for a product that stores customer data. Risk reviews use the OWASP Top 10 and API Top 10; the process follows NIST SSDF / OWASP SAMM.

**Status key:** ✅ built and covered by an automated test · 🟡 built, checked by hand or only partly tested · 👤 needs you (hosting, accounts, process) · ⬜ not built (reason given)

Automated tests: `npm test` (unit + static scans, `tests/unit/`), `npm run test:integration` (end-to-end against a throwaway database, `tests/integration/test-api.mjs`). CI (`.github/workflows/ci.yml`) runs both, plus lint, type check, build, `npm audit`, an SBOM and a secret scan.

## 1. Frontend and browser

| Control | Status | Where / notes |
|---|---|---|
| Secrets stay server-side | ✅ | No `NEXT_PUBLIC_` secrets; static test blocks client code importing server code; integration test scans the built browser bundle for secret values and names; no source maps published |
| Browser receives only what it needs | ✅ | `safeGuest` / `safeWedding` allow-list fields; leakage test over every readable endpoint; public invitation exposes no email or phone |
| XSS prevention | ✅ | React escaped rendering only (static test bans `dangerouslySetInnerHTML`, `innerHTML`, `eval`); emails escape all guest text; nonce-based script CSP on every page (`proxy.ts`), no `unsafe-inline`/`unsafe-eval` for scripts; no third-party scripts |
| Browser sessions | ✅ | HttpOnly + Secure cookies with `__Host-` / `__Secure-` prefixes; 15-minute access token + rotating refresh token with reuse detection; server-side revocation; nothing sensitive in localStorage |
| CSRF | ✅ | Every state-changing route checks Origin (static test enforces it); SameSite cookies |
| Security headers | ✅ | HSTS, CSP (`frame-ancestors`, `object-src`, `base-uri`, `form-action`), nosniff, Referrer-Policy (`no-referrer` on private links), Permissions-Policy, COOP, no `X-Powered-By`; `no-store` on private pages and APIs |
| CORS | ✅ | No CORS headers at all (same-origin only); tested with hostile origins and preflight |

| Template previews | ✅ | Unknown, and hidden-to-this-viewer, templates return 404; signed-in previews are `private, no-store` and the service worker never keeps them; a template's opening is chosen from a fixed list of IDs |

## 2. Backend and API

| Control | Status | Where / notes |
|---|---|---|
| Authentication | ✅ | bcrypt cost 12; same response and timing for unknown email or wrong password; throttled; TOTP two-step sign-in with one-time recovery codes and replay protection |
| Phishing-resistant MFA | ⬜ | TOTP can be phished. Passkeys (WebAuthn) would fix this; needs a library and UI. Recommended before opening admin access to more than one person |
| Password hashing | 🟡 | bcrypt (cost 12) is acceptable under OWASP; Argon2id is preferred. Switch if you want strict ASVS alignment |
| Account recovery | 🟡 | No email reset flow by design (single admin). Recovery = recovery codes, or re-run `npm run admin:init` after deleting the admin record |
| Fresh authentication | ✅ | Password change and turning off two-step require the current password (and code) |
| Authorization on every request | ✅ | Static tests: every admin route requires an admin, every couple route resolves the wedding from its private link; deny by default |
| Dynamic permissions / revocation | ✅ | Sessions are server-side records, so sign-out, password change and "sign out all other browsers" apply immediately (tested) |
| Tenant isolation (couple ↔ couple) | ✅ | Wedding derived from the link only; the request body's wedding ID is ignored; tested for read, edit, delete, export, import, send, WhatsApp, template and settings |
| Input validation | ✅ | Strict schemas (unknown fields rejected); operator/prototype injection tests; JSON bodies capped at 2 MB; error responses carry no stack traces |
| Injection | ✅ | MongoDB only, so no SQL. Queries never take raw request objects (static test); search text is regex-escaped; `$where`/aggregation banned by static test |
| Abuse limits | ✅ | Sign-in: 5 per 15 min (email and address); replies 20/h and wishes 10/h per link; public reads per address; couple pages per address; daily cap on emails and WhatsApp per wedding; import 300 rows; guest list 1000 |
| Uploads | ✅ | Photos ≤ 2 MB, songs ≤ 4 MB, checked by file signature, streamed with a hard cap; photos are decoded and re-encoded (drops GPS/owner data and smuggled code; rejects fake images and pixel bombs); SVG refused |
| Webhooks, SSRF, customer API keys | ✅ n/a | None exist. The only outbound calls go to fixed Brevo and Meta addresses; WhatsApp links are rebuilt from the token, never taken from the request. The linked-number worker (`whatsapp-worker/`) opens no port: it reads and writes MongoDB and talks to WhatsApp Web only |
| WhatsApp linked number | ⚠️/👤 | `whatsapp-web.js` is unofficial and against WhatsApp's terms: the number can be banned. Use a separate number, keep the pacing limits (one at a time, 30-90 s apart, daily cap, daytime only; floors cannot be lowered by settings), pin the library. The login folder `whatsapp-worker/.wwebjs_auth/` acts like a password: keep it off shared machines and out of git. The QR code is a login: shown only to the signed-in admin, `no-store`, hidden after 90 s and when linked. Queued messages hold the guest's private link only until sent (then blanked); the worker only sends to guests of the site that queued them. Everyone who can reach the database can queue messages, so keep `MONGODB_URI` private |
| Audit trail | ✅ | Sign-ins, lockouts, token reuse, password/two-step changes, exports, imports, sends, link changes, deletions: stored 180 days, shown in Admin → Security, also logged as JSON lines |
| Security alerts | ✅ | Email to the admin (or `SECURITY_ALERT_EMAIL`) on lockout, token reuse, password change, two-step on/off; one per kind per hour |

## 3. Database

| Control | Status | Where / notes |
|---|---|---|
| Private connectivity, least privilege | 👤 | In MongoDB Atlas: restrict **Network Access** to your host's IPs (not 0.0.0.0/0); give the app a user with `readWrite` on this database only; separate users for backups/admin |
| Encrypted connection | ✅ | `mongodb+srv://` uses TLS |
| Tenant scoping | ✅ | Every guest/wish query is filtered by `weddingId`; tested. Row-level security does not exist in MongoDB, so isolation is enforced in the query layer |
| Secrets at rest | ✅ | Passwords: bcrypt. Invitation, couple and refresh tokens: SHA-256 hashes only. Two-step secrets: AES-256-GCM. Recovery codes: hashed |
| Encryption at rest | 👤 | Atlas encrypts storage and backups by default; confirm it is on for your tier |
| Guest email/phone field-level encryption | ⬜ | Not built. Worth adding if you hold more sensitive guest data than names, emails and phones |
| Retention and deletion | 🟡 | Deleting a wedding removes its guests and wishes (tested); sessions, rate-limit counters and audit events expire automatically. Decide how long to keep finished weddings and delete them on request |
| Backups | 👤 | Turn on Atlas continuous backup, keep a copy outside the production account, and **do a test restore** (see below) |

## 4. Server, cloud and operations

| Control | Status | Action |
|---|---|---|
| HTTPS only | 👤 | Serve only over HTTPS; set `APP_URL` to the `https://` address (the app refuses to build links without it in production) |
| Edge / WAF / DDoS | 👤 | Use your host's managed edge (Vercel, Cloudflare). Address-based limits read `X-Forwarded-For`: only trust it behind a proxy that overwrites it |
| Production access | 👤 | Named accounts, MFA on GitHub, Atlas, the host and Brevo/Meta; no shared logins |
| Secrets management | 👤 | Keep secrets in the host's secret store, not in the repo; separate values for production and testing; rotate `MONGODB_URI` password, `BREVO_API_KEY`, `WHATSAPP_TOKEN`, `SESSION_SECRET` if ever exposed. WhatsApp: use a permanent system-user token |
| Patching | ✅/👤 | `npm audit` fails CI at high severity; Dependabot opens weekly updates for the app, `realtime-server/` and `whatsapp-worker/`; keep Node and the host image current. The worker's own audit is reported in CI without blocking (its browser-automation library has findings that need an upstream fix; the worker opens no port and takes no outside input) |
| Log protection and alerting | 🟡 | Audit lines (`{"audit":true,...}`) go to stdout: send them to your host's log service and add an alert on `outcome:"blocked"`. Assign one person to read alerts |

## 5. Secure engineering

| Control | Status | Notes |
|---|---|---|
| Review and branch protection | 👤 | In GitHub: protect `main`, require pull requests and the **CI / verify** check, require review |
| Dependency, secret and build checks | ✅ | CI: `npm ci` (pinned by lockfile), audit, SBOM artifact, gitleaks |
| Tenant and revocation tests through the API | ✅ | `tests/integration/test-api.mjs` sections 3–6 and 15 |
| Background jobs | ✅ n/a | None exist |
| Launch exceptions | 👤 | Keep a list with an owner and an expiry date. Current known exceptions: no phishing-resistant MFA (owner: you; revisit before adding a second admin); bcrypt instead of Argon2id |

## Runbooks

**Test a backup restore (do this before launch, then each quarter).** Restore the latest Atlas snapshot into a *new* cluster or database, point a local copy at it with `MONGODB_URI`, run the app, sign in, open a wedding, and note how long it took. Confirm you can still sign in with your authenticator or recovery codes (two-step secrets depend on `SESSION_SECRET`; keep that value in your secret store backup too).

**If you suspect a break-in.**
1. Admin → Security → *Sign out all other browsers*, then change the password.
2. Rotate `SESSION_SECRET` (signs everyone out; then set two-step up again with a recovery code), the database password, `BREVO_API_KEY` and `WHATSAPP_TOKEN`.
3. In Admin, make new couple links for affected weddings (the old links stop working), and resend invitations if guest links may be exposed.
4. Read Admin → Security → recent activity and your host logs; save copies before they expire.
5. Tell affected couples if their guests' details may have been seen.

**Lost phone.** Sign in with a recovery code (each works once), turn two-step off and on again to get new codes.

## Extra checks against the general SaaS list

Items written for a shop/marketplace (prices, payments, inventory, shops, financial records) do not exist in this app and are not applicable. The rest:

| Item | Status | Notes |
|---|---|---|
| Safe redirects | ✅ | The only redirect that takes input (`/api/auth/refresh?next=`) accepts admin paths on this site only |
| Pagination and indexes | ✅ | Guest list is paged server-side; indexes on wedding + date, unique keys on email, slug, token hash, one wish per guest |
| Mass assignment / server-authoritative values | ✅ | Strict schemas; wedding and ownership come from the link or session, never the body |
| Race conditions / idempotency | 🟡 | Rate-limit and send-cap counters are atomic; a repeated send is blocked by the daily cap, not by an idempotency key |
| Email verification, password-reset links | n/a | One admin; no public accounts. Recovery is by recovery code (see above) |
| Role-based access | ✅ n/a | Roles are admin, couple (private link) and guest (private link); deny by default |
| Health monitoring | ✅ | `GET /api/health` for uptime monitors |
| Docker, migrations, seed data | ⬜ | No Dockerfile or migration tool (Mongo creates indexes from the schemas). `npm run admin:init` creates the admin. Add a Dockerfile if you host on a container platform |
| Accessibility and responsive tests, load tests | 🟡 | Automated: axe checks, phone-width fit, Firefox/WebKit/iPhone/Pixel runs, Lighthouse (accessibility 100 on checked pages) and Core Web Vitals runs. No load test and no physical-phone testing |
| Image optimisation | 🟡 | Uploads are re-encoded; public pages use `next/image` in places, plain `<img>` in admin tools |
| Local Windows run | ✅ | README: `npm install`, set `.env.local` from `.env.example`, `npm run admin:init`, `npm run dev`, `npm run build`, `npm test`, `npm run test:integration` |

## Review of the latest changes

- Every POST, PUT, PATCH and DELETE route still checks the request origin (four delegate to origin-checked helpers); admin routes use `requireAdmin`. Nothing was weakened.
- The English guest invitation page is now rendered on the server, so its HTML contains that guest's invitation data. The private link was already the credential and the response is not cached; view counting still happens only through the rate-limited API call. Treat the link like a password.
- The site's Content-Security-Policy allows map frames only from `www.google.com` and `www.openstreetmap.org` (checked live; Google's embed redirects inside `www.google.com`).
- Login lock-out (5 attempts per 15 minutes per email and per address) is unchanged. Local review accounts exist only in local databases.
- Not done: a full independent security review.

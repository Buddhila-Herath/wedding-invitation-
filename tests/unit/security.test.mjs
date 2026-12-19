import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { invitationEmail } from "../../lib/guests/invitation-email.ts";
import { csvCell } from "../../lib/guests/csv.ts";

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
  entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]);
const source = (dir) => walk(dir).filter((file) => /\.(ts|tsx)$/.test(file)).map((file) => [file.replaceAll("\\", "/"), readFileSync(file, "utf8")]);

test("every route that changes data checks the request came from this site (CSRF)", () => {
  for (const [file, text] of source("app/api").filter(([file]) => file.endsWith("route.ts"))) {
    const changes = /export (async )?function (POST|PUT|PATCH|DELETE)\b|export \{[^}]*\b(POST|PUT|PATCH|DELETE)\b[^}]*\} from/.test(text);
    if (!changes) continue;
    const reexport = /export \{[^}]*\} from "\.\.\/route"/.test(text);
    assert.ok(reexport || text.includes("verifySameOrigin"), `${file} changes data without verifySameOrigin`);
  }
});

test("every admin API route requires a signed-in admin", () => {
  for (const [file, text] of source("app/api/admin").filter(([file]) => file.endsWith("route.ts"))) {
    const reexport = /export \{[^}]*\} from "\.\.\/route"/.test(text);
    const guarded = /requireAdmin|sendInvitationByWhatsApp|listRecipients/.test(text);
    assert.ok(reexport || guarded, `${file} is not guarded`);
  }
});

test("every couple route looks the wedding up from the private link, never from the request body", () => {
  for (const [file, text] of source("app/api/couple").filter(([file]) => file.endsWith("route.ts"))) {
    assert.ok(text.includes("findCoupleWedding"), `${file} does not resolve the couple's wedding from their link`);
    assert.ok(!/weddingId\s*[:=]\s*[^;\n]*(body|searchParams)/.test(text), `${file} takes a wedding ID from the request`);
  }
});

test("every couple-account route requires a signed-in couple and never takes a wedding ID from the request", () => {
  for (const [file, text] of source("app/api/account").filter(([file]) => file.endsWith("route.ts"))) {
    assert.ok(/requireCouple|requireActiveCoupleWedding/.test(text), `${file} is not guarded by the couple session`);
    assert.ok(!/weddingId\s*[:=]\s*[^;\n]*(body|searchParams|params)/.test(text), `${file} takes a wedding ID from the request`);
  }
});

test("website editing and uploads under the couple routes are for signed-in accounts only, never old private links", () => {
  for (const [file, text] of source("app/api/couple").filter(([file]) => /\/(wedding|images|audio|wishes)\//.test(file) && file.endsWith("route.ts"))) {
    assert.ok(/viaAccount/.test(text), `${file} lets a private guest-list link edit or upload`);
  }
});

test("receipts are never served from the public image route", () => {
  const text = readFileSync("app/api/images/[id]/route.ts", "utf8");
  assert.ok(!/Receipt/.test(text));
});

test("no unsafe HTML or code execution in the app", () => {
  for (const [file, text] of [...source("app"), ...source("components"), ...source("lib")]) {
    assert.ok(!/dangerouslySetInnerHTML|\.innerHTML\s*=|document\.write|\beval\(|new Function\(/.test(text), `${file} uses an unsafe HTML or code API`);
  }
});

test("browser code never imports server-only code or reads secret environment variables", () => {
  for (const [file, text] of [...source("app"), ...source("components")].filter(([, text]) => /^["']use client["']/.test(text.trimStart()))) {
    assert.ok(!/@\/lib\/server|@\/models|from "mongoose"|node:crypto/.test(text), `${file} is a client component but imports server code`);
    assert.ok(!/process\.env\.(?!NODE_ENV)/.test(text), `${file} reads an environment variable in the browser`);
  }
  for (const [file, text] of source("app").concat(source("components"), source("lib")).filter(([file]) => !file.startsWith("lib/server"))) {
    assert.ok(!/NEXT_PUBLIC_(SECRET|KEY|TOKEN|PASSWORD|DB|MONGO)/i.test(text), `${file} puts a secret in a public variable`);
  }
});

test("queries never take raw request objects", () => {
  for (const [file, text] of source("app/api")) {
    assert.ok(!/\.(find|findOne|updateOne|updateMany|deleteOne|deleteMany|findOneAndUpdate)\(\s*(body|parsed\.data|request)\b/.test(text), `${file} passes request data straight into a database query`);
    assert.ok(!/\$where|\.aggregate\(/.test(text), `${file} uses a risky query operator`);
  }
});

test("the example environment file holds no real secrets", () => {
  for (const line of readFileSync(".env.example", "utf8").split(/\r?\n/)) {
    const match = /^([A-Z_]+)=(.*)$/.exec(line);
    if (match) assert.ok(match[2].length < 40 && !/mongodb\+srv:\/\/[^/]*:[^@]+@/.test(match[2]), `${match[1]} looks like a real secret`);
  }
});

test("invitation emails escape guest-controlled text", () => {
  const evil = `<img src=x onerror=alert(1)>"'&`;
  const { html, subject } = invitationEmail({ guestName: evil, groomName: evil, brideName: "B\r\nBcc: x@example.test", venueName: evil, link: `https://x.test/i?a="><script>alert(1)</script>`, accentColor: "red;}</style><script>" });
  assert.ok(!/<img|<script|<[^>]*onerror=/i.test(html), "raw markup reached the email");
  assert.ok(!/[\r\n]/.test(subject), "a line break reached the subject");
  assert.ok(!html.includes("red;}"), "an unsafe colour reached the style");
});

test("spreadsheet exports neutralise formulas", () => {
  for (const value of ["=1+1", "+cmd", "-1", "@SUM(A1)"]) assert.ok(csvCell(value).includes(`'${value}`), `${value} was not neutralised`);
});

test("free text refuses HTML tags and script links but keeps ordinary characters", async () => {
  const { looksLikeMarkup } = await import("../../lib/validations/plain-text.ts");
  for (const bad of ['<img src=x onerror=alert(1)>', "<script>alert(1)</script>", "a <b>bold</b>", "<!-- x -->", "javascript:alert(1)", "JaVa Script:x".replace(" ", ""), "data:text/html,hi", "bell\u0007"]) {
    assert.equal(looksLikeMarkup(bad), true, bad);
  }
  for (const ok of ["Congratulations! <3", "Tom & Jerry's day", "5 < 6 and 7 > 2", "සුභ පැතුම්", "Café \"Lé\""]) {
    assert.equal(looksLikeMarkup(ok), false, ok);
  }
});

test("the app uses its own dialogs, never the browser's confirm, alert or prompt boxes", () => {
  const offenders = [...source("components"), ...source("app")]
    .filter(([file, text]) => !file.endsWith("ConfirmDialog.tsx") && /(?:\bwindow\.|(?<![.\w]))(?:confirm|alert|prompt)\(/.test(text.replace(/await confirm\(/g, "")))
    .map(([file]) => file);
  assert.deepEqual(offenders, []);
});

test("a failed check names the field and the reason, and never echoes what was typed", async () => {
  const { invalidMessage } = await import("../../lib/validations/plain-text.ts");
  const { weddingInputSchema } = await import("../../lib/validations/wedding.ts");
  const { DEFAULT_WEDDING_CONTENT } = await import("../../lib/wedding/default-content.ts");
  const bad = weddingInputSchema.safeParse({ groomName: "A", brideName: "B", weddingDate: "not-a-date", weddingTime: "", venueName: "", venueAddress: "", googleMapsUrl: "", dressCode: "", weddingDescription: "", content: DEFAULT_WEDDING_CONTENT });
  assert.equal(bad.success, false);
  const message = invalidMessage(bad.error, "Wedding information is invalid.");
  assert.match(message, /^Wedding information is invalid: wedding date, /);
  assert.doesNotMatch(message, /not-a-date/);
  const markup = weddingInputSchema.safeParse({ groomName: "<b>x</b>", brideName: "B", weddingDate: "", weddingTime: "", venueName: "", venueAddress: "", googleMapsUrl: "", dressCode: "", weddingDescription: "", content: DEFAULT_WEDDING_CONTENT });
  assert.equal(invalidMessage(markup.error, "x"), "Please use plain text only, without HTML tags or links to scripts.");
  assert.equal(invalidMessage({ issues: [{ message: "Required", path: [] }] }, "Please check your request."), "Please check your request.");
});

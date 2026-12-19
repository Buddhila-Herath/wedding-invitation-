import { createECDH, randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer as createHttpsServer } from "node:https";
import { tmpdir } from "node:os";
import { join } from "node:path";
import webpush from "web-push";
import { spawn } from "node:child_process";
import net from "node:net";
import mongoose from "mongoose";
import sharp from "sharp";
import { DEFAULT_WEDDING_CONTENT } from "../../lib/wedding/default-content.ts";

const sourceUri = process.env.MONGODB_URI;
if (!sourceUri) throw new Error("Set MONGODB_URI before running integration tests.");

const sourceUrl = new URL(sourceUri);
const databaseName = `wi_test_${randomBytes(12).toString("hex")}`;
sourceUrl.pathname = `/${databaseName}`;
const testUri = sourceUrl.toString();
const email = `admin-${randomBytes(6).toString("hex")}@example.test`;
let password = `Test-${randomBytes(18).toString("base64url")}!`;
const secret = randomBytes(48).toString("base64url");
let server;
let realtimeServer;
const realtimeSecret = randomBytes(36).toString("base64url");
let sessionCookie = "";
let serverOutput = "";

function run(command, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (chunk) => { output += chunk; });
    child.stderr.on("data", (chunk) => { output += chunk; });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve(output);
      else reject(new Error(output || `${command} exited with status ${code}.`));
    });
  });
}

async function getFreePort() {
  const listener = net.createServer();
  await new Promise((resolve, reject) => listener.listen(0, "127.0.0.1", resolve).on("error", reject));
  const address = listener.address();
  if (!address || typeof address === "string") throw new Error("Could not allocate a test port.");
  await new Promise((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()));
  return address.port;
}

async function request(path, { method = "GET", data, authenticated = true } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      origin: baseUrl,
      ...(data === undefined ? {} : { "content-type": "application/json" }),
      ...(authenticated && sessionCookie ? { cookie: sessionCookie } : {}),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Endpoint returned a non-JSON response (${response.status}).`);
  }
  return { response, payload };
}

async function expectStatus(path, options, status) {
  const result = await request(path, options);
  if (result.response.status !== status) {
    throw new Error(`Expected HTTP ${status}, received HTTP ${result.response.status}.`);
  }
  return result.payload;
}

const port = await getFreePort();
const realtimePort = await getFreePort();

// A fake browser push service (HTTPS with a throwaway certificate) that records what the app sends.
const pushDir = mkdtempSync(join(tmpdir(), "wi-push-"));
execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-subj", "/CN=localhost", "-days", "1", "-keyout", join(pushDir, "key.pem"), "-out", join(pushDir, "cert.pem")], { stdio: "ignore" });
const pushed = [];
const pushService = createHttpsServer({ key: readFileSync(join(pushDir, "key.pem")), cert: readFileSync(join(pushDir, "cert.pem")) }, (req, res) => {
  const chunks = [];
  req.on("data", (chunk) => chunks.push(chunk));
  req.on("end", () => {
    pushed.push({ path: req.url, headers: req.headers, size: Buffer.concat(chunks).length });
    res.writeHead(req.url === "/gone-device" ? 410 : 201).end();
  });
});
await new Promise((resolve) => pushService.listen(0, "127.0.0.1", resolve));
const pushHost = `localhost:${pushService.address().port}`;
const vapid = webpush.generateVAPIDKeys();
const deviceKeys = () => {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  return { p256dh: ecdh.getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url") };
};
const baseUrl = `http://localhost:${port}`;
const appEnv = {
  ...process.env,
  MONGODB_URI: testUri,
  SESSION_SECRET: secret,
  APP_URL: baseUrl,
  ADMIN_NAME: "Integration Admin",
  ADMIN_EMAIL: email,
  ADMIN_PASSWORD: password,
  NODE_ENV: "production",
  // Fake keys, and fetch is intercepted: this test never sends a real message.
  BREVO_API_KEY: "test",
  EMAIL_FROM: "sender@example.test",
  EMAIL_DOMAIN_CHECK: "off",
  // This suite tests Meta's Cloud API path whatever the developer's own .env.local says (the linked-number path has its own suite).
  WHATSAPP_PROVIDER: "cloud",
  WHATSAPP_TOKEN: "test",
  WHATSAPP_PHONE_NUMBER_ID: "1",
  NODE_OPTIONS: "--import ./tests/integration/fake-senders.mjs",
  SEND_DAILY_CAP: "6",
  LOGIN_ATTEMPT_LIMIT: "60",
  // Live notifications through our own WebSocket server.
  REALTIME_PROVIDER: "ws",
  REALTIME_SERVER_URL: `http://127.0.0.1:${realtimePort}`,
  REALTIME_SERVER_SECRET: realtimeSecret,
  // Web push to the fake push service above (its certificate is self-signed, so TLS checks are off for this test server only).
  VAPID_PUBLIC_KEY: vapid.publicKey,
  VAPID_PRIVATE_KEY: vapid.privateKey,
  VAPID_SUBJECT: "mailto:test@example.test",
  PUSH_TEST_HOSTS: pushHost,
  NODE_TLS_REJECT_UNAUTHORIZED: "0",
};

try {
  realtimeServer = spawn(process.execPath, ["realtime-server/server.mjs"], { env: { ...process.env, REALTIME_SERVER_SECRET: realtimeSecret, PORT: String(realtimePort) }, stdio: ["ignore", "pipe", "pipe"] });
  await new Promise((resolve, reject) => {
    realtimeServer.stdout.on("data", (chunk) => { if (String(chunk).includes("listening")) resolve(); });
    realtimeServer.on("exit", (code) => reject(new Error(`Realtime server exited (${code}).`)));
  });
  await run(process.execPath, ["scripts/create-admin.mjs"], appEnv);
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], {
    env: appEnv,
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (chunk) => { serverOutput += chunk; });
  server.stderr.on("data", (chunk) => { serverOutput += chunk; });

  let ready = false;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (server.exitCode !== null) throw new Error("Next.js server exited during startup.");
    try {
      const response = await fetch(`${baseUrl}/api/wedding`);
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {
      // The server is not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  if (!ready) throw new Error("Next.js server did not become ready.");

  await expectStatus("/api/auth/me", { authenticated: false }, 401);
  await expectStatus("/api/admin/guests", { authenticated: false }, 401);
  await expectStatus("/api/auth/login", {
    method: "POST",
    data: { email, password: "incorrect-password" },
    authenticated: false,
  }, 401);

  const wedding = {
    groomName: "Alex",
    brideName: "Olivia",
    weddingDate: "2026-12-20",
    weddingTime: "10:00 AM",
    venueName: "Grand Ballroom",
    venueAddress: "Kandy, Sri Lanka",
    googleMapsUrl: "https://maps.google.com/",
    dressCode: "Formal",
    weddingDescription: "A celebration with family and friends.",
    content: DEFAULT_WEDDING_CONTENT,
  };
  await expectStatus("/api/admin/wedding", { method: "POST", data: wedding }, 401);

  const login = await request("/api/auth/login", {
    method: "POST",
    data: { email, password },
    authenticated: false,
  });
  if (login.response.status !== 200 || !login.payload.success) throw new Error("Admin login failed.");
  const setCookie = login.response.headers.getSetCookie().find((line) => line.startsWith("__Host-wedding_admin_access="));
  if (!setCookie || !/httponly/i.test(setCookie) || !/samesite=lax/i.test(setCookie) || !/secure/i.test(setCookie)) {
    throw new Error("Admin login did not set a secure HTTP-only, SameSite session cookie.");
  }
  sessionCookie = setCookie.split(";")[0];

  const currentAdmin = await expectStatus("/api/auth/me", {}, 200);
  if (currentAdmin.data.admin.email !== email || "password" in currentAdmin.data.admin) {
    throw new Error("Admin session response contained unexpected data.");
  }
  await expectStatus("/api/admin/wedding", { method: "POST", data: wedding }, 201);
  const duplicateWedding = await expectStatus("/api/admin/wedding", { method: "POST", data: wedding }, 409);
  if (duplicateWedding.success) throw new Error("Duplicate wedding creation unexpectedly succeeded.");
  const updatedWedding = { ...wedding, venueName: "Updated Ballroom" };
  await expectStatus("/api/admin/wedding", { method: "PUT", data: updatedWedding }, 200);
  const publicWedding = await expectStatus("/api/wedding", { authenticated: false }, 200);
  if (publicWedding.data.wedding.venueName !== updatedWedding.venueName) {
    throw new Error("Public wedding endpoint did not return updated wedding data.");
  }

  const created = await expectStatus("/api/admin/guests", {
    method: "POST",
    data: {
      guestType: "couple",
      primaryGuestName: "Mahesh",
      secondaryGuestName: "Amaya",
      email: "mahesh@example.test",
    },
  }, 201);
  const guestId = created.data.guest.id;
  const invitationUrl = new URL(created.data.invitationUrl);
  const token = invitationUrl.pathname.split("/").at(-1);
  if (!token || "invitationTokenHash" in created.data.guest || "token" in created.data) {
    throw new Error("Guest response leaked invitation secret data.");
  }

  await mongoose.connect(testUri);
  const storedGuest = await mongoose.connection.db.collection("guests").findOne({
    _id: new mongoose.Types.ObjectId(guestId),
  });
  if (!storedGuest || storedGuest.invitationTokenHash === token) {
    throw new Error("Raw invitation token was stored instead of its hash.");
  }
  await mongoose.disconnect();
  const family = await expectStatus("/api/admin/guests", {
    method: "POST",
    data: { guestType: "family", primaryGuestName: "Mahesh", familyName: "Perera" },
  }, 201);
  const individual = await expectStatus("/api/admin/guests", {
    method: "POST",
    data: { guestType: "individual", primaryGuestName: "Nina" },
  }, 201);
  const familyToken = new URL(family.data.invitationUrl).pathname.split("/").at(-1);
  const individualToken = new URL(individual.data.invitationUrl).pathname.split("/").at(-1);
  if (new Set([token, familyToken, individualToken]).size !== 3) {
    throw new Error("Guest invitation tokens were not unique.");
  }

  const invitation = await expectStatus(`/api/invitations/${token}`, { authenticated: false }, 200);
  if (invitation.data.guest.greeting !== "Dear Mahesh & Amaya," || "email" in invitation.data.guest) {
    throw new Error("Public invitation greeting or data filtering failed.");
  }
  const familyInvitation = await expectStatus(`/api/invitations/${familyToken}`, { authenticated: false }, 200);
  const individualInvitation = await expectStatus(`/api/invitations/${individualToken}`, { authenticated: false }, 200);
  if (familyInvitation.data.guest.greeting !== "Dear Perera Family," ||
      individualInvitation.data.guest.greeting !== "Dear Nina,") {
    throw new Error("Family or individual invitation greeting failed.");
  }
  await expectStatus("/api/admin/guests?guestType=couple&invitationStatus=active&search=Mahesh", {}, 200);
  await expectStatus(`/api/admin/guests/${guestId}`, {}, 200);
  await expectStatus(`/api/admin/guests/${guestId}`, {
    method: "PATCH",
    data: { primaryGuestName: "M. Mahesh" },
  }, 200);
  await expectStatus(`/api/admin/guests/${guestId}/revoke`, { method: "POST" }, 200);
  await expectStatus(`/api/invitations/${token}`, { authenticated: false }, 404);
  await expectStatus(`/api/admin/guests/${guestId}/reactivate`, { method: "POST" }, 200);
  const reactivated = await expectStatus(`/api/invitations/${token}`, { authenticated: false }, 200);
  if (reactivated.data.guest.greeting !== "Dear M. Mahesh & Amaya,") {
    throw new Error("Updated guest information was not reflected in the invitation.");
  }
  await expectStatus("/api/invitations/not-a-valid-token", { authenticated: false }, 404);

  const rsvpPath = `/api/invitations/${token}/rsvp`;
  await expectStatus(rsvpPath, { method: "POST", data: { attending: true, count: 0 }, authenticated: false }, 400);
  await expectStatus(rsvpPath, { method: "POST", data: { attending: true, count: 2, message: "=See you" }, authenticated: false }, 200);
  const replied = await expectStatus("/api/admin/guests?rsvpStatus=accepted", {}, 200);
  if (replied.data.total !== 1 || replied.data.stats.attending !== 2 || replied.data.stats.pending !== 2) {
    throw new Error("RSVP totals or filter were wrong.");
  }
  const csv = await fetch(`${baseUrl}/api/admin/guests/export`, { headers: { cookie: sessionCookie } });
  if (csv.status !== 200 || !(await csv.text()).includes(`"'=See you"`)) throw new Error("Guest export failed.");
  if ((await fetch(`${baseUrl}/api/admin/guests/export`)).status !== 401) throw new Error("Export was public.");

  const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: "#ffffff" } }).png().toBuffer();
  const upload = (body, cookie) => fetch(`${baseUrl}/api/admin/images`, { method: "POST", headers: { origin: baseUrl, cookie, "content-type": "image/png" }, body });
  if ((await upload(png, "")).status !== 401) throw new Error("Photo upload was public.");
  if ((await upload(Buffer.from("<svg/>"), sessionCookie)).status !== 415) throw new Error("A non-photo upload was accepted.");
  const uploaded = await (await upload(png, sessionCookie)).json();
  const photo = await fetch(`${baseUrl}${uploaded.data.url}`);
  if (photo.status !== 200 || photo.headers.get("content-type") !== "image/png" ||
      !Buffer.from(await photo.arrayBuffer()).subarray(1, 4).equals(Buffer.from("PNG"))) throw new Error("Uploaded photo was not served back as a PNG.");

  const resized = await fetch(`${baseUrl}/_next/image?url=${encodeURIComponent(uploaded.data.url)}&w=640&q=75`, { headers: { accept: "image/webp" } });
  if (resized.status !== 200 || !resized.headers.get("content-type")?.startsWith("image/")) throw new Error("Uploaded photo could not be resized.");
  const sites = await expectStatus("/api/admin/weddings?page=1", {}, 200);
  if (sites.data.pageCount !== 1 || sites.data.weddings.length !== 1 || "content" in sites.data.weddings[0]) {
    throw new Error("Wedding site list was not paged and trimmed.");
  }

  const importCsv = (csv, status) => expectStatus("/api/admin/guests/import", { method: "POST", data: { csv } }, status);
  await importCsv("Name,Type\nGood Row,individual\n,individual", 400);
  const imported = await importCsv("Name,Type,Second name / family\nImported One,individual,\nPair,couple,Two\nNina,individual,", 201);
  if (imported.data.created.length !== 2 || imported.data.skipped !== 1) throw new Error("Import counts were wrong.");
  await expectStatus(`/api/invitations/${new URL(imported.data.created[0].invitationUrl).pathname.split("/").at(-1)}`, { authenticated: false }, 200);

  await mongoose.connect(testUri);
  await mongoose.connection.db.collection("images").updateOne({}, { $set: { createdAt: new Date(Date.now() - 48 * 3_600_000) } });
  await mongoose.disconnect();
  await expectStatus("/api/admin/images/unused", { authenticated: false }, 401);
  const unused = await expectStatus("/api/admin/images/unused", {}, 200);
  if (unused.data.count !== 1) throw new Error("Unused photo was not found.");
  const cleaned = await expectStatus("/api/admin/images/unused", { method: "DELETE" }, 200);
  if (cleaned.data.deleted !== 1) throw new Error("Unused photo was not deleted.");

  const song = Buffer.concat([Buffer.from("ID3"), Buffer.alloc(64, 1)]);
  const sendSong = (body, cookie) => fetch(`${baseUrl}/api/admin/audio`, { method: "POST", headers: { origin: baseUrl, cookie }, body });
  if ((await sendSong(song, "")).status !== 401) throw new Error("Music upload was public.");
  if ((await sendSong(Buffer.from("<html>"), sessionCookie)).status !== 415) throw new Error("A non-audio upload was accepted.");
  const savedSong = await (await sendSong(song, sessionCookie)).json();
  const part = await fetch(`${baseUrl}${savedSong.data.url}`, { headers: { range: "bytes=0-2" } });
  if (part.status !== 206 || (await part.text()) !== "ID3") throw new Error("Music did not support partial requests.");

  await expectStatus("/api/wishes?wedding=primary", { authenticated: false }, 200);
  await expectStatus("/api/admin/wishes/000000000000000000000000", { method: "DELETE", authenticated: false }, 401);

  await expectStatus("/api/admin/weddings/primary/home", { method: "POST", authenticated: false }, 401);
  await expectStatus("/api/admin/weddings/primary/home", { method: "POST" }, 200);
  const couple = async (path, options = {}) => fetch(`${baseUrl}${path}`, { ...options, headers: { origin: baseUrl, "content-type": "application/json", ...options.headers } });
  if ((await couple("/api/admin/weddings/primary/couple-link", { method: "POST" })).status !== 401) throw new Error("Anyone could create a couple link.");
  const access = await (await couple("/api/admin/weddings/primary/couple-link", { method: "POST", headers: { cookie: sessionCookie } })).json();
  const coupleApi = `/api/couple/${access.data.url.split("/").pop()}`;
  const mine = await (await couple(coupleApi, { method: "POST", body: JSON.stringify({ guestType: "individual", primaryGuestName: "Added By Couple" }) })).json();
  const listed = await (await couple(coupleApi)).json();
  if (!listed.data.guests.some((guest) => guest.id === mine.data.guest.id)) throw new Error("The couple's guest is missing.");
  if ((await couple(`${coupleApi}/guests/${mine.data.guest.id}`, { method: "POST" })).status !== 200) throw new Error("The couple could not make a new link.");
  const other = await (await couple("/api/admin/weddings", { method: "POST", headers: { cookie: sessionCookie }, body: JSON.stringify({ groomName: "Other", brideName: "Pair", templateId: "classic-gold" }) })).json();
  const stranger = await (await couple("/api/admin/guests", { method: "POST", headers: { cookie: sessionCookie }, body: JSON.stringify({ weddingId: other.data.wedding.id, guestType: "individual", primaryGuestName: "Not Yours" }) })).json();
  if ((await couple(`${coupleApi}/guests/${stranger.data.guest.id}`, { method: "DELETE" })).status !== 404) throw new Error("A couple reached another couple's guest.");
  if ((await couple(`${coupleApi}/guests/${mine.data.guest.id}`, { method: "DELETE" })).status !== 200) throw new Error("The couple could not remove a guest.");
  const journey = async (path, method, data) => {
    const response = await couple(`${coupleApi}${path}`, { method, ...(data ? { body: JSON.stringify(data) } : {}) });
    const body = await response.json();
    if (!response.ok) throw new Error(`Couple ${method} ${path} failed: ${response.status} ${body.error}`);
    return body.data;
  };
  await journey("", "PATCH", { templateId: "classic-gold" });
  await journey("", "PATCH", { wishesEnabled: true });
  const bulk = await journey("/import", "POST", { csv: "Name,Type,Email,Phone\nBulk One,individual,one@example.test,+94771234567\nBulk Two,individual,two@example.test," });
  if (bulk.created.length !== 2) throw new Error("The couple's import failed.");
  let state = await journey("", "GET");
  const one = state.guests.find((guest) => guest.primaryGuestName === "Bulk One");
  await journey(`/guests/${one.id}`, "PATCH", { guestType: "couple", primaryGuestName: "Bulk One", secondaryGuestName: "Partner", email: "one@example.test", phone: "+94771234567" });
  const sent = await journey("/send", "POST", { ids: [one.id], channels: ["email", "whatsapp"] });
  if (sent.results[0].email !== "sent" || sent.results[0].whatsapp !== "sent") throw new Error(`Sending failed: ${JSON.stringify(sent.results)}`);
  const sentLink = serverOutput.match(/FAKE_SEND_LINK [^\s]+\/invite\/([A-Za-z0-9_-]{43})/g)?.at(-1)?.split("/").pop();
  if (!sentLink) throw new Error("No invitation link was sent.");
  const opened = await expectStatus(`/api/invitations/${sentLink}`, { authenticated: false }, 200);
  if (opened.data.wedding.templateId !== "classic-gold" || !opened.data.guest.greeting.includes("Partner")) throw new Error("The sent invitation was wrong.");
  await expectStatus(`/api/invitations/${sentLink}/rsvp`, { method: "POST", data: { attending: true, count: 2, message: "Congratulations" }, authenticated: false }, 200);
  await expectStatus(`/api/invitations/${sentLink}/wish`, { method: "POST", data: { message: "Be happy" }, authenticated: false }, 200);
  state = await journey("", "GET");
  if (state.guests.find((guest) => guest.id === one.id).rsvpCount !== 2 || state.wishes[0]?.message !== "Be happy") throw new Error("The couple cannot see replies and wishes.");
  const list = await couple(`${coupleApi}/export`);
  if (list.status !== 200 || !(await list.text()).includes("Congratulations")) throw new Error("The couple's export failed.");

  await couple("/api/admin/weddings/primary/couple-link", { method: "DELETE", headers: { cookie: sessionCookie } });
  if ((await couple(coupleApi)).status !== 404) throw new Error("A switched-off couple link still worked.");

  const send = (cookie, confirm, id) => fetch(`${baseUrl}/api/admin/weddings/${id}`, { method: "DELETE", headers: { origin: baseUrl, cookie, "content-type": "application/json" }, body: JSON.stringify({ confirm }) });
  const doomed = await (await fetch(`${baseUrl}/api/admin/weddings`, { method: "POST", headers: { origin: baseUrl, cookie: sessionCookie, "content-type": "application/json" }, body: JSON.stringify({ groomName: "Delete", brideName: "Me", templateId: "classic-gold" }) })).json();
  const doomedId = doomed.data.wedding.id;
  const open = (await send("", "Delete & Me", doomedId)).status;
  if (open !== 401) throw new Error(`Deleting a site was public (${open}, ${doomedId}).`);
  if ((await send(sessionCookie, "wrong names", doomedId)).status !== 400) throw new Error("Wrong names still deleted a site.");
  if ((await send(sessionCookie, "Delete & Me", doomedId)).status !== 200) throw new Error("Site was not deleted.");
  await expectStatus(`/api/admin/weddings/${doomedId}`, {}, 404);
  await expectStatus("/api/admin/weddings/primary", {}, 200);

  const relinked = await expectStatus(`/api/admin/guests/${family.data.guest.id}/new-link`, { method: "POST" }, 200);
  await expectStatus(`/api/invitations/${familyToken}`, { authenticated: false }, 404);
  await expectStatus(`/api/invitations/${new URL(relinked.data.invitationUrl).pathname.split("/").at(-1)}`, { authenticated: false }, 200);
  await expectStatus(`/api/admin/guests/${guestId}`, { method: "DELETE" }, 200);
  await expectStatus(`/api/invitations/${token}`, { authenticated: false }, 404);
  await expectStatus(`/api/admin/guests/${family.data.guest.id}`, { method: "DELETE" }, 200);
  await expectStatus(`/api/admin/guests/${individual.data.guest.id}`, { method: "DELETE" }, 200);

  // ===== Sessions, two-step sign-in, limits, headers and leakage =====
  const { SignJWT } = await import("jose");
  const { codeAt, currentStep } = await import("../../lib/server/totp.ts");
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const post = (path, { data, cookie = "", origin = baseUrl, method = "POST" } = {}) => fetch(`${baseUrl}${path}`, {
    method,
    headers: { ...(origin ? { origin } : {}), ...(data === undefined ? {} : { "content-type": "application/json" }), ...(cookie ? { cookie } : {}) },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const pairs = (response) => Object.fromEntries(response.headers.getSetCookie().map((line) => [line.split("=")[0], line.split(";")[0]]));
  const signIn = async (extra = {}, pass = password) => {
    const response = await post("/api/auth/login", { data: { email, password: pass, ...extra } });
    const cookies = pairs(response);
    return { response, payload: await response.json(), access: cookies["__Host-wedding_admin_access"] ?? "", refresh: cookies["__Secure-wedding_admin_refresh"] ?? "" };
  };
  const status = async (path, cookie) => (await fetch(`${baseUrl}${path}`, { headers: cookie ? { cookie } : {} })).status;
  const withDb = async (work) => { await mongoose.connect(testUri); try { return await work(mongoose.connection.db); } finally { await mongoose.disconnect(); } };
  const sidOf = (access) => JSON.parse(Buffer.from(access.split("=")[1].split(".")[1], "base64url").toString()).sid;

  // 1. Cross-site and malformed requests are refused.
  for (const path of ["/api/auth/login", "/api/auth/logout", "/api/auth/refresh"]) {
    assert((await post(path, { data: {}, origin: "" })).status === 403, `${path} accepted a request with no Origin.`);
    assert((await post(path, { data: {}, origin: "https://evil.example" })).status === 403, `${path} accepted a foreign Origin.`);
  }
  assert((await post("/api/auth/login", { data: { email: { $ne: null }, password: { $ne: null } } })).status === 400, "A NoSQL operator was accepted as login.");

  // 2. Cookie flags and short access lifetime.
  const first = await signIn();
  assert(first.response.status === 200 && first.access && first.refresh, "Sign-in did not set both tokens.");
  const lines = first.response.headers.getSetCookie();
  const accessLine = lines.find((line) => line.startsWith("__Host-wedding_admin_access="));
  const refreshLine = lines.find((line) => line.startsWith("__Secure-wedding_admin_refresh="));
  assert(/httponly/i.test(accessLine) && /samesite=lax/i.test(accessLine) && /secure/i.test(accessLine) && /max-age=900\b/i.test(accessLine), `Access cookie flags are wrong: ${accessLine}`);
  assert(/httponly/i.test(refreshLine) && /samesite=strict/i.test(refreshLine) && /secure/i.test(refreshLine) && /path=\/api\/auth/i.test(refreshLine), `Refresh cookie flags are wrong: ${refreshLine}`);
  assert(!/;\s*expires=.*\b(1970)\b/i.test(accessLine), "Access cookie already expired.");

  // 3. Refresh rotates the token; a copied old token ends the session.
  const rotated = await post("/api/auth/refresh", { cookie: first.refresh });
  const next = pairs(rotated);
  assert(rotated.status === 200 && next["__Secure-wedding_admin_refresh"] && next["__Secure-wedding_admin_refresh"] !== first.refresh, "Refresh did not rotate the refresh token.");
  assert(await status("/api/admin/guests", next["__Host-wedding_admin_access"]) === 200, "The refreshed access token did not work.");
  assert((await post("/api/auth/refresh", { cookie: first.refresh })).status === 200, "A second tab's refresh just after rotation should still work.");
  await withDb((db) => db.collection("adminsessions").updateMany({}, { $set: { rotatedAt: new Date(Date.now() - 60_000) } }));
  assert((await post("/api/auth/refresh", { cookie: first.refresh })).status === 401, "A reused old refresh token was accepted.");
  assert(await status("/api/admin/guests", next["__Host-wedding_admin_access"]) === 401, "Reuse of an old refresh token did not end the session.");
  assert((await post("/api/auth/refresh", { cookie: next["__Secure-wedding_admin_refresh"] })).status === 401, "The stolen session's refresh token still worked.");
  assert((await post("/api/auth/refresh")).status === 401 && (await post("/api/auth/refresh", { cookie: "__Secure-wedding_admin_refresh=not-a-token" })).status === 401, "Refresh without a valid token worked.");

  // 4. Logging out takes effect at once, even for a copied cookie.
  const second = await signIn();
  assert(await status("/api/auth/me", second.access) === 200, "Fresh session did not work.");
  assert((await post("/api/auth/logout", { cookie: `${second.access}; ${second.refresh}` })).status === 200, "Logout failed.");
  assert(await status("/api/auth/me", second.access) === 401 && await status("/api/admin/guests", second.access) === 401, "A copied access cookie still worked after logout.");
  assert((await post("/api/auth/refresh", { cookie: second.refresh })).status === 401, "A copied refresh cookie still worked after logout.");

  // 5. Expired, forged and orphaned tokens.
  const third = await signIn();
  const sid = sidOf(third.access);
  const make = (key, claims, options = {}) => new SignJWT({ role: "admin", sid, ...claims }).setProtectedHeader({ alg: "HS256" }).setSubject("primary")
    .setIssuedAt(options.issued ?? Math.floor(Date.now() / 1000)).setExpirationTime(options.expires ?? "10m").sign(new TextEncoder().encode(key));
  const expired = `__Host-wedding_admin_access=${await make(secret, {}, { issued: Math.floor(Date.now() / 1000) - 2000, expires: Math.floor(Date.now() / 1000) - 1000 })}`;
  assert(await status("/api/admin/guests", expired) === 401, "An expired access token was accepted.");
  const renewed = pairs(await post("/api/auth/refresh", { cookie: third.refresh }));
  assert(await status("/api/admin/guests", renewed["__Host-wedding_admin_access"]) === 200, "Refreshing after expiry did not restore access.");
  assert(await status("/api/admin/guests", `__Host-wedding_admin_access=${await make("x".repeat(48), {})}`) === 401, "A token signed with another secret was accepted.");
  assert(await status("/api/admin/guests", `__Host-wedding_admin_access=${await make(secret, { role: "user" })}`) === 401, "A token with the wrong role was accepted.");
  assert(await status("/api/admin/guests", `__Host-wedding_admin_access=${await make(secret, { sid: "no-such-session" })}`) === 401, "A token for a missing session was accepted.");
  const noneToken = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${Buffer.from(JSON.stringify({ role: "admin", sid, sub: "primary" })).toString("base64url")}.`;
  assert(await status("/api/admin/guests", `__Host-wedding_admin_access=${noneToken}`) === 401, "An unsigned (alg none) token was accepted.");
  assert(await status("/api/admin/guests", "__Host-wedding_admin_access=garbage") === 401, "Garbage was accepted as a token.");

  // 6. Password change and sign-out-everywhere end other sessions at once.
  const sessionA = renewed["__Host-wedding_admin_access"];
  const sessionB = (await signIn()).access;
  assert((await post("/api/admin/security/password", { cookie: sessionB, data: { currentPassword: "wrong", newPassword: "Another-Pass-1234" } })).status === 401, "Password changed with a wrong current password.");
  assert((await post("/api/admin/security/password", { cookie: sessionB, data: { currentPassword: password, newPassword: "short1" } })).status === 400, "A short password was accepted.");
  assert((await post("/api/admin/security/password", { cookie: sessionB, data: { currentPassword: password, newPassword: "onlyletterspassword" } })).status === 400, "A password without a number was accepted.");
  const changed = "Another-Pass-1234";
  assert((await post("/api/admin/security/password", { cookie: sessionB, data: { currentPassword: password, newPassword: changed } })).status === 200, "Password change failed.");
  assert(await status("/api/admin/guests", sessionA) === 401, "Changing the password did not sign out the other browser.");
  assert(await status("/api/admin/guests", sessionB) === 200, "Changing the password signed out the current browser.");
  assert((await signIn({}, password)).response.status === 401, "The old password still worked.");
  password = changed;
  const sessionC = (await signIn()).access;
  const sessionD = (await signIn()).access;
  assert((await post("/api/admin/security/sessions", { cookie: sessionC, method: "DELETE" })).status === 200, "Sign out everywhere failed.");
  assert(await status("/api/admin/guests", sessionD) === 401 && await status("/api/admin/guests", sessionC) === 200, "Sign out everywhere ended the wrong sessions.");
  sessionCookie = sessionC;

  // 7. Two-step sign-in with an authenticator app.
  const security = await expectStatus("/api/admin/security", {}, 200);
  assert(security.data.totpEnabled === false, "Two-step sign-in should start off.");
  const setup = await expectStatus("/api/admin/security/2fa/setup", { method: "POST" }, 200);
  assert(/^[A-Z2-7]{32}$/.test(setup.data.secret) && setup.data.qr.startsWith("data:image/png;base64,"), "Set-up did not return a secret and QR code.");
  await expectStatus("/api/admin/security/2fa/enable", { method: "POST", data: { code: "000000" } }, 400);
  await expectStatus("/api/admin/security/2fa/enable", { method: "POST", data: { code: "abc" } }, 400);
  const enableStep = currentStep(); // fixed now, so a 30-second rollover mid-test cannot make a later code legitimately new
  const enabled = await expectStatus("/api/admin/security/2fa/enable", { method: "POST", data: { code: codeAt(setup.data.secret, enableStep) } }, 200);
  const recoveryCodes = enabled.data.recoveryCodes;
  assert(recoveryCodes.length === 8 && recoveryCodes.every((code) => /^[0-9a-f]{4}(-[0-9a-f]{4}){3}$/.test(code)), "Recovery codes were wrong.");
  await expectStatus("/api/admin/security/2fa/setup", { method: "POST" }, 409);
  const stored = await withDb((db) => db.collection("admins").findOne({}));
  assert(stored.totpSecret && !stored.totpSecret.includes(setup.data.secret) && !JSON.stringify(stored).includes(setup.data.secret), "The two-step secret is stored in plain text.");
  assert(stored.recoveryCodeHashes.every((hash) => /^[0-9a-f]{64}$/.test(hash)) && !JSON.stringify(stored).includes(recoveryCodes[0]), "Recovery codes are stored in plain text.");
  await post("/api/auth/logout", { cookie: sessionC });
  const noCode = await signIn();
  assert(noCode.response.status === 401 && noCode.payload.needsCode === true && !noCode.access && !noCode.refresh, "Sign-in without a code was not stopped.");
  const wrongPassword = await signIn({}, "wrong-password-1");
  assert(wrongPassword.response.status === 401 && wrongPassword.payload.needsCode !== true, "A wrong password revealed that a code is needed.");
  assert((await signIn({ code: "123456" })).response.status === 401, "A wrong code was accepted.");
  assert((await signIn({ code: codeAt(setup.data.secret, enableStep) })).response.status === 401, "The code used to switch on was accepted again.");
  const fresh = codeAt(setup.data.secret, enableStep + 1);
  const withCode = await signIn({ code: fresh });
  assert(withCode.response.status === 200 && withCode.access, "A correct code did not sign in.");
  assert((await signIn({ code: fresh })).response.status === 401, "A code was accepted twice.");
  const byRecovery = await signIn({ code: recoveryCodes[0] });
  assert(byRecovery.response.status === 200, "A recovery code did not sign in.");
  assert((await signIn({ code: recoveryCodes[0] })).response.status === 401, "A recovery code worked twice.");
  sessionCookie = byRecovery.access;
  assert((await (await fetch(`${baseUrl}/api/admin/security`, { headers: { cookie: sessionCookie } })).json()).data.recoveryCodesLeft === 7, "A used recovery code was not removed.");
  await withDb((db) => db.collection("admins").updateMany({}, { $set: { totpLastStep: 0 } }));
  assert((await post("/api/admin/security/2fa/disable", { cookie: sessionCookie, data: { password: "wrong-password-1", code: codeAt(setup.data.secret, currentStep()) } })).status === 401, "Two-step turned off with a wrong password.");
  assert((await post("/api/admin/security/2fa/disable", { cookie: sessionCookie, data: { password, code: "111111" } })).status === 401, "Two-step turned off with a wrong code.");
  assert((await post("/api/admin/security/2fa/disable", { cookie: sessionCookie, data: { password, code: codeAt(setup.data.secret, currentStep()) } })).status === 200, "Turning two-step off failed.");
  const offAgain = await signIn();
  assert(offAgain.response.status === 200, "Sign-in failed after turning two-step off.");
  sessionCookie = offAgain.access;

  // 8. Sending limits: a wedding cannot burn through the email and WhatsApp quota.
  const cap = Number(appEnv.SEND_DAILY_CAP);
  const capGuest = await expectStatus("/api/admin/guests", { method: "POST", data: { guestType: "individual", primaryGuestName: "Cap Test", email: "cap@example.test", phone: "+94770000000" } }, 201);
  let emailSent = 0, whatsappSent = 0, limited = "";
  for (let attempt = 0; attempt < cap + 3; attempt += 1) {
    const out = await expectStatus("/api/admin/guests/send", { method: "POST", data: { ids: [capGuest.data.guest.id], channels: ["email", "whatsapp"] } }, 200);
    const result = out.data.results[0];
    emailSent += result.email === "sent" ? 1 : 0;
    whatsappSent += result.whatsapp === "sent" ? 1 : 0;
    if (result.email === "failed" || result.whatsapp === "failed") limited = result.error ?? "";
  }
  assert(/limit/i.test(limited), `The daily send limit never applied (${limited}).`);
  const sentLog = serverOutput.split("\n");
  assert(sentLog.filter((line) => line.includes("FAKE_SENT brevo")).length <= cap && sentLog.filter((line) => line.includes("FAKE_SENT meta")).length <= cap,
    "More messages left than the daily limit allows.");
  assert(emailSent > 0 && whatsappSent > 0, "No message was sent before the limit.");

  // 9. Public replies and wishes are limited per link.
  const rl = await expectStatus("/api/admin/guests", { method: "POST", data: { guestType: "individual", primaryGuestName: "Rate Test" } }, 201);
  const rlToken = new URL(rl.data.invitationUrl).pathname.split("/").at(-1);
  const rsvpCodes = [];
  for (let attempt = 0; attempt < 22; attempt += 1) rsvpCodes.push((await post(`/api/invitations/${rlToken}/rsvp`, { data: { attending: true, count: 1 } })).status);
  assert(rsvpCodes.slice(0, 20).every((code) => code === 200) && rsvpCodes[20] === 429, `RSVP limit was wrong: ${rsvpCodes.join(",")}`);
  const wishCodes = [];
  for (let attempt = 0; attempt < 12; attempt += 1) wishCodes.push((await post(`/api/invitations/${rlToken}/wish`, { data: { message: "Best wishes" } })).status);
  assert(wishCodes.slice(0, 10).every((code) => code === 200) && wishCodes[10] === 429, `Wish limit was wrong: ${wishCodes.join(",")}`);

  // 10. Uploads: size and real type.
  const uploadFile = (path, body, type) => fetch(`${baseUrl}${path}`, { method: "POST", headers: { origin: baseUrl, cookie: sessionCookie, "content-type": type }, body });
  assert((await uploadFile("/api/admin/images", Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(2 * 1024 * 1024)]), "image/png")).status === 413, "An oversized photo was accepted.");
  assert((await uploadFile("/api/admin/images", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>'), "image/png")).status === 415, "An SVG was accepted as a photo.");
  assert((await uploadFile("/api/admin/images", Buffer.from("GIF89a....."), "image/jpeg")).status === 415, "A GIF was accepted as a photo.");
  assert((await uploadFile("/api/admin/images", Buffer.from("<?php echo 1;"), "image/jpeg")).status === 415, "A script was accepted as a photo.");
  assert((await uploadFile("/api/admin/audio", Buffer.concat([Buffer.from("ID3"), Buffer.alloc(5 * 1024 * 1024)]), "audio/mpeg")).status === 413, "An oversized song was accepted.");

  // 11. Everything private refuses a visitor who is not signed in.
  for (const [method, path] of [["GET", "/api/admin/security"], ["POST", "/api/admin/security/2fa/setup"], ["POST", "/api/admin/security/2fa/enable"], ["POST", "/api/admin/security/2fa/disable"],
    ["POST", "/api/admin/security/password"], ["DELETE", "/api/admin/security/sessions"], ["GET", "/api/admin/weddings"], ["GET", "/api/admin/templates"], ["GET", "/api/admin/guests/export"],
    ["POST", "/api/admin/guests/send"], ["POST", "/api/admin/guests/import"], ["POST", "/api/admin/images"], ["POST", "/api/admin/audio"]]) {
    const response = await post(path, { data: method === "GET" ? undefined : {}, method });
    assert(response.status === 401, `${method} ${path} did not require sign-in (${response.status}).`);
  }
  for (const page of ["/admin/security", "/admin/weddings", "/admin/templates", "/admin/weddings/primary"]) {
    const html = await (await fetch(`${baseUrl}${page}`)).text();
    assert(/NEXT_REDIRECT|[/]admin[/]login/.test(html) && !/Two-step sign-in|Client invitation sites|Client wedding sites|Template library|Guest list/.test(html), `${page} served admin content (or no redirect) to a visitor.`);
  }

  // 12. Headers and script policy.
  const nonces = new Set();
  for (const path of ["/", "/admin/login", "/templates", `/invite/${rlToken}`, "/weddings/does-not-exist"]) {
    const response = await fetch(`${baseUrl}${path}`);
    const csp = response.headers.get("content-security-policy") ?? "";
    const nonce = /'nonce-([^']+)'/.exec(csp)?.[1];
    const scriptDirective = /script-src ([^;]+)/.exec(csp)?.[1] ?? "";
    assert(nonce && !/unsafe-inline|unsafe-eval/.test(scriptDirective) && /object-src 'none'/.test(csp) && /frame-ancestors 'self'/.test(csp) && /base-uri 'self'/.test(csp), `Script policy is weak on ${path}: ${csp}`);
    nonces.add(nonce);
    const html = await response.text();
    const tags = [...html.matchAll(/<script\b[^>]*>/g)].map((match) => match[0]);
    assert(tags.length > 0 && tags.every((tag) => tag.includes(`nonce="${nonce}"`)), `A script on ${path} has no nonce.`);
    assert(!/invitationTokenHash|\$2[aby]\$|totpSecret|recoveryCode|MONGODB|mongodb\+srv/i.test(html), `Sensitive text appears in ${path}.`);
    assert(response.headers.get("strict-transport-security") && response.headers.get("x-content-type-options") === "nosniff" && response.headers.get("x-frame-options") === "SAMEORIGIN", `Basic headers are missing on ${path}.`);
  }
  assert(nonces.size === 5, "The script nonce was reused between requests.");
  const privatePage = await fetch(`${baseUrl}/invite/${rlToken}`);
  assert(privatePage.headers.get("referrer-policy") === "no-referrer" && /noindex/.test(privatePage.headers.get("x-robots-tag") ?? "") && /no-store/.test(privatePage.headers.get("cache-control") ?? ""), "Private invitation page headers are wrong.");
  for (const path of ["/api/admin/guests", "/api/auth/me", `/api/invitations/${rlToken}`]) {
    assert(/no-store/.test((await fetch(`${baseUrl}${path}`, { headers: { cookie: sessionCookie } })).headers.get("cache-control") ?? ""), `${path} can be cached.`);
  }

  // 13. No secret ever appears in what the browser can read.
  const forbidden = /invitationTokenHash|"password"|\$2[aby]\$\d\d\$|totpSecret|totpPendingSecret|recoveryCodeHashes|refreshHash|previousRefreshHash|coupleAccessHash|SESSION_SECRET|BREVO|WHATSAPP_TOKEN/;
  const visible = ["/api/admin/guests", "/api/admin/weddings", "/api/admin/security", "/api/auth/me", "/api/wedding", `/api/invitations/${rlToken}`, "/api/templates", "/api/wishes?wedding=primary"];
  for (const path of visible) {
    const text = await (await fetch(`${baseUrl}${path}`, { headers: { cookie: sessionCookie } })).text();
    assert(!forbidden.test(text), `${path} exposes a secret field.`);
  }
  const publicInvite = await (await fetch(`${baseUrl}/api/invitations/${rlToken}`)).text();
  assert(!/email|phone|@example|\+94/.test(publicInvite.replace(/"emailStatus"/g, "")), "A guest's email or phone appears on the public invitation.");
  assert(!forbidden.test(JSON.stringify((await post("/api/auth/login", { data: { email, password } }).then((response) => response.json())))), "Login response exposes a secret.");
  for (const path of ["/api/admin/guests/not-an-id", "/api/invitations/%00", "/api/images/zzz", "/api/couple/short"]) {
    const text = await (await fetch(`${baseUrl}${path}`, { headers: { cookie: sessionCookie } })).text();
    assert(!/node_modules|MongoServerError|CastError|at \S+ \(|stack/i.test(text), `${path} leaks internal error details.`);
  }

  // 15. Tenant isolation: one couple can never reach another couple's data.
  const makeCouple = async (groom, bride) => {
    const created = await (await post("/api/admin/weddings", { cookie: sessionCookie, data: { groomName: groom, brideName: bride, templateId: "classic-gold" } })).json();
    const id = created.data.wedding.id;
    const link = await (await post(`/api/admin/weddings/${id}/couple-link`, { cookie: sessionCookie })).json();
    return { id, api: `/api/couple/${link.data.url.split("/").pop()}` };
  };
  const coupleA = await makeCouple("Aaron", "Alice");
  const coupleB = await makeCouple("Bruno", "Bella");
  const call = async (api, path, method = "GET", data) => { const response = await post(`${api}${path}`, { method, data }); return { status: response.status, body: await response.text() }; };
  const addGuest = async (couple, name, extra = {}) => JSON.parse((await call(couple.api, "", "POST", { guestType: "individual", primaryGuestName: name, ...extra })).body).data;
  const guestA = await addGuest(coupleA, "Alpha Guest", { email: "alpha-secret@example.test" });
  const guestB = await addGuest(coupleB, "Bravo Guest", { email: "bravo-secret@example.test", phone: "+94770001111" });
  const listA = (await call(coupleA.api, "")).body, listB = (await call(coupleB.api, "")).body;
  assert(listA.includes("Alpha Guest") && !/Bravo|bravo-secret/.test(listA), "Couple A can see couple B's guests.");
  assert(listB.includes("Bravo Guest") && !/Alpha|alpha-secret/.test(listB), "Couple B can see couple A's guests.");
  const exportA = (await call(coupleA.api, "/export")).body;
  assert(exportA.includes("Alpha Guest") && !/Bravo|bravo-secret|0001111/.test(exportA), "Couple A's export contains couple B's guests.");
  for (const method of ["PATCH", "POST", "DELETE"]) {
    const result = await call(coupleA.api, `/guests/${guestB.guest.id}`, method, method === "PATCH" ? { guestType: "individual", primaryGuestName: "Hacked" } : undefined);
    assert(result.status === 404, `Couple A could ${method} couple B's guest (${result.status}).`);
  }
  assert((await call(coupleB.api, "")).body.includes("Bravo Guest"), "Couple B's guest changed after couple A's attempts.");
  const injected = await call(coupleA.api, "/import", "POST", { weddingId: coupleB.id, csv: "Name\nInjected Into A" });
  assert(injected.status === 201 && (await call(coupleA.api, "")).body.includes("Injected Into A") && !(await call(coupleB.api, "")).body.includes("Injected Into A"), "An import followed a wedding ID from the request body.");
  const crossSend = JSON.parse((await call(coupleA.api, "/send", "POST", { ids: [guestB.guest.id], channels: ["email", "whatsapp"] })).body);
  assert(crossSend.data.results.length === 0, "Couple A could send to couple B's guest.");
  assert((await call(coupleA.api, "/whatsapp", "POST", { link: guestB.invitationUrl })).status === 404, "Couple A could WhatsApp couple B's guest.");
  const otherTemplate = (await (await fetch(`${baseUrl}/api/templates`)).json()).data.templates.find((item) => item.id !== "classic-gold").id;
  const beforeB = await (await fetch(`${baseUrl}/api/admin/weddings/${coupleB.id}`, { headers: { cookie: sessionCookie } })).json();
  assert((await call(coupleA.api, "", "PATCH", { templateId: otherTemplate })).status === 200 && (await call(coupleA.api, "", "PATCH", { wishesEnabled: true })).status === 200, "Couple A could not change its own site.");
  const afterB = await (await fetch(`${baseUrl}/api/admin/weddings/${coupleB.id}`, { headers: { cookie: sessionCookie } })).json();
  assert(afterB.data.wedding.templateId === beforeB.data.wedding.templateId && afterB.data.wedding.content.wishes.enabled === beforeB.data.wedding.content.wishes.enabled, "Couple A's settings changed couple B's site.");
  const adminA = await (await fetch(`${baseUrl}/api/admin/guests?weddingId=${coupleA.id}`, { headers: { cookie: sessionCookie } })).text();
  assert(!/Bravo/.test(adminA), "The admin list for wedding A includes wedding B's guests.");
  const inviteB = await (await fetch(`${baseUrl}/api/invitations/${new URL(guestB.invitationUrl).pathname.split("/").at(-1)}`)).json();
  assert(inviteB.data.wedding.groomName === "Bruno" && !JSON.stringify(inviteB).includes("Aaron"), "A guest's invitation shows another couple's details.");
  assert((await call(coupleA.api.replace(/.$/, (c) => (c === "A" ? "B" : "A")), "")).status === 404, "A mistyped couple link still opened a page.");

  // 16. Injection and cross-site scripting.
  // A fresh link, so these are judged on validation and not on the per-link rate limit.
  const freshGuest = await expectStatus("/api/admin/guests", { method: "POST", data: { guestType: "individual", primaryGuestName: "Hostile Input Test" } }, 201);
  const freshToken = new URL(freshGuest.data.invitationUrl).pathname.split("/").at(-1);
  const hostile = [
    [`/api/invitations/${freshToken}/rsvp`, { attending: { $ne: 1 }, count: 1 }],
    // Parsed from text so "__proto__" is a real key, as an attacker's JSON would have it.
    [`/api/invitations/${freshToken}/rsvp`, JSON.parse('{"attending":true,"count":1,"__proto__":{"admin":true},"constructor":{"prototype":{"x":1}}}')],
    [`/api/invitations/${freshToken}/wish`, { message: { $gt: "" } }],
    ["/api/admin/guests", { guestType: "individual", primaryGuestName: { $gt: "" } }],
    ["/api/admin/guests", { guestType: "individual", primaryGuestName: "x", weddingId: { $ne: "" } }],
    ["/api/auth/login", { email: "a@example.test", password: { $regex: ".*" } }],
    [`${coupleA.api}/import`, { csv: { $ne: "" } }],
  ];
  for (const [path, data] of hostile) {
    const result = await post(path, { data, cookie: sessionCookie });
    assert(result.status !== 429 && result.status >= 400 && result.status < 500 && /application\/json/.test(result.headers.get("content-type") ?? ""), `${path} did not reject operator or prototype input (${result.status}).`);
  }
  assert((await post(`/api/admin/guests/${rl.data.guest.id}`, { method: "PATCH", cookie: sessionCookie, data: { primaryGuestName: "Ok", invitationStatus: "revoked", weddingId: coupleB.id, rsvpStatus: "accepted" } })).status === 400, "Unexpected fields were accepted when editing a guest.");
  assert((await call(coupleA.api, `/guests/${guestA.guest.id}`, "PATCH", { guestType: "individual", primaryGuestName: "Ok", weddingId: coupleB.id })).status === 400, "A couple could set a wedding ID on a guest.");
  await expectStatus("/api/admin/guests", { method: "POST", data: { guestType: "individual", primaryGuestName: "Literal.*Name" } }, 201);
  const regexSearch = await (await fetch(`${baseUrl}/api/admin/guests?search=${encodeURIComponent(".*")}`, { headers: { cookie: sessionCookie } })).json();
  assert(regexSearch.data.guests.every((item) => /\.\*/.test(item.primaryGuestName)), "A search treated user text as a regular expression.");
  for (const query of ["rsvpStatus[$ne]=x", "weddingId[$ne]=x", "page=-1", "limit=100000", "search[$regex]=.*"]) {
    const result = await fetch(`${baseUrl}/api/admin/guests?${query}`, { headers: { cookie: sessionCookie } });
    assert(result.status < 500, `The guest list crashed on ?${query} (${result.status}).`);
  }
  const xss = `<img src=x onerror=alert(1)>"><script>alert(1)</script>`;
  // Markup is refused outright in every free-text field; odd but harmless characters are kept and shown as text.
  await expectStatus("/api/admin/guests", { method: "POST", data: { guestType: "individual", primaryGuestName: xss } }, 400);
  await expectStatus("/api/admin/guests", { method: "POST", data: { guestType: "individual", primaryGuestName: "Click javascript:alert(1)" } }, 400);
  const xssGuest = await expectStatus("/api/admin/guests", { method: "POST", data: { guestType: "individual", primaryGuestName: `Ana "<3" O'Neil & Co` } }, 201);
  const xssToken = new URL(xssGuest.data.invitationUrl).pathname.split("/").at(-1);
  const xssApi = await fetch(`${baseUrl}/api/invitations/${xssToken}`);
  assert(/application\/json/.test(xssApi.headers.get("content-type")) && xssApi.headers.get("x-content-type-options") === "nosniff", "JSON is not served as JSON.");
  const xssPage = await (await fetch(`${baseUrl}/invite/${xssToken}`)).text();
  assert(!xssPage.includes("<img src=x") && !xssPage.includes("<script>alert(1)"), "Guest-supplied markup appears raw in the page.");
  assert((await fetch(`${baseUrl}/api/images/..%2f..%2fetc%2fpasswd`)).status === 404, "A path-like image ID was not rejected.");

  // 17. Oversized and endless request bodies are cut off.
  assert((await post(`/api/invitations/${freshToken}/rsvp`, { data: { attending: true, count: 1, message: "x".repeat(3 * 1024 * 1024) } })).status === 413, "A 3 MB JSON body was accepted.");
  const endless = new ReadableStream({ pull(controller) { controller.enqueue(new Uint8Array(256 * 1024).fill(0xff)); } });
  const streamed = await fetch(`${baseUrl}/api/admin/images`, { method: "POST", headers: { origin: baseUrl, cookie: sessionCookie, "content-type": "image/jpeg" }, body: endless, duplex: "half" }).catch(() => null);
  assert(!streamed || streamed.status === 413, "An endless streamed upload was not cut off.");

  // 18. Photos are cleanedPhoto: no hidden location or owner data, no smuggled code, no image bombs.
  const marked = await sharp({ create: { width: 24, height: 24, channels: 3, background: "#cc3366" } }).jpeg().withExif({ IFD0: { Copyright: "secret-owner-name", Artist: "gps-camera-owner" } }).toBuffer();
  assert(marked.includes("secret-owner-name"), "Test photo does not carry hidden data.");
  const sendPhoto = (bytes, type = "image/jpeg") => fetch(`${baseUrl}/api/admin/images`, { method: "POST", headers: { origin: baseUrl, cookie: sessionCookie, "content-type": type }, body: bytes });
  const cleanedPhoto = await sendPhoto(marked);
  assert(cleanedPhoto.status === 201, `A normal photo was refused (${cleanedPhoto.status}).`);
  const servedPhoto = Buffer.from(await (await fetch(`${baseUrl}${(await cleanedPhoto.json()).data.url}`)).arrayBuffer());
  assert(servedPhoto[0] === 0xff && servedPhoto[1] === 0xd8 && !servedPhoto.includes("secret-owner-name") && !servedPhoto.includes("gps-camera-owner"), "Hidden data survived in the xssGuest photo.");
  const smuggled = await sendPhoto(Buffer.concat([marked, Buffer.from("<?php system($_GET[1]); ?><script>alert(1)</script>")]));
  if (smuggled.status === 201) {
    const back = Buffer.from(await (await fetch(`${baseUrl}${(await smuggled.json()).data.url}`)).arrayBuffer());
    assert(!back.includes("<?php") && !back.includes("<script>"), "Code appended to a photo was stored.");
  }
  assert((await sendPhoto(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("not really a jpeg at all")]))).status === 415, "A fake JPEG was accepted.");
  const bomb = await sharp({ create: { width: 9000, height: 9000, channels: 3, background: "#ffffff" } }).png({ compressionLevel: 9 }).toBuffer();
  if (bomb.length < 2 * 1024 * 1024) assert((await sendPhoto(bomb, "image/png")).status === 415, "An image with an enormous pixel count was accepted.");

  // 19. Cross-origin access is not allowed, and the browser bundle holds no secrets.
  for (const origin of ["https://evil.example", "null"]) {
    const plain = await fetch(`${baseUrl}/api/invitations/${rlToken}`, { headers: { origin } });
    const preflight = await fetch(`${baseUrl}/api/admin/guests`, { method: "OPTIONS", headers: { origin, "access-control-request-method": "POST", "access-control-request-headers": "content-type" } });
    assert(!plain.headers.get("access-control-allow-origin") && !preflight.headers.get("access-control-allow-origin"), `Cross-origin access was allowed for ${origin}.`);
  }
  const { readdirSync, readFileSync } = await import("node:fs");
  const { join } = await import("node:path");
  const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]));
  const bundle = walk(".next/static").map((file) => readFileSync(file, "utf8")).join("\n");
  for (const leak of [secret, appEnv.ADMIN_PASSWORD, password, new URL(testUri).host, "SESSION_SECRET", "MONGODB_URI", "BREVO_API_KEY", "WHATSAPP_TOKEN", "coupleAccessHash", "invitationTokenHash", "totpSecret"]) {
    assert(!bundle.includes(leak), `The browser bundle contains "${leak.slice(0, 12)}...".`);
  }
  assert(!walk(".next/static").some((file) => file.endsWith(".map")), "Source maps are published to the browser.");

  // 20. The audit trail recorded what happened, without secrets, and serious events sent alerts.
  const trail = await (await fetch(`${baseUrl}/api/admin/security/activity`, { headers: { cookie: sessionCookie } })).json();
  const seen = new Set(trail.data.events.map((event) => `${event.action}:${event.outcome}`));
  for (const expected of ["login:success", "login:failure", "session_reuse:blocked", "password_change:success", "password_change:failure", "2fa_enable:success", "2fa_disable:success", "sessions_revoke:success", "couple_link_create:success", "guests_import:success"]) {
    assert(seen.has(expected), `The audit trail has no "${expected}" event.`);
  }
  // Ordinary words like "password" are fine in a message; actual secrets, tokens, hashes and email addresses are not.
  const trailText = JSON.stringify(trail.data.events);
  assert(!/\$2[aby]\$|[A-Za-z0-9_-]{43}|[0-9a-f]{40,}|@/.test(trailText) && !trailText.includes(password) && !trailText.includes(secret) && !trailText.includes(email), "The audit trail holds a secret, token, hash or email address.");
  const alerts = serverOutput.split("\n").filter((line) => line.startsWith("FAKE_ALERT"));
  for (const phrase of ["old sign-in token", "password was changed", "Two-step sign-in was turned OFF"]) {
    assert(alerts.some((line) => line.includes(phrase)), `No alert email was sent for: ${phrase}`);
  }
  assert(alerts.filter((line) => line.includes("old sign-in token")).length === 1, "The same alert was sent more than once.");

  // 14. Flooding the public invitation endpoint is limited (kept last: it blocks this address for a minute).
  // Sent in parallel so all of it lands inside one minute.
  const floods = await Promise.all(Array.from({ length: 160 }, () => fetch(`${baseUrl}/api/invitations/${rlToken}`).then((response) => response.status)));
  assert(floods.includes(429) && floods.includes(200), "Flooding the invitation endpoint was not limited.");

  // ---- Couple accounts, template payments and approval (Phase A) ----
  async function coupleCall(jar, path, { method = "GET", data, raw, type, origin = baseUrl } = {}) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(origin ? { origin } : {}),
        ...(data !== undefined ? { "content-type": "application/json" } : raw ? { "content-type": type ?? "application/octet-stream" } : {}),
        ...(jar.cookie ? { cookie: jar.cookie } : {}),
      },
      body: data !== undefined ? JSON.stringify(data) : raw,
    });
    const access = response.headers.getSetCookie().find((line) => line.startsWith("__Host-wedding_couple_access="));
    if (access) jar.cookie = access.split(";")[0];
    const isJson = (response.headers.get("content-type") ?? "").includes("json");
    return { status: response.status, payload: isJson ? await response.json() : null, response };
  }
  async function coupleExpect(jar, path, options, status, label) {
    let result = await coupleCall(jar, path, options);
    // A new account first gets a code by email: read it from the fake sender and type it back.
    if (path === "/api/couple-auth/register" && result.status === 202) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      const code = serverOutput.match(/FAKE_ALERT Your code is (\d{6})/g)?.at(-1)?.slice(-6);
      if (!code) throw new Error(`${label}: no verification code was emailed.`);
      const wrong = await coupleCall(jar, path, { ...options, data: { ...options.data, code: code === "000000" ? "111111" : "000000" } });
      if (wrong.status !== 400) throw new Error(`${label}: a wrong code answered ${wrong.status}.`);
      result = await coupleCall(jar, path, { ...options, data: { ...options.data, code } });
    }
    if (result.status !== status) throw new Error(`${label}: expected HTTP ${status}, received ${result.status} ${JSON.stringify(result.payload)}`);
    return result;
  }
  const acctPassword = `Couple-${randomBytes(9).toString("base64url")}9`;
  const acctA = { cookie: "" };
  const acctB = { cookie: "" };
  const nobody = { cookie: "" };
  const acctSignup = (name) => ({ groomName: `${name} Groom`, brideName: `${name} Bride`, email: `${name.toLowerCase()}-${randomBytes(4).toString("hex")}@example.test`, password: acctPassword, confirmPassword: acctPassword, phone: "+94 77 123 4567" });
  const signupA = acctSignup("Kasun");
  const signupB = acctSignup("Sandun");

  await coupleExpect(nobody, "/api/account", {}, 401, "anonymous account read");
  await coupleExpect(nobody, "/api/couple-auth/register", { method: "POST", data: signupA, origin: "https://evil.example" }, 403, "cross-site sign-up");
  await coupleExpect(nobody, "/api/couple-auth/register", { method: "POST", data: { ...signupA, password: "weak", confirmPassword: "weak" } }, 400, "weak password");
  await coupleExpect(nobody, "/api/couple-auth/register", { method: "POST", data: { ...signupA, groomName: "<img src=x onerror=alert(1)>" } }, 400, "markup in name");
  await coupleExpect(nobody, "/api/couple-auth/register", { method: "POST", data: { ...signupA, isAdmin: true } }, 400, "mass assignment");
  const acctRegistered = await coupleExpect(acctA, "/api/couple-auth/register", { method: "POST", data: signupA }, 201, "couple A sign-up");
  if (!acctA.cookie || JSON.stringify(acctRegistered.payload).includes("password")) throw new Error("Sign-up did not start a session or leaked a password.");
  await coupleExpect(nobody, "/api/couple-auth/register", { method: "POST", data: signupA }, 409, "duplicate email");
  await coupleExpect(acctB, "/api/couple-auth/register", { method: "POST", data: signupB }, 201, "couple B sign-up");

  // A couple cookie is not an admin cookie.
  const acctCrossRole = await fetch(`${baseUrl}/api/admin/payments`, { headers: { cookie: acctA.cookie } });
  if (acctCrossRole.status !== 401) throw new Error("A couple session was accepted by an admin route.");

  // Every built-in wedding template is sold at LKR 8,000 until the admin changes it; none is free by default.
  const builtInWeddings = (await (await fetch(`${baseUrl}/api/templates`)).json()).data.templates.filter((item) => item.category === "wedding");
  if (builtInWeddings.length !== 12 || builtInWeddings.some((item) => item.price !== 8000)) throw new Error(`Built-in wedding prices: ${JSON.stringify(builtInWeddings.map((item) => [item.id, item.price]))}`);

  // Price the template, then pick it.
  const acctPriced = await expectStatus("/api/admin/templates/royal-maroon", { method: "PUT", data: { name: "Royal Maroon", description: "Paid", theme: "classic", sections: ["hero", "details", "invitation"], category: "Traditional", price: 15000 } }, 200);
  if (acctPriced.data.template.price !== 15000) throw new Error("Template price was not saved.");
  await expectStatus("/api/admin/payment-settings", { method: "PUT", data: { accountName: "Wedding Studio", bankName: "Test Bank", accountNumber: "1234-5678", branch: "Kandy", instructions: "Use your names as the reference.", currency: "LKR" } }, 200);
  const acctPublicTemplates = await (await fetch(`${baseUrl}/api/templates`)).json();
  if (acctPublicTemplates.data.templates.find((item) => item.id === "royal-maroon")?.price !== 15000) throw new Error("Public gallery does not show the price.");

  await coupleExpect(acctA, "/api/account/payments", { method: "POST", raw: Buffer.from("%PDF-1.4\n") }, 400, "receipt before choosing a template");
  await coupleExpect(acctA, "/api/account/wedding", { method: "POST", data: { templateId: "no-such-template" } }, 404, "unknown template");
  await coupleExpect(acctA, "/api/account/wedding", { method: "POST", data: { templateId: "royal-maroon" } }, 201, "choose template");
  let acctViewA = (await coupleExpect(acctA, "/api/account", {}, 200, "account read")).payload.data;
  if ((await fetch(`${baseUrl}/api/wedding/${acctViewA.wedding.slug}`)).status !== 404) throw new Error("An unpaid draft site is visible to the public.");
  if (acctViewA.wedding.accessStatus !== "draft" || acctViewA.template.price !== 15000 || acctViewA.bank.accountNumber !== "1234-5678") throw new Error("Draft wedding, price or bank details missing.");

  // Uploads: wrong types and scripted PDFs are refused; a real photo is accepted.
  await coupleExpect(acctA, "/api/account/payments", { method: "POST", raw: Buffer.from("<html><script>alert(1)</script></html>") }, 415, "html receipt");
  await coupleExpect(acctA, "/api/account/payments", { method: "POST", raw: Buffer.from("%PDF-1.7\n<< /OpenAction << /S /JavaScript /JS (app.alert(1)) >> >>") }, 415, "scripted pdf");
  await coupleExpect(acctA, "/api/account/payments", { method: "POST", raw: Buffer.alloc(6 * 1024 * 1024, 1) }, 413, "oversized receipt");
  // Push notifications: devices register for the signed-in person only, and only with real push services.
  const keyInfo = await (await fetch(`${baseUrl}/api/push/key`)).json();
  if (!keyInfo.data.enabled || keyInfo.data.publicKey !== vapid.publicKey) throw new Error("The push key is not published.");
  const device = (path) => ({ endpoint: `https://${pushHost}${path}`, expirationTime: null, keys: deviceKeys() });
  await coupleExpect({ cookie: "" }, "/api/push/subscribe", { method: "POST", data: { as: "admin", subscription: device("/x") } }, 401, "push without signing in");
  await coupleExpect(acctA, "/api/push/subscribe", { method: "POST", data: { as: "admin", subscription: device("/x") } }, 401, "couple subscribing as admin");
  await expectStatus("/api/push/subscribe", { method: "POST", data: { as: "admin", subscription: { ...device("/x"), endpoint: "https://169.254.169.254/latest/meta-data" } } }, 400);
  await expectStatus("/api/push/subscribe", { method: "POST", data: { as: "admin", subscription: { ...device("/x"), endpoint: "https://internal.example/hook" } } }, 400);
  await expectStatus("/api/push/subscribe", { method: "POST", data: { as: "admin", subscription: device("/admin-device") } }, 201);
  await coupleExpect(acctA, "/api/push/subscribe", { method: "POST", data: { as: "couple", subscription: device("/couple-device") } }, 201, "couple device");
  await coupleExpect(acctA, "/api/push/subscribe", { method: "POST", data: { as: "couple", subscription: device("/gone-device") } }, 201, "couple old device");
  await coupleExpect(acctB, "/api/push/subscribe", { method: "DELETE", data: { endpoint: `https://${pushHost}/couple-device` } }, 200, "other couple removing a device");
  const waitForPush = async (path) => {
    for (let i = 0; i < 50 && !pushed.some((item) => item.path === path); i += 1) await new Promise((resolve) => setTimeout(resolve, 100));
    const found = pushed.find((item) => item.path === path);
    if (!found) throw new Error(`No push notification reached ${path}.`);
    if (!/^vapid t=/.test(found.headers.authorization ?? "") || found.headers["content-encoding"] !== "aes128gcm" || !found.size) throw new Error("Push was not signed and encrypted.");
    return found;
  };

  // Live notifications: the admin dashboard and the couple dashboard each listen on their own channel only.
  async function listenWith(cookie, as = "") {
    const ticket = await (await fetch(`${baseUrl}/api/realtime/token${as}`, { headers: { cookie } })).json();
    if (ticket.data?.provider !== "ws") throw new Error(`Expected a WebSocket ticket, got ${JSON.stringify(ticket)}`);
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(ticket.data.url);
      const received = [];
      socket.onmessage = (message) => { const parsed = JSON.parse(message.data); if (parsed.event === "ready") resolve({ socket, received, channel: ticket.data.channel }); else received.push(parsed); };
      socket.onerror = () => reject(new Error("Realtime connection refused."));
    });
  }
  const waitFor = async (listener, event) => {
    for (let i = 0; i < 50 && !listener.received.some((item) => item.event === event); i += 1) await new Promise((resolve) => setTimeout(resolve, 100));
    const found = listener.received.find((item) => item.event === event);
    if (!found) throw new Error(`Live event ${event} never arrived on ${listener.channel}.`);
    return found;
  };
  if ((await fetch(`${baseUrl}/api/realtime/token`)).status !== 401) throw new Error("A live ticket was issued without signing in.");
  const adminLive = await listenWith(sessionCookie);
  const coupleLive = await listenWith(acctA.cookie, "?as=couple");
  if (adminLive.channel !== "admin" || !/^couple-/.test(coupleLive.channel)) throw new Error("Live channels were not assigned by role.");
  const coupleAsAdmin = await (await fetch(`${baseUrl}/api/realtime/token`, { headers: { cookie: acctA.cookie } })).json();
  if (coupleAsAdmin.data.channel === "admin") throw new Error("A couple was given the admin channel.");

  const acctReceiptPhoto = await sharp({ create: { width: 40, height: 40, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();
  const acctSubmitted = await coupleExpect(acctA, "/api/account/payments", { method: "POST", raw: acctReceiptPhoto, type: "image/jpeg" }, 201, "receipt upload");
  if (acctSubmitted.payload.data.payment.status !== "pending" || acctSubmitted.payload.data.payment.amount !== 15000) throw new Error("Payment request was not created as pending with the template price.");
  await coupleExpect(acctA, "/api/account/payments", { method: "POST", raw: acctReceiptPhoto, type: "image/jpeg" }, 409, "secondPay receipt while pending");
  await coupleExpect(acctA, "/api/account/wedding", { method: "POST", data: { templateId: "classic-gold" } }, 409, "template change while pending");

  // Admin sees it; the other couple cannot.
  const pendingList = await expectStatus("/api/admin/payments?status=pending", {}, 200);
  const payA = pendingList.data.payments.find((item) => item.couple?.email === signupA.email);
  if (!payA || pendingList.data.pendingCount < 1) throw new Error("Admin payments list does not show the new receipt.");
  const receiptRes = await fetch(`${baseUrl}${payA.receiptUrl}`, { headers: { cookie: sessionCookie } });
  if (receiptRes.status !== 200 || receiptRes.headers.get("content-type") !== "image/jpeg" || !/sandbox/.test(receiptRes.headers.get("content-security-policy") ?? "")) throw new Error("Admin cannot view the receipt safely.");
  const acctAnonReceipt = await fetch(`${baseUrl}${payA.receiptUrl}`);
  if (acctAnonReceipt.status !== 401) throw new Error("Receipt is visible without signing in.");
  const acctAdminReceipt = await fetch(`${baseUrl}${payA.receiptUrl}`, { headers: { cookie: acctB.cookie } });
  if (acctAdminReceipt.status !== 401) throw new Error("A couple can read receipts through the admin route.");

  // Reject needs a reason; then the couple can resubmit.
  await expectStatus(`/api/admin/payments/${payA.id}/reject`, { method: "POST", data: { note: "" } }, 400);
  await expectStatus(`/api/admin/payments/${payA.id}/reject`, { method: "POST", data: { note: "Amount does not match" } }, 200);
  await expectStatus(`/api/admin/payments/${payA.id}/approve`, { method: "POST", data: {} }, 409);
  acctViewA = (await coupleExpect(acctA, "/api/account", {}, 200, "account after reject")).payload.data;
  if (acctViewA.payment.status !== "rejected" || acctViewA.payment.adminNote !== "Amount does not match" || acctViewA.wedding.accessStatus !== "draft") throw new Error("Rejection was not shown to the couple.");
  const reacctSubmitted = await coupleExpect(acctA, "/api/account/payments", { method: "POST", raw: acctReceiptPhoto, type: "image/jpeg" }, 201, "resubmit");
  if (!reacctSubmitted.payload.data.resubmitted) throw new Error("Resubmission was not marked.");
  const submittedEvent = await waitFor(adminLive, "payment.submitted");
  if (submittedEvent.data.couple !== `${signupA.groomName} & ${signupA.brideName}` || submittedEvent.data.template !== "Royal Maroon") throw new Error("The admin's live payment event has the wrong details.");
  await waitFor(coupleLive, "payment.rejected");
  await waitFor(adminLive, "payment.resubmitted");
  if (coupleLive.received.some((item) => item.event.startsWith("payment.submitted")) || adminLive.received.some((item) => item.event === "payment.rejected")) throw new Error("A live event reached the wrong channel.");
  const secondPay = (await expectStatus("/api/admin/payments?status=pending", {}, 200)).data.payments.find((item) => item.couple?.email === signupA.email);

  // Approving twice at the same time approves once.
  const approvalsLive = coupleLive.received.length;
  const acctApprovals = await Promise.all([1, 2].map(() => request(`/api/admin/payments/${secondPay.id}/approve`, { method: "POST", data: { note: "Thanks" } })));
  if (acctApprovals.filter((item) => item.response.status === 200).length !== 1) throw new Error("A payment could be approved twice.");
  acctViewA = (await coupleExpect(acctA, "/api/account", {}, 200, "account after approve")).payload.data;
  if (acctViewA.wedding.accessStatus !== "active" || acctViewA.payment.status !== "approved") throw new Error("Approval did not unlock the wedding.");
  const approvedEvent = await waitFor(coupleLive, "payment.approved");
  if (approvedEvent.data.template !== "Royal Maroon" || coupleLive.received.slice(approvalsLive).filter((item) => item.event === "payment.approved").length !== 1) throw new Error("The couple's approval event was wrong or sent twice.");
  adminLive.socket.close();
  coupleLive.socket.close();
  await waitForPush("/admin-device");
  if (pushed.some((item) => item.path === "/admin-device" && item.headers.authorization === undefined)) throw new Error("Unsigned push.");
  await waitForPush("/couple-device"); // another couple's DELETE did not remove it
  await waitForPush("/gone-device");
  await mongoose.connect(testUri);
  const devices = await mongoose.connection.db.collection("pushsubscriptions").find().toArray();
  await mongoose.disconnect();
  if (devices.some((item) => item.endpoint.endsWith("/gone-device"))) throw new Error("A device the push service reported as gone was kept.");
  if (devices.find((item) => item.endpoint.endsWith("/admin-device"))?.ownerType !== "admin") throw new Error("The admin device was saved with the wrong owner.");
  if ((await fetch(`${baseUrl}/api/wedding/${acctViewA.wedding.slug}`)).status !== 200) throw new Error("An approved site is not public.");
  await coupleExpect(acctA, "/api/account/wedding", { method: "POST", data: { templateId: "classic-gold" } }, 409, "re-pick after approval");

  // Tenant isolation: couple B sees only their own (empty) account and cannot read A's receipt.
  const acctViewB = (await coupleExpect(acctB, "/api/account", {}, 200, "couple B account")).payload.data;
  if (acctViewB.wedding || acctViewB.payment) throw new Error("Couple B can see another couple's wedding or payment.");
  await coupleExpect(acctB, `/api/account/receipts/${randomBytes(16).toString("hex").replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, "$1-$2-$3-$4-$5")}`, {}, 404, "unknown receipt");

  // ---- Couple account dashboard: guests and website editing (Phase B) ----
  const meWedding = (await coupleExpect(acctA, "/api/couple/me/wedding", {}, 200, "couple reads own wedding")).payload.data.wedding;
  if (meWedding.templateId !== "royal-maroon") throw new Error("Couple wedding does not use the purchased template.");
  await coupleExpect({ cookie: "" }, "/api/couple/me", {}, 404, "me without a session");
  await coupleExpect({ cookie: "" }, "/api/couple/me/wedding", {}, 403, "edit without a session");
  const meEdited = { ...meWedding, templateId: "classic-gold", venueName: "Earl's Regency, Kandy", weddingDate: "2027-03-14",
    content: { ...meWedding.content, design: { ...meWedding.content.design, sections: ["hero"], template: "rose", style: { ...meWedding.content.design.style, accentColor: "#123456" } } } };
  const meSaved = (await coupleExpect(acctA, "/api/couple/me/wedding", { method: "PUT", data: meEdited }, 200, "couple saves website")).payload.data.wedding;
  if (meSaved.venueName !== "Earl's Regency, Kandy" || meSaved.templateId !== "royal-maroon") throw new Error("Couple save did not keep the details or let the template change.");
  if (meSaved.content.design.sections.join() !== meWedding.content.design.sections.join() || meSaved.content.design.template !== meWedding.content.design.template) throw new Error("Couple changed the admin's section layout.");
  if (meSaved.content.design.style.accentColor !== "#123456") throw new Error("Couple style change was not meSaved.");
  await coupleExpect(acctA, "/api/couple/me/wedding", { method: "PUT", data: { ...meEdited, groomName: "<script>alert(1)</script>" } }, 400, "markup in couple save");
  // Built-in wedding templates cost LKR 8,000, so a paid site cannot hop to another one for free.
  await coupleExpect(acctA, "/api/couple/me", { method: "PATCH", data: { templateId: "lotus-saffron" } }, 402, "switch to another paid wedding template");
  // Only a price the admin deliberately sets to zero makes a template free.
  await expectStatus("/api/admin/templates/midnight-blue", { method: "PUT", data: { name: "Midnight Blue", description: "", theme: "classic", sections: ["hero"], price: 0 } }, 200);
  await coupleExpect(acctA, "/api/couple/me", { method: "PATCH", data: { templateId: "midnight-blue" } }, 200, "switch to a template the admin made free");
  await coupleExpect(acctA, "/api/couple/me", { method: "PATCH", data: { templateId: "royal-maroon" } }, 200, "switch back to the purchased template");
  await expectStatus("/api/admin/templates/midnight-blue", { method: "PUT", data: { name: "Midnight Blue", description: "", theme: "classic", sections: ["hero"], price: 9000 } }, 200);
  await coupleExpect(acctA, "/api/couple/me", { method: "PATCH", data: { templateId: "midnight-blue" } }, 402, "switch to an unpaid template");

  const mePhoto = await coupleExpect(acctA, "/api/couple/me/images", { method: "POST", raw: acctReceiptPhoto, type: "image/jpeg" }, 201, "couple photo upload");
  if (!/^\/api\/images\/[a-f0-9]{24}$/.test(mePhoto.payload.data.url)) throw new Error("Couple photo upload returned an unexpected URL.");
  await coupleExpect(acctA, "/api/couple/me/images", { method: "POST", raw: Buffer.from("<svg onload=alert(1)>") }, 415, "couple svg upload");
  await coupleExpect(acctA, "/api/couple/me/audio", { method: "POST", raw: Buffer.from("not audio") }, 415, "couple bad audio");

  const meAddedGuest = await coupleExpect(acctA, "/api/couple/me", { method: "POST", data: { guestType: "individual", primaryGuestName: "Sandun", email: "", phone: "+94 71 000 0000" } }, 201, "couple adds a guest");
  const meInviteUrl = new URL(meAddedGuest.payload.data.invitationUrl);
  if (!/^\/invite\/[A-Za-z0-9_-]{43}$/.test(meInviteUrl.pathname)) throw new Error("Guest link has an unexpected form.");
  const meImported = await coupleExpect(acctA, "/api/couple/me/import", { method: "POST", data: { csv: "Name,Type,Phone\nSamantha,individual,+94 77 111 2222\nPerera,family," } }, 201, "couple imports guests");
  if (meImported.payload.data.created.length !== 2) throw new Error(`Couple import added ${meImported.payload.data.created.length} guests instead of 2.`);
  // Import preview: rows are checked and nothing is saved; then only the good rows are added.
  const previewCsv = ["Name,Type,Email", "Kumari,individual,", "Ruwan,couple,", "Samantha,individual,", "Nadun,individual,bad-email"].join("\n");
  const meBefore = (await coupleExpect(acctA, "/api/couple/me", {}, 200, "count before preview")).payload.data.guests.length;
  const mePreview = (await coupleExpect(acctA, "/api/couple/me/import", { method: "POST", data: { csv: previewCsv, mode: "preview" } }, 200, "import preview")).payload.data;
  if (mePreview.ready !== 1 || mePreview.problems !== 2 || mePreview.duplicates !== 1) throw new Error(`Import preview counted wrong: ${JSON.stringify(mePreview)}`);
  if (mePreview.rows.find((row) => row.row === 3)?.status !== "error" || mePreview.rows.find((row) => row.row === 4)?.status !== "duplicate") throw new Error("Import preview rows are wrong.");
  if ((await coupleExpect(acctA, "/api/couple/me", {}, 200, "count after preview")).payload.data.guests.length !== meBefore) throw new Error("A preview saved guests.");
  await coupleExpect(acctA, "/api/couple/me/import", { method: "POST", data: { csv: previewCsv } }, 400, "strict import with bad rows");
  const meValid = (await coupleExpect(acctA, "/api/couple/me/import", { method: "POST", data: { csv: previewCsv, mode: "valid" } }, 201, "import valid rows")).payload.data;
  if (meValid.created.length !== 1 || meValid.created[0].name !== "Kumari" || meValid.leftOut !== 2) throw new Error(`Valid-rows import was wrong: ${JSON.stringify(meValid)}`);

  // A couple switches one guest's link off and on again; another couple cannot.
  const kumari = (await coupleExpect(acctA, "/api/couple/me", {}, 200, "find Kumari")).payload.data.guests.find((guest) => guest.primaryGuestName === "Kumari");
  // (Whether the link itself opens is checked in the browser tests: this suite has used up the per-address invitation read limit.)
  const kumariStatus = async () => (await coupleExpect(acctA, "/api/couple/me", {}, 200, "guest status")).payload.data.guests.find((guest) => guest.id === kumari.id).invitationStatus;
  await coupleExpect(acctB, `/api/couple/me/guests/${kumari.id}/revoke`, { method: "POST" }, 404, "blocked couple revoking another couple's guest");
  await coupleExpect(acctA, `/api/couple/me/guests/${kumari.id}/revoke`, { method: "POST", origin: "https://evil.example" }, 403, "cross-site revoke");
  await coupleExpect(acctA, `/api/couple/me/guests/ffffffffffffffffffffffff/revoke`, { method: "POST" }, 404, "unknown guest");
  await coupleExpect(acctA, `/api/couple/me/guests/${kumari.id}/revoke`, { method: "POST" }, 200, "couple revokes a link");
  if (await kumariStatus() !== "revoked") throw new Error("The link was not switched off.");
  await coupleExpect(acctA, `/api/couple/me/guests/${kumari.id}/reactivate`, { method: "POST" }, 200, "couple switches the link on");
  if (await kumariStatus() !== "active") throw new Error("The link was not switched on again.");

  const meListed = (await coupleExpect(acctA, "/api/couple/me", {}, 200, "couple lists guests")).payload.data;
  if (meListed.guests.length !== 4) throw new Error("Couple guest list has the wrong number of guests.");
  const meExported = await coupleCall(acctA, "/api/couple/me/export");
  if (meExported.status !== 200 || !(await meExported.response.text()).includes("Samantha")) throw new Error("Couple export failed.");
  // Another couple's session sees none of these guests.
  await coupleExpect({ cookie: acctB.cookie }, "/api/couple/me", {}, 404, "blocked couple guest list");

  // ---- Venue from a Google Maps link, suspend / reactivate, sending results (round 3) ----
  const fullLink = "https://www.google.com/maps/place/Earl's+Regency+Hotel/@7.2906,80.6337,17z";
  await coupleExpect({ cookie: "" }, "/api/maps/resolve", { method: "POST", data: { url: fullLink } }, 401, "map link check without signing in");
  await coupleExpect(acctA, "/api/maps/resolve", { method: "POST", data: { url: "https://evil.example/maps" } }, 400, "non-Google link");
  const resolved = (await coupleExpect(acctA, "/api/maps/resolve", { method: "POST", data: { url: fullLink } }, 200, "Google link")).payload.data;
  if (resolved.point?.lat !== 7.2906 || resolved.place !== "Earl's Regency Hotel") throw new Error(`Map link read wrongly: ${JSON.stringify(resolved)}`);
  const current = (await coupleExpect(acctA, "/api/couple/me/wedding", {}, 200, "wedding for map")).payload.data.wedding;
  const withLink = (await coupleExpect(acctA, "/api/couple/me/wedding", { method: "PUT", data: { ...current, googleMapsUrl: fullLink, venueLatitude: null, venueLongitude: null } }, 200, "save with only a link")).payload.data.wedding;
  if (withLink.venueLatitude !== 7.2906 || withLink.venueLongitude !== 80.6337) throw new Error("Saving only a Google Maps link did not set the map pin.");

  // Sending invitations tells the couple how it went (push to their device here).
  const pushesBeforeSend = pushed.filter((item) => item.path === "/couple-device").length;
  const sandun = (await coupleExpect(acctA, "/api/couple/me", {}, 200, "guests for send")).payload.data.guests.find((guest) => guest.phone);
  await coupleExpect(acctA, "/api/couple/me/send", { method: "POST", data: { ids: [sandun.id], channels: ["whatsapp"] } }, 200, "couple sends an invitation");
  for (let i = 0; i < 50 && pushed.filter((item) => item.path === "/couple-device").length === pushesBeforeSend; i += 1) await new Promise((resolve) => setTimeout(resolve, 100));
  if (pushed.filter((item) => item.path === "/couple-device").length === pushesBeforeSend) throw new Error("The couple was not told that sending finished.");

  // The admin suspends a live site: hidden from everyone, the couple cannot manage it, until reactivated.
  const weddingIdA = acctViewA.wedding.id;
  await coupleExpect(acctA, `/api/admin/weddings/${weddingIdA}/status`, { method: "PATCH", data: { status: "suspended" } }, 401, "couple suspending");
  await expectStatus(`/api/admin/weddings/${weddingIdA}/status`, { method: "PATCH", data: { status: "deleted" } }, 400);
  await expectStatus(`/api/admin/weddings/${weddingIdA}/status`, { method: "PATCH", data: { status: "active" } }, 409);
  await expectStatus(`/api/admin/weddings/${weddingIdA}/status`, { method: "PATCH", data: { status: "suspended" } }, 200);
  await expectStatus(`/api/admin/weddings/${weddingIdA}/status`, { method: "PATCH", data: { status: "suspended" } }, 409);
  if ((await fetch(`${baseUrl}/api/wedding/${acctViewA.wedding.slug}`)).status !== 404) throw new Error("A suspended site is still public.");
  await coupleExpect(acctA, "/api/couple/me", {}, 404, "suspended couple guest list");
  await coupleExpect(acctA, "/api/couple/me/wedding", {}, 403, "suspended couple editor");
  if ((await coupleExpect(acctA, "/api/account", {}, 200, "suspended account")).payload.data.wedding.accessStatus !== "suspended") throw new Error("The couple does not see that the site is suspended.");
  const listedSites = (await expectStatus("/api/admin/weddings", {}, 200)).data.weddings;
  if (listedSites.find((item) => item.id === weddingIdA)?.accessStatus !== "suspended") throw new Error("The admin list does not show the suspended site.");
  await expectStatus(`/api/admin/weddings/${weddingIdA}/status`, { method: "PATCH", data: { status: "active" } }, 200);
  if ((await fetch(`${baseUrl}/api/wedding/${acctViewA.wedding.slug}`)).status !== 200) throw new Error("A reactivated site is not public.");
  await coupleExpect(acctA, "/api/couple/me", {}, 200, "reactivated couple guest list");

  // A free template unlocks at once.
  await expectStatus("/api/admin/templates/free-test", { method: "PUT", data: { name: "Free Test", description: "", theme: "rose", sections: ["hero"], price: 0 } }, 200);
  await coupleExpect(acctB, "/api/account/wedding", { method: "POST", data: { templateId: "free-test" } }, 201, "free template");
  if ((await coupleExpect(acctB, "/api/account", {}, 200, "free account")).payload.data.wedding.accessStatus !== "active") throw new Error("A free template did not unlock straight away.");

  // Blocking signs the couple out and stops sign-in.
  const accountList = await expectStatus("/api/admin/couples", {}, 200);
  const listedAcctB = accountList.data.couples.find((item) => item.email === signupB.email);
  await expectStatus(`/api/admin/couples/${listedAcctB.id}`, { method: "PATCH", data: { status: "blocked" } }, 200);
  await coupleExpect(acctB, "/api/account", {}, 401, "blocked couple session");
  await coupleExpect({ cookie: "" }, "/api/couple-auth/login", { method: "POST", data: { email: signupB.email, password: acctPassword } }, 403, "blocked sign-in");
  await coupleExpect({ cookie: "" }, "/api/couple-auth/login", { method: "POST", data: { email: signupA.email, password: "wrong-password-1" } }, 401, "wrong couple password");
  const acctRelogin = { cookie: "" };
  await coupleExpect(acctRelogin, "/api/couple-auth/login", { method: "POST", data: { email: signupA.email, password: acctPassword } }, 200, "couple sign-in");
  await coupleExpect(acctRelogin, "/api/couple-auth/logout", { method: "POST" }, 200, "couple sign-out");
  await coupleExpect(acctRelogin, "/api/account", {}, 401, "after sign-out");

  // ---- Weddings and other events (multi-event phase) ----
  // D5: an old style category is converted before it is saved.
  if (acctPriced.data.template.category !== "wedding" || acctPriced.data.template.styleTag !== "Traditional" || acctPriced.data.template.eventType !== "wedding") throw new Error(`A legacy category was not converted on save: ${JSON.stringify(acctPriced.data.template)}`);
  await mongoose.connect(testUri);
  await mongoose.connection.db.collection("weddingtemplates").insertOne({ _id: "legacy-floral", name: "Legacy Floral", description: "", theme: "rose", sections: ["hero"], category: "Floral", price: 0 });
  await mongoose.disconnect();
  const migrate = (label) => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["--experimental-strip-types", "scripts/migrate-template-categories.mjs"], { env: { ...process.env, MONGODB_URI: testUri }, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (chunk) => { output += chunk; });
    child.stderr.on("data", (chunk) => { output += chunk; });
    child.on("exit", (code) => code === 0 ? resolve(output) : reject(new Error(`${label} failed: ${output}`)));
  });
  const firstMigration = await migrate("first migration");
  if (!/converted: [1-9]/.test(firstMigration)) throw new Error(`The migration converted nothing: ${firstMigration}`);
  const secondMigration = await migrate("second migration");
  if (!/converted: 0\./.test(secondMigration)) throw new Error(`The migration is not idempotent: ${secondMigration}`);
  const adminTemplates = (await expectStatus("/api/admin/templates", {}, 200)).data.templates;
  const legacy = adminTemplates.find((item) => item.id === "legacy-floral");
  if (legacy?.category !== "wedding" || legacy.styleTag !== "Floral") throw new Error("A migrated template lost its style label.");
  if (adminTemplates.find((item) => item.id === "royal-maroon")?.activeSites !== 1) throw new Error("The admin template list does not count active sites.");

  // The public gallery shows categories and the first non-wedding template.
  const galleryTemplates = (await (await fetch(`${baseUrl}/api/templates`)).json()).data.templates;
  const birthdayTemplate = galleryTemplates.find((item) => item.id === "golden-birthday");
  if (birthdayTemplate?.category !== "celebration" || birthdayTemplate.eventType !== "birthday") throw new Error("Golden Birthday is not in the public gallery as a Celebration / Birthday.");

  // Event Organizer sign-up: a name, no groom or bride.
  const organizer = (name) => ({ organizerName: name, email: `${name.toLowerCase().replace(/\W+/g, "-")}-${randomBytes(4).toString("hex")}@example.test`, password: acctPassword, confirmPassword: acctPassword });
  const acctC = { cookie: "" };
  const acctD = { cookie: "" };
  const acctE = { cookie: "" };
  await coupleExpect(nobody, "/api/couple-auth/register", { method: "POST", data: { ...organizer("Nadeesha"), groomName: "Only One" } }, 400, "one wedding name only");
  await coupleExpect(acctC, "/api/couple-auth/register", { method: "POST", data: organizer("Nadeesha") }, 201, "organizer C sign-up");
  await coupleExpect(acctD, "/api/couple-auth/register", { method: "POST", data: organizer("ABC Company") }, 201, "organizer D sign-up");
  await coupleExpect(acctE, "/api/couple-auth/register", { method: "POST", data: organizer("කසුන් පෙරේරා") }, 201, "organizer E sign-up (Sinhala name)");

  // Deleting an account: only its owner, with the password; afterwards it is gone.
  const leaver = { cookie: "" };
  const leaving = organizer("Leaving Soon");
  await coupleExpect(leaver, "/api/couple-auth/register", { method: "POST", data: leaving }, 201, "leaving organizer sign-up");

  // Forgot password: same answer for any email, a code only to a real account, old sessions ended.
  const reset = "/api/couple-auth/reset";
  const newPassword = `${acctPassword}-new`;
  const codes = () => serverOutput.match(/FAKE_ALERT Your code is \d{6}/g) ?? [];
  const sentBefore = codes().length;
  await coupleExpect(nobody, reset, { method: "POST", data: { email: "nobody-here@example.test" } }, 202, "reset for an unknown email");
  await coupleExpect(nobody, reset, { method: "POST", data: { email: leaving.email } }, 202, "reset request");
  await new Promise((resolve) => setTimeout(resolve, 1500));
  assert(codes().length === sentBefore + 1, "A reset code was not sent to exactly the real account.");
  const resetCode = codes().at(-1).slice(-6);
  const change = { email: leaving.email, password: newPassword, confirmPassword: newPassword };
  await coupleExpect(nobody, reset, { method: "POST", data: { ...change, code: resetCode === "000000" ? "111111" : "000000" } }, 400, "wrong reset code");
  const beforeReset = leaver.cookie;
  await coupleExpect({ cookie: "" }, reset, { method: "POST", data: { ...change, code: resetCode } }, 200, "password reset");
  await coupleExpect(nobody, reset, { method: "POST", data: { ...change, code: resetCode } }, 400, "a used reset code");
  await coupleExpect({ cookie: beforeReset }, "/api/account", {}, 401, "a session from before the reset");
  await coupleExpect(nobody, "/api/couple-auth/login", { method: "POST", data: { email: leaving.email, password: acctPassword } }, 401, "the old password");
  await coupleExpect(leaver, "/api/couple-auth/login", { method: "POST", data: { email: leaving.email, password: newPassword } }, 200, "the new password");
  await coupleExpect(nobody, "/api/account/delete", { method: "POST", data: { password: acctPassword } }, 401, "anonymous delete");
  await coupleExpect(leaver, "/api/account/delete", { method: "POST", data: { password: acctPassword }, origin: "https://evil.example" }, 403, "cross-site delete");
  await coupleExpect(leaver, "/api/account/delete", { method: "POST", data: { password: "Not-my-password-1" } }, 403, "delete with a wrong password");
  const oldCookie = leaver.cookie;
  await coupleExpect(leaver, "/api/account/delete", { method: "POST", data: { password: newPassword } }, 200, "delete own account");
  await coupleExpect({ cookie: oldCookie }, "/api/account", {}, 401, "a deleted account's old session");
  await coupleExpect(nobody, "/api/couple-auth/login", { method: "POST", data: { email: leaving.email, password: newPassword } }, 401, "signing in to a deleted account");

  // Birthday journey: select → pay → approve → a Birthday workspace.
  await expectStatus("/api/admin/templates/golden-birthday", { method: "PUT", data: { ...birthdayTemplate, price: 8000 } }, 200);
  await coupleExpect(acctC, "/api/account/wedding", { method: "POST", data: { templateId: "golden-birthday", eventType: "wedding" } }, 400, "client-sent event type on selection");
  await coupleExpect(acctC, "/api/account/wedding", { method: "POST", data: { templateId: "golden-birthday" } }, 201, "organizer selects Golden Birthday");
  let viewC = (await coupleExpect(acctC, "/api/account", {}, 200, "organizer account")).payload.data;
  if (viewC.wedding.eventType !== "birthday" || viewC.template.category !== "celebration" || viewC.template.eventType !== "birthday" || viewC.couple.displayName !== "Nadeesha") throw new Error(`The organizer's draft is not a Birthday: ${JSON.stringify(viewC)}`);
  if (!/^birthday-[a-f0-9]{8}$/.test(viewC.wedding.slug)) throw new Error(`Unexpected event address: ${viewC.wedding.slug}`);
  await coupleExpect(acctC, "/api/account/payments", { method: "POST", raw: acctReceiptPhoto, type: "image/jpeg" }, 201, "organizer receipt");
  const payC = (await expectStatus("/api/admin/payments?status=pending", {}, 200)).data.payments.find((item) => item.couple?.email === viewC.couple.email);
  if (payC?.category !== "celebration" || payC.eventType !== "birthday" || payC.eventTypeName !== "Birthday" || payC.couple.name !== "Nadeesha" || payC.amount !== 8000) throw new Error(`The admin payment row lacks the event details: ${JSON.stringify(payC)}`);
  await expectStatus(`/api/admin/payments/${payC.id}/approve`, { method: "POST", data: {} }, 200);
  viewC = (await coupleExpect(acctC, "/api/account", {}, 200, "organizer after approval")).payload.data;
  if (viewC.wedding.accessStatus !== "active" || viewC.wedding.eventType !== "birthday") throw new Error("Approval did not unlock a Birthday workspace.");

  // The Birthday editor: event fields, no groom/bride; the event type cannot be changed.
  const siteC = (await coupleExpect(acctC, "/api/couple/me/wedding", {}, 200, "organizer reads site")).payload.data.wedding;
  if (siteC.eventType !== "birthday" || siteC.groomName || siteC.brideName) throw new Error("The Birthday site has wedding fields.");
  const birthdayEdit = { ...siteC, eventTitle: "Nadeesha's 30th Birthday", hostName: "Nadeesha", eventDate: "2027-05-01", eventTime: "7:00 PM", contactName: "Nadeesha", contactPhone: "+94 77 555 1234", eventDescription: "Dinner and music." };
  await coupleExpect(acctC, "/api/couple/me/wedding", { method: "PUT", data: { ...birthdayEdit, eventTitle: "" } }, 400, "birthday without a title");
  await coupleExpect(acctC, "/api/couple/me/wedding", { method: "PUT", data: { ...birthdayEdit, eventType: "wedding" } }, 400, "organizer changes the event type");
  for (const field of ["category", "price", "accessStatus", "coupleId"]) {
    await coupleExpect(acctC, "/api/couple/me/wedding", { method: "PUT", data: { ...birthdayEdit, [field]: field === "price" ? 0 : "active" } }, 400, `organizer sends ${field}`);
  }
  const savedC = (await coupleExpect(acctC, "/api/couple/me/wedding", { method: "PUT", data: birthdayEdit }, 200, "organizer saves Birthday details")).payload.data.wedding;
  if (savedC.eventType !== "birthday" || savedC.eventTitle !== "Nadeesha's 30th Birthday" || savedC.contactPhone !== "+94 77 555 1234") throw new Error("Birthday details were not saved.");
  const publicC = await (await fetch(`${baseUrl}/api/wedding/${viewC.wedding.slug}`)).json();
  if (publicC.data?.wedding?.eventTitle !== "Nadeesha's 30th Birthday" || publicC.data.wedding.eventType !== "birthday") throw new Error("The public Birthday site does not show the event.");
  await coupleExpect(acctC, "/api/couple/me", { method: "POST", data: { guestType: "family", primaryGuestName: "Sandun", familyName: "Perera" } }, 201, "organizer adds a guest");
  // Tenant isolation between a wedding couple and an event organizer.
  if ((await coupleExpect(acctC, "/api/couple/me", {}, 200, "organizer guests")).payload.data.guests.some((guest) => guest.primaryGuestName === "Kumari")) throw new Error("The organizer can see the wedding couple's guests.");
  if ((await coupleExpect(acctA, "/api/couple/me", {}, 200, "couple guests")).payload.data.guests.some((guest) => guest.familyName === "Perera" && guest.primaryGuestName === "Sandun")) throw new Error("The wedding couple can see the organizer's guests.");
  await coupleExpect(acctC, `/api/couple/me/guests/${kumari.id}/revoke`, { method: "POST" }, 404, "organizer revokes a couple's guest");
  await coupleExpect(acctC, `/api/account/receipts/${payA.id}`, {}, 404, "organizer reads a couple's receipt");

  // D1: ownership comes from the site's owner, not only the account's pointer; still one site per account.
  await mongoose.connect(testUri);
  await mongoose.connection.db.collection("coupleaccounts").updateOne({ email: viewC.couple.email }, { $unset: { weddingId: "" } });
  await mongoose.disconnect();
  const pointerless = (await coupleExpect(acctC, "/api/account", {}, 200, "account without a site pointer")).payload.data;
  if (pointerless.wedding?.id !== viewC.wedding.id) throw new Error("The owner's site was not found from its owner id.");
  await coupleExpect(acctC, "/api/account/wedding", { method: "POST", data: { templateId: "classic-gold" } }, 409, "a second site for one account");
  if ((await coupleExpect(acctD, "/api/account", {}, 200, "other account")).payload.data.wedding) throw new Error("Another account resolved a site it does not own.");

  // D3: hiding a template stops new sales only.
  await expectStatus("/api/admin/templates/golden-birthday", { method: "PUT", data: { ...birthdayTemplate, price: 8000, isPublic: false } }, 200);
  if ((await (await fetch(`${baseUrl}/api/templates`)).json()).data.templates.some((item) => item.id === "golden-birthday")) throw new Error("A hidden template is in the public list.");
  if ((await fetch(`${baseUrl}/api/templates/golden-birthday`)).status !== 404) throw new Error("A hidden template is previewable by the public.");
  if ((await fetch(`${baseUrl}/api/templates/golden-birthday`, { headers: { cookie: sessionCookie } })).status !== 200) throw new Error("The admin cannot preview a hidden template.");
  await coupleExpect(acctC, "/api/templates/golden-birthday", {}, 200, "owner previews a hidden template");
  await coupleExpect(acctE, "/api/templates/golden-birthday", {}, 404, "another account previews a hidden template");
  await coupleExpect(acctE, "/api/account/wedding", { method: "POST", data: { templateId: "golden-birthday" } }, 404, "buying a hidden template");
  // The preview page itself: a real 404 for unknown and (to the public) hidden templates; admin and owner still see it, never cached.
  const previewPage = async (path, cookie) => { const response = await fetch(`${baseUrl}${path}`, { headers: cookie ? { cookie } : {} }); return { status: response.status, cache: response.headers.get("cache-control") ?? "", html: await response.text() }; };
  if ((await previewPage("/templates/no-such-template")).status !== 404) throw new Error("An unknown template preview is not a 404.");
  const hiddenPublic = await previewPage("/templates/golden-birthday");
  if (hiddenPublic.status !== 404 || /Golden Birthday/.test(hiddenPublic.html)) throw new Error("A hidden template preview is open to the public.");
  if ((await previewPage("/templates/golden-birthday", acctE.cookie)).status !== 404) throw new Error("Another account can open a hidden template preview.");
  const hiddenAdmin = await previewPage("/templates/golden-birthday", sessionCookie);
  if (hiddenAdmin.status !== 200 || !/no-store/.test(hiddenAdmin.cache)) throw new Error(`The admin's hidden preview is missing or cacheable: ${hiddenAdmin.status} ${hiddenAdmin.cache}`);
  const hiddenOwner = await previewPage("/templates/golden-birthday", acctC.cookie);
  if (hiddenOwner.status !== 200 || !/no-store/.test(hiddenOwner.cache)) throw new Error(`The owner's hidden preview is missing or cacheable: ${hiddenOwner.status} ${hiddenOwner.cache}`);
  if ((await previewPage("/templates/candle-wish")).status !== 200) throw new Error("A public template preview is not served.");
  await coupleExpect(acctC, "/api/couple/me/wedding", { method: "PUT", data: { ...birthdayEdit, eventDescription: "Still editable." } }, 200, "owner edits after hiding");
  if ((await fetch(`${baseUrl}/api/wedding/${viewC.wedding.slug}`)).status !== 200) throw new Error("Hiding a template took down a live site.");
  await expectStatus("/api/admin/templates/golden-birthday", { method: "PUT", data: { ...birthdayTemplate, price: 8000 } }, 200);

  // D6: a wedding template needs the couple's names; the organizer completes them first.
  const incomplete = await coupleExpect(acctD, "/api/account/wedding", { method: "POST", data: { templateId: "royal-maroon" } }, 409, "organizer picks a wedding template");
  if (incomplete.payload.code !== "profile_incomplete" || !incomplete.payload.needs?.includes("groomName")) throw new Error("The server did not ask for the couple's names.");
  await coupleExpect(acctD, "/api/account", { method: "PATCH", data: { groomName: "Kasun" } }, 400, "only one name");
  await coupleExpect(acctD, "/api/account", { method: "PATCH", data: { email: "x@example.test" } }, 400, "profile email change");
  await coupleExpect(acctD, "/api/account", { method: "PATCH", data: { groomName: "Ruwan", brideName: "Dilini" }, origin: "https://evil.example" }, 403, "cross-site profile change");
  await coupleExpect(acctD, "/api/account", { method: "PATCH", data: { groomName: "Ruwan", brideName: "Dilini" } }, 200, "complete the names");
  await coupleExpect(acctD, "/api/account/wedding", { method: "POST", data: { templateId: "royal-maroon" } }, 201, "wedding template after completing names");
  const siteD = (await coupleExpect(acctD, "/api/account", {}, 200, "organizer D draft")).payload.data;
  if (siteD.wedding.eventType !== "wedding" || !/^ruwan-dilini-[a-f0-9]{8}$/.test(siteD.wedding.slug)) throw new Error("The wedding draft was not made from the names.");
  // A paid wedding template never unlocks without an approved payment, whatever the client sends.
  if (siteD.wedding.accessStatus !== "draft" || !(siteD.template.price > 0)) throw new Error(`A paid wedding template unlocked without payment: ${JSON.stringify(siteD.wedding)}`);
  await coupleExpect(acctD, "/api/couple/me", {}, 404, "guests before payment");
  await coupleExpect(acctD, "/api/couple/me/wedding", {}, 403, "editor before payment");
  await coupleExpect(acctD, "/api/account/wedding", { method: "POST", data: { templateId: "royal-maroon", accessStatus: "active", price: 0 } }, 400, "forged unlock on selection");
  await coupleExpect(acctD, "/api/account", { method: "PATCH", data: { accessStatus: "active" } }, 400, "forged unlock on profile");
  await coupleExpect(acctD, "/api/account/payments", { method: "POST", raw: acctReceiptPhoto, type: "image/jpeg" }, 201, "wedding receipt");
  if ((await coupleExpect(acctD, "/api/account", {}, 200, "wedding receipt pending")).payload.data.wedding.accessStatus !== "payment_pending") throw new Error("A receipt alone unlocked the wedding site.");
  const payD = (await expectStatus("/api/admin/payments?status=pending", {}, 200)).data.payments.find((item) => item.couple?.email === siteD.couple.email);
  if (payD?.amount !== siteD.template.price || payD.eventType !== "wedding") throw new Error(`The wedding payment request is wrong: ${JSON.stringify(payD)}`);
  // Rejecting keeps it locked (approval unlocking a paid site is covered by the receipt flows above and below).
  await expectStatus(`/api/admin/payments/${payD.id}/reject`, { method: "POST", data: { note: "Amount does not match" } }, 200);
  if ((await coupleExpect(acctD, "/api/account", {}, 200, "wedding rejected")).payload.data.wedding.accessStatus !== "draft") throw new Error("A rejected wedding payment unlocked the site.");
  await coupleExpect(acctD, "/api/couple/me/wedding", {}, 403, "editor after a rejected payment");

  // D2: a new kind of event with no code change: Corporate / Other / "Client Appreciation Dinner".
  await expectStatus("/api/admin/templates/client-dinner", { method: "PUT", data: { name: "Client Night", description: "", theme: "classic", sections: ["hero", "details", "invitation"], category: "corporate", eventType: "other", eventLabel: "Client Appreciation Dinner", price: 0 } }, 200);
  await coupleExpect(acctD, "/api/account/wedding", { method: "POST", data: { templateId: "client-dinner" } }, 200, "switch the draft to the custom event");
  const viewD = (await coupleExpect(acctD, "/api/account", {}, 200, "custom event account")).payload.data;
  if (viewD.wedding.accessStatus !== "active" || viewD.wedding.eventType !== "other" || viewD.template.eventLabel !== "Client Appreciation Dinner" || viewD.template.category !== "corporate") throw new Error(`The custom event did not unlock as Corporate / Other: ${JSON.stringify(viewD)}`);
  const siteDEdit = (await coupleExpect(acctD, "/api/couple/me/wedding", {}, 200, "custom event site")).payload.data.wedding;
  await coupleExpect(acctD, "/api/couple/me/wedding", { method: "PUT", data: { ...siteDEdit, eventTitle: "ABC Client Night 2027", hostName: "ABC Company" } }, 200, "custom event details");

  // Template preview tab titles come from the template on the server, never "A Celebration of Love".
  for (const [id, expected] of [
    ["royal-maroon", "Royal Maroon Wedding Invitation Template"],
    ["golden-birthday", "Golden Birthday Invitation Template"],
    ["executive-annual-dinner", "Executive Annual Dinner Invitation Template"],
    ["lotus-blessings", "Lotus Blessings Invitation Template"],
    ["client-dinner", "Client Night — Client Appreciation Dinner Invitation Template"],
  ]) {
    const html = await (await fetch(`${baseUrl}/templates/${id}`)).text();
    const title = html.match(/<title>([^<]*)<\/title>/)?.[1]?.replace(/&amp;/g, "&").replace(/&#x2014;|&mdash;/g, "—");
    if (title !== expected) throw new Error(`Preview title for ${id} was ${JSON.stringify(title)}, expected ${JSON.stringify(expected)}`);
  }

  // D7 + D10: admin-made sites take the event type from the template; Sinhala titles get a safe address.
  await expectStatus("/api/admin/weddings", { method: "POST", data: { templateId: "golden-birthday", eventTitle: "Party", hostName: "Admin", eventType: "wedding" } }, 400);
  const adminBirthday = (await expectStatus("/api/admin/weddings", { method: "POST", data: { templateId: "golden-birthday", eventTitle: "කසුන්ගේ උපන්දිනය", hostName: "කසුන්" } }, 201)).data.wedding;
  if (adminBirthday.eventType !== "birthday" || !/^event-[a-f0-9]{8}$/.test(adminBirthday.slug)) throw new Error(`Admin-made Birthday is wrong: ${adminBirthday.eventType} ${adminBirthday.slug}`);
  await expectStatus("/api/admin/weddings", { method: "POST", data: { templateId: "golden-birthday", groomName: "A", brideName: "B" } }, 400);
  const adminEdit = await expectStatus(`/api/admin/weddings/${adminBirthday.id}`, { method: "PUT", data: { ...adminBirthday, eventType: "conference" } }, 400);
  void adminEdit;
  const adminSaved = (await expectStatus(`/api/admin/weddings/${adminBirthday.id}`, { method: "PUT", data: { ...adminBirthday, eventDate: "2027-06-01" } }, 200)).data.wedding;
  if (adminSaved.eventType !== "birthday" || adminSaved.eventDate !== "2027-06-01") throw new Error("Admin edit of a Birthday site failed.");
  const sitesList = (await expectStatus("/api/admin/couples", {}, 200)).data.couples.find((item) => item.email === viewC.couple.email);
  if (sitesList?.name !== "Nadeesha" || sitesList.sites?.[0]?.id !== viewC.wedding.id) throw new Error("The admin's account list does not join sites by owner.");

  // ---- Template collection and opening experiences ----
  const catalog = (await (await fetch(`${baseUrl}/api/templates`)).json()).data.templates;
  for (const category of ["celebration", "party", "corporate", "religious", "seasonal", "social"]) {
    if (catalog.filter((item) => item.category === category).length < 6) throw new Error(`The ${category} tab has fewer than six public templates.`);
  }
  const awards = catalog.find((item) => item.id === "red-carpet-awards");
  if (awards?.style?.opening !== "clapperboard-flash" || awards.price !== 12000 || awards.eventType !== "award_ceremony") throw new Error(`Red Carpet Awards is wrong: ${JSON.stringify(awards)}`);
  // Only registered opening ids can be saved, by the admin or by an organizer.
  const { id: _awardsId, ...awardsBody } = awards;
  void _awardsId;
  await expectStatus("/api/admin/templates/red-carpet-awards", { method: "PUT", data: { ...awardsBody, style: { ...awards.style, opening: "custom-script" } } }, 400);
  await expectStatus("/api/admin/templates/red-carpet-awards", { method: "PUT", data: { ...awardsBody, style: { ...awards.style, opening: "<img src=x onerror=alert(1)>" } } }, 400);
  await expectStatus("/api/admin/templates/red-carpet-awards", { method: "PUT", data: { ...awardsBody, style: { ...awards.style, opening: "vault-open" } } }, 200);
  await expectStatus("/api/admin/templates/red-carpet-awards", { method: "PUT", data: awardsBody }, 200);
  await coupleExpect(acctC, "/api/couple/me/wedding", { method: "PUT", data: { ...birthdayEdit, content: { ...siteC.content, design: { ...siteC.content.design, style: { opening: "evil-effect" } } } } }, 400, "organizer saves an unknown opening");
  const organizerOpening = (await coupleExpect(acctC, "/api/couple/me/wedding", { method: "PUT", data: { ...birthdayEdit, content: { ...siteC.content, design: { ...siteC.content.design, style: { ...siteC.content.design.style, opening: "balloon-pop" } } } } }, 200, "organizer picks an opening")).payload.data.wedding;
  if (organizerOpening.content.design.style.opening !== "balloon-pop") throw new Error("The organizer's opening choice was not saved.");
  // Old records with an id that is no longer registered still load, without it.
  await mongoose.connect(testUri);
  await mongoose.connection.db.collection("weddingtemplates").updateOne({ _id: "legacy-floral" }, { $set: { "style.opening": "retired-effect", "style.ornament": "floral" } });
  await mongoose.connection.db.collection("weddings").updateOne({ _id: viewC.wedding.id }, { $set: { "content.design.style.opening": "retired-effect" } });
  await mongoose.disconnect();
  const legacyTemplate = (await expectStatus("/api/admin/templates", {}, 200)).data.templates.find((item) => item.id === "legacy-floral");
  if (!legacyTemplate || "opening" in (legacyTemplate.style ?? {}) || legacyTemplate.style.ornament !== "floral") throw new Error("A stored unknown opening was not dropped from the template.");
  const oldSite = await fetch(`${baseUrl}/api/wedding/${viewC.wedding.slug}`);
  const oldSiteData = await oldSite.json();
  if (oldSite.status !== 200 || "opening" in (oldSiteData.data.wedding.content.design.style ?? {})) throw new Error("A site with an unknown stored opening did not load safely.");
  // A new event type from the collection goes through selection with its own type and category.
  await coupleExpect(acctE, "/api/account/wedding", { method: "POST", data: { templateId: "red-carpet-awards" } }, 201, "organizer selects Red Carpet Awards");
  const viewE = (await coupleExpect(acctE, "/api/account", {}, 200, "awards account")).payload.data;
  if (viewE.wedding.eventType !== "award_ceremony" || viewE.template.category !== "corporate" || viewE.template.price !== 12000 || viewE.wedding.accessStatus !== "draft") throw new Error(`Awards draft is wrong: ${JSON.stringify(viewE)}`);

  const logout = await request("/api/auth/logout", { method: "POST" });
  if (logout.response.status !== 200) throw new Error("Admin logout failed.");
  sessionCookie = "";
  await expectStatus("/api/auth/me", { authenticated: false }, 401);

  const adminPushesBeforeLockout = pushed.filter((item) => item.path === "/admin-device").length;
  // Repeated wrong passwords lock the account for 15 minutes, and a right password no longer works while locked.
  let locked = false;
  for (let attempt = 0; attempt < 80 && !locked; attempt += 1) {
    const result = await request("/api/auth/login", { method: "POST", data: { email, password: "incorrect-password" }, authenticated: false });
    locked = result.response.status === 429;
    if (!locked && result.response.status !== 401) throw new Error(`Unexpected login status ${result.response.status}.`);
  }
  if (!locked) throw new Error("Repeated wrong passwords were never locked out.");
  // Security alerts also reach the admin's devices as a push notification.
  for (let i = 0; i < 50 && pushed.filter((item) => item.path === "/admin-device").length === adminPushesBeforeLockout; i += 1) await new Promise((resolve) => setTimeout(resolve, 100));
  if (pushed.filter((item) => item.path === "/admin-device").length !== adminPushesBeforeLockout + 1) throw new Error("The lock-out alert was not pushed to the admin's device exactly once.");
  if (!serverOutput.split("\n").some((line) => line.startsWith("FAKE_ALERT") && line.includes("Too many failed"))) throw new Error("A lockout sent no alert email.");
  await expectStatus("/api/auth/login", { method: "POST", data: { email, password }, authenticated: false }, 429);

  // Notices by email: the owner hears about their receipt and the decision, the admin about the new receipt.
  for (const phrase of ["We received your receipt", "Your payment has been approved", "selected"]) {
    assert(serverOutput.split("\n").some((line) => line.startsWith("FAKE_ALERT") && line.includes(phrase)), `No notice email was sent containing: ${phrase}`);
  }

  console.log("API integration checks passed (auth, sessions, two-step sign-in, limits, headers, leakage, uploads, tenant isolation, injection and XSS, request size, audit and alerts, CORS and bundle secrets, guest lifecycle and invitation tokens, couple accounts, payments and approval, couple dashboard guests and website editing, live notifications, web push, venue links, suspending sites, sending results, security alert push, weddings and other events: Birthday journey, custom event types, hidden templates, profile completion, server-derived event types, template migration, preview titles).");
} catch (error) {
  if (serverOutput) console.error(serverOutput.slice(-5000));
  throw error;
} finally {
  if (realtimeServer && realtimeServer.exitCode === null) realtimeServer.kill();
  pushService.close();
  rmSync(pushDir, { recursive: true, force: true });
  if (server && server.exitCode === null) {
    server.kill("SIGTERM");
    await new Promise((resolve) => server.once("exit", resolve));
  }
  await mongoose.connect(testUri).catch((error) => {
    console.error("Could not reconnect to the isolated integration-test database for cleanup:", error);
  });
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase().catch((error) => {
      console.error("Could not remove the isolated integration-test database:", error);
    });
    await mongoose.disconnect();
  }
}

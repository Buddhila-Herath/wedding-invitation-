import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import net from "node:net";
import test from "node:test";
import { SignJWT } from "jose";
import { ADMIN_CHANNEL, coupleChannel, isValidChannel, realtimeProvider, signAblyTokenRequest } from "../../lib/realtime/shared.ts";
import { coupleAlert, paymentAlert } from "../../lib/realtime/messages.ts";

test("provider choice falls back to polling for anything unknown", () => {
  assert.equal(realtimeProvider("ws"), "ws");
  assert.equal(realtimeProvider(" ABLY "), "ably");
  assert.equal(realtimeProvider(""), "none");
  assert.equal(realtimeProvider("pusher"), "none");
  assert.equal(realtimeProvider(undefined), "none");
});

test("channels: one admin channel, one per couple, nothing else", () => {
  const id = "78146561-71bd-44fd-a8cc-385f15092734";
  assert.equal(coupleChannel(id), `couple-${id}`);
  assert.ok(isValidChannel(ADMIN_CHANNEL));
  assert.ok(isValidChannel(coupleChannel(id)));
  for (const bad of ["couple-", "couple-*", "admin2", "couple-../admin", "[admin]"]) assert.ok(!isValidChannel(bad), bad);
});

test("Ably token requests are signed as Ably documents and only allow subscribing to one channel", () => {
  const request = signAblyTokenRequest("app.key:s3cret", "admin", "admin:primary", 1700000000000, "abc123");
  const expected = createHmac("sha256", "s3cret").update(["app.key", 3600000, '{"admin":["subscribe"]}', "admin:primary", 1700000000000, "abc123", ""].join("\n")).digest("base64");
  assert.equal(request.mac, expected);
  assert.deepEqual(JSON.parse(request.capability), { admin: ["subscribe"] });
  assert.ok(!JSON.stringify(request).includes("s3cret"), "the key secret is never sent");
  assert.throws(() => signAblyTokenRequest("no-secret", "admin", "x"));
});

test("dashboard alerts read well and ignore unknown events", () => {
  assert.equal(paymentAlert({ event: "payment.submitted", data: { couple: "Kasun & Nadeesha", template: "Royal Maroon" } }), "New Payment Received. Kasun & Nadeesha selected Royal Maroon Template.");
  assert.equal(paymentAlert({ event: "payment.submitted", data: { couple: "Kasun & Nadeesha", template: "Royal Maroon", eventType: "Wedding" } }), "New Payment Received. Kasun & Nadeesha selected Royal Maroon Wedding Template.");
  assert.equal(paymentAlert({ event: "payment.submitted", data: { couple: "Nadeesha", template: "Golden Birthday", eventType: "Birthday" } }), "New Payment Received. Nadeesha selected Golden Birthday Template.");
  assert.match(coupleAlert({ event: "payment.approved", data: { template: "Royal Maroon" } }).text, /approved.*Royal Maroon.*unlocked/);
  assert.equal(coupleAlert({ event: "payment.rejected", data: { note: "Unclear" } }).tone, "error");
  assert.match(coupleAlert({ event: "rsvp.received", data: { guest: "Sandun", attending: true, count: 2 } }).text, /Sandun replied: coming \(2\)/);
  assert.equal(paymentAlert({ event: "rsvp.received", data: {} }), null);
  assert.equal(coupleAlert({ event: "something.else", data: {} }), null);
});

async function freePort() {
  const server = net.createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

test("the WebSocket server: only signed tickets connect, each hears only its own channel, publishing needs the secret", async (t) => {
  const secret = "realtime-test-secret-0123456789-abcdefghij";
  const port = await freePort();
  const server = spawn(process.execPath, ["realtime-server/server.mjs"], { env: { ...process.env, REALTIME_SERVER_SECRET: secret, PORT: String(port) }, stdio: ["ignore", "pipe", "pipe"] });
  t.after(() => server.kill());
  await new Promise((resolve, reject) => {
    server.stdout.on("data", (chunk) => { if (String(chunk).includes("listening")) resolve(); });
    server.on("exit", (code) => reject(new Error(`server exited ${code}`)));
  });
  const base = `http://127.0.0.1:${port}`;
  const key = new TextEncoder().encode(secret);
  const ticket = (ch, signWith = key) => new SignJWT({ ch }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("1h").sign(signWith);
  const coupleA = coupleChannel("11111111-1111-1111-1111-111111111111");

  const listen = (token) => new Promise((resolve, reject) => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/listen?token=${token}`);
    const received = [];
    socket.onmessage = (message) => {
      const parsed = JSON.parse(message.data);
      if (parsed.event === "ready") resolve({ socket, received });
      else received.push(parsed);
    };
    socket.onerror = () => reject(new Error("refused"));
  });
  const publish = (body, auth = secret) => fetch(`${base}/publish`, { method: "POST", headers: { authorization: `Bearer ${auth}`, "content-type": "application/json" }, body: JSON.stringify(body) });

  await assert.rejects(listen("not-a-token"), /refused/);
  await assert.rejects(listen(await ticket(ADMIN_CHANNEL, new TextEncoder().encode("another-secret-another-secret-12345"))), /refused/);
  await assert.rejects(listen(await ticket("couple-*")), /refused/);

  const admin = await listen(await ticket(ADMIN_CHANNEL));
  const couple = await listen(await ticket(coupleA));
  assert.equal((await publish({ channel: ADMIN_CHANNEL, event: "payment.submitted", data: { couple: "A & B" } }, "wrong")).status, 401);
  assert.equal((await publish({ channel: "../admin", event: "x" })).status, 400);
  const sent = await (await publish({ channel: ADMIN_CHANNEL, event: "payment.submitted", data: { couple: "A & B" } })).json();
  assert.equal(sent.delivered, 1);
  await (await publish({ channel: coupleA, event: "payment.approved", data: { template: "Royal Maroon" } })).json();
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.deepEqual(admin.received.map((item) => item.event), ["payment.submitted"]);
  assert.deepEqual(couple.received.map((item) => item.event), ["payment.approved"]);
  admin.socket.close();
  couple.socket.close();
});

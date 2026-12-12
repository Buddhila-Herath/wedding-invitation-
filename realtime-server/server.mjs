// Live notifications for the wedding admin and couple dashboards.
//
// The web app (which may run on Vercel, where sockets cannot stay open) POSTs events to /publish.
// Dashboards connect to /listen with a short-lived token the web app signed for exactly one channel.
//
// Env: REALTIME_SERVER_SECRET (32+ bytes, same as the web app), PORT (default 4100),
//      ALLOWED_ORIGINS (comma-separated web app origins; empty = any, for local use only).
import { createServer } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { WebSocketServer } from "ws";
import { jwtVerify } from "jose";

const secret = process.env.REALTIME_SERVER_SECRET ?? "";
if (Buffer.byteLength(secret) < 32) {
  console.error("REALTIME_SERVER_SECRET must contain at least 32 bytes.");
  process.exit(1);
}
const key = new TextEncoder().encode(secret);
const port = Number(process.env.PORT) || 4100;
const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? "").split(",").map((item) => item.trim()).filter(Boolean);
const MAX_BODY = 16 * 1024;
const CHANNEL = /^(admin|couple-[0-9a-f-]{36})$/;

/** channel name → open sockets listening on it */
const channels = new Map();

function sameSecret(header) {
  const presented = Buffer.from(String(header ?? "").replace(/^Bearer /, ""));
  const expected = Buffer.from(secret);
  return presented.length === expected.length && timingSafeEqual(presented, expected);
}

function send(response, status, body) {
  response.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  response.end(JSON.stringify(body));
}

const server = createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  if (request.method === "GET" && url.pathname === "/health") {
    return send(response, 200, { ok: true, listeners: [...channels.values()].reduce((sum, set) => sum + set.size, 0) });
  }
  if (request.method !== "POST" || url.pathname !== "/publish") return send(response, 404, { ok: false });
  if (!sameSecret(request.headers.authorization)) return send(response, 401, { ok: false });

  let size = 0;
  const chunks = [];
  request.on("data", (chunk) => {
    size += chunk.length;
    if (size > MAX_BODY) {
      send(response, 413, { ok: false });
      request.destroy();
      return;
    }
    chunks.push(chunk);
  });
  request.on("end", () => {
    if (response.writableEnded) return;
    let message;
    try {
      message = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return send(response, 400, { ok: false });
    }
    if (typeof message?.channel !== "string" || !CHANNEL.test(message.channel) || typeof message.event !== "string") return send(response, 400, { ok: false });
    const text = JSON.stringify({ event: message.event, data: message.data ?? {}, at: new Date().toISOString() });
    let delivered = 0;
    for (const socket of channels.get(message.channel) ?? []) {
      if (socket.readyState === socket.OPEN) {
        socket.send(text);
        delivered += 1;
      }
    }
    send(response, 200, { ok: true, delivered });
  });
});

const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024 });

server.on("upgrade", async (request, socket, head) => {
  const refuse = (code) => {
    socket.write(`HTTP/1.1 ${code} Refused\r\nConnection: close\r\n\r\n`);
    socket.destroy();
  };
  try {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (url.pathname !== "/listen") return refuse(404);
    if (allowedOrigins.length && !allowedOrigins.includes(request.headers.origin ?? "")) return refuse(403);
    const { payload } = await jwtVerify(url.searchParams.get("token") ?? "", key, { algorithms: ["HS256"] });
    const channel = payload.ch;
    if (typeof channel !== "string" || !CHANNEL.test(channel)) return refuse(401);
    sockets.handleUpgrade(request, socket, head, (client) => {
      client.channel = channel;
      client.alive = true;
      if (!channels.has(channel)) channels.set(channel, new Set());
      channels.get(channel).add(client);
      client.on("pong", () => { client.alive = true; });
      // Listeners never send anything that matters; ignore it.
      client.on("message", () => undefined);
      client.on("close", () => {
        channels.get(channel)?.delete(client);
        if (channels.get(channel)?.size === 0) channels.delete(channel);
      });
      client.send(JSON.stringify({ event: "ready", data: { channel } }));
    });
  } catch {
    refuse(401);
  }
});

// Drop connections that stopped answering (phone went to sleep, network changed).
const heartbeat = setInterval(() => {
  for (const client of sockets.clients) {
    if (!client.alive) {
      client.terminate();
      continue;
    }
    client.alive = false;
    client.ping();
  }
}, 30_000);

server.listen(port, () => console.log(`Realtime server listening on :${port}`));

const stop = () => {
  clearInterval(heartbeat);
  for (const client of sockets.clients) client.close(1001, "server stopping");
  server.close(() => process.exit(0));
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

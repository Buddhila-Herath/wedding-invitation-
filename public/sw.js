/* Service worker: offline page, cached public pages, and push notifications.
 * Privacy: dashboards, guest invitations, sign-in pages and every /api call are never cached;
 * they hold personal data and private links. Offline, they show the offline page instead. */
const VERSION = "v1";
const STATIC = `static-${VERSION}`;
const PAGES = `pages-${VERSION}`;
const PRECACHE = ["/offline", "/icons/icon-192.png", "/icons/badge-72.png"];
const PRIVATE = /^\/(api|admin|couple|invite)(\/|$)/;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(STATIC).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (![STATIC, PAGES].includes(key)) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Build files never change once published: serve from cache, fill it on first use.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(caches.open(STATIC).then(async (cache) => {
      const hit = await cache.match(request);
      if (hit) return hit;
      const response = await fetch(request);
      if (response.ok) cache.put(request, response.clone());
      return response;
    }));
    return;
  }

  if (request.mode !== "navigate") return;

  if (PRIVATE.test(url.pathname)) {
    // Never stored; offline they get the offline page.
    event.respondWith(fetch(request).catch(async () => (await caches.match("/offline")) ?? Response.error()));
    return;
  }

  // Public pages (home, templates, wedding sites): fresh when online, last copy when offline.
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      // A page the server marks private (for example a hidden template seen while signed in) is never kept offline.
      if (response.ok && response.headers.get("X-Offline-Cache") !== "no") (await caches.open(PAGES)).put(request, response.clone());
      return response;
    } catch {
      return (await caches.match(request)) ?? (await caches.match("/offline")) ?? Response.error();
    }
  })());
});

self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    message = { title: "Invitation Sites", body: event.data ? event.data.text() : "" };
  }
  const url = typeof message.url === "string" && message.url.startsWith("/") ? message.url : "/";
  event.waitUntil(self.registration.showNotification(message.title || "Invitation Sites", {
    body: message.body || "",
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-72.png",
    tag: message.tag || undefined,
    data: { url },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).toString();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (client.url === url && "focus" in client) return client.focus();
    }
    return self.clients.openWindow(url);
  })());
});

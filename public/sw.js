// Phase 1 service worker: caches the app shell assets and an offline page.
// It deliberately does NOT cache authenticated pages or API data; offline data sync arrives in Phase 3.
const VERSION = "ms-v1";
self.addEventListener("install", (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(["/offline.html", "/icon.svg"]))); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("message", (e) => { if (e.data === "SKIP_WAITING") self.skipWaiting(); });
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.mode === "navigate") e.respondWith(fetch(r).catch(() => caches.match("/offline.html")));
  else if (r.method === "GET" && new URL(r.url).pathname.startsWith("/_next/static/")) {
    e.respondWith(caches.open(VERSION).then(async (c) => (await c.match(r)) || fetch(r).then((res) => { c.put(r, res.clone()); return res; })));
  }
});

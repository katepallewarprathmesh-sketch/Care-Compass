/* CareCompass service worker — offline emergency card + app shell (F-10).
   Strategy:
   - Precache: /, /card, manifest, icons.
   - Navigations: network-first ONLY for public pages (/ and /card and /results),
     with cache fallback so the emergency card renders offline. Private routes
     (/ops*, /case/*, /pack/*, /connect, /partners/*, /provider/*/report) are
     NEVER cached — they carry personal or staff-only data.
   - Same-origin GET static assets: stale-while-revalidate.
   Never caches POSTs or cross-origin API responses (health-adjacent data must not persist). */
const VERSION = "cc-v3";
const PRECACHE = ["/", "/card", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];

function isCacheablePath(pathname) {
  // Only the public shell + emergency card. /results is excluded because its URL
  // can carry the traveler's coordinates in the query string.
  return pathname === "/" || pathname === "/card";
}

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // never cache supabase/google

  if (req.mode === "navigate") {
    if (!isCacheablePath(url.pathname)) return; // private pages: plain network, never persisted
    event.respondWith(
      fetch(req)
        .then((res) => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); } return res; })
        .catch(async () => (await caches.match(req)) || (await caches.match("/card")) || Response.error()),
    );
    return;
  }

  // Static assets only (scripts, styles, images, manifest). No JSON/API responses.
  const dest = req.destination;
  if (!["script", "style", "image", "font", "manifest"].includes(dest)) return;

  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => cached);
      return cached || network;
    }),
  );
});

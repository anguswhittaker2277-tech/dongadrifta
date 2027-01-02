// Offline support. Everything is "network first": with signal you always get
// the latest; with no signal you get the last copy this phone saw.
const CACHE = "farm-v1";
const SHELL = ["/", "/index.html", "/app.js", "/styles.css", "/manifest.webmanifest", "/icon.svg", "/icon-180.png",
  "/vendor/leaflet/leaflet.js", "/vendor/leaflet/leaflet.css"];
// read-only data worth keeping for offline viewing
const API_OK = /^\/api\/(status|fields|seasons|records)(\?|$)/;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // map tiles etc. go straight to the network
  const isApi = url.pathname.startsWith("/api/");
  if (isApi && !API_OK.test(url.pathname + url.search)) return; // files, chat: never cached

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: !isApi }) || (req.mode === "navigate" && await cache.match("/index.html"));
      if (!hit) throw err;
      if (!isApi) return hit;
      // tell the page this is a saved copy
      const headers = new Headers(hit.headers);
      headers.set("x-offline-copy", "1");
      return new Response(await hit.blob(), { status: hit.status, headers });
    }
  })());
});

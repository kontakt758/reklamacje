/* Service worker: zapisuje w pamięci podręcznej WYŁĄCZNIE publiczne pliki aplikacji z tej samej domeny
   (kod, ikony, fonty, biblioteki). Odpowiedzi API, zdjęcia, dane i skrypt logowania Google nigdy
   nie trafiają do cache. Przy każdej zmianie plików aplikacji podnieś VERSION. */
const VERSION = "rk-2026-12-05-bezp-2";
const SHELL = [
  "./", "./index.html", "./app.js", "./config.js", "./manifest.webmanifest",
  "./lib/papaparse.min.js", "./lib/jszip.min.js", "./fonts/fonts.css",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png"
];
const PUBLIC_RE = /\.(js|css|woff2|png|webmanifest|html)$|\/$/;
const NAV_TIMEOUT = 4000;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;                    // API (POST) – zawsze sieć, bez cache
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;     // inne domeny (Google, API) – bez cache
  if (url.search) return;                              // żadnych zapytań z parametrami
  if (req.mode === "navigate") {
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const net = fetch(req, { cache: "no-store" }).then(r => { if (r.ok && r.type === "basic") cache.put("./index.html", r.clone()); return r; });
      const timer = new Promise(res => setTimeout(res, NAV_TIMEOUT));
      try {
        const r = await Promise.race([net, timer.then(() => null)]);
        if (r) return r;
        const cached = await cache.match("./index.html");
        if (cached) { net.catch(() => {}); return cached; }
        return await net;
      } catch (err) { return (await cache.match("./index.html")) || Response.error(); }
    })());
    return;
  }
  if (!PUBLIC_RE.test(url.pathname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const cached = await cache.match(req);
    const net = fetch(req).then(r => { if (r.ok && r.type === "basic") cache.put(req, r.clone()); return r; }).catch(() => null);
    if (cached) { e.waitUntil(net); return cached; }
    return (await net) || Response.error();
  })());
});

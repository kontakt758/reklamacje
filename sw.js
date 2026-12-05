/* Service worker: aplikacja działa offline i otwiera się szybko nawet przy słabym Wi-Fi.
   Przy każdej zmianie plików aplikacji podnieś VERSION. */
const VERSION = "rk-2026-12-05-1";
const SHELL = [
  "./", "./index.html", "./manifest.webmanifest",
  "./lib/papaparse.min.js", "./lib/jszip.min.js", "./lib/qrcode.js",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png"
];
const NAV_TIMEOUT = 4000;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function fromCache(req) { return caches.match(req, { ignoreSearch: true }); }

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;                       // synchronizacja z Google (POST) idzie zawsze do sieci
  const url = new URL(req.url);
  if (/(^|\.)google(usercontent)?\.com$/.test(url.hostname) && !/fonts\./.test(url.hostname)) return;

  // Strona aplikacji: najpierw sieć (żeby szybko łapać aktualizacje), po 4 s albo bez sieci – wersja z pamięci.
  if (req.mode === "navigate") {
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const net = fetch(req).then(r => { if (r.ok) cache.put("./index.html", r.clone()); return r; });
      const timer = new Promise(res => setTimeout(res, NAV_TIMEOUT));
      try {
        const r = await Promise.race([net, timer.then(() => null)]);
        if (r) return r;
        const cached = await cache.match("./index.html");
        if (cached) { net.catch(() => {}); return cached; }
        return await net;
      } catch (err) {
        return (await cache.match("./index.html")) || Response.error();
      }
    })());
    return;
  }

  // Pozostałe pliki (biblioteki, ikony, czcionki): z pamięci, w tle odświeżane.
  const sameOrigin = url.origin === self.location.origin;
  const fonts = /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!sameOrigin && !fonts) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const cached = await fromCache(req);
    const net = fetch(req).then(r => { if (r.ok || r.type === "opaque") cache.put(req, r.clone()); return r; }).catch(() => null);
    if (cached) { e.waitUntil(net); return cached; }
    return (await net) || Response.error();
  })());
});

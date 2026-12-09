const CACHE_NAME = "eslc-pwa-v1-2-4";
const CORE_ASSETS = ["/offline.html", "/eslc-logo.webp", "/icons/eslc-192.png", "/icons/eslc-512.png", "/icons/eslc-maskable-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => {
      const cached = await caches.match("/offline.html");
      return cached || Response.error();
    }));
    return;
  }

  if (["/eslc-logo.webp", "/icons/eslc-192.png", "/icons/eslc-512.png", "/icons/eslc-maskable-512.png"].includes(url.pathname)) {
    event.respondWith(caches.match(request).then((cached) => cached || fetch(request)));
  }
});

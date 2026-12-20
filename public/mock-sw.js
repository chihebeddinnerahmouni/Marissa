// Mock mode only: serves images the user uploads (kept in Cache Storage by src/mock/adapter.ts)
// from the same /m/... URLs the app builds for real backend images.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (!new URL(e.request.url).pathname.includes("/uploads/")) return;
  e.respondWith(caches.open("mock-uploads").then((c) => c.match(e.request.url)).then((r) => r || fetch(e.request)));
});

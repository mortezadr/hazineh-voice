// هزینه‌یار (نسخه GitHub Pages) service worker.
// App shell: network-first (updates appear on next online open), cache fallback offline.
// Model + wasm files are cross-origin (GitHub) and cached explicitly by app.js in
// "hazineh-models-v1"; keep that cache across shell updates.
const CACHE = "hazineh-v46-pages";
const KEEP = [CACHE, "hazineh-models-v1"];
const SHELL = ["./", "index.html", "style.css", "app.js", "parser.js", "script-code.js",
  "manifest.webmanifest", "icon.svg", "apple-touch-icon.png",
  "icon-192.png", "icon-512.png", "icon-maskable-512.png", "favicon-32.png"];
self.addEventListener("install", ev => {
  // Per-file add: a missing icon must not block the whole shell install.
  ev.waitUntil(caches.open(CACHE)
    .then(c => Promise.allSettled(SHELL.map(u => c.add(u))))
    .then(() => self.skipWaiting()));
});
self.addEventListener("activate", ev => {
  ev.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => !KEEP.includes(k)).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()));
});
self.addEventListener("fetch", ev => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== "GET" || url.origin !== self.location.origin) return;
  ev.respondWith(
    fetch(ev.request).then(res => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(ev.request, copy));
      }
      return res;
    }).catch(() => caches.match(ev.request, { ignoreSearch: true }))
  );
});

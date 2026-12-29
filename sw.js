// هزینه‌یار صوتی (نسخه GitHub Pages) service worker: app shell precache + runtime cache.
// Model + wasm files are cross-origin (GitHub) and cached explicitly by app.js in
// "hazineh-models-v1"; keep that cache across shell updates.
const CACHE = "hazineh-v5-pages";
const KEEP = [CACHE, "hazineh-models-v1"];
const SHELL = ["./", "index.html", "style.css", "app.js", "parser.js",
  "manifest.webmanifest", "icon.svg"];
self.addEventListener("install", ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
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
    caches.match(ev.request, { ignoreSearch: true }).then(hit => {
      if (hit) return hit;
      return fetch(ev.request).then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(ev.request, copy));
        }
        return res;
      });
    })
  );
});

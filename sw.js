// Offline support. All files of a version are saved together and served from that copy, so versions never mix.
// VERSION is a fingerprint of the files below: run `npm run stamp` after every change (npm test checks it).
const VERSION = "34cc07ee3e";
const FILES = [
  "index.html", "style.css", "app.js", "engine.js", "levels.js", "scene.js", "sound.js", "manifest.webmanifest",
  "fonts/rokkitt-latin-wght-normal.woff2", "fonts/rokkitt-latin-ext-wght-normal.woff2", "icons/icon-192.png",
];
const CACHE = `three-peaks-${VERSION}`;
// Browsers reject redirected responses for page loads, and hosts may redirect index.html to the folder.
const clean = async (r) => (r.redirected ? new Response(await r.blob(), { headers: r.headers }) : r);

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(FILES.map(async (f) => {
      const r = await fetch(f, { cache: "reload" });
      if (!r.ok) throw new Error(`${f}: ${r.status}`);
      await cache.put(f, await clean(r));
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("three-peaks-") && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || !url.href.startsWith(self.registration.scope)) return;
  const key = e.request.mode === "navigate" ? "index.html" : url.origin + url.pathname;
  e.respondWith((async () => (await (await caches.open(CACHE)).match(key)) || fetch(e.request))());
});

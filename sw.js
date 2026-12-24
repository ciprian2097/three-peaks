// Offline support for the game only (scope: this folder). Serves the saved copy, refreshes it in the background.
const CACHE = "three-peaks-1";
const FILES = [
  "./index.html", "./style.css", "./app.js", "./engine.js", "./levels.js", "./manifest.webmanifest",
  "./fonts/rokkitt-latin-wght-normal.woff2", "./fonts/rokkitt-latin-ext-wght-normal.woff2", "./icons/icon-192.png",
];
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
  const key = e.request.mode === "navigate" ? "./index.html" : url.origin + url.pathname;
  const fresh = (async () => {
    const r = await fetch(e.request.mode === "navigate" ? key : e.request);
    if (!r.ok) return r;
    const c = await clean(r);
    await (await caches.open(CACHE)).put(key, c.clone());
    return c;
  })();
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith((async () => (await (await caches.open(CACHE)).match(key)) || fresh)());
});

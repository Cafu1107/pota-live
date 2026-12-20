/* Pota Live service worker. The build fills in BUILD and PRECACHE
   (scripts/service-worker.mjs); this file is the template.

   The first launch caches the app's own files; later launches read them off
   disk, so only the scores cross the glasses' slow link. Scores, crests and
   photos from other hosts never pass through here. */

const BUILD = '__BUILD__';
/** @type {{ url: string, rev: string, shell?: boolean }[]} */
const PRECACHE = __PRECACHE__;

const PREFIX = 'pota-live-';
const CACHE = PREFIX + BUILD;
const BASE = new URL('./', self.location.href).href;

const absolute = (url) => new URL(url, BASE).href;
/** Cached under url + its content hash, so an unchanged file carries over between builds. */
const keyOf = (entry) => `${absolute(entry.url)}${entry.url.includes('?') ? '&' : '?'}__rev=${entry.rev}`;
const INDEX = new Map(PRECACHE.map((e) => [absolute(e.url), keyOf(e)]));
const SHELL = INDEX.get(absolute('index.html'));

async function pool(items, size, work) {
  const queue = [...items];
  const runners = Array.from({ length: Math.min(size, queue.length) }, async () => {
    while (queue.length) await work(queue.shift());
  });
  await Promise.all(runners);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await pool(PRECACHE, 4, async (entry) => {
        const key = keyOf(entry);
        const carried = await caches.match(key);
        if (carried) return cache.put(key, carried);
        try {
          const res = await fetch(absolute(entry.url), { cache: 'no-cache' });
          if (!res.ok) throw new Error(`${res.status} ${entry.url}`);
          await cache.put(key, res);
        } catch (err) {
          // Without the shell an offline launch would be a black screen: keep the old worker.
          if (entry.shell) throw err;
          console.warn('[sw] not cached:', entry.url, err);
        }
      });
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== CACHE).map((n) => caches.delete(n)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(BASE)) return;

  if (req.mode === 'navigate') {
    // Network first: the page is about a kilobyte, so a new build shows up on the
    // launch it ships. Offline, or on a deep link the host answers with 404, the
    // cached app opens instead.
    event.respondWith(
      (async () => {
        let res;
        try {
          res = await fetch(req);
          if (res.ok) return res;
        } catch {
          /* offline */
        }
        const cached = SHELL && (await caches.match(SHELL));
        return cached || res || Response.error();
      })(),
    );
    return;
  }

  const key = INDEX.get(url.origin + url.pathname);
  if (key) event.respondWith(caches.match(key).then((hit) => hit || fetch(req)));
});

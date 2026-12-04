/* PageGo service worker — app shell cache (network-first, works on any host) */
const CACHE = 'pagego-v4.4.0';
const SHELL = ['./', './app.js', './admin.js', './hub.js', './admin.css', './hub.css'];

self.addEventListener('install', e => { self.skipWaiting(); });

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  /* cross-origin (Dev.to / HN APIs, cover images): let the browser handle it */
  try { if (new URL(req.url).origin !== location.origin) return; } catch (_) { return; }

  const isNav = req.mode === 'navigate';
  const dest = req.destination;
  const isCode = dest === 'script' || dest === 'style' || dest === 'manifest';

  if (isNav || isCode) {
    /* network-first: always the latest shell, cache as offline fallback */
    e.respondWith(
      fetch(req).then(res => {
        const cp = res.clone();
        caches.open(CACHE).then(c => c.put(req, cp)).catch(() => {});
        return res;
      }).catch(() =>
        caches.match(req, { ignoreSearch: true }).then(h => h || caches.match('./'))
      )
    );
    return;
  }
  if (dest === 'image') {
    /* cache-first for images/icons */
    e.respondWith(
      caches.match(req, { ignoreSearch: true }).then(hit => hit ||
        fetch(req).then(res => {
          const cp = res.clone();
          caches.open(CACHE).then(c => c.put(req, cp)).catch(() => {});
          return res;
        })
      )
    );
  }
});

/* page asks to re-download the shell into the cache, then reloads */
self.addEventListener('message', e => {
  if (e.data !== 'pg-refresh') return;
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(SHELL.map(async u => {
      try { const r = await fetch(u, { cache: 'no-store' }); if (r.ok) await c.put(u, r); } catch (_) {}
    }));
    const cs = await self.clients.matchAll();
    cs.forEach(x => x.postMessage('pg-refreshed'));
  })());
});

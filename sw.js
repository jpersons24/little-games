/* Service worker: makes the app work offline.
   Bump CACHE_VERSION whenever you change or add files. */
const CACHE_VERSION = 'little-games-v4';

importScripts('games.js');

const CORE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'games.js',
  'shared/app.css',
  'shared/app.js',
  'shared/fx.js',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];
const GAME_FILES = (self.GAMES || []).flatMap(g => g.files.map(f => g.dir + f));

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_VERSION).then(c => c.addAll([...CORE, ...GAME_FILES])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Serve from cache right away; refresh the cache in the background when online.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE_VERSION).then(async cache => {
      const hit = await cache.match(req, { ignoreSearch: true });
      const net = fetch(req).then(res => {
        if (res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});

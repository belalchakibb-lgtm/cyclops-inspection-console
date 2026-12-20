/* CYCLOPS service worker: keeps the app usable offline on site.
   Nothing to edit here when a file changes or a module is added: the server fills in the two lines below each time
   it sends this file. VERSION becomes a fingerprint of every cached file (so devices update by themselves) and
   FILES becomes every script listed in index.html plus the icons, styles and 3D library. */
const VERSION = 'cyclops-dev';
const FILES = [];
const SHELL = ['/', ...FILES];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname === '/login' || url.pathname === '/login.html') return; // always live

  // Pages: network first (so sign-in redirects still work), cached copy when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then((response) => {
        if (response.ok && !response.redirected) caches.open(VERSION).then((cache) => cache.put('/', response.clone()));
        return response;
      }).catch(() => caches.match('/'))
    );
    return;
  }

  // Static files: cached copy first, refreshed in the background.
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request).then((response) => {
        if (response.ok && !response.redirected) caches.open(VERSION).then((cache) => cache.put(request, response.clone()));
        return response;
      }).catch(() => cached);
      return cached || network;
    })
  );
});

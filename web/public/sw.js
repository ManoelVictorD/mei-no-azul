// Service worker versionado (ESP-07): cache-first so do proprio
// dominio, nunca API/nao-GET/cross-origin. Atualizacao: bump da versao.
const CACHE = 'mei-no-azul-v2';
const PRECACHE = ['./', './index.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(
    ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (/\/(v1|api|health)(\/|$)/.test(url.pathname)) return;
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok) { const copia = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copia)); }
    return res;
  })));
});

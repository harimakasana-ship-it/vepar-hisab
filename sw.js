// વેપાર હિસાબ service worker – caches the app shell only. Data always comes from the server.
const CACHE = 'vepar-hisab-v1';
const SHELL = ['./', 'index.html', 'app.js', 'config.js', 'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png', 'https://cdn.jsdelivr.net/npm/lucide@0.460.0/dist/umd/lucide.min.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.hostname.endsWith('script.google.com') || u.hostname.endsWith('googleusercontent.com')) return;
  // network first for app files (so updates arrive), cache fallback when offline
  e.respondWith(fetch(e.request).then(r => { if (r && (r.ok || r.type === 'opaque')) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});

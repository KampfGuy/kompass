/* Kompass Web service worker: cache the app shell so Kompass starts offline; network first for everything else. */
const CACHE = 'kompass-web-v1';
self.addEventListener('install', (e) => {
  e.waitUntil(fetch('ks/manifest.json').then(r => r.json()).then(m => caches.open(CACHE).then(c => c.addAll(['./', 'index.html', 'style.css', 'mobile.css', 'mobile.js', 'pwa.js', 'native-shim.js', 'ks-store.js', 'lang.js', 'devtools.js', 'render.js', 'vendor/three.min.js', 'vendor/three-addons.min.js', 'kompass3d-model.js', 'kompass3d.js', 'host-apps.js', 'host.js', 'editor.js', 'compass.svg', 'ks/manifest.json']
    .concat((m.files || []).filter(f => !/\.(mp4|webm)$/.test(f)).map(f => 'ks/' + f))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});

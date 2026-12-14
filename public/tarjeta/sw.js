// Service worker de las tarjetas: guarda lo necesario para que la tarjeta se abra sin conexión.
const CACHE = 'mys-tarjeta-v2';
const BASE = ['/tarjeta/tarjeta.css', '/tarjeta/tarjeta.js', '/web/vendor/three.min.js', '/web/vendor/GLTFLoader.js', '/web/monograma.glb',
  '/web/nogal.jpg', '/web/roble.jpg', '/monograma-limpio.png', '/tarjeta/icono-192.png', '/tarjeta/icono-180.png',
  '/tarjeta/enrique', '/tarjeta/manuel', '/tarjeta/qr-enrique.png', '/tarjeta/qr-manuel.png', '/tarjeta/enrique.vcf', '/tarjeta/manuel.vcf'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Páginas: primero la red (para tener siempre la última versión); si no hay conexión, la copia guardada.
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); return r; })
      .catch(() => caches.match(e.request).then((r) => r || caches.match(url.pathname))));
    return;
  }
  // Estilos y código de la tarjeta: red primero, para que los arreglos lleguen enseguida a los móviles con la app instalada.
  if (/^\/tarjeta\/.*\.(css|js)$/.test(url.pathname)) {
    e.respondWith(fetch(e.request).then((r) => { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); return r; })
      .catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});

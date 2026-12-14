/* Chandal: funciona sin conexión. Red primero para la página, caché primero para recursos con hash. */
const V = 'chandal-v1';
// Al instalar: guarda la página y TODOS los recursos que referencia (el JS lleva hash, así que se lee del HTML).
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const c = await caches.open(V);
    const html = await (await fetch('/', { cache: 'reload' })).text();
    const urls = new Set(['/', '/sql-wasm-browser.wasm', '/manifest.webmanifest', '/favicon.ico', '/icons/icon-192.png']);
    for (const m of html.matchAll(/(?:src|href)="(\/[^"]+)"/g)) urls.add(m[1]);
    await Promise.all([...urls].map((u) => c.add(u).catch(() => {})));
  })());
});
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then((x) => { const c = x.clone(); caches.open(V).then((k) => k.put('/', c)); return x; }).catch(() => caches.match('/')));
    return;
  }
  e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((x) => { const c = x.clone(); caches.open(V).then((k) => k.put(r, c)); return x; })));
});

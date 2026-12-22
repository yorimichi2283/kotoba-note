/* ことばノート Service Worker */
const CACHE = 'kotoba-note-v38';
const INDEX_URL = new URL('./index.html', self.location.href).href;
const ROOT_URL = new URL('./', self.location.href).href;
const CORE_PATHS = [
  './index.html',
  './',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './favicon-32.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(CORE_PATHS.map(function (p) {
        const url = new URL(p, self.location.href).href;
        return fetch(url, { cache: 'no-store' }).then(function (res) {
          if (res && res.ok) return cache.put(url, res);
        }).catch(function () { /* 取れないものは無視 */ });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return; /* 翻訳API等は直接通信 */
  const isNavigate = e.request.mode === 'navigate';
  const isIndex = isNavigate || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/');
  if (isIndex) {
    /* ページ本体はネットワーク優先：更新がすぐ届く。オフライン時のみキャッシュ */
    e.respondWith(
      fetch(e.request, { cache: 'no-store' }).then(function (res) {
        const copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(INDEX_URL, copy); }).catch(function () {});
        return res;
      }).catch(function (err) {
        return caches.match(INDEX_URL, { ignoreSearch: true }).then(function (idx) {
          if (idx) return idx;
          return caches.match(ROOT_URL, { ignoreSearch: true }).then(function (root) {
            if (root) return root;
            throw err;
          });
        });
      })
    );
    return;
  }
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(e.request).then(function (res) {
        const copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(e.request, copy); }).catch(function () {});
        return res;
      });
    })
  );
});

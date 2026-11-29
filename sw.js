// 앱 화면 파일을 저장해 두었다가 인터넷이 약할 때도 열리게 해요.
const CACHE = 'mj-cal-v1';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/seed.js', 'js/firebase-config.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  ...Array.from({length: 11}, (_, i) => `img/p${String(i + 1).padStart(2, '0')}.jpg`),
  'posters/mb1.jpg', 'posters/mb2.jpg', 'posters/at1.jpg', 'posters/at2.jpg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Firebase 요청은 건드리지 않아요
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});

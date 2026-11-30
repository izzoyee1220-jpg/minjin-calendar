// 앱 화면 파일을 저장해 두었다가 인터넷이 약할 때도 열리게 해요.
const CACHE = 'mj-cal-v28';
const SHELL = ['./', 'index.html', 'app.css?v=28', 'app.js?v=28', 'seed.js', 'musicals.js', 'firebase-config.js', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  ...Array.from({length: 11}, (_, i) => `p${String(i + 1).padStart(2, '0')}.jpg`),
  'mb1.jpg', 'mb2.jpg', 'at1.jpg', 'at2.jpg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Firebase 요청은 건드리지 않아요
  const req = e.request.mode === 'navigate' ? fetch(url.href, {cache: 'no-cache', credentials: 'same-origin'}) : fetch(new Request(e.request, {cache: 'no-cache'}));
  e.respondWith(req.then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});

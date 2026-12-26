// Service worker: cache-first dos arquivos do app. Troque VERSAO a cada publicação.
const VERSAO = 'kb-v2.2.0';
const ARQUIVOS = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './js/app.js', './js/db.js', './js/rules.js', './js/device.js', './js/anim.js', './js/config.js',
  './js/mannequin3d.js', './js/video.js', './vendor/three.module.min.js',
  './js/data/exercises.js', './js/data/plan.js', './js/data/anims.js',
  './tv.html', './tv/tv.css', './tv/tv.js', './tv/dados.js', './tv/figs.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html')).then((r) => r || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req).then((r) => r || fetch(req)));
});

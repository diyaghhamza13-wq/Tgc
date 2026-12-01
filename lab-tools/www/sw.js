// Offline support: cache every file of the game, serve from cache first.
// Bump VERSION whenever a file changes so phones pick up the new version.
const VERSION = 'dental-lab-v3';
const FILES = [
  './', './index.html', './style.css', './pixel.js', './icons.js', './data.js', './games.js', './sim.js', './app.js', './manifest.json',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png',
  './fonts/pixelify-sans-latin-400-normal.woff2', './fonts/pixelify-sans-latin-700-normal.woff2',
  './fonts/pixelify-sans-latin-ext-400-normal.woff2', './fonts/pixelify-sans-latin-ext-700-normal.woff2',
  './fonts/lalezar-arabic-400-normal.woff2'
];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request)));
});

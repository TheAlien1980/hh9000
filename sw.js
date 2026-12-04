// HH9000 Fernzugriff: Service Worker, damit die Seite auch ohne Internet startet
// (dann kann sie auf die lokale Seite im WLAN umschalten). Gehört neben index.html auf GitHub Pages.
// Seite und Dateien: erst Netz (max. 3 s), sonst gespeicherte Fassung. MQTT-Bibliothek: gespeicherte Fassung.
const CACHE = 'hh9000-v1';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png',
  './icons/apple-touch-icon.png', './icons/favicon-64.png'];
const LIB = 'https://cdn.jsdelivr.net/npm/mqtt@5.10.1/dist/mqtt.min.js';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.concat([LIB]).map(u => c.add(u).catch(() => {}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms)); }

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.url === LIB) {  // ändert sich nie (feste Version)
    e.respondWith(caches.match(LIB).then(r => r || fetch(req).then(res => {
      const c = res.clone(); caches.open(CACHE).then(ca => ca.put(LIB, c)); return res;
    })));
    return;
  }
  if (url.origin !== location.origin) return;
  // Seite: immer die Fassung ohne ?from=… speichern/suchen
  const key = req.mode === 'navigate' ? './index.html' : req;
  e.respondWith(Promise.race([fetch(req), timeout(3000)]).then(res => {
    if (res && res.ok) { const c = res.clone(); caches.open(CACHE).then(ca => ca.put(key, c)); }
    return res;
  }).catch(() => caches.match(key, { ignoreSearch: true }).then(r => r || caches.match('./', { ignoreSearch: true }))
    .then(r => r || new Response('Offline – Seite noch nicht gespeichert. Einmal mit Internet öffnen.',
      { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }))));
});

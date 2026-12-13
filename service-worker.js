/* GFYM Terrain — Service worker : application disponible hors ligne */
const VERSION = 'gfym-terrain-v3.2.0';
const SHELL = [
  './', './index.html', './manifest.json', './css/app.css', './css/theme-light.css', './css/pro.css', './lib/fx.bundle.js',
  './js/brand.js', './js/core.js', './js/ui.js', './js/pick.js', './js/planning.js', './js/devis.js', './js/equipes.js', './js/forms.js', './js/pro.js', './js/seed.js', './js/app.js', './js/fiche.js', './js/ouvrier.js', './js/admin.js', './js/pdf.js',
  './lib/jspdf.umd.min.js', './icons/icon.svg', './img/logo-gfym-blanc.svg', './img/logo-mark.svg', './img/metier-electricite.svg', './img/metier-eau-sanitaire.svg', './img/metier-embellissement.svg', './img/metier-tce.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // API, cartes, géocodage : réseau direct
  // Navigation : réseau d'abord (mises à jour), cache en secours
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const cp = r.clone(); caches.open(VERSION).then((c) => c.put('./index.html', cp)); return r; }).catch(() => caches.match('./index.html')));
    return;
  }
  // Ressources statiques : cache d'abord, rafraîchi en arrière-plan
  e.respondWith(caches.match(req).then((hit) => {
    const net = fetch(req).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(req, cp)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});

// Garde l'application dans le téléphone pour qu'elle s'ouvre sans Internet. Changer le numéro à chaque nouvelle version.
const V = 'suivi-15';
const F = ['./', 'index.html', 'style.css', 'app.js', 'pdf.min.js', 'pdf.worker.min.js', 'manifest.webmanifest', 'exemple.json', 'icone-180.png', 'icone-192.png', 'icone-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(F.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(x => x.startsWith('suivi-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });

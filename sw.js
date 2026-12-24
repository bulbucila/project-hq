/* Proiecte HH — funcționare fără internet: pagina și Firebase SDK se păstrează pe calculator.
   Pagina: întâi de pe internet (ca să vină mereu versiunea nouă), iar fără internet din copia salvată.
   „no-cache” = întreabă serverul la fiecare deschidere; altfel, 10 minute după publicare, browserul arată pagina veche.
   Firebase SDK (gstatic, versiune fixă în adresă): din copie. Datele vin din copia locală Firestore, nu de aici. */
const CACHE = 'phq-1';
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./'])).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); } return res; })));
    return;
  }
  if (r.mode === 'navigate' && u.origin === location.origin) {
    const cheie = u.origin + u.pathname;                      // fără ?v=…: o singură copie pe pagină
    e.respondWith(fetch(new Request(r, { cache: 'no-cache' })).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(cheie, c)); } return res; })
      .catch(() => caches.match(cheie).then(m => m || caches.match(u.origin + u.pathname.replace(/[^/]*$/, '')))));
  }
});

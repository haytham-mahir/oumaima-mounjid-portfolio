// Keeps files that never change, so a second visit opens at once. The page itself comes fresh, unless the line is slower than .7 s.
const V = 'om-' + (new URL(location).searchParams.get('v') || '0');
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('om-') && n !== V).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== location.origin) return;
  const keep = (r) => { if (r.ok && r.status === 200) { const c = r.clone(); e.waitUntil(caches.open(V).then((s) => s.put(q, c)).catch(() => {})); } return r; };
  const mine = () => caches.open(V).then((s) => s.match(q));
  if (q.mode === 'navigate') e.respondWith((() => { const net = fetch(q).then(keep); return Promise.race([net.catch(() => null), new Promise((r) => setTimeout(r, 700))]).then((r) => r || mine().then((c) => c || net)).catch(() => Response.error()); })());
  else if (/\/(assets|tex|gi|dist|fonts|lang)\//.test(u.pathname)) e.respondWith(mine().then((r) => r || fetch(q).then(keep)));
});

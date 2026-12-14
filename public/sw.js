// Service worker : rend CVN installable et ouvrable hors connexion
const CACHE = 'cvn-v5';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'config.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/favicon.svg'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // jamais les données Supabase
  // Réseau d'abord (pour avoir les mises à jour), cache si hors ligne
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});

// ---------- Notifications (envoyées par Firebase) ----------
self.addEventListener('push', (e) => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch (err) { p = {}; }
  const d = p.data || p;
  e.waitUntil((async () => {
    // CVN ouverte et visible : c'est l'app qui gère (tremblement, son)
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (wins.some((w) => w.visibilityState === 'visible')) return;
    const name = d.name || 'CVN';
    const wizz = d.type === 'wizz';
    const call = d.type === 'call';
    await self.registration.showNotification(wizz ? 'WIZZ !' : name, {
      body: wizz ? name + ' vous a envoyé un Wizz !' : call ? name + ' ' + (d.body || 'vous appelle') : (d.body || 'Nouveau message'),
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      tag: (wizz ? 'wizz-' : call ? 'call-' : 'msg-') + (d.sender || ''),
      renotify: true,
      requireInteraction: wizz || call,
      vibrate: wizz ? [140, 70, 140, 70, 140, 70, 450] : [200],
      data: { chat: d.sender || '' }
    });
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const chat = e.notification.data?.chat || '';
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) {
      if ('focus' in w) { await w.focus(); w.postMessage({ type: 'open-chat', chat }); return; }
    }
    await self.clients.openWindow('./' + (chat ? '?chat=' + encodeURIComponent(chat) : ''));
  })());
});

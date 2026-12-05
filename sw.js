/* Service worker: deixa o app abrir mesmo sem internet (casca do app em cache). */
var CACHE = 'acompanha-v23';
var SHELL = ['./', 'index.html', 'styles.css', 'core.js', 'niches.js', 'views.js', 'agenda.js', 'tour.js', 'main.js', 'db.js', 'xlsx-lite.js', 'supabase-config.js', 'boot.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.hostname === 'cdn.jsdelivr.net' && /supabase-js/.test(url.pathname)) { // biblioteca do Supabase: guarda para abrir o app sem internet
    e.respondWith(caches.match(req).then(function (hit) { return hit || fetch(req).then(function (res) { var cp = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, cp); }); return res; }); }));
    return;
  }
  if (url.origin !== location.origin) return; // Supabase e fontes passam direto
  // Rede primeiro (sempre pega a versão nova); se estiver offline, usa o cache
  e.respondWith(fetch(req).then(function (res) {
    var copy = res.clone();
    caches.open(CACHE).then(function (c) { c.put(req, copy); });
    return res;
  }).catch(function () {
    return caches.match(req).then(function (hit) { return hit || caches.match('index.html'); });
  }));
});

/* Notificações push: mostra o aviso mesmo com o app fechado */
self.addEventListener('push', function (e) {
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(String(d.title || 'Acompanha').slice(0, 80), {
    body: String(d.body || '').slice(0, 160), icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
    tag: d.tag || undefined, renotify: !!d.tag, data: { url: /^\/(#[a-z]{3,12})?$/.test(d.url || '') ? d.url : '/' }
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) { if ('focus' in cs[i]) { cs[i].navigate && cs[i].navigate(url); return cs[i].focus(); } }
    return self.clients.openWindow(url);
  }));
});

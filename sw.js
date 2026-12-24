/* Service worker: deixa o app abrir mesmo sem internet (casca do app em cache). */
var CACHE = 'acompanha-v39';
var SHELL = ['./', 'index.html', 'styles.css', 'layout-novo.css', 'core.js', 'niches.js', 'views.js', 'frases.js', 'agenda.js', 'tour.js', 'main.js', 'db.js', 'xlsx-lite.js', 'supabase-config.js', 'boot.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

/* Versão fixa: o app continua na versão que a pessoa já usa até ela tocar em "Atualizar agora".
   Cada versão fica guardada em um cache próprio; o cache "ativo" é anotado em META. */
var META = 'acompanha-meta', KEY = 'ativo';
function getActive() {
  return caches.open(META).then(function (c) { return c.match(KEY); }).then(function (r) { return r ? r.text() : null; }).then(function (n) { return n || CACHE; });
}
function setActive(name) { return caches.open(META).then(function (c) { return c.put(KEY, new Response(name)); }); }
function cleanup() {
  return getActive().then(function (act) {
    return caches.keys().then(function (keys) { return Promise.all(keys.filter(function (k) { return k !== act && k !== CACHE && k !== META; }).map(function (k) { return caches.delete(k); })); });
  });
}
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) { return c.add(new Request(u, { cache: 'reload' })); }));
  }).then(function () {
    return caches.open(META).then(function (m) { return m.match(KEY); }).then(function (r) { if (!r) return setActive(CACHE); }); // primeira instalação: já usa esta versão
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(cleanup().then(function () { return self.clients.claim(); }));
});
self.addEventListener('message', function (e) {
  var d = e.data || {};
  if (d.type === 'usar-nova') { // a pessoa aceitou atualizar: passa a usar a versão deste worker
    e.waitUntil(setActive(CACHE).then(cleanup).then(function () { if (e.ports && e.ports[0]) e.ports[0].postMessage({ ok: true, cache: CACHE }); }));
  } else if (d.type === 'versao') {
    e.waitUntil(getActive().then(function (n) { if (e.ports && e.ports[0]) e.ports[0].postMessage({ ativo: n, novo: CACHE }); }));
  }
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.pathname.slice(-14) === 'changelog.json') return; // sempre da rede (aviso de versão nova)
  if (url.origin !== location.origin) return;
  if (url.pathname.indexOf('/api/') === 0) return;
  // Cache da versão ativa primeiro (versão fixa); se faltar algo, busca na rede
  e.respondWith(getActive().then(function (act) {
    return caches.open(act).then(function (c) {
      return c.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && res.ok) c.put(req, res.clone());
          return res;
        }).catch(function () { return c.match('index.html'); });
      });
    });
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

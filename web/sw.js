// Para que ande aunque se corte internet. Regla: guardar nunca puede impedir abrir; si algo falla, se usa la red como siempre.
var V = 'hdo-__V__', DATOS = 'hdo-datos'
var BASE = ['./', 'app.js?v=__V__', 'estilo.css?v=__V__', 'letras/grenze.woff2', 'letras/alegreya-400.woff2', 'letras/alegreya-500.woff2', 'letras/alegreya-700.woff2', 'arte/fondo.webp', 'arte/marco.webp', 'arte/pergamino.webp', 'arte/boton.webp', 'arte/boton2.webp', 'arte/escudo.webp', 'arte/escudo_c.webp']
var nada = function () {}
function buscar(req, op) { return caches.match(req, op).catch(nada) }
function guardar(nom, req, r) {
  if (!r || !r.ok || r.redirected) return
  var c = r.clone()
  caches.open(nom).then(function (k) { return (nom === DATOS ? k.delete(req, { ignoreSearch: true }) : Promise.resolve()).then(function () { return k.put(req, c) }) }).catch(nada)
}
addEventListener('install', function (e) { skipWaiting(); e.waitUntil(caches.open(V).then(function (c) { return Promise.all(BASE.map(function (u) { return c.add(new Request(u, { cache: 'reload' })).catch(nada) })) }).catch(nada)) })
addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (l) { return Promise.all(l.map(function (k) { if (k !== V && k !== DATOS) return caches.delete(k) })) }).catch(nada).then(function () { return clients.claim() })) })
addEventListener('fetch', function (e) {
  var req = e.request, u = new URL(req.url); if (req.method !== 'GET' || u.origin !== location.origin) return
  if (req.mode === 'navigate') {                       // la portada, siempre la última; sin red, la guardada
    e.respondWith(fetch(u.href, { cache: 'no-cache', credentials: 'same-origin' }).then(function (r) { if (/\/$/.test(u.pathname)) guardar(V, './', r); return r }).catch(function () { return buscar('./').then(function (c) { return c || fetch(req) }) })); return
  }
  var datos = u.pathname.indexOf('/datos/') >= 0, nom = datos ? DATOS : V
  if (/\/(precios|ofertas)\.json$/.test(u.pathname)) e.respondWith(fetch(req).then(function (r) { guardar(nom, req, r); return r }).catch(function (x) { return buscar(req, { ignoreSearch: true }).then(function (c) { if (c) return c; throw x }) }))
  else e.respondWith(buscar(req).then(function (c) { return c || fetch(req).then(function (r) { guardar(nom, req, r); return r }).catch(function (x) { return buscar(req, { ignoreSearch: true }).then(function (y) { if (y) return y; throw x }) }) }))
})

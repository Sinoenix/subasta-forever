// Funciona aunque se corte internet: la app y los últimos precios quedan guardados.
const V = 'hdo-__V__', BASE = ['./', 'v/__V__/estilo.css', 'v/__V__/lua.js', ...['app', 'base', 'calculo', 'mapa', 'mision', 'guia', 'lista', 'farmear', 'subasta', 'oficios', 'precios', 'oro', 'importar', 'mas', 'novedades', 'claude', 'puerta', 'sonido'].map(n => `v/__V__/${n}.js`), 'letras/grenze.woff2', 'letras/alegreya-400.woff2', 'letras/alegreya-500.woff2', 'letras/alegreya-700.woff2', 'arte/fondo.webp', 'arte/marco.webp', 'arte/pergamino.webp', 'arte/boton.webp', 'arte/boton2.webp', 'arte/escudo.webp', 'arte/escudo_c.webp']
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(BASE))) })
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V && x !== 'hdo-datos').map(x => caches.delete(x)))).then(() => clients.claim())))
const guarda = async (nom, req, r) => { if (r.ok) { const c = await caches.open(nom); if (nom === 'hdo-datos') await c.delete(req, { ignoreSearch: true }); await c.put(req, r.clone()) } return r }
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return
  const datos = u.pathname.includes('/datos/'), fresco = e.request.mode === 'navigate' || /\/(precios|ofertas)\.json$/.test(u.pathname), nom = datos ? 'hdo-datos' : V
  if (fresco) e.respondWith(Promise.race([fetch(e.request).then(r => guarda(nom, e.request, r)), new Promise((_, no) => setTimeout(no, 9000))]).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? caches.match('./') : fetch(e.request))))
  else e.respondWith(caches.match(e.request).then(c => c || fetch(e.request).then(r => guarda(nom, e.request, r)).catch(async x => (await caches.match(e.request, { ignoreSearch: true })) || Promise.reject(x))))
})

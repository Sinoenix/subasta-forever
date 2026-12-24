// Arranque, navegación y clics. Cada botón dice qué hace con data-a="accion:dato".
import './viejos.js'
import { preparar } from './calculo.js'
import { $, $$, A, V, G, S, H, L, mon, dia, ponerG, abrirPerfil, guardar, guardarYa, avanzado, pj, med, clase, hace, esc, aviso, cerrar, pedir, ventana, boton, PERFILES } from './base.js'
import { pintarMapas } from './mapa.js'
import './mision.js'
import './farmear.js'
import './subasta.js'
import './oficios.js'
import { alBuscar, alContar } from './precios.js'
import { alBolsa, recibir } from './oro.js'
import { alCambiar } from './mas.js'
import { mandarFoto } from './claude.js'
import { mostrarPuerta, soltar } from './puerta.js'
import { deCodigo, cargarCodigo } from './importar.js'
import { moneda } from './sonido.js'

const NAV = () => avanzado()
  ? [['mision', 'n_mision', L('Misión', 'Quest')], ['farmear', 'n_farmear', L('Farmear', 'Farm')], ['subasta', 'n_subasta', L('Subasta', 'Auctions')], ['oficios', 'n_oficios', L('Oficios', 'Crafts')], ['precios', 'n_precios', L('Precios', 'Prices')], ['oro', 'n_oro', L('Mi oro', 'My gold')], ['mas', 'n_mas', L('Más', 'More')]]
  : [['mision', 'n_mision', L('Misión', 'Quest')], ['precios', 'n_precios', L('Precios', 'Prices')], ['oro', 'n_oro', L('Mi oro', 'My gold')], ['mas', 'n_mas', L('Más', 'More')]]
function marco() {
  const n = NAV(), p = pj(); if (!n.some(x => x[0] === S.tab)) S.tab = 'mision'
  $('#nav').innerHTML = n.map(([k, m, t]) => `<button data-a="ir:${k}"${k === S.tab ? ' aria-current="page"' : ''}>${med(m, 48)}<span>${t}</span></button>`).join('')
  $('#quien').innerHTML = p ? `<span><b>${esc(p.nombre)}</b><small>${clase(p.clase)} ${p.nivel}</small></span>${med('c_' + p.clase, 48, L('Cambiar personaje', 'Change character'))}` : ''
  $('#barra').innerHTML = `<div class="palanca" data-n="${avanzado() ? 1 : 0}" role="group" aria-label="${L('Cuánto ver', 'How much to see')}"><button data-a="modo:simple" aria-pressed="${!avanzado()}">Simple</button><button data-a="modo:avanzado" aria-pressed="${avanzado()}">${L('Avanzado', 'Advanced')}</button></div><small id="edad">${edad()}</small>`
}
const edad = () => { if (!G) return ''; const m = (Date.now() / 1e3 - G.precios.ts) / 60; return m > 240 ? `<span class="mal">${L('Precios de hace', 'Prices from')} ${hace(G.precios.ts)}${L(': puede estar demorado', ' ago: may be delayed')}</span>` : `${L('Precios de hace', 'Prices from')} ${hace(G.precios.ts)}${L('', ' ago')}` }
function dibujar(como) {
  if (!S || $('#app').hidden) return; document.documentElement.lang = S.idioma; marco()
  const v = $('#v'); if (!G) { v.innerHTML = `<div class="cargando"><div><img src="arte/escudo.webp" alt="" width="150" height="150"><p>${L('Trayendo los precios de la subasta…', 'Fetching auction house prices…')}</p></div></div>`; return }
  if (!pj()) { v.innerHTML = `<section class="placa cen" style="padding:30px 16px"><h2>${L('Falta tu personaje', 'Your character is missing')}</h2><p>${L('Armalo y te preparo la primera misión.', 'Create it and I’ll prepare your first quest.')}</p>${boton('pjNuevo', L('Armar personaje', 'Create character'), 'pri')}</section>`; return }
  const y = scrollY; try { v.innerHTML = V[S.tab]() } catch (e) { console.error(e); v.innerHTML = `<section class="placa"><h2>${L('Algo se rompió acá', 'Something broke here')}</h2><p>${L('Probá otra sección. Si sigue, recargá la página.', 'Try another section. If it persists, reload the page.')}</p><small>${esc(e.message)}</small></section>` }
  pintarMapas(v); if (como === 'arriba') scrollTo({ top: 0 }); else scrollTo({ top: y })
}
A.redibujar = () => dibujar(); A.ir = k => { S.tab = k; if (k === 'mas') S.vista.ms = ''; return 'arriba' }; A.modo = m => { S.modo = m }; A.cerrar = () => { cerrar(); return false }

addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b) { const d = $('#vent'); if (e.target === d) cerrar(); const g = e.target.closest('[data-dia]'); if (g) { const [f, v] = g.dataset.dia.split('|'); $('#ddia').innerHTML = `${dia(Date.parse(f + 'T12:00') / 1e3)}: <b>${mon(+v)}</b>` } return }
  const [a, ...r] = b.dataset.a.split(':'), f = A[a]; if (!f) return; const x = await f(r.join(':'), b); if (S) guardar(); if (x === false) return
  if (x === 'fondo') { if (!$('#vent').open) dibujar(); else pend = true; return } dibujar(x)
})
let pend = false
addEventListener('submit', async e => { const f = e.target.closest('[data-f]'); if (!f) return; e.preventDefault(); const x = await A['f:' + f.dataset.f]?.(f); guardar(); if (x === 'fondo') { pend = true; return } if (x !== false) { dibujar(); if (/cerrarMision/.test(f.dataset.f)) moneda() } })
addEventListener('input', e => { const t = e.target; if (t.id === 'q') alBuscar(t.value); else if (t.id === 'bq') alBolsa(t.value); else if (t.id === 'cuantos') alContar(t.value) })
addEventListener('change', e => {
  const t = e.target, d = t.dataset
  if ('archivo' in d) return recibir(t.files).then(ok => { if (ok) { cerrar(); dibujar('arriba') } }); if ('foto' in d) return t.files[0] && mandarFoto(t.files[0])
  if (alCambiar(t)) { guardar(); return }
  if (d.s) S.vista[d.s] = t.type === 'checkbox' ? t.checked : t.value; else if (d.v) S.vista[d.v] = Math.max(1, Math.min(300, +t.value || 1)); else if (d.c) S[d.c] = t.value; else if (d.n) { const v = Math.max(0, parseFloat(String(t.value).replace(',', '.')) || 0); S[d.n] = d.n === 'oro' ? Math.round(v * 1e4) : v } else return
  guardar(); dibujar()
})
document.addEventListener('error', e => { if (e.target.dataset && 'ic' in e.target.dataset) e.target.remove() }, true)
$('#vent').addEventListener('close', () => { soltar(); $('#vent').innerHTML = ''; if (pend) { pend = false; dibujar() } })
for (const t of ['dragover', 'drop']) addEventListener(t, e => { if (![...e.dataTransfer?.types || []].includes('Files')) return; e.preventDefault(); if (t === 'drop' && S) recibir(e.dataTransfer.files).then(ok => { if (ok) { S.tab = 'oro'; dibujar('arriba') } }) })

const FIJOS = ['objetos', 'mobs', 'nodos', 'zonas', 'recetas', 'vendedores', 'desencantar', 'fijos', 'noticias', 'eventos']
async function traer() {
  const m = Math.floor(Date.now() / 6e4), j = async (n, v) => { const r = await fetch(`datos/${n}.json?${v}`); if (!r.ok) throw Error(n + ' ' + r.status); return r.json() }
  const p = await j('precios', m); if (G && p.ts === G.precios.ts && p.tsn === G.precios.tsn) return false
  const jv = p.jv || 0, base = Object.fromEntries(await Promise.all(FIJOS.map(async k => { const nv = k === 'objetos' ? p.ov : jv, vieja = k === 'objetos' ? G?.precios.ov : G?.juegoV; return [k, G && vieja === nv ? G[k] : await j(k, nv)] })))
  const g = preparar({ ...base, precios: p, ofertas: await j('ofertas', p.ts) }); g.juegoV = jv; ponerG(g); return true
}
async function cargar() {
  try { const nuevo = await traer(); if (nuevo && !$('#vent').open && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) dibujar(); else if ($('#edad')) $('#edad').innerHTML = edad() } catch (e) {
    console.error(e); if (!G && !$('#app').hidden) $('#v').innerHTML = `<section class="placa cen" style="padding:30px 16px"><h2>${L('No pude bajar los precios', 'Could not load prices')}</h2><p>${L('Fijate la conexión y probá de nuevo.', 'Check your connection and try again.')}</p>${boton('otraVez', L('Probar de nuevo', 'Try again'), 'pri')}</section>`
  }
}
A.otraVez = () => { dibujar(); cargar(); return false }

async function arrancar() {
  const h = location.hash; if (h.startsWith('#HDO1.')) { history.replaceState(null, '', location.pathname + location.search); try { const o = await deCodigo(h); abrirPerfil(o.p); document.documentElement.dataset.perfil = o.p; $('#app').hidden = false; cargarCodigo(o); dibujar(); await cargar(); dibujar(); aviso(L('Listo: tus datos ya están en este aparato.', 'Done: your data is now on this device.')); return } catch { /* enlace cortado: entra normal */ } }
  if (H.perfil && PERFILES[H.perfil]) { abrirPerfil(H.perfil); document.documentElement.dataset.perfil = H.perfil; $('#app').hidden = false; dibujar() } else mostrarPuerta()
  await cargar(); if (S && !S.pjs.length && !$('#app').hidden && $('#puerta').hidden) A.pjNuevo()
}
arrancar(); window.__listo && window.__listo(); setInterval(cargar, 3e5); addEventListener('visibilitychange', () => { if (!document.hidden) cargar(); else guardarYa() })
if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => setTimeout(() => navigator.serviceWorker.register('sw.js').catch(() => {}), 4000))

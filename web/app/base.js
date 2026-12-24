// Lo común a todas las pantallas: estado de cada perfil, idioma, plata, íconos y ventanitas.
export const $ = (s, r = document) => r.querySelector(s)
export const $$ = (s, r = document) => [...r.querySelectorAll(s)]
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';')
export const VERSION = 'v2'
export let G = null, S = null, H = null            // juego y precios, estado del perfil, estado de la hermandad (qué perfil, sonido)
export const ponerG = g => { G = g }

const leer = k => { try { return JSON.parse(localStorage.getItem(k) || 'null') } catch { return null } }
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch { return false } }
H = { perfil: null, sonido: false, ...leer('hdo') }
export const guardarH = () => escribir('hdo', H)

export const PERFILES = {
  sinoenix: { nombre: 'Sinoenix', clase: 'druida', nivel: 40, juego: 'en', modo: 'avanzado', est: 'est_sinoenix' },
  rakna: { nombre: 'Rakna', clase: 'guerrero', nivel: 30, juego: 'es', modo: 'simple', est: 'est_rakna' },
}
const NUEVO = p => ({ v: 1, listo: false, modo: PERFILES[p].modo, idioma: 'es', juego: PERFILES[p].juego, pjs: [], pj: 0, oro: 10e4, share: 25, roi: 15, rmin: 20, tab: 'mision', min: 60, ganas: 'todo', fav: [], inv: [], ven: [], ses: [], curso: null, meta: null, addons: {}, bolsa: {}, imp: null, lista: '', vista: {} })
export function abrirPerfil(p) {
  S = Object.assign(NUEVO(p), leer('hdo:' + p) || {}); H.perfil = p
  if (p === 'sinoenix' && !leer('hdo:' + p)) {        // lo que ya tenía anotado en la versión anterior
    const v = leer('subastaForever'); if (v) { for (const k of ['fav', 'inv', 'ven']) if (Array.isArray(v[k])) S[k] = v[k]; if (+v.gold) S.oro = Math.round(v.gold * 1e4); for (const k of ['share', 'roi', 'rmin']) if (+v[k]) S[k] = +v[k] }
  }
  guardarH(); guardar(); return S
}
let espera
export const guardar = () => { clearTimeout(espera); espera = setTimeout(guardarYa, 120) }
export const guardarYa = () => { if (S && H.perfil && !escribir('hdo:' + H.perfil, S)) aviso(L('No pude guardar en este navegador.', 'Could not save in this browser.')) }
addEventListener('pagehide', guardarYa)
export const pj = () => S.pjs[S.pj] || S.pjs[0]
export const avanzado = () => S.modo === 'avanzado'

// ---------- idioma: L = textos de la app, N = nombres del juego (según en qué idioma juega cada uno)
export const L = (es, en) => (S?.idioma || 'es') === 'en' ? en : es
export const n2 = (en, es) => S?.juego === 'es' && es ? es : en
export const N = x => x ? n2(x.en, x.es) : '?'
export const zona = ui => { const z = G.zonas[ui]; return z ? n2(z.n, z.e) : '?' }
const SUF = { Intellect: 'de intelecto', Spirit: 'de espíritu', Stamina: 'de aguante', Agility: 'de agilidad', Strength: 'de fuerza', Power: 'de poder', Magic: 'de magia', Healing: 'de sanación', Defense: 'de defensa', Regeneration: 'de regeneración', Concentration: 'de concentración', Eluding: 'de elusión', 'the Owl': 'del búho', 'the Eagle': 'del águila', 'the Whale': 'de la ballena', 'the Monkey': 'del mono', 'the Bear': 'del oso', 'the Gorilla': 'del gorila', 'the Falcon': 'del halcón', 'the Boar': 'del jabalí', 'the Wolf': 'del lobo', 'the Tiger': 'del tigre', 'the Sorcerer': 'del hechicero', 'the Elder': 'del anciano', 'the Channeler': 'del canalizador', 'the Physician': 'del médico', 'the Prophet': 'del profeta', 'the Hierophant': 'del hierofante', 'the Bandit': 'del bandido', 'the Beast': 'de la bestia', 'the Champion': 'del campeón', 'the Defender': 'del defensor', 'the Knight': 'del caballero' }
export const sufijo = s => s === '?' ? L('otro sufijo', 'other suffix') : S.juego === 'es' ? SUF[s] || 'of ' + s : 'of ' + s
export const CLASE = { cazador: ['Cazador', 'Hunter'], mago: ['Mago', 'Mage'], druida: ['Druida', 'Druid'], picaro: ['Pícaro', 'Rogue'], brujo: ['Brujo', 'Warlock'], guerrero: ['Guerrero', 'Warrior'], chaman: ['Chamán', 'Shaman'], paladin: ['Paladín', 'Paladin'], sacerdote: ['Sacerdote', 'Priest'] }
export const PROF = { herboristeria: ['Herboristería', 'Herbalism'], mineria: ['Minería', 'Mining'], desuello: ['Desuello', 'Skinning'], pesca: ['Pesca', 'Fishing'], alquimia: ['Alquimia', 'Alchemy'], herreria: ['Herrería', 'Blacksmithing'], peleteria: ['Peletería', 'Leatherworking'], sastreria: ['Sastrería', 'Tailoring'], encantamiento: ['Encantamiento', 'Enchanting'], ingenieria: ['Ingeniería', 'Engineering'], cocina: ['Cocina', 'Cooking'], auxilios: ['Primeros auxilios', 'First Aid'] }
export const clase = c => CLASE[c]?.[S?.idioma === 'en' ? 1 : 0] || c
export const prof = p => PROF[p]?.[S?.idioma === 'en' ? 1 : 0] || p

// ---------- números y plata
const loc = () => S?.idioma === 'en' ? 'en-US' : 'es-AR'
export const num = (x, d = 0) => x == null ? '–' : (+x).toLocaleString(loc(), { maximumFractionDigits: x < 10 ? max1(d) : d })
const max1 = d => d || 1
export const pct = x => x == null ? '–' : (x > 0 ? '+' : '') + (Math.abs(x) >= 10 ? num(x) + 'x' : Math.round(x * 100) + '%')
const partes = c => { c = Math.round(Math.abs(c)); return [Math.floor(c / 1e4), Math.floor(c / 100) % 100, c % 100] }
// exacto: las tres monedas, para publicar; si no, lo que importa a simple vista
export function plata(c, exacto) {
  if (c == null) return '–'
  let [g, s, k] = partes(c); if (!exacto) { if (g >= 100) { g = Math.round(Math.abs(c) / 1e4); s = k = 0 } else if (g >= 1 || s >= 10) k = 0 }
  const o = []; if (g) o.push([g.toLocaleString(loc()), 'g']); if (s) o.push([s, 's']); if (k || !o.length) o.push([k, 'c']); return (c < 0 ? '-' : '') + o.map(x => x[0] + x[1]).join(' ')
}
export function mon(c, exacto) {
  if (c == null) return '<span class="mon">–</span>'
  const t = plata(c, exacto), n = { g: 'o', s: 'p', c: 'c' }
  return `<span class="mon" role="text" aria-label="${t}">${t.replace(/([\d.,-]+)([gsc])/g, (_, a, b) => `<b>${a}</b><i class="m-${n[b]}"></i>`)}</span>`
}
export const hora = (t, o = { hour: '2-digit', minute: '2-digit' }) => new Date(t * 1e3).toLocaleString(loc(), o)
export const dia = (t, h) => new Date(t * 1e3).toLocaleString(loc(), h ? { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' })
export const hace = t => { const m = Math.max(0, Math.round((Date.now() / 1e3 - t) / 60)); return m < 90 ? m + ' min' : m < 2880 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + L(' días', ' days') }
export const horas = s => s < 5400 ? Math.round(s / 60) + ' min' : num(s / 3600, 1) + ' h'

// ---------- piezas de pantalla
export const med = (n, t = 44, alt = '') => `<img class="med" src="arte/${n}.webp" width="${t}" height="${t}" alt="${esc(alt)}" loading="lazy">`
export const icono = (x, q) => `<span class="hueco q${x?.q ?? 1}">${x?.ic ? `<img src="https://render.worldofwarcraft.com/forever-us/icons/56/${x.ic}.jpg" alt="" width="40" height="40" loading="lazy" data-ic>` : ''}${q > 1 ? `<em>${q >= 1000 ? Math.round(q / 1000) + 'k' : Math.round(q)}</em>` : ''}</span>`
export const nombre = x => `<span class="qn${x?.q ?? 1}">${esc(N(x))}</span>`
// Una fila de objeto: ícono, nombre con lo que haga falta abajo, y a la derecha hasta tres columnas
export const fila = (x, sub, cols = [], o = {}) => `<${o.tag || 'button'} class="fila${o.cl ? ' ' + o.cl : ''}" ${o.at || `data-a="ficha:${x.id}"`}>${icono(x, o.q)}<span class="fn"><strong>${nombre(x)}</strong>${sub ? `<small>${sub}</small>` : ''}</span>${cols.filter(Boolean).map(([t, v, c]) => `<span class="fc${c ? ' ' + c : ''}"><small>${t}</small>${v}</span>`).join('')}</${o.tag || 'button'}>`
export const chips = (accion, ops, val) => `<div class="chips" role="group">${ops.filter(Boolean).map(([k, t, m]) => `<button class="chip" data-a="${accion}:${k}" aria-pressed="${String(k) === String(val)}">${m ? med(m, 26) : ''}${t}</button>`).join('')}</div>`
export const vacio = (t, extra = '') => `<div class="vacio"><p>${t}</p>${extra}</div>`
export const panel = (titulo, cuerpo, o = {}) => `<section class="placa${o.cl ? ' ' + o.cl : ''}">${titulo ? `<header><h2>${titulo}</h2>${o.der || ''}</header>` : ''}${cuerpo}</section>`
export const boton = (a, t, cl = '') => `<button class="btn ${cl}" data-a="${a}">${t}</button>`

export function aviso(t) { const e = $('#aviso'); if (!e) return; e.textContent = t; e.classList.add('ver'); clearTimeout(aviso.t); aviso.t = setTimeout(() => e.classList.remove('ver'), 3600) }
export async function copiar(t, dicho) {
  try { await navigator.clipboard.writeText(t) } catch {
    const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; (document.querySelector('dialog[open]') || document.body).append(a); a.select(); let ok = false; try { ok = document.execCommand('copy') } catch { /* sin permiso */ } a.remove()
    if (!ok) { ventana(`<h2>${L('Copialo a mano', 'Copy it by hand')}</h2><textarea class="copia" readonly rows="10">${esc(t)}</textarea>`); $('#vent textarea')?.select(); return }
  }
  aviso(dicho || L('Copiado.', 'Copied.'))
}
export function ventana(html, cl = '') { const d = $('#vent'); d.className = cl; d.innerHTML = `<button class="cerrar" data-a="cerrar" aria-label="${L('Cerrar', 'Close')}"></button><div class="cuerpo">${html}</div>`; if (!d.open) d.showModal(); d.scrollTop = 0; $('.cuerpo', d).scrollTop = 0; return $('.cuerpo', d) }
export const cerrar = () => { const d = $('#vent'); if (d.open) d.close() }

export const A = {}                                // acciones: data-a="nombre:argumento"
export const V = {}                                // pantallas
export const pedir = (() => { const m = new Map(); return u => { if (!m.has(u)) m.set(u, fetch(u).then(r => { if (!r.ok) throw Error(r.status); return r.json() }).catch(e => { m.delete(u); throw e })); return m.get(u) } })()

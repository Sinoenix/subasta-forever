// Lee los archivos que los addons dejan en la PC (SavedVariables). Todo pasa en el navegador: no se sube nada a ningún lado.
import Lua from '../../juego/lua.js'
import { S, abrirPerfil, guardarYa, H } from './base.js'
const CL = { DRUID: 'druida', WARRIOR: 'guerrero', HUNTER: 'cazador', MAGE: 'mago', ROGUE: 'picaro', WARLOCK: 'brujo', SHAMAN: 'chaman', PALADIN: 'paladin', PRIEST: 'sacerdote' }
const PR = { 129: 'auxilios', 164: 'herreria', 165: 'peleteria', 171: 'alquimia', 182: 'herboristeria', 185: 'cocina', 186: 'mineria', 197: 'sastreria', 202: 'ingenieria', 333: 'encantamiento', 356: 'pesca', 393: 'desuello' }
const val = o => Array.isArray(o) ? o : Object.values(o || {}), corto = n => String(n).split('-')[0]
const dia = t => { const d = new Date(t * 1e3); return d.toLocaleDateString('sv') }

function forever(db) {
  const L0 = db.ledger || {}, imp = { t: Date.now(), de: 'Forever Profiteer', pjs: [], dias: {}, v: {}, c: {}, nodos: {}, oro: {} }
  const nombres = new Set([...Object.keys(L0.chars || {}), ...Object.keys(db.inventory || {}), ...Object.keys(db.charProfs || {})])
  for (const n of nombres) {
    const c = L0.chars?.[n] || {}, i = db.inventory?.[n] || {}, inv = {}, p = {}, oro = Object.entries(L0.gold?.[n] || {}).sort((a, b) => a[0] - b[0])
    for (const k of ['bags', 'bank', 'mail']) for (const [id, q] of Object.entries(i.places?.[k] || {})) if (+q) inv[id] = (inv[id] || 0) + +q
    for (const [id, x] of Object.entries(db.charProfs?.[n] || {})) if (PR[id] && x.skill) p[PR[id]] = x.skill
    const sub = []; for (const [casa, a] of Object.entries(db.auctionsByChar?.[n] || {})) for (const r of val(a.rows)) sub.push([r[0], r[1], r[2], r[3], r[4], casa === 'bw' ? 1 : 0])
    imp.pjs.push({ n: corto(n), c: CL[String(c.class || i.class || '').toUpperCase()] || null, l: c.level || 0, o: oro.length ? oro.at(-1)[1] : 0, p, inv, sub })
    for (const [d, q] of oro) { const f = new Date(d * 864e5 + 432e5).toLocaleDateString('sv'); (imp.oro[f] ??= {})[corto(n)] = q }
  }
  for (const x of val(L0.tx)) {
    const d = imp.dias[dia(x.t)] ??= { v: 0, n: 0, m: 0, c: 0, g: 0 }, a = Math.abs(x.amount || 0)
    if (x.type === 'sale') { const neto = a - (x.refund || 0); d.v += neto; d.g -= x.refund || 0; if (x.itemID) { const e = imp.v[x.itemID] ??= [0, 0]; e[0] += x.qty || 1; e[1] += neto } }
    else if (x.type === 'vsale') d.n += a; else if (x.type === 'loot' || x.type === 'quest') d.m += a
    else if (x.type === 'buy') { d.c += a; if (x.itemID) { const e = imp.c[x.itemID] ??= [0, 0]; e[0] += x.qty || 1; e[1] += a } } else if (/deposit|repair|flight|train|vbuy/.test(x.type)) d.g += a
  }
  let u = null; for (const g of val(db.gatherLog).filter(g => /herb|mine/.test(g.k)).sort((a, b) => a.t - b.t)) { const z = imp.nodos[g.z] ??= { n: 0, s: 0 }; z.n++; if (u && u.z === g.z && u.c === g.c && g.t - u.t <= 300) z.s += g.t - u.t; u = g }
  for (const z in imp.nodos) if (imp.nodos[z].s < 600) delete imp.nodos[z]
  return imp
}
function syndicator(db) {
  const imp = { t: Date.now(), de: 'Syndicator', pjs: [], dias: {}, v: {}, c: {}, nodos: {}, oro: {} }
  for (const c of Object.values(db.Characters || {})) {
    const inv = {}, suma = s => { for (const x of val(s)) if (x?.itemID) inv[x.itemID] = (inv[x.itemID] || 0) + (x.itemCount || 1) }
    val(c.bags).forEach(suma); val(c.bankTabs).forEach(t => suma(t.slots)); val(c.bank).forEach(suma); suma(c.mail)
    imp.pjs.push({ n: c.details?.character || '?', c: CL[String(c.details?.className || '').toUpperCase()] || null, l: 0, o: c.money || 0, p: {}, inv, sub: val(c.auctions).map(a => [a.itemID, a.itemCount || 1, a.buyoutPrice ? Math.round(a.buyoutPrice / (a.itemCount || 1)) : 0, '', a.expirationTime || 0, 0]) })
  }
  return imp
}
// Devuelve el resumen, o null si el archivo no es de los que sirven
export function leerAddon(texto) {
  if (/^ForeverProfiteerDB\s*=/m.test(texto)) { const x = Lua.leerGuardado(texto, ['ForeverProfiteerDB']).ForeverProfiteerDB; return x?.ledger ? forever(x) : null }
  if (/^SYNDICATOR_DATA\s*=/m.test(texto)) { const x = Lua.leerGuardado(texto, ['SYNDICATOR_DATA']).SYNDICATOR_DATA; return x?.Characters ? syndicator(x) : null }
  return null
}
export function aplicar(imp) {
  if (S.imp && imp.de === 'Syndicator' && S.imp.de === 'Forever Profiteer') { for (const p of imp.pjs) { const v = S.imp.pjs.find(x => x.n === p.n); if (v) { v.inv = p.inv; v.o = p.o } else S.imp.pjs.push(p) } S.imp.t = imp.t } else S.imp = imp
  S.bolsa = {}; let oro = 0; for (const p of S.imp.pjs) { oro += p.o; for (const [id, q] of Object.entries(p.inv)) S.bolsa[id] = (S.bolsa[id] || 0) + q }
  if (oro) S.oro = oro
  // el personaje armado a mano ("Sinoenix") y el del juego ("Sinoenix Lukay") son el mismo si coinciden nombre y clase
  const junta = (v, p) => { const a = v.nombre.toLowerCase(), b = p.n.toLowerCase(); return a === b || v.clase === p.c && b.split(' ').includes(a) }, usado = new Set(), previo = S.pjs[S.pj]
  for (const p of [...S.imp.pjs].sort((a, b) => b.l - a.l)) {
    if (!p.c) continue; const v = S.pjs.find(x => !usado.has(x) && junta(x, p))
    if (v) { usado.add(v); v.nombre = p.n; v.clase = p.c; if (p.l) v.nivel = p.l; if (Object.keys(p.p).length) v.prof = { ...p.p } } else if (p.l >= 10) S.pjs.push({ nombre: p.n, clase: p.c, nivel: p.l, prof: { ...p.p }, bb: false })
  }
  if (!previo || !S.pjs.includes(previo)) S.pj = Math.max(0, S.pjs.reduce((m, p, i) => p.nivel > S.pjs[m].nivel ? i : m, 0))
}
// ---------- pasar todo a otro aparato con un código
const b64 = a => btoa(Array.from(new Uint8Array(a), c => String.fromCharCode(c)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export async function codigo() { const t = JSON.stringify({ p: H.perfil, s: { ...S, vista: {} } }), r = new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('deflate-raw'))); return 'HDO1.' + b64(await r.arrayBuffer()) }
export async function deCodigo(c) {
  const m = /HDO1\.([\w-]+)/.exec(c); if (!m) throw Error('codigo'); const b = Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt(0))
  const o = JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()); if (!o.s?.pjs || !/^(sinoenix|rakna)$/.test(o.p)) throw Error('codigo'); return o
}
export function cargarCodigo(o) { guardarYa(); try { localStorage.setItem('hdo:' + o.p, JSON.stringify(o.s)) } catch { return false } abrirPerfil(o.p); return true }

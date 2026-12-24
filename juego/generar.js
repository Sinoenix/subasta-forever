// Arma los datos del juego (mobs, hierbas, vetas, recetas, vendedores) a partir de la base abierta forever-db.
//   node juego/generar.js <forever-db> <datos> <salida>
// Fuente: https://github.com/foreverfraddons/forever-db (GPL-3.0; incluye Drop Tables, CC BY-SA 4.0). Ver CREDITOS.md.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { leerLua } = require('./lua.js')
const [, , BASE, DATOS, SALIDA] = process.argv
const QUIERO = 'npc item drop odrop seen skin gold gnode resp rarenpc recipe rmade vend vendx vlim vp iprice idis dloot deskill nfac ind spw spm umaa umap zbord spf hol feed obj meta nevent treasure'.split(' ')

function cargar(dir) {
  const T = {}
  for (const f of fs.readdirSync(dir).filter(x => /^ForeverDB(_\d+)?\.lua$/.test(x)).sort()) {
    const s = fs.readFileSync(path.join(dir, f), 'utf8'); let tabla = null, i = 0
    while (i < s.length) {
      let e = s.indexOf('\n', i); if (e < 0) e = s.length; const c = s.charCodeAt(i)
      if (c === 68 || c === 59) {
        const l = s.slice(i, Math.min(e, i + 200)); let m = /^;\(function\(\) local t = \w+\.(\w+)/.exec(l)
        if (m) tabla = m[1]; else if ((m = /^D\.(\w+) = \{/.exec(l)) && QUIERO.includes(m[1])) T[m[1]] = leerLua(s, i + m[0].length - 1)[0]
      } else if (c === 116 && tabla && QUIERO.includes(tabla)) {
        const m = /^t\[(?:(-?\d+)|"([^"]*)")\]=/.exec(s.slice(i, i + 120))
        if (m) (T[tabla] ??= {})[m[1] ?? m[2]] = leerLua(s, i + m[0].length)[0]
      }
      i = e + 1
    }
  }
  return T
}
const T = cargar(path.join(BASE, 'ForeverDB'))
for (const [k, n] of Object.entries({ npc: 5000, item: 9000, drop: 3000, seen: 1000, gnode: 100, recipe: 1500, spw: 5000, zbord: 40, umaa: 40, spf: 3 })) if (!T[k] || Object.keys(T[k]).length < n) throw new Error('La base vino incompleta: falta ' + k)
// nombres del cliente en español latino, que es el que usan los servidores de America
const ES = {}
for (const f of fs.readdirSync(path.join(BASE, 'ForeverDB_Locales')).filter(x => /\.lua$/.test(x))) {
  let t = null
  for (const l of fs.readFileSync(path.join(BASE, 'ForeverDB_Locales', f), 'utf8').split('\n')) {
    let m = /^;\(function\(\).*local t = \w+\.loc\["(\w+)"\]\["(\w+)"\]/.exec(l)
    if (m) { t = m[1] === 'esMX' && ['item', 'npc', 'obj', 'uimap', 'taxi', 'holname'].includes(m[2]) ? ES[m[2]] ??= {} : null; continue }
    if (t && (m = /^t\[(?:(-?\d+)|"([^"]*)")\]="/.exec(l))) t[m[1] ?? m[2]] = leerLua(l, m[0].length - 1)[0]
  }
}
for (const k of ['item', 'npc', 'obj', 'uimap']) if (Object.keys(ES[k] || {}).length < 40) throw new Error('Faltan los nombres en español: ' + k)
const es = (t, i, en) => { const n = ES[t]?.[i]; return n && n !== en ? n : 0 }
const lista = v => Array.isArray(v) ? v : Object.keys(v || {}).sort((a, b) => a - b).map(k => v[k])
const nom = i => T.item[i]?.[0], num = x => +x || 0

// ---------- precios de hoy, solo para elegir que vale la pena guardar
const HOY = {}
try {
  const hs = fs.readdirSync(path.join(DATOS, 'h')).sort()
  for (const l of zlib.gunzipSync(fs.readFileSync(path.join(DATOS, 'h', hs.at(-1)))).toString().split('\n').slice(1)) { const r = l.split(',').map(Number); if (r[4]) HOY[r[0]] = r[2] }
} catch (e) { console.log('sin precios:', e.message) }
const EN_SUBASTA = new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(DATOS, 'objetos.json'), 'utf8'))))
const VENDE = i => num(lista(T.iprice[i])[1])            // lo que paga un vendedor, si se sabe

// ---------- mapas
const CAJA = {}; for (const u of Object.values(T.umaa)) { const a = lista(u); if (!CAJA[a[0]] && T.spf.ZoneNames[a[0]]) CAJA[a[0]] = { mapa: a[1], x0: a[7], y0: a[8], x1: a[10], y1: a[11] } }
const ZONAS = {}
for (const z of Object.values(T.zbord)) {
  if (!CAJA[z.ui]) continue
  let area = 0; for (const l0 of lista(z.w)) { const l = lista(l0); let s = 0; for (let i = 0; i < l.length; i += 2) { const j = (i + 2) % l.length; s += l[i] * l[j + 1] - l[j] * l[i + 1] } area += s / 2 }
  const lv = T.spf.Zones[z.ui] || {}
  ZONAS[z.ui] = { n: T.spf.ZoneNames[z.ui], e: es('uimap', z.ui, T.spf.ZoneNames[z.ui]), lo: lv.low || 0, hi: lv.high || 0, km: +(Math.abs(area) * .836e-6).toFixed(2), b: lista(z.m).map(lista).filter(l => l.length >= 16), w: lista(z.w).map(lista), v: [] }
}
const aMapa = (ui, x, y) => { const c = CAJA[ui]; return [Math.round((c.y1 - y) / (c.y1 - c.y0) * 1000), Math.round((c.x1 - x) / (c.x1 - c.x0) * 1000)] }
function dentro(loops, x, y) { let d = false; for (const l of loops) for (let i = 0, j = l.length - 2; i < l.length; j = i, i += 2) if ((l[i + 1] > y) !== (l[j + 1] > y) && x < (l[j] - l[i]) * (y - l[i + 1]) / (l[j + 1] - l[i + 1]) + l[i]) d = !d; return d }
function zonaDe(mapa, x, y) {
  for (const ui in ZONAS) { const c = CAJA[ui]; if (c.mapa === mapa && x >= c.x0 && x <= c.x1 && y >= c.y0 && y <= c.y1 && dentro(ZONAS[ui].w, x, y)) return ui }
  return null
}
// lugares donde aparece algo: {ui: [[x, y], ...]} en milesimas del mapa
function lugares(clave) {
  const o = {}
  for (const g of lista(T.spw[clave])) { const l = lista(g), m = l[0]; for (let i = 1; i + 1 < l.length; i += 2) { const z = zonaDe(m, l[i], l[i + 1]); if (z) (o[z] ??= []).push(aMapa(z, l[i], l[i + 1])) } }
  for (const [ui, l0] of Object.entries(T.spm[clave] || {})) if (ZONAS[ui]) { const l = lista(l0); for (let i = 0; i + 1 < l.length; i += 2) (o[ui] ??= []).push([l[i], l[i + 1]]) }
  for (const z in o) { const v = {}; o[z] = o[z].filter(([x, y]) => { const k = (x >> 2) + '_' + (y >> 2); return x >= 0 && y >= 0 && x <= 1000 && y <= 1000 && !v[k] && (v[k] = 1) }); if (!o[z].length) delete o[z] }
  return o
}
for (const [id, t] of Object.entries(T.spf.TaxiNodes)) if (t.faction !== 'Alliance') { const z = zonaDe(t.map, t.x, t.y), n = t.name.split(',')[0], e = es('taxi', id, 0) || es('taxi', t.name, 0); if (z) ZONAS[z].v.push([n, e ? e.split(',')[0] : 0, ...aMapa(z, t.x, t.y)]) }

// ---------- hierbas, vetas y cardumenes
const TIPOS = [], idx = {}, pool = {}
for (const [o, g] of Object.entries(T.gnode)) {
  const n = lista(T.obj[o])[0] || T.obj[o]; if (typeof n !== 'string' || g.k === 'f' && !g.z || /^School of (Fish|Tastyfish)$/.test(n)) continue
  const c = g.k + ' ' + n.replace(/^Ooze Covered /, ''), k = idx[c] ??= TIPOS.push({ k: g.k, n: n.replace(/^Ooze Covered /, ''), e: es('obj', o, n), sk: 0, i: {}, a: 0, s: {}, p: {} }) - 1, t = TIPOS[k]
  t.sk = Math.max(t.sk, num(g.sk)); for (const i of lista(g.i)) t.i[i] = 1
  for (const [i, dn] of Object.entries(T.seen['o' + o] || {})) { const [d, m] = lista(dn), s = t.s[i] ??= [0, 0]; s[0] += d; s[1] += m; t.a = Math.max(t.a, s[1]) }
  const L = lugares('o' + o); for (const z in L) (t.p[z] ??= []).push(...L[z])
  if (g.k === 'f') for (const [i, l] of Object.entries(T.odrop)) { const a = lista(l); for (let j = 0; j < a.length; j += 2) if (a[j] === +o) t.s[i] = [a[j + 1], 10000] }
}
const PIDE = { 'Heavy Thorium Vein': 275, Demonsage: 285, Marefoil: 285, 'Poor Copper Vein': 1, 'Wilted Peacebloom': 1, 'Stunted Silverleaf': 1 }
for (const t of TIPOS) if (!t.sk && t.k !== 'f') t.sk = PIDE[t.n] ?? 275      // sin dato: se supone de los altos
for (const t of TIPOS) for (const [i, [d, m]] of Object.entries(t.s)) if (t.k !== 'f') { const q = pool[i] ??= [0, 0]; q[0] += Math.min(d, m); q[1] += m }
const SECUND = /Seeds$|^Root Sample$|Rosecap|Stranglevine|Frilled Lichen|Death Lotus|Fel Creep|Bloodvine|Ring of|Hoop of|Wildvine|Black Lotus|Swiftthistle/
const nodos = { tipos: [], p: {} }
for (const t of TIPOS) {
  const zs = Object.entries(t.p).filter(([, l]) => l.length); if (!zs.length) continue
  const nPrincipal = t.k === 'h' ? t.n.replace(/^(Wilted|Stunted) /, '') : t.k === 'm' ? t.n.replace(/^(Small|Rich|Heavy|Poor|Hakkari) /, m => m === 'Heavy ' ? m : '').replace(/ (Mineral Vein|Vein|Deposit)$/, ' Ore') : null
  const it = Object.keys(t.i).concat(Object.keys(t.s)).filter((x, i, a) => a.indexOf(x) === i && EN_SUBASTA.has(x)).map(i => {
    const principal = nom(i) === nPrincipal, s = t.s[i], g = pool[i]
    if (t.k === 'f') return s ? [+i, +(s[0] / s[1]).toFixed(3), 2] : null
    if (principal) return [+i, 1, 0]
    if (t.k === 'h' && /Ring of|Hoop of|Fel Creep|Bloodvine/.test(nom(i))) return null
    if (s && s[1] >= 30) return [+i, +(s[0] / s[1]).toFixed(4), 1]
    return g && g[1] >= 20 ? [+i, +(g[0] / g[1]).toFixed(4), 2] : null             // 2 = tasa del grupo, no de esta planta
  }).filter(Boolean).sort((a, b) => b[1] - a[1]).slice(0, 10)
  if (!it.length || t.k !== 'f' && it[0][2]) continue
  const k = nodos.tipos.push({ k: t.k, n: t.n, e: t.e, s: t.sk, i: it, m: t.a }) - 1
  for (const [z, l] of zs) { const v = {}; const u = l.filter(([x, y]) => { const c = (x >> 2) + '_' + (y >> 2); return !v[c] && (v[c] = 1) }); (nodos.p[z] ??= []).push([k, ...u.flat()]) }
}

// ---------- mobs: los que se pueden matar en el mundo abierto y dejan algo
const porMob = {}
for (const [i, l0] of Object.entries(T.drop)) { const l = lista(l0); for (let j = 0; j + 1 < l.length; j += 2) if (l[j + 1] > 0) (porMob[l[j]] ??= {})[i] = l[j + 1] / 1e4 }
const piel = {}; for (const [i, l0] of Object.entries(T.skin)) { const l = lista(l0); for (let j = 0; j + 1 < l.length; j += 2) (piel[l[j]] ??= {})[i] = l[j + 1] / 1e4 }
const MOBS = []
for (const [id, n0] of Object.entries(T.npc)) {
  const n = Array.isArray(n0) ? n0 : [n0[1], n0[2], n0[3], n0[4], n0[5]], lo = num(n[2]), hi = num(n[3]) || lo, rk = num(n[4])
  if (!n[0] || lo < 5 || hi > 63 || rk > 1 || T.ind['c' + id] || T.nevent?.[id] || /H/.test(T.nfac[id] || '') || T.rarenpc[id] || /\[|Dummy|Trigger|\(|Spirit$/.test(n[0])) continue
  const L = lugares('c' + id), z = Object.entries(L).sort((a, b) => b[1].length - a[1].length)[0]; if (!z || z[1].length < 3) continue
  const D = { ...porMob[id] }, S = T.seen['c' + id] || {}; let cuerpos = 0
  for (const [i, dn] of Object.entries(S)) { const [d, m] = lista(dn); cuerpos = Math.max(cuerpos, m); if (m >= 20) D[i] = d / m }
  const oro = lista(T.gold[id]); if (num(oro[3]) > cuerpos) cuerpos = num(oro[3])
  const it = Object.entries(D).filter(([i, p]) => T.item[i] && p >= .004 && (HOY[i] || VENDE(i))).map(([i, p]) => { const dn = lista(S[i] || []); return [+i, +p.toFixed(4), num(dn[1]) || -1, p * Math.max(HOY[i] || 0, VENDE(i))] })
    .sort((a, b) => b[3] - a[3]).slice(0, 14).map(x => x.slice(0, 3))
  const pl = Object.entries(piel[id] || {}).filter(([i, p]) => HOY[i] && p >= .01 && /(Leather|Hide|Hides|Scale|Scales|Skin|Fur|Pelt|Shell|Carapace|Chitin)\b/i.test(nom(i) || '')).map(([i, p]) => [+i, +Math.min(p, 3).toFixed(3)]).sort((a, b) => b[1] * HOY[b[0]] - a[1] * HOY[a[0]]).slice(0, 5)
  if (!it.length && !pl.length) continue
  // campamento: el punto con mas compañeros a mano
  const P = z[1], c = CAJA[z[0]], ex = (c.y1 - c.y0) / 1000, ey = (c.x1 - c.x0) / 1000; let mejor = [0, P[0]]
  for (const p of P.length > 260 ? P.filter((_, i) => i % Math.ceil(P.length / 260) === 0) : P) { let k = 0; for (const q of P) if (Math.hypot((p[0] - q[0]) * ex, (p[1] - q[1]) * ey) < 180) k++; if (k > mejor[0]) mejor = [k, p] }
  MOBS.push({ id: +id, n: n[0], lo, hi, e: rk === 1 ? 1 : 0, z: +z[0], x: mejor[1][0], y: mejor[1][1], c: mejor[0], t: P.length, o: oro.length ? num(oro[0]) : null, m: cuerpos, i: it, p: pl, r: num(T.resp['c' + id]) || null, f: /A/.test(T.nfac[id] || '') ? 1 : 0, P })
}
// los que viven juntos se farmean juntos: misma zona, mismo apellido (animales) o mismo nombre (bandas)
const GEN = new Set('Young Elder Great Greater Lesser Old Savage Dark Black White Red Giant Wild Enraged Adult Large Small Mature Ancient Deep Sand Blood Stone Ice Fire Shadow'.split(' ')), OFI = /^(Warrior|Shaman|Mystic|Priest|Priestess|Scout|Hunter|Mage|Warlock|Oracle|Brute|Overseer|Digger|Miner|Worker|Guard|Captain|Champion|Berserker|Raider|Seer|Witch|Doctor|Axe|Thrower|Headhunter|Taskmaster|Mauler|Marauder|Wrangler|Windchaser|Stormer|Outrunner|Scavenger|Forager|Hoplite|Sorceress|Enchantress|Tidehunter|Coastrunner|Puddlejumper|Muckdweller)$/
const par = MOBS.map((_, i) => i), raiz = i => par[i] === i ? i : par[i] = raiz(par[i]), une = {}
MOBS.forEach((m, i) => {
  const w = m.n.split(' '), a = w[0], b = w.at(-1), ks = []
  if (w.length > 1 && !GEN.has(a) && a.length > 3) ks.push('a' + a); if (w.length > 1 && !OFI.test(b)) ks.push('b' + b); if (w.length === 1) ks.push('b' + a)
  for (const k of ks) { const c = m.z + k + (m.e ? 'e' : ''); for (const j of une[c] || []) { const o = MOBS[j], q = CAJA[m.z]; if (Math.abs(o.lo - m.lo) <= 4 && Math.hypot((o.x - m.x) * (q.y1 - q.y0) / 1000, (o.y - m.y) * (q.x1 - q.x0) / 1000) < 520) { par[raiz(i)] = raiz(j); break } } (une[c] ??= []).push(i) }
})
const G = {}; MOBS.forEach((m, i) => (G[raiz(i)] ??= []).push(m))
const mobs = Object.values(G).map(g => {
  g.sort((a, b) => b.c - a.c); const W = g.reduce((s, m) => s + m.c, 0), it = {}, pl = {}; let oro = 0, wo = 0
  for (const m of g) { const w = m.c / W; for (const [i, p, s] of m.i) { const e = it[i] ??= [0, 0, 0]; e[0] += p * w; if (s > 0) e[1] += s; else e[2] = 1 } for (const [i, p] of m.p) pl[i] = (pl[i] || 0) + p * w; if (m.o != null) { oro += m.o * m.c; wo += m.c } }
  const pts = g.flatMap(m => m.P); const paso = Math.ceil(pts.length / 70)
  return [g[0].r || 0, Math.min(...g.map(m => m.lo)), Math.max(...g.map(m => m.hi)), g[0].e, g[0].z, g[0].x, g[0].y, W, wo ? Math.round(oro / wo) : null, g.reduce((s, m) => s + m.m, 0),
    Object.entries(it).map(([i, [p, s, b]]) => [+i, +p.toFixed(4), s < 20 && b ? -1 : s]).sort((a, b) => b[1] * Math.max(HOY[b[0]] || 0, VENDE(b[0])) - a[1] * Math.max(HOY[a[0]] || 0, VENDE(a[0]))).slice(0, 14),
    Object.entries(pl).map(([i, p]) => [+i, +p.toFixed(3)]), g.slice(0, 8).map(m => [m.id, m.n, es('npc', m.id, m.n), m.lo, m.hi]), pts.filter((_, i) => i % paso === 0).flat()]
}).filter(m => m[7] >= 4)

// ---------- recetas
const CANT = JSON.parse(fs.readFileSync(path.join(__dirname, 'cantidades.json'), 'utf8'))
const PROF = { 129: 'auxilios', 164: 'herreria', 165: 'peleteria', 171: 'alquimia', 182: 'herboristeria', 185: 'cocina', 186: 'mineria', 197: 'sastreria', 202: 'ingenieria', 333: 'encantamiento', 356: 'pesca', 393: 'desuello' }
const recetas = []
for (const [s, r] of Object.entries(T.recipe)) {
  if (!PROF[r.s] || !r.m || !r.re || !nom(r.m)) continue
  const horda = lista(r.t).some(n => /H/.test(T.nfac[n] || 'AH'))
  // sin nivel conocido (figura 1 pero recien amarillea alto): se toma el amarillo, para no recomendarla antes de tiempo
  recetas.push([+s, PROF[r.s], num(r.l) <= 1 && num(r.y) > 70 ? num(r.y) : num(r.l), num(r.y), num(r.g), num(r.r), +r.m, CANT[s] || 1, Object.entries(r.re).map(([i, n]) => [+i, n]), lista(r.i), horda ? 1 : 0])
}

// ---------- vendedores: reactivos sin limite, y objetos con poca cantidad que valen mas en la subasta
const FAVOR = new Set([263384, 242498, 254695]), npcs = {}, ilim = {}, lim = []
const precioEn = (n, i) => { const v = T.vendx[n]?.[i]; if (v?.p) return v.p / (v.s || 1); const p = lista(T.vp[n]?.[i] || []); if (p[0]) return p[0] / (p[1] || 1); return num(lista(T.iprice[i])[0]) }
const quien = n => { if (npcs[n]) return true; const L = lugares('c' + n), z = Object.entries(L)[0], a = T.npc[n]; if (!a) return false; const en = Array.isArray(a) ? a[0] : a[1]; npcs[n] = [en, es('npc', n, en), z ? +z[0] : 0, z ? z[1][0][0] : 0, z ? z[1][0][1] : 0, T.nfac[n] || 'AH']; return true }
const reac = new Set(recetas.flatMap(r => r[8].map(x => String(x[0]))))
for (const [i, l] of Object.entries(T.vend)) for (const n of lista(l)) {
  if (FAVOR.has(n) || !/H/.test(T.nfac[n] || 'AH')) continue
  const p = precioEn(n, i); if (!p) continue
  const li = lista(T.vlim[n]?.[i] || [])
  if (li.length) { if (EN_SUBASTA.has(i) && quien(n)) lim.push([n, +i, li[0], li[1], Math.round(p)]) }
  else { if (reac.has(i) || EN_SUBASTA.has(i)) ilim[i] = Math.min(ilim[i] ?? 1e12, p); if (/^(Recipe|Pattern|Plans|Schematic|Formula|Manual)/.test(nom(i) || '') && EN_SUBASTA.has(i) && quien(n)) lim.push([n, +i, 0, 0, Math.round(p)]) }
}

// ---------- objetos: solo los que aparecen en algun lado
const usa = new Set(EN_SUBASTA); recetas.forEach(r => { usa.add(String(r[6])); r[8].forEach(x => usa.add(String(x[0]))); r[9].forEach(x => usa.add(String(x))) })
nodos.tipos.forEach(t => t.i.forEach(x => usa.add(String(x[0])))); mobs.forEach(m => m[10].concat(m[11]).forEach(x => usa.add(String(x[0]))))
const objetos = {}
for (const i of usa) { const a = T.item[i]; if (!a) continue; const l = Array.isArray(a) ? a : Array.from({ length: 13 }, (_, k) => a[k + 1] ?? null); objetos[i] = [l[0], l[1] ?? 1, l[2] || 0, l[3] || 0, l[4] ?? 15, l[6] || 0, l[7] || 0, T.idis[i] || 0, VENDE(i), es('item', i, l[0])] }

// ---------- de donde sale cada cosa (para la ficha del objeto)
const fuentes = {}
for (const i of EN_SUBASTA) {
  const l = lista(T.drop[i]), o = []
  for (let j = 0; j + 1 < l.length && o.length < 40; j += 2) { const n = T.npc[l[j]]; if (!n || l[j + 1] <= 0) continue; const a = Array.isArray(n) ? n : [n[1], 0, n[3], n[4], n[5]], dn = lista(T.seen['c' + l[j]]?.[i] || []); o.push([a[0], num(a[2]), num(a[3]), num(a[4]), T.ind['c' + l[j]] ? 1 : 0, +(l[j + 1] / 100).toFixed(2), num(dn[1]), l[j]]) }
  if (!o.length) continue
  o.sort((a, b) => b[5] - a[5]); fuentes[i] = o.slice(0, 8).map(m => { const L = m[4] ? {} : lugares('c' + m[7]), z = Object.entries(L).sort((a, b) => b[1].length - a[1].length)[0]; return [m[0], es('npc', m[7], m[0]), ...m.slice(1, 7), z ? +z[0] : 0, z ? z[1][0][0] : 0, z ? z[1][0][1] : 0] })
}

// ---------- calendario y novedades
const fecha = p => { const a = (p >>> 24) & 31, m = (p >>> 20) & 15, d = (p >>> 14) & 63; return [a === 31 ? 0 : 2000 + a, m + 1, d + 1] }
const eventos = Object.entries(T.hol).map(([i, h]) => [i, lista(h)]).filter(([, h]) => h[0] && num(lista(h[6])[0])).map(([i, h]) => [h[0], es('holname', i, h[0]), lista(h[6])[0], lista(h[7]).map(fecha).filter(f => f[2] <= 31)])
const limpia = o => { const x = { ...o }; for (const k of ['intro', 'title', 'run', 'risk']) if (typeof x[k] !== 'string') delete x[k]; return x }
const feed = T.feed || {}, noticias = { fecha: feed.date || null, eco: lista(feed.eco).map(limpia), blue: lista(feed.blue).map(limpia) }

fs.mkdirSync(SALIDA, { recursive: true })
for (const z of Object.values(ZONAS)) delete z.w
const out = { zonas: ZONAS, nodos, mobs, recetas, vendedores: { npcs, ilim, lim }, objetos, fuentes, desencantar: { tablas: T.dloot, skill: T.deskill }, noticias, eventos }
// control: si algo viene muy flaco, mejor quedarse con lo de ayer
const MIN = { zonas: 40, mobs: 500, recetas: 1500, objetos: 5000, fuentes: 1500 }
for (const [k, n] of Object.entries(MIN)) if (Object.keys(out[k]).length < n) throw new Error('Muy pocos datos en ' + k + ': ' + Object.keys(out[k]).length)
if (nodos.tipos.length < 40) throw new Error('Muy pocos nodos')
for (const [k, v] of Object.entries(out)) { const s = JSON.stringify(v); fs.writeFileSync(path.join(SALIDA, k + '.json'), s); console.log(k, Array.isArray(v) ? v.length : Object.keys(v).length, Math.round(s.length / 1024) + ' KB', Math.round(zlib.gzipSync(s).length / 1024) + ' KB gz') }
fs.writeFileSync(path.join(SALIDA, 'meta.json'), JSON.stringify({ t: Math.floor(Date.now() / 1000), base: T.meta?.build || null }))

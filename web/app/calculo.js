// Todas las cuentas de la app, sin nada de pantalla: así se pueden probar solas y las usa también el resumen para Claude.
export const CLASES = ['cazador', 'mago', 'druida', 'picaro', 'brujo', 'guerrero', 'chaman', 'paladin', 'sacerdote']
export const JUNTAR = ['herboristeria', 'mineria', 'desuello', 'pesca']
export const FABRICAR = ['alquimia', 'herreria', 'peleteria', 'sastreria', 'encantamiento', 'ingenieria', 'cocina', 'auxilios']
// Muertes por hora sostenidas (con descansos) contra mobs del mismo nivel, uno por uno. Medidas con pícaro y druida; el resto, relativo.
export const RITMO = { cazador: 85, mago: 78, druida: 85, picaro: 90, brujo: 75, guerrero: 62, chaman: 65, paladin: 55, sacerdote: 55 }
const MULTI = { h: 3.8, m: 3 }                    // hierbas por planta (medido tras el parche del 17/12) y menas por veta (estimado)
const NODOS = { base: 40, dens: 0, exp: .27 }     // nodos por hora según qué tan cargada está la zona; se calibra con Swamp of Sorrows
const SWAMP = 1435
export const DEPOSITO = { 2: .05, 8: .20, 24: .60 }

const min = Math.min, max = Math.max
export const tope = (a, b, x) => max(a, min(b, x))

export function preparar(D) {
  const G = { ...D, I: new Map(), hoy: D.precios.ts, corte: D.precios.corte, corteN: .15 }
  for (const [id, o] of Object.entries(D.objetos)) G.I.set(+id, { id: +id, en: o[0], es: o[1] || o[0], g: o[2], q: o[3], il: o[4], rq: o[5], cl: o[6], sl: o[7], ic: o[8], dt: o[9], v: o[10] || 0, min: null, mkt: null, qty: 0, ref: null, dias: 0, spd: null, p24: null, p7: null, nmin: null, nmkt: null, nqty: 0, nspd: null, vs: null, c24: null, c7: null })
  for (const f of D.precios.f) {
    const x = G.I.get(f[0]); if (!x) continue
    ;[, x.min, x.mkt, x.qty, x.ref, x.dias, x.spd, x.p24, x.p7, x.nmin, x.nmkt, x.nqty, x.nspd] = f
    x.vs = x.ref && x.mkt ? x.mkt / x.ref - 1 : null; x.c24 = x.p24 && x.mkt ? x.mkt / x.p24 - 1 : null; x.c7 = x.p7 && x.mkt ? x.mkt / x.p7 - 1 : null
  }
  if (D.nodos && D.zonas) { const z = D.zonas[SWAMP], l = D.nodos.z[SWAMP] || []; NODOS.dens = l.filter(n => D.nodos.tipos[n[0]].k === 'h').reduce((s, n) => s + n[1], 0) / (z?.km || 1) || 1 }
  if (D.recetas) { G.porProducto = new Map(); D.recetas.forEach((r, i) => { let l = G.porProducto.get(r[6]); if (!l) G.porProducto.set(r[6], l = []); l.push(i) }) }
  G.memo = new Map()
  return G
}

// ---------- precios
// Precio de venta prudente: ni un pico de hoy ni una publicación suelta demasiado barata.
export function venta(x) { if (!x) return 0; const m = x.mkt ?? x.ref; return m == null ? 0 : min(m, x.ref ?? m, x.p24 && x.p24 < m * .85 ? x.p24 : m) }
export const neto = (G, x) => venta(x) * (1 - G.corte)
// Lo que de verdad te deja una unidad si juntás n: lo que no se llega a vender termina en el vendedor.
export function vendible(x, n = 1) { const s = x.spd ?? (x.qty > 5 ? 2 : .3); return 1 - Math.exp(-s * .6 / max(n, .3)) }
export function deja(G, x, n = 1) { if (!x) return 0; const a = neto(G, x), v = x.v || 0; if (a <= v) return v; const f = vendible(x, n); return a * f + v * (1 - f) }
export const via = (G, x) => neto(G, x) > (x.v || 0) * 1.02 ? 'subasta' : x.v ? 'vendedor' : 'nada'
export const deposito = (x, n, h) => Math.floor((x.v || 0) * n * DEPOSITO[h])

// Lo que cuesta conseguir una unidad: subasta, vendedor sin límite o fabricarlo uno mismo.
export function costo(G, id, pj, nivel = 0) {
  const x = G.I.get(id), a = [], np = G.vendedores?.ilim[id]
  if (np) a.push([np, 'npc']); if (x?.mkt) a.push([max(x.min, min(x.mkt, x.ref ?? x.mkt * 1.5)), 'subasta'])
  if (nivel < 2 && G.porProducto) for (const i of G.porProducto.get(id) || []) {
    const r = G.recetas[i], sk = pj?.prof?.[r[1]]; if (!sk || sk < r[2] || G.fijos.cd[r[0]]) continue
    let c = 0; for (const [q, n] of r[8]) { const y = costo(G, q, pj, nivel + 1); if (!y) { c = 0; break } c += y[0] * n } if (c) a.push([c / r[7], 'fabricar', i])
  }
  return a.length ? a.sort((p, q) => p[0] - q[0])[0] : null
}

// ---------- matar mobs
export const pideDesuello = l => l <= 10 ? 1 : l <= 20 ? (l - 10) * 10 : l * 5
const nivelF = d => d >= 0 ? min(1.35, 1 + .045 * d) : max(0, 1 + .13 * d)
export function ritmoMobs(pj, m) {
  const lo = m[1], hi = m[2], elite = m[3], d = pj.nivel - (lo + hi) / 2
  if (pj.nivel < hi - 2 || (elite && d < 9)) return 0
  let k = RITMO[pj.clase] * nivelF(d) * (pj.nivel < 20 ? .9 : 1) * (pj.ritmo || 1)
  if (elite) k *= .4
  const resp = m[0] || 330, hay = m[7]
  return min(k * (hay < 8 ? .7 : hay < 14 ? .88 : 1), hay * 3600 / resp * .8)
}
// Equipo, recetas, bolsas, cajas y rarezas: caen de vez en cuando, no se puede contar con eso.
const esAzar = x => x.q > 0 && (x.cl === 2 || x.cl === 4 || x.cl === 9 || x.cl === 1 || x.cl === 15 || x.q >= 3 || /^(Waylaid|Scroll: |Libram)/.test(x.en))
export function granjaMobs(G, pj, i, horas = 1) {
  const m = G.mobs[i], k = ritmoMobs(pj, m); if (!k) return null
  const n = k * horas, it = []; let fijo = (m[8] || 0) * n, moneda = fijo, suerte = 0
  // Una tasa vista en 5 cuerpos no vale lo mismo que una vista en 500: se achica según la muestra, y mucho más si es equipo o recetas.
  const suma = (id, p0, muestra, piel) => {
    const x = G.I.get(id); if (!x) return; const azar = !piel && esAzar(x), p = piel || muestra < 0 ? p0 : p0 * muestra / (muestra + (azar ? 150 : 12)), u = p * n, c = deja(G, x, u) * u
    if (c <= 0) return; it.push({ x, u, c, p, muestra, piel, azar, via: via(G, x) }); if (azar) suerte += c; else fijo += c
  }
  for (const [id, p, s] of m[10]) suma(id, p, s, 0)
  const sk = pj.prof?.desuello || 0, piel = m[11].length && sk >= pideDesuello(m[1])
  if (piel) for (const [id, p] of m[11]) suma(id, p * (sk >= pideDesuello(m[2]) ? 1 : .5), 0, 1)
  const t = piel ? .92 : 1, tot = (fijo + min(suerte, fijo * .5)) * t      // desollar lleva su tiempo; la suerte no puede inflar la cuenta
  it.sort((a, b) => a.azar - b.azar || b.c - a.c)
  return { tipo: 'matar', i, z: m[4], xy: [m[5], m[6]], gph: tot / horas, total: tot, moneda: moneda * t, k: k * t, it, suerte: min(suerte, fijo * .5) * t / (tot || 1), muestra: m[9], piel: !!piel, pideDesuello: m[11].length && !piel ? pideDesuello(m[1]) : 0 }
}

// ---------- juntar: hierbas, vetas y pesca
const rapido = pj => pj.nivel >= 60 ? 1.1 : pj.nivel >= 40 ? 1 : pj.clase === 'druida' && pj.nivel >= 30 ? .85 : pj.clase === 'chaman' && pj.nivel >= 20 || pj.clase === 'cazador' && pj.nivel >= 20 ? .78 : .68
// Estas vetas aparecen de vez en cuando en el lugar de otra: los puntos del mapa cuentan mucho menos.
const PESO = { 'Silver Vein': .1, 'Gold Vein': .1, 'Truesilver Deposit': .13, 'Black Lotus': 0 }
// Zonas donde un Horda la pasa mal: 2 = territorio de la Alianza, 1 = muy transitada por ellos
export const ALIANZA = { 1426: 2, 1429: 2, 1432: 2, 1433: 2, 1436: 2, 1438: 2, 1439: 2, 1431: 1, 1437: 1 }
const PROF = { h: 'herboristeria', m: 'mineria', f: 'pesca' }
export function granjaNodos(G, pj, ui, k, horas = 1) {
  const z = G.zonas[ui], sk = pj.prof?.[PROF[k]] || 0; if (!z || !sk) return null
  if (z.lo && pj.nivel < z.lo - (k === 'f' ? 3 : 4)) return null
  const l = (G.nodos.z[ui] || []).map(([t, n]) => [G.nodos.tipos[t], n * (PESO[G.nodos.tipos[t].n] ?? 1), t]).filter(([t, n]) => n && t.k === k && (k === 'f' ? tope(1, 300, z.lo * 5.5) : t.s) <= sk); if (!l.length) return null
  const cant = l.reduce((s, n) => s + n[1], 0); if (cant < 8) return null
  const porHora = k === 'f' ? 55 : tope(8, 60, NODOS.base * (cant / z.km / NODOS.dens) ** NODOS.exp) * rapido(pj) * (pj.ritmoNodos || 1)
  const nodos = porHora * horas, u = new Map()
  for (const [t, n] of l) for (const [id, p, clase] of t.i) {
    const raro = /Black Lotus|Demonsage|Marefoil|Grave Moss|Wildvine|Bloodvine/.test(G.I.get(id)?.en || '')
    const c = nodos * n / cant * (clase === 0 ? (k === 'f' ? p : raro ? 1.5 : MULTI[k]) : p)
    u.set(id, (u.get(id) || 0) + c)
  }
  const it = []; let tot = 0
  for (const [id, n] of u) { const x = G.I.get(id); if (!x) continue; const c = deja(G, x, n) * n; if (c > 0) { it.push({ x, u: n, c, via: via(G, x) }); tot += c } }
  it.sort((a, b) => b.c - a.c); if (!it.length) return null
  return { tipo: k === 'h' ? 'hierbas' : k === 'm' ? 'vetas' : 'pesca', z: +ui, gph: tot / horas, total: tot, nodos: porHora, cant, it, tipos: l.sort((a, b) => b[1] - a[1]).map(x => x[2]), raro: 0 }
}

// ¿Puede andar por esa zona sin que lo maten de un golpe? Las capitales no tienen nivel.
export const accesible = (G, pj, ui) => { const z = G.zonas[ui]; return !!z && ALIANZA[ui] !== 2 && (!z.lo || pj.nivel >= z.lo - 4) }
// Todas las granjas posibles para un personaje, de la que más deja a la que menos.
export function granjas(G, pj, horas = 1) {
  const clave = JSON.stringify([pj.clase, pj.nivel, pj.prof, pj.ritmo, pj.ritmoNodos, horas]); if (G.memo.has(clave)) return G.memo.get(clave)
  const o = []
  G.mobs.forEach((m, i) => { const g = granjaMobs(G, pj, i, horas); if (g && g.gph > 0) o.push(g) })
  for (const ui in G.nodos.z) for (const k of ['h', 'm', 'f']) { const g = granjaNodos(G, pj, ui, k, horas); if (g) o.push(g) }
  o.sort((a, b) => b.gph - a.gph); G.memo.set(clave, o); return o
}

// ---------- comprar y revender
// Recorre las publicaciones de la más barata a la más cara mientras deje la ganancia pedida.
function llenar(ls, netoU, roi, maxU, maxC) { let q = 0, c = 0, top = 0; for (const [u, n] of ls) { if ((netoU - u) / u < roi) break; const t = min(n, Math.floor(maxU - q), Math.floor((maxC - c) / u)); if (t <= 0) break; q += t; c += t * u; top = u } return q ? { q, c, top } : null }
const venta1 = x => min(x.min - 1, x.ref || 1 / 0, x.c24 == null ? 1 / 0 : x.mkt / (1 + x.c24))
export function alertas(x, roi) {
  return [roi > 4 && x.spd < 15 && 'inflado', x.ref && x.min > x.ref * 1.3 && 'pico', x.c24 < -.15 && 'cayo', x.qty > x.spd * 3 && 'oferta', x.spd < 5 && 'lento', x.qty < 3 && 'solo', !x.ref && 'nuevo'].filter(Boolean)
}
const GRAVE = new Set(['inflado', 'pico', 'cayo', 'oferta', 'lento', 'solo'])
// Booty Bay -> Horda
export function rutas(G, { oro, share = .25, roi = .2, tengo = () => 0 }) {
  const o = [], aus = []
  for (const [k, ls] of Object.entries(G.ofertas.rutas || {})) {
    const x = G.I.get(+k); if (!x?.min || !(x.spd >= 1)) continue
    const v = venta1(x), n = v * (1 - G.corte), libre = max(1, Math.floor(x.spd / 3)) - tengo(x.id), p = llenar(ls, n, roi, libre, oro * share); if (!p) continue
    const g = n * p.q - p.c, w = alertas(x, g / p.c), grave = w.some(y => GRAVE.has(y))
    if (!grave) aus.push([g, x, max(p.top, Math.floor(n / (1 + max(roi, .35)))), p.q])
    o.push({ x, ...p, vender: v, gana: g, roi: g / p.c, w, grave, piso: Math.ceil(p.c / p.q / (1 - G.corte)) })
  }
  o.sort((a, b) => a.grave - b.grave || b.gana - a.gana); let gasto = 0, suma = 0, n = 0
  for (const r of o) if (!r.grave && gasto + r.c <= oro) { gasto += r.c; suma += r.gana; n++; r.entra = true }
  return { l: o, gasto, suma, n, aus: aus.sort((a, b) => b[0] - a[0]).slice(0, 40).map(a => a.slice(1)) }
}
// Publicado en la Horda por debajo de su precio habitual
export function inversiones(G, { oro, share = .25, roi = .15 }) {
  const o = []
  for (const [k, ls] of Object.entries(G.ofertas.ofertas)) {
    const x = G.I.get(+k); if (!x?.ref || !x.spd) continue
    const maxU = x.spd * 2, maxC = oro * share; let q = 0, c = 0, best = null
    for (let i = 0; i < ls.length; i++) {
      const [u, n] = ls[i], t = min(n, Math.floor(maxU - q), Math.floor((maxC - c) / u)); if (t <= 0) break
      q += t; c += t * u; const sig = t < n ? u : ls[i + 1]?.[0], s = sig ? min(x.ref, sig - 1) : x.ref, g = s * (1 - G.corte) * q - c
      if (g > 0 && g / c >= roi && (!best || g > best.gana)) best = { q, c, top: u, vender: s, gana: g, roi: g / c }
      if (t < n) break
    }
    if (!best) continue
    const w = [x.spd < 5 && 'lento', x.dias < 7 && 'poco', best.roi > 1 && 'inflado', x.c7 < -.2 && 'cayo'].filter(Boolean); o.push({ x, ...best, w, grave: best.roi > 1 || x.spd < 5 })
  }
  return o.sort((a, b) => a.grave - b.grave || b.gana - a.gana)
}
// Lo que se vende mucho y a veces aparece mal publicado: lista para buscar en vivo con Auctionator
export function cazar(G, { oro, share = .25, tengo = () => 0 }) {
  const l = []
  for (const x of G.I.values()) {
    if (!x.ref || !x.min || x.dias < G.precios.min_dias || !(x.spd >= 15) || x.c24 < -.15 || x.vs > .3) continue
    const v = min(x.ref, x.mkt, x.c24 == null ? 1 / 0 : x.mkt / (1 + x.c24)) * (1 - G.corte), t = Math.floor(v / 1.3), q = min(Math.floor(x.spd / 3) - tengo(x.id), Math.floor(oro * share / t))
    if (t > x.v && t >= 1000 && q >= 1) l.push([(v - t) * x.spd, x, t, q])
  }
  return l.sort((a, b) => b[0] - a[0]).slice(0, 40).map(a => a.slice(1))
}
// Más barato en la subasta que lo que paga cualquier vendedor: ganancia segura
export function alVendedor(G, { oro }) {
  const o = []
  for (const [k, ls] of Object.entries(G.ofertas.ofertas)) { const x = G.I.get(+k); if (!x?.v) continue; let q = 0, c = 0, top = 0; for (const [u, n] of ls) { if (u >= x.v) break; const t = min(n, Math.floor((oro - c) / u)); if (t <= 0) break; q += t; c += t * u; top = u } const g = x.v * q - c; if (g >= 50) o.push({ x, q, c, top, gana: g, roi: g / c }) }
  return o.sort((a, b) => b.gana - a.gana)
}
// Horda -> Booty Bay: allá compran las dos facciones, pero cobra 15%
export function inversas(G, { oro, share = .25, roi = .25 }) {
  const o = []
  for (const [k, ls] of Object.entries(G.ofertas.inversas || {})) {
    const x = G.I.get(+k); if (!x?.nmin || x.nqty < 2 || !(x.nspd >= 1)) continue
    const v = min(x.nmin - 1, x.nmkt), n = v * (1 - G.corteN), p = llenar(ls, n, roi, max(1, Math.floor(x.nspd / 3)), oro * share); if (!p) continue
    const g = n * p.q - p.c; o.push({ x, ...p, vender: v, gana: g, roi: g / p.c, w: [g / p.c > 4 && 'inflado', x.nspd < 3 && 'lento'].filter(Boolean), grave: g / p.c > 4 })
  }
  return o.sort((a, b) => a.grave - b.grave || b.gana - a.gana)
}

// ---------- vendedores con poca cantidad
export function vendedorLimitado(G) {
  const o = []
  for (const [n, id, cant, cada, p] of G.vendedores.lim) {
    const x = G.I.get(id), npc = G.vendedores.npcs[n]; if (!x || !npc) continue
    const h = x.spd > 0 ? neto(G, x) : 0, b = x.nspd > 0 || x.nqty ? min(x.nmkt ?? 0, x.nmin ?? 0) * (1 - G.corteN) : 0
    const mejor = max(h, b * .7), g = (h >= b * .7 ? h : b) - p; if (g < 500 || g / p < .25) continue
    if (!(x.spd >= .3) && !(x.nspd >= .3)) continue
    o.push({ x, n, npc, cant, cada, p, donde: h >= b * .7 ? 'horda' : 'bb', vender: h >= b * .7 ? venta(x) : min(x.nmkt, x.nmin), gana: g, puntaje: g * min(1, max(x.spd || 0, x.nspd || 0)) * (cant || 2), mejor })
  }
  return o.sort((a, b) => b.puntaje - a.puntaje)
}

// ---------- fabricar
export function fabricables(G, pj, { todo = false } = {}) {
  const o = []
  G.recetas.forEach((r, i) => {
    const sk = pj?.prof?.[r[1]] || 0; if (!todo && (!sk || sk < r[2])) return
    const x = G.I.get(r[6]); if (!x || !(x.spd >= .4) || !venta(x)) return
    let c = 0; const re = []; for (const [q, n] of r[8]) { const y = costo(G, q, pj); if (!y) return; c += y[0] * n; re.push({ x: G.I.get(q), n, c: y[0], via: y[1] }) }
    const u = neto(G, x), g = u * r[7] - c; if (g < 100 || g / c < .04) return
    const cd = G.fijos.cd[r[0]]?.[0] || 0, w = [x.vs > .3 && 'pico', x.qty > x.spd * 3 && 'oferta', x.spd < 3 && 'lento', g / c > 3 && 'inflado'].filter(Boolean)
    o.push({ i, x, c, gana: g, roi: g / c, re, cd, dia: cd ? g * min(24 / (cd / 3600), max(1, x.spd / 2)) : g * tope(.2, 40, x.spd * .25 / r[7]), w, sk: r[2], prof: r[1], entrenador: r[10], receta: r[9], cant: r[7], sube: sk ? colorDe(r, sk) : null })
  })
  return o.sort((a, b) => b.dia - a.dia)
}
export const colorDe = (r, sk) => sk < r[2] ? 'roja' : sk < r[3] ? 'naranja' : sk < r[4] ? 'amarilla' : sk < r[5] ? 'verde' : 'gris'
const SUBE = { naranja: 1, amarilla: .75, verde: .25, gris: 0, roja: 0 }
// El camino más barato para subir una profesión, punto por punto, recuperando lo que se vende.
export function subir(G, pj, prof, desde, hasta) {
  const R = G.recetas.filter(r => r[1] === prof), pj2 = { ...pj, prof: { ...pj.prof, [prof]: 0 } }, pasos = [], C = new Map(); let total = 0
  const costoR = r => { if (C.has(r)) return C.get(r); let c = 0, re = 0; for (const [q, n] of r[8]) { const y = costo(G, q, null); if (!y) { C.set(r, null); return null } c += y[0] * n } const x = G.I.get(r[6]); if (x) re = max((x.v || 0), x.spd >= 8 ? neto(G, x) * .75 : 0) * r[7]; const rec = r[10] ? 0 : r[9].length ? min(...r[9].map(i => G.I.get(i)?.min || G.vendedores.ilim[i] || 1 / 0)) : r[2] <= 1 ? 0 : 1 / 0; const o = { bruto: c, neto: max(c - re, c * .05), rec }; C.set(r, o); return o }
  let s = max(1, desde), ult = null; const sabe = new Set()
  while (s < hasta) {
    let mejor = null
    for (const r of R) { if (r[2] > s) continue; const p = SUBE[colorDe(r, s)]; if (!p) continue; const c = costoR(r); if (!c || c.rec === 1 / 0) continue; const e = c.neto / p + (sabe.has(r) ? 0 : c.rec / 20); if (!mejor || e < mejor.e * .97) mejor = { r, e, p, c } }
    if (!mejor) { pasos.push({ falta: true, de: s, a: hasta }); break }
    if (ult?.r !== mejor.r) { if (!sabe.has(mejor.r) && mejor.c.rec) total += mejor.c.rec; sabe.add(mejor.r); pasos.push(ult = { r: mejor.r, de: s, a: s, n: 0, bruto: 0, neto: 0, rec: mejor.c.rec }) }
    const n = 1 / mejor.p; ult.n += n; ult.bruto += mejor.c.bruto * n; ult.neto += mejor.c.neto * n; total += mejor.c.neto * n; s++; ult.a = s
  }
  return { pasos, total, bruto: pasos.reduce((t, p) => t + (p.bruto || 0), 0) }
}

// ---------- desencantar
export function valorPolvo(G, x) { const t = G.desencantar?.tablas[x.dt]; if (!t) return 0; return t.reduce((s, [id, p, a, b]) => { const y = G.I.get(id); return s + p / 1e4 * (a + b) / 2 * (y ? neto(G, y) : 0) }, 0) }
export const pidePolvo = (G, x) => { for (const [l, s] of Object.entries(G.desencantar.skill).sort((a, b) => a[0] - b[0])) if (x.il <= +l) return s; return 300 }
export function paraDesencantar(G, { oro, sk = 0 }) {
  const o = []
  for (const x of G.I.values()) { if (!x.dt || !x.min || (sk && pidePolvo(G, x) > sk)) continue; const v = valorPolvo(G, x), g = v - x.min; if (g > 150 && g / x.min > .15 && x.min <= oro) o.push({ x, valor: v, gana: g, roi: g / x.min }) }
  return o.sort((a, b) => b.gana - a.gana)
}

// ---------- cajas de suministros
export function cajas(G) {
  return Object.entries(G.fijos.cajas).map(([id, [nivel, ps]]) => { const x = G.I.get(+id); const f = ps.map(([q, n]) => { const y = G.I.get(q); return { x: y, n, c: y ? (y.mkt ?? y.ref ?? 1 / 0) * n : 1 / 0 } }).sort((a, b) => a.c - b.c); return { x, nivel, f, vacia: x ? neto(G, x) : 0, llenar: f[0].c } }).filter(c => c.x).sort((a, b) => b.vacia - a.vacia)
}

// ---------- qué profesión conviene
export function mejorProfesion(G, pj) {
  const sk = min(300, pj.nivel * 5), base = granjas(G, { ...pj, prof: {} })[0]?.gph || 0, o = []
  for (const p of ['herboristeria', 'mineria', 'desuello']) { const l = granjas(G, { ...pj, prof: { [p]: p === 'desuello' ? sk : sk } }), m = p === 'desuello' ? l.find(g => g.piel) : l.find(g => g.tipo === (p === 'mineria' ? 'vetas' : 'hierbas')); o.push({ p, gph: m?.gph || 0, g: m, base }) }
  return o.sort((a, b) => b.gph - a.gph)
}

// ---------- cuándo y cómo publicar
export function comoVender(G, x, n = 1) {
  // Un cobre menos que el más barato, salvo que el más barato esté regalado: ese se vende solo en un rato.
  const regalado = x.min && x.mkt && x.min < x.mkt * .7, p = x.min ? (regalado ? x.mkt : x.min) - 1 : 0, a = p * (1 - G.corte), v = x.v || 0, bb = x.nmin && x.nqty >= 2 ? min(x.nmin - 1, x.nmkt) * (1 - G.corteN) : 0
  if (!x.min && !x.ref) return { donde: v ? 'vendedor' : 'nada', cada: v, publicar: 0 }
  if (!x.min) return (x.ref * (1 - G.corte) <= v * 1.03) ? { donde: 'vendedor', cada: v, publicar: 0 } : { donde: 'horda', cada: x.ref * (1 - G.corte), publicar: x.ref, solo: true, horas: 24, dias: x.spd ? n / x.spd : null }
  if (a <= v * 1.03) return { donde: 'vendedor', cada: v, publicar: 0 }
  const h = x.spd >= n * 4 ? 8 : 24, esperar = x.vs != null && x.vs < -.15 && !(x.c7 < -.15)
  return { donde: bb > a * 1.35 && x.nspd >= 1 ? 'bb' : 'horda', cada: a, publicar: Math.floor(p), bb, horas: h, regalado, esperar, dias: x.spd ? n / x.spd : null }
}

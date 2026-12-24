// Buscador de precios y la ficha de cada objeto: a cuánto vender, historia, de dónde sale y para qué sirve.
import * as C from './calculo.js'
import { $, A, V, G, S, L, N, n2, zona, sufijo, pj, avanzado, guardar, mon, plata, num, pct, dia, hace, esc, icono, nombre, fila, chips, vacio, panel, boton, aviso, copiar, ventana, cerrar, prof, pedir, horas, med } from './base.js'
import { textoLista } from './lista.js'
import { lug } from './guia.js'
import { tengo, tituloMobs } from './mision.js'

const GRUPO = () => ({ '': L('Todo', 'Everything'), hierbas: L('Hierbas', 'Herbs'), cueros: L('Cueros', 'Leather'), telas: L('Telas', 'Cloth'), minerales: L('Minerales', 'Metal and stone'), elementales: L('Elementales', 'Elementals'), pesca: L('Pesca', 'Fish'), cocina: L('Cocina', 'Cooking'), encantamiento: L('Encantamiento', 'Enchanting'), consumibles: L('Consumibles', 'Consumables'), equipo: L('Equipo', 'Gear'), recetas: L('Recetas', 'Recipes'), bolsas: L('Bolsas', 'Bags'), materiales: L('Otros materiales', 'Other materials'), otros: L('Otros', 'Other') })
const ORDEN = () => ({ oro: L('Más oro por día', 'Most gold per day'), vs: L('Más caro que siempre', 'Above usual price'), vsb: L('Más barato que siempre', 'Below usual price'), sube: L('Más subió en 24 h', 'Biggest rise in 24 h'), baja: L('Más bajó en 24 h', 'Biggest drop in 24 h'), px: L('Precio más alto', 'Highest price') })
const KEY = { oro: x => x.spd == null ? 0 : x.spd * x.mkt, vs: x => x.vs, vsb: x => x.vs == null ? null : -x.vs, sube: x => x.c24, baja: x => x.c24 == null ? null : -x.c24, px: x => x.mkt }
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
export function buscar(q, n = 60) {
  q = norm(q.trim()); if (!q) return []; const ps = q.split(/\s+/), o = []
  for (const x of G.I.values()) { if (x.min == null && x.ref == null && !x.v) continue; const a = norm(x.en), b = norm(x.es), h = a + ' ' + b; if (!ps.every(p => h.includes(p))) continue; const pal = t => (' ' + t).includes(' ' + q); o.push([(a === q || b === q ? 1e15 : pal(a) || pal(b) ? 1e12 : 0) + (x.min ? 1e10 : 0) + (x.spd || 0), x]) }
  return o.sort((a, b) => b[0] - a[0]).slice(0, n).map(y => y[1])
}
const filaPrecio = x => fila(x, `${x.vs == null ? '' : Math.abs(x.vs) < .1 ? L('precio de siempre', 'usual price') : x.vs > 0 ? `<span class="bien">${pct(x.vs)} ${L('sobre lo habitual', 'above usual')}</span>` : `<span class="mal">${pct(x.vs)} ${L('bajo lo habitual', 'below usual')}</span>`}${x.spd != null ? (x.vs == null ? '' : ', ') + (x.spd < .5 ? L('casi no se vende', 'hardly sells') : num(x.spd) + L(' ventas por día', ' sold per day')) : ''}`, [x.min != null ? [L('ahora', 'now'), mon(x.min, 1)] : x.ref != null ? [L('habitual', 'usual'), mon(x.ref, 1)] : [L('vendedor', 'vendor'), mon(x.v, 1)]])
let lim = 40
const lista = () => {
  const v = S.vista, q = (v.q || '').trim(); let l
  if (q) l = buscar(q, 200); else { const k = KEY[v.o || 'oro']; l = [...G.I.values()].filter(x => x.min != null && (!v.g || x.g === v.g) && k(x) != null && (!/^(vs|sube|baja)/.test(v.o || '') || x.spd >= 5)).sort((a, b) => k(b) - k(a)) }
  if (q && v.g) l = l.filter(x => x.g === v.g)
  return l.length ? `<div class="lista">${l.slice(0, lim).map(filaPrecio).join('')}</div>${l.length > lim ? `<div class="cen" style="padding-top:26px">${boton('masPrecios', L('Ver más', 'Show more'))}</div>` : ''}` : vacio(L('No hay nada con ese nombre en la subasta. Probá con una sola palabra.', 'Nothing with that name at the auction house. Try a single word.'))
}
V.precios = () => {
  const v = S.vista, sel = (k, o) => `<select data-s="${k}">${Object.entries(o).map(([a, t]) => `<option value="${a}"${a === (v[k] || (k === 'o' ? 'oro' : '')) ? ' selected' : ''}>${t}</option>`).join('')}</select>`
  const favs = S.fav.map(k => G.I.get(k)).filter(Boolean)
  return `<section class="placa"><h2>${avanzado() ? L('Precios de la subasta', 'Auction house prices') : L('¿Cuánto vale lo que tengo?', 'What is my loot worth?')}</h2><p class="gris" style="margin:4px 0 12px">${L('Escribí el nombre en inglés o en español.', 'Type the name in English or Spanish.')}</p><input type="search" id="q" value="${esc(v.q || '')}" placeholder="${S.juego === 'es' ? 'Paño de seda' : 'Silk Cloth'}" autocomplete="off" enterkeyhint="search" aria-label="${L('Buscar', 'Search')}">${avanzado() ? `<div class="campos" style="margin-top:10px"><label>${L('Categoría', 'Category')}${sel('g', GRUPO())}</label><label>${L('Orden', 'Sort by')}${sel('o', ORDEN())}</label></div>` : ''}</section>
   ${favs.length && !v.q ? panel(L('Los que seguís', 'Following'), `<div class="lista">${favs.map(filaPrecio).join('')}</div>`) : ''}
   <section class="placa"><header><h2 id="tl">${v.q ? L('Resultados', 'Results') : avanzado() ? ORDEN()[v.o || 'oro'] : L('Lo que más oro mueve hoy', 'What moves the most gold today')}</h2></header><div id="lista">${lista()}</div></section>`
}
export const alBuscar = q => { S.vista.q = q; lim = 40; guardar(); $('#lista').innerHTML = lista(); $('#tl').textContent = q ? L('Resultados', 'Results') : avanzado() ? ORDEN()[S.vista.o || 'oro'] : L('Lo que más oro mueve hoy', 'What moves the most gold today') }
A.masPrecios = () => { lim += 60; $('#lista').innerHTML = lista(); return false }

// ---------- la ficha
let F = null
A.ficha = async id => {
  const x = G.I.get(+id); if (!x) return false
  F = { x, r: 7, n: 1 }; const c = ventana(`<div class="tit">${icono(x)}<div><h2>${nombre(x)}</h2><small>${esc(S.juego === 'es' ? x.en : x.es)}</small></div></div><div id="ficha">${veredicto(x)}${kpis(x)}${venderHtml()}</div><div id="ficha2"><p class="gris">${L('Buscando la historia…', 'Loading history…')}</p></div>`, 'ficha')
  $('.cuerpo', $('#vent')) && c
  const [h, f] = await Promise.all([pedir(`datos/p/${x.id % G.precios.partes}.json?${G.precios.ts}`).catch(() => null), pedir(`datos/f/${x.id % 32}.json?${G.juegoV}`).catch(() => null)])
  if (F?.x !== x) return; F.h = h?.[x.id] || null; F.f = f?.[x.id] || []; $('#ficha2').innerHTML = resto(); if (F.h) grafico(); return false
}
function veredicto(x) {
  if (x.min == null && x.ref == null) return `<p class="nota">${x.v ? L(`No hay en la subasta. Un vendedor te paga ${plata(x.v, 1)}.`, `Not at the auction house. A vendor pays ${plata(x.v, 1)}.`) : L('No hay en la subasta y ningún vendedor lo compra.', 'Not at the auction house, and no vendor buys it.')}</p>`
  if (x.vs == null) return `<p class="nota">${x.min == null ? L('Ahora mismo no hay ninguno publicado: si tenés, ponelo al precio habitual.', 'None listed right now: if you have one, post it at the usual price.') : L(`Todavía no sé si está caro o barato: tengo ${x.dias} días de este objeto.`, `I can’t tell yet if it is cheap or expensive: only ${x.dias} days of data.`)}</p>`
  if (x.vs >= .1) return `<p class="nota"><b class="bien">${L(`Está ${pct(x.vs)} sobre lo habitual.`, `It is ${pct(x.vs)} above usual.`)}</b> ${L('Buen momento para vender, malo para comprar.', 'Good time to sell, bad time to buy.')}</p>`
  if (x.vs <= -.1) return `<p class="nota"><b class="mal">${L(`Está ${pct(x.vs)} respecto de lo habitual.`, `It is ${pct(x.vs)} versus usual.`)}</b> ${x.c7 < -.15 ? L('Viene cayendo hace días: no compres esperando que rebote.', 'It has been falling for days: don’t buy hoping for a rebound.') : L('Si tenés, esperá. Si querés comprar, está barato.', 'If you have some, wait. If you want to buy, it is cheap.')}</p>`
  return `<p class="nota">${L('Está en su precio de siempre.', 'It is at its usual price.')}</p>`
}
const kpis = x => `<div class="kpi" style="margin:14px 0"><div><strong>${mon(x.min, 1)}</strong><small>${L('el más barato ahora', 'cheapest now')}</small></div><div><strong>${mon(x.ref, 1)}</strong><small>${L('precio habitual', 'usual price')}</small></div><div><strong>${num(x.qty)}</strong><small>${L('publicados', 'listed')}</small></div><div><strong>${num(x.spd)}</strong><small>${L('ventas por día, estimadas', 'sold per day, estimated')}</small></div>${x.nmin ? `<div><strong>${mon(x.nmin, 1)}</strong><small>${L('en', 'in')} ${lug('bb')}, ${num(x.nqty)} ${L('publicados', 'listed')}</small></div>` : ''}${x.v ? `<div><strong>${mon(x.v, 1)}</strong><small>${L('paga el vendedor', 'vendor pays')}</small></div>` : ''}</div>`
const venderHtml = () => F.x.min == null && F.x.ref == null ? '' : `<section class="placa" style="margin:12px 0"><h2>${L('Vender lo mío', 'Sell mine')}</h2><div class="fil" style="margin:8px 0 6px"><label style="grid-template-columns:auto 96px;align-items:center;gap:10px;font-size:17px">${L('¿Cuántos tenés?', 'How many do you have?')}<input id="cuantos" type="number" inputmode="numeric" min="1" value="${F.n = Math.max(1, tengo(F.x.id) || F.n)}"></label></div><div id="comoV">${comoV()}</div></section>`
function comoV() {
  const x = F.x, n = F.n, v = C.comoVender(G, x, n), t = []
  if (v.donde === 'vendedor') t.push(`<p>${L('Vendéselo a cualquier vendedor: te da', 'Sell it to any vendor: you get')} <b>${mon(v.cada * n, 1)}</b>. ${L('En la subasta, después de la comisión, te queda menos.', 'At the auction house you would get less after the cut.')}</p>`)
  else if (v.publicar) {
    const [w, d] = x.sl ? [8, v.horas] : [v.horas, v.horas]
    if (v.solo) t.push(`<p>${L('No hay ninguno publicado: sos el único. Poné lo habitual.', 'None listed: you are the only one. Use the usual price.')}</p>`)
    t.push(`<p>${L('Publicalo en la subasta de la Horda a', 'Post it at the Horde auction house at')} <b>${mon(v.publicar, 1)}</b> ${L('cada uno', 'each')}, ${L(`por ${w} horas`, `for ${w} hours`)}. ${L('Te quedan', 'You keep')} <b class="bien">${mon(v.cada * n, 1)}</b> ${L('con la comisión del 5% ya descontada.', 'after the 5% cut.')}</p>`)
    const dep = C.deposito(x, n, w); t.push(`<p class="gris">${dep ? `${L('Depósito:', 'Deposit:')} ${mon(dep, 1)}, ${L('te lo devuelven si se vende.', 'refunded if it sells.')} ` : ''}${v.dias == null ? '' : v.dias < .5 ? L('Se vende en el día.', 'It sells within the day.') : v.dias < 3 ? L('Puede tardar un par de días.', 'It may take a couple of days.') : L(`Hay poca demanda: esa cantidad puede tardar unos ${num(v.dias)} días. Publicá de a poco.`, `Low demand: that many may take about ${num(v.dias)} days. Post a few at a time.`)}</p>`)
    if (v.regalado) t.push(`<p class="nota">${L(`Hay alguno regalado a ${plata(x.min, 1)}. No lo sigas: se vende enseguida y queda tu precio.`, `Someone is giving one away at ${plata(x.min, 1)}. Don’t match it: it will sell right away.`)}</p>`)
    if (v.esperar) t.push(`<p class="nota">${L('Hoy está barato. Si no tenés apuro, guardalo unos días.', 'It is cheap today. If you are not in a hurry, keep it a few days.')}</p>`)
    if (v.donde === 'bb') t.push(`<p class="nota">${L(`En ${lug('bb')} te dejaría ${plata(v.bb)} cada uno, aun cobrando 15%.`, `In ${lug('bb')} you would keep ${plata(v.bb)} each, even with its 15% cut.`)}</p>`)
  }
  return t.join('')
}
export const alContar = n => { if (F) { F.n = Math.max(1, Math.floor(+n) || 1); $('#comoV').innerHTML = comoV() } }

function resto() {
  const x = F.x, h = F.h, o = [], av = avanzado()
  if (h && (h.h?.length > 1 || h.d?.length)) o.push(`<h3>${L('Cómo viene el precio', 'Price history')}</h3><div class="chips" id="rangos">${[[1, '24 h'], [7, L('7 días', '7 days')], [30, L('30 días', '30 days')], [0, L('Todo', 'All')]].map(([n, t]) => `<button class="chip" data-a="rango:${n}" aria-pressed="${F.r === n}">${t}</button>`).join('')}</div><div class="graf" id="graf"></div>`)
  const fu = fuentes(x); if (fu) o.push(`<h3>${L('De dónde sale', 'Where it comes from')}</h3>${fu}`)
  const mas = []
  if (h?.l?.length) { let ac = 0; mas.push(`<h3>${L('Qué hay publicado ahora', 'Listed right now')}</h3><table class="tab"><thead><tr><th>${L('Precio', 'Price')}</th><th>${L('Unidades', 'Units')}</th><th>${L('Acumulado', 'Total')}</th></tr></thead><tbody>${h.l.slice(0, 10).map(([u, n]) => `<tr><td>${mon(u, 1)}</td><td>${num(n)}</td><td>${num(ac += n)}</td></tr>`).join('')}</tbody></table>`) }
  if (h?.v?.length) mas.push(`<h3>${L('Según el sufijo', 'By suffix')}</h3><table class="tab"><tbody>${h.v.slice(0, 14).map(([s, u, n]) => `<tr><td style="text-align:left">${esc(sufijo(s))}</td><td>${mon(u, 1)}</td><td>${num(n)}</td></tr>`).join('')}</tbody></table>`)
  const cu = h && cuando(h); if (cu) mas.push(`<h3>${L('Cuándo conviene', 'Best time')}</h3>${cu}`)
  const us = usos(x); if (us) mas.push(`<h3>${L('Para qué se usa', 'Used in')}</h3>${us}`)
  const anota = `<h3>${L('Anotar una compra para revender', 'Record a purchase to flip')}</h3><form data-f="compra" class="campos"><label>${L('Unidades', 'Units')}<input name="q" type="number" inputmode="numeric" min="1" required></label><label>${L('Pagaste cada uno, en plata', 'Paid each, in silver')}<input name="p" inputmode="decimal" required placeholder="${x.min ? num(x.min / 100, 2) : ''}"></label><button class="btn todo">${L('Anotar compra', 'Record purchase')}</button></form>`
  if (!av) mas.push(anota)
  if (mas.length) o.push(av ? mas.join('') : `<details><summary>${L('Ver más detalles', 'More details')}</summary>${mas.join('')}</details>`)
  const sig = S.fav.includes(x.id)
  if (av) o.push(anota)
  o.push(`<div class="fil" style="margin-top:18px">${boton('seguir:' + x.id, sig ? L('Dejar de seguir', 'Unfollow') : L('Seguir', 'Follow'))}<button class="lnk" data-a="claude:objeto:${x.id}">${L('Preguntarle a Claude', 'Ask Claude')}</button><a class="lnk" href="https://www.wowhead.com/forever/${S.juego === 'es' ? 'mx/' : ''}item=${x.id}" target="_blank" rel="noopener">Wowhead</a></div>`)
  return o.join('')
}
function fuentes(x) {
  const o = [], np = G.vendedores.ilim[x.id], lim = G.vendedores.lim.filter(l => l[1] === x.id).slice(0, 4)
  if (np) o.push(`<p>${L('Lo vende un vendedor sin límite a', 'Sold by a vendor, unlimited, at')} <b>${mon(np, 1)}</b>.</p>`)
  for (const [n, , c, t, p] of lim) { const v = G.vendedores.npcs[n]; if (v) o.push(`<p>${esc(n2(v[0], v[1]))}, ${v[2] ? `${zona(v[2])} ${num(v[3] / 10, 1)}, ${num(v[4] / 10, 1)}` : L('lugar sin confirmar', 'location not confirmed')}: ${mon(p, 1)}${c ? L(`, ${c} cada ${horas(t)}`, `, ${c} every ${horas(t)}`) : ''}.</p>`) }
  const nod = []; G.nodos.tipos.forEach((t, i) => { const y = t.i.find(z => z[0] === x.id); if (y && y[1] >= .02) nod.push([y[1], n2(t.n, t.e), t.s, i]) }); nod.sort((a, b) => b[0] - a[0])
  if (nod.length) { const z = Object.entries(G.nodos.z).map(([u, l]) => [u, l.filter(y => nod.some(k => k[3] === y[0])).reduce((s, y) => s + y[1], 0)]).filter(y => y[1] > 5 && !C.ALIANZA[y[0]]).sort((a, b) => b[1] / (G.zonas[b[0]].km || 9) - a[1] / (G.zonas[a[0]].km || 9)).slice(0, 5); o.push(`<p>${L('Se junta de', 'Gathered from')} <b>${esc([...new Set(nod.slice(0, 3).map(k => k[1]))].join(', '))}</b>${nod[0][2] ? L(` (pide ${nod[0][2]})`, ` (needs ${nod[0][2]})`) : ''}. ${z.length ? L('Donde más hay: ', 'Best zones: ') + z.map(y => esc(zona(y[0]))).join(', ') + '.' : ''}</p>`) }
  if (F.f?.length) o.push(`<div class="lista2">${F.f.slice(0, avanzado() ? 8 : 4).map(([en, es, lo, hi, e, ins, p, n, z, a, b]) => `<div class="ren"><span><b>${esc(n2(en, es))}</b> <small>${lo === hi ? lo : lo + '–' + hi}${e ? L(', élite', ', elite') : ''}${ins ? L(', en calabozo', ', in a dungeon') : z ? ', ' + zona(z) + ' ' + num(a / 10, 1) + ', ' + num(b / 10, 1) : ''}</small></span><span>${p < 1 ? num(p, 1) : num(p)}%${n && n < 20 ? ' <small>' + L('pocas muertes', 'few kills') + '</small>' : ''}</span></div>`).join('')}</div>`)
  const re = (G.porProducto.get(x.id) || []).slice(0, 2).map(i => { const r = G.recetas[i]; let c = 0; for (const [q, n] of r[8]) { const y = C.costo(G, q, pj()); if (!y) { c = 0; break } c += y[0] * n } return `<p>${prof(r[1])} ${r[2]}: ${r[8].map(([q, n]) => `${n} × <button class="lnk" style="padding:0;min-height:0" data-a="ficha:${q}">${esc(N(G.I.get(q)))}</button>`).join(', ')}.${c ? ` ${L('Cuesta', 'Costs')} ${mon(c / r[7], 1)}.` : ''}</p>` }); o.push(...re)
  return o.join('')
}
function usos(x) { const l = G.recetas.filter(r => r[8].some(q => q[0] === x.id)).map(r => [G.I.get(r[6]), r]).filter(y => y[0]?.spd > 1).sort((a, b) => b[0].spd * b[0].mkt - a[0].spd * a[0].mkt).slice(0, 8); return l.length ? `<div class="lista" style="margin:0 -14px">${l.map(([y, r]) => fila(y, `${prof(r[1])} ${r[2]}`, [[L('ahora', 'now'), mon(y.min)]])).join('')}</div>` : '' }

const med1 = a => { a = [...a].sort((p, q) => p - q); return a.length % 2 ? a[a.length >> 1] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2 }
const DIAS = () => L('domingo,lunes,martes,miércoles,jueves,viernes,sábado', 'Sunday,Monday,Tuesday,Wednesday,Thursday,Friday,Saturday').split(',')
const serie = h => (h.d || []).map(([i, ...r]) => [G.precios.td[i], ...r, 1]).concat(h.h.map(([i, ...r]) => [G.precios.th[i], ...r, 0]))
function cuando(h) {
  const pts = h.h.map(([i, m]) => [G.precios.th[i], m]), dias = {}, hs = {}, o = []
  for (const [t, p] of pts) { const d = new Date(t * 1e3); (dias[d.toDateString()] ??= []).push([d.getHours(), p]) }
  for (const v of Object.values(dias)) if (v.length >= 6) { const a = v.reduce((s, y) => s + y[1], 0) / v.length; for (const [k, p] of v) (hs[k] ??= []).push(p / a - 1) }
  const r = Object.entries(hs).filter(y => y[1].length >= 3).map(([k, v]) => [+k, med1(v)]).sort((a, b) => b[1] - a[1]), t = l => l.map(y => `${y[0]} h (${pct(y[1])})`).join(', ')
  if (r.length >= 12) o.push(`<p>${L('Más caro, para vender:', 'Highest, to sell:')} ${t(r.slice(0, 3))}. ${L('Más barato, para comprar:', 'Lowest, to buy:')} ${t(r.slice(-3).reverse())}.</p>`)
  const u = {}, ds = {}; for (const [a, b] of serie(h)) (u[new Date(a * 1e3).toLocaleDateString('sv')] ??= []).push(b)
  const l = Object.entries(u).sort().map(([f, v]) => [Date.parse(f + 'T12:00') / 864e5, med1(v)]); for (const [f, y] of l) { const c = l.filter(z => Math.abs(z[0] - f) < 3.5); if (c.length >= 5) (ds[new Date(f * 864e5).getDay()] ??= []).push(y / med1(c.map(z => z[1])) - 1) }
  const w = Object.entries(ds).filter(y => y[1].length >= 2).map(([d, v]) => [+d, med1(v)]).sort((a, b) => b[1] - a[1]); if (w.length === 7) o.push(`<p>${L('Mejor día para vender:', 'Best day to sell:')} ${DIAS()[w[0][0]]} (${pct(w[0][1])}). ${L('Para comprar:', 'To buy:')} ${DIAS()[w[6][0]]} (${pct(w[6][1])}).</p>`)
  return o.join('')
}
function grafico() {
  const e = $('#graf'); if (!e || !F?.h) return
  const c = F.r ? G.precios.ts - F.r * 86400 : 0, a = serie(F.h).filter(p => p[0] >= c), b = (F.h.n || []).map(([i, ...r]) => [G.precios.tn[i], ...r]).filter(p => p[0] >= c), ref = F.x.ref
  if (a.length < 2) { e.innerHTML = `<p class="gris" style="padding:16px 0">${L('Todavía no hay lecturas suficientes para dibujarlo.', 'Not enough data to draw it yet.')}</p>`; return }
  e.innerHTML = `<svg role="img" aria-label="${L('Precio en el tiempo', 'Price over time')}"></svg><div class="leyenda"><span><i style="background:#e0a93f"></i>${L('Horda', 'Horde')}</span>${b.length > 1 ? `<span><i style="background:#5b9fe6"></i>${lug('bb')}</span>` : ''}${ref ? `<span><i style="background:#8d8072;height:2px"></i>${L('habitual', 'usual')}</span>` : ''}</div><p class="dicho">${L('Tocá el gráfico para ver cada lectura.', 'Tap the chart to see each reading.')}</p>`
  const s = $('svg', e), W = s.clientWidth || 340, H = 230, I = 70, B = 24, v = a.map(p => p[1]).concat(b.length > 1 ? b.map(p => p[1]) : [], ref || []); let lo = Math.min(...v), hi = Math.max(...v); const pad = (hi - lo || hi) * .12; lo = Math.max(0, lo - pad); hi += pad
  const t0 = a[0][0], t1 = a.at(-1)[0], X = t => I + (t - t0) / (t1 - t0 || 1) * (W - I - 10), Y = p => 10 + (hi - p) / (hi - lo) * (H - B - 10), tr = l => { let d = ''; l.forEach((p, i) => { d += (i && p[0] - l[i - 1][0] < (p[4] ? 1.6 : .45) * 86400 ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1) }); return d }
  s.setAttribute('viewBox', `0 0 ${W} ${H}`)
  s.innerHTML = [lo + pad * .6, (lo + hi) / 2, hi - pad * .6].map(y => `<line x1="${I}" x2="${W - 10}" y1="${Y(y)}" y2="${Y(y)}" stroke="#3b333c"/><text x="${I - 8}" y="${Y(y) + 5}" text-anchor="end">${plata(y)}</text>`).join('') + (ref ? `<line x1="${I}" x2="${W - 10}" y1="${Y(ref)}" y2="${Y(ref)}" stroke="#8d8072" stroke-dasharray="5 5"/>` : '') + (b.length > 1 ? `<path d="${tr(b)}" fill="none" stroke="#5b9fe6" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` : '') + `<path d="${tr(a)}" fill="none" stroke="#e0a93f" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(t1)}" cy="${Y(a.at(-1)[1])}" r="4.5" fill="#e0a93f" stroke="#1a171d" stroke-width="2"/><text x="${I}" y="${H - 4}">${dia(t0)}</text><text x="${W - 10}" y="${H - 4}" text-anchor="end">${dia(t1)}</text><g visibility="hidden"><line y1="10" y2="${H - B}" stroke="#b5a898"/><circle r="5" fill="#e0a93f" stroke="#1a171d" stroke-width="2"/></g>`
  s.onpointermove = s.onpointerdown = ev => { const t = t0 + (ev.clientX - s.getBoundingClientRect().left - I) / (W - I - 10) * (t1 - t0); let q = a[0]; for (const p of a) if (Math.abs(p[0] - t) < Math.abs(q[0] - t)) q = p; const g = s.lastChild; g.setAttribute('visibility', 'visible'); g.firstChild.setAttribute('x1', X(q[0])); g.firstChild.setAttribute('x2', X(q[0])); g.lastChild.setAttribute('cx', X(q[0])); g.lastChild.setAttribute('cy', Y(q[1])); $('.dicho', e).innerHTML = `${dia(q[0], !q[4])}: <b>${mon(q[1], 1)}</b>. ${L('El más barato', 'Cheapest')} ${mon(q[2], 1)}, ${num(q[3])} ${L('publicados', 'listed')}.` }
}
A.rango = n => { F.r = +n; for (const b of $('#rangos').children) b.setAttribute('aria-pressed', b.dataset.a === 'rango:' + n); grafico(); return false }
A.seguir = (id, el) => { id = +id; const y = !S.fav.includes(id); S.fav = y ? [...S.fav, id] : S.fav.filter(k => k !== id); el.textContent = y ? L('Dejar de seguir', 'Unfollow') : L('Seguir', 'Follow'); aviso(y ? L('Lo vas a ver arriba en Precios.', 'You will see it at the top of Prices.') : L('Listo, ya no lo seguís.', 'Done, unfollowed.')); return 'fondo' }
A['f:compra'] = f => { const q = Math.floor(+f.q.value), p = parseFloat(String(f.p.value).replace(',', '.')); if (!(q > 0 && p > 0)) { aviso(L('Revisá la cantidad y el precio.', 'Check the amount and price.')); return false } S.inv.push({ k: F.x.id, q, p: Math.round(p * 100), t: Date.now() }); f.reset(); aviso(L('Anotado. Lo ves en Mi oro.', 'Saved. You will see it in My gold.')); return 'fondo' }

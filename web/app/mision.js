// La pantalla principal: una misión de oro por vez, armada para el personaje, el tiempo y las ganas.
import * as C from './calculo.js'
import { $, A, V, G, S, L, N, n2, zona, pj, avanzado, guardar, mon, plata, num, pct, esc, med, icono, nombre, fila, chips, vacio, panel, boton, aviso, copiar, ventana, cerrar, clase, prof, horas, dia } from './base.js'
import { mapa } from './mapa.js'
import { LUG, lug, LLEGAR, CLASE_TIP, CONSEJOS } from './guia.js'
import { textoLista } from './lista.js'

const VIAJE = 12                                                   // minutos para llegar a una zona
export const tengo = id => S.inv.reduce((s, v) => s + (v.k === id ? v.q : 0), 0) + (S.bolsa[id] || 0)
const cosas = m => { const l = m[12].map(x => n2(x[1], x[2])); return { uno: l[0], mas: l.length - 1, l } }
export const tituloMobs = m => { const c = cosas(m); return c.uno + (c.mas ? L(` y ${c.mas} más`, ` and ${c.mas} more`) : '') }
export const nivelTxt = m => m[1] === m[2] ? m[1] : `${m[1]}–${m[2]}`
const bueno = g => g.it.find(i => !i.azar) || g.it[0]

// Todo lo que se puede hacer con este personaje, ordenado por lo que de verdad conviene
export function opciones(min = S.min, ganas = S.ganas) {
  const p = pj(), h = Math.max(.25, (min - VIAJE) / 60), hr = Math.round(h * 4) / 4, o = []
  if (!p) return o
  if (/todo|matar|juntar/.test(ganas)) {
    const zs = {}; let n = 0
    for (const g of C.granjas(G, p, hr)) {
      const mata = g.tipo === 'matar'; if (ganas === 'matar' && !mata || ganas === 'juntar' && mata) continue
      const ali = C.ALIANZA[g.z] || 0; if (ali === 2 && !S.vista.ali) continue
      const b = bueno(g), conf = (mata ? b.muestra === -1 ? .92 : b.muestra >= 20 ? 1 : .6 : .95) * (ali ? .7 : 1)
      if ((zs[g.z] = (zs[g.z] || 0) + 1) > 2) continue
      o.push({ id: g.tipo + g.z + '-' + (g.i ?? ''), tipo: g.tipo, g, total: g.total, conf, min }); if (++n >= 24) break
    }
  }
  if (/todo|comerciar/.test(ganas)) {
    const listo = G.precios.cubierto >= 43200, par = { oro: S.oro, share: S.share / 100, tengo }
    if (listo) { const r = C.rutas(G, { ...par, roi: Math.max(.3, S.rmin / 100) }), l = r.l.filter(x => x.entra).slice(0, 6); if (l.length) { const g = l.reduce((s, x) => s + x.gana, 0); if (g > 2e3) o.push({ id: 'ruta', tipo: 'ruta', l, aus: r.aus, total: g, gasto: l.reduce((s, x) => s + x.c, 0), conf: S.pjs.some(x => x.bb) ? .8 : .45, min: 30 }) } }
    const v = C.alVendedor(G, { oro: S.oro }).slice(0, 6); if (v.length) o.push({ id: 'npc', tipo: 'npc', l: v, total: v.reduce((s, x) => s + x.gana, 0), gasto: v.reduce((s, x) => s + x.c, 0), conf: .85, min: 10 })
    const i = C.inversiones(G, { ...par, roi: Math.max(.2, S.roi / 100) }).filter(x => !x.grave && !x.w.includes('cayo') && x.roi < .6).slice(0, 5); if (i.length) { let gasto = 0; const l = i.filter(x => gasto + x.c <= S.oro && (gasto += x.c)); if (l.length) o.push({ id: 'ganga', tipo: 'ganga', l, total: l.reduce((s, x) => s + x.gana, 0), gasto, conf: .4, min: 15 }) }
    const lim = C.vendedorLimitado(G).filter(x => x.p <= S.oro * .5 && x.npc[2] && C.accesible(G, p, x.npc[2]) && Math.max(x.x.spd || 0, x.x.nspd || 0) >= 1).slice(0, 4); if (lim.length) o.push({ id: 'receta', tipo: 'receta', l: lim, total: lim[0].gana, gasto: lim[0].p, conf: .15, min: 30 })
  }
  if (/todo|fabricar/.test(ganas)) for (const f of C.fabricables(G, p).filter(x => x.w.length < 2 && !x.w.includes('inflado')).slice(0, 8)) {
    const veces = f.cd ? 1 : Math.max(1, Math.floor(Math.min(f.x.spd * .2 / f.cant, S.oro * .5 / f.c, 40))); if (f.c > S.oro) continue
    o.push({ id: 'fab' + f.i, tipo: 'fabricar', f, veces, total: f.gana * veces, gasto: f.c * veces, conf: f.w.length ? .45 : .7, min: 10 })
  }
  // la app aprende: si tus cuentas dan más o menos que lo estimado, se corrige
  for (const m of o) { const k = S.ses.filter(s => s.tipo === m.tipo && s.est > 0 && s.f - s.t > 600).slice(-6); m.aj = k.length >= 2 ? C.tope(.4, 1.6, k.reduce((s, x) => s + x.real / x.est, 0) / k.length) : 1; m.total *= m.aj }
  return o.sort((a, b) => b.total * b.conf - a.total * a.conf)
}

const vuelo = ui => { const v = G.zonas[ui]?.v || []; return LLEGAR[ui]?.() || (v.length ? L('Vuelo: ', 'Flight: ') + v.map(x => esc(n2(x[0], x[1]))).join(L(' o ', ' or ')) + '.' : '') }
const donde = i => i.via === 'vendedor' ? L('al vendedor', 'to the vendor') : L('a la subasta', 'to the auction house')
const cant = u => u < 1 ? L('con suerte', 'if lucky') : '~' + num(u, u < 10 ? 1 : 0)
export const botin = (g, n = 6) => g.it.slice(0, n).map(i => fila(i.x, `${cant(i.u)}, ${donde(i)}${i.azar ? L(', raro', ', rare') : ''}`, [[L('cada uno', 'each'), mon(i.via === 'vendedor' ? i.x.v : C.venta(i.x))]])).join('')
const wIcono = { matar: 'n_matar', hierbas: 'p_herboristeria', vetas: 'p_mineria', pesca: 'p_pesca', ruta: 'n_comerciar', npc: 'n_oro', ganga: 'n_subasta', receta: 'n_mision', fabricar: 'n_oficios' }
export function titulo(m) {
  const g = m.g
  switch (m.tipo) {
    case 'matar': return L('Cacería: ', 'Hunt: ') + tituloMobs(G.mobs[g.i])
    case 'hierbas': return L('Hierbas de ', 'Herbs of ') + zona(g.z)
    case 'vetas': return L('Vetas de ', 'Veins of ') + zona(g.z)
    case 'pesca': return L('Pesca en ', 'Fishing in ') + zona(g.z)
    case 'ruta': return L('Viaje de negocios a ', 'Business trip to ') + lug('bb')
    case 'npc': return L('Lo que otros regalan', 'What others give away')
    case 'ganga': return L('Gangas de la subasta', 'Auction house bargains')
    case 'receta': return L('Los tesoros del vendedor', 'The vendor’s treasures')
    case 'fabricar': return L('Taller: ', 'Workshop: ') + N(m.f.x)
  }
}
const dura = m => m < 60 ? m + ' min' : m === 60 ? L('1 hora', '1 hour') : num(m / 60) + L(' horas', ' hours')
const gph = m => m.g ? m.g.gph * m.aj : null
const filaCompra = x => fila(x.x, L(`comprá hasta ${num(x.q)}, no pagues más de `, `buy up to ${num(x.q)}, pay no more than `) + mon(x.top, 1), [[L('vendé a', 'sell at'), mon(x.vender ?? x.x.v, 1)], [L('ganás', 'profit'), mon(x.gana), 'gana']], { cl: 'muchas' })

function pergamino(m, i, n) {
  const t = m.tipo, g = m.g, p = []; let lugar = '', extra = '', notas = []
  if (t === 'matar') {
    const M = G.mobs[g.i], c = cosas(M); lugar = `${zona(g.z)}, ${L('nivel', 'level')} ${nivelTxt(M)}`
    p.push(`${L('Andá a', 'Go to')} <b>${esc(zona(g.z))}</b>. ${vuelo(g.z)}`)
    p.push(`${L('Buscá', 'Find')} <b>${esc(c.l.slice(0, 3).join(', '))}</b> ${L('cerca de', 'near')} <b>${num(g.xy[0] / 10, 1)}, ${num(g.xy[1] / 10, 1)}</b>. ${L(`Hay unos ${M[7]} juntos: matá uno, seguí con el de al lado.`, `About ${M[7]} are close together: kill one, move to the next.`)}${mapa({ ui: g.z, mob: g.i, xy: g.xy })}`)
    if (M[0] && M[0] >= 600) notas.push(L(`Tardan ${Math.round(M[0] / 60)} minutos en volver a aparecer.`, `They take ${Math.round(M[0] / 60)} minutes to respawn.`))
    if (g.piel) p.push(L('Desollá todo lo que mates.', 'Skin everything you kill.')); else if (g.pideDesuello && pj().prof?.desuello) notas.push(L(`Con Desuello en ${g.pideDesuello} también sacarías cuero acá.`, `With Skinning at ${g.pideDesuello} you would also get leather here.`))
    if (M[3]) notas.push(L('Son élite: pegan fuerte. Andá con vida llena.', 'They are elite: they hit hard. Go in at full health.'))
    const b = bueno(g); if (b.muestra > 0 && b.muestra < 20) notas.push(L('Todavía hay pocas muertes registradas de estos: si no cae nada en 15 minutos, pasá a otra misión.', 'Few recorded kills so far: if nothing drops in 15 minutes, take another quest.')); else if (b.muestra < 0) notas.push(L(`Cada cuánto cae ${N(b.x)} sale del juego original, en Forever nadie lo midió todavía. Si en 20 minutos no viste ninguno, cambiá de misión.`, `How often ${N(b.x)} drops comes from the original game, nobody has measured it in Forever yet. If you see none in 20 minutes, switch quests.`))
  } else if (g) {
    const T = g.tipos.slice(0, 4).map(x => G.nodos.tipos[x]), z = G.zonas[g.z]; lugar = z.lo ? L(`Zona de nivel ${z.lo} a ${z.hi}`, `Level ${z.lo} to ${z.hi} zone`) : L('Zona de nivel alto', 'High level zone')
    p.push(`${L('Andá a', 'Go to')} <b>${esc(zona(g.z))}</b>. ${vuelo(g.z)}`)
    p.push(`${t === 'pesca' ? L('Pescá en los cardúmenes: ', 'Fish in the pools: ') : L('Dá vueltas por estos puntos y juntá todo: ', 'Loop through these spots and gather everything: ')}<b>${esc(T.map(x => n2(x.n, x.e)).join(', '))}</b>.${mapa({ ui: g.z, tipos: g.tipos.slice(0, 5) })}`)
    if (t === 'hierbas') p.push(L(`Son unas ${Math.round(g.nodos)} plantas por hora. Usá GatherMate2 para ver los puntos en tu mapa.`, `Around ${Math.round(g.nodos)} herbs per hour. Use GatherMate2 to see the spots on your map.`))
  }
  if (g) {
    p.push(`${L('Guardá esto. Lo demás, al vendedor:', 'Keep this. Sell the rest to a vendor:')}<div class="lista">${botin(g, avanzado() ? 8 : 5)}</div>`)
    if (g.it.some(i => i.via === 'subasta')) p.push(L('Publicá en la subasta un cobre menos que el más barato. Si podés, a la noche: entre las 20 y las 23 se vende más.', 'Post at the auction house one copper below the cheapest. At night if you can: most sales are between 8 and 11 pm.'))
    if (C.ALIANZA[g.z]) notas.push(L('Es territorio con mucha Alianza. En un servidor PvP te van a buscar.', 'Lots of Alliance here. On a PvP server they will come for you.'))
  }
  if (t === 'ruta') {
    lugar = L(`de ${lug('bb')} a la Horda`, `from ${lug('bb')} to the Horde`)
    p.push(L(`Entrá con un personaje que esté en <b>${lug('bb')}</b>. Si no tenés, dejá uno ahí: es la mejor inversión que vas a hacer.`, `Log in with a character in <b>${lug('bb')}</b>. If you have none, park one there: best investment you will make.`))
    p.push(`${L('En su subasta comprá solo esto:', 'At its auction house buy only this:')}<div class="lista">${m.l.map(filaCompra).join('')}</div>${m.aus.length ? `<button class="lnk" data-a="listaBB">${L('Copiar la lista para Auctionator', 'Copy the list for Auctionator')}</button>` : ''}`)
    p.push(L('Mandalo por correo a tu personaje de Orgrimmar.', 'Mail it to one of your characters in Orgrimmar.'))
    p.push(L('Publicalo en la subasta de la Horda al precio que dice “vendé a”.', 'Post it at the Horde auction house at the “sell at” price.')); notas.push(L('Mirá el precio en el juego antes de comprar: la lectura es de cada hora y lo barato vuela.', 'Check the price in game before buying: data is hourly and cheap ones fly.'))
  }
  if (t === 'npc') { lugar = L('subasta de la Horda', 'Horde auction house'); p.push(`${L('Buscá esto en la subasta. Está publicado por menos de lo que paga cualquier vendedor:', 'Find this at the auction house. It is listed below what any vendor pays:')}<div class="lista">${m.l.map(filaCompra).join('')}</div>`); p.push(L('Vendéselo a cualquier vendedor. No hay riesgo: el vendedor siempre paga lo mismo.', 'Sell it to any vendor. No risk: vendors always pay the same.')) }
  if (t === 'ganga') { lugar = L('subasta de la Horda', 'Horde auction house'); p.push(`${L('Comprá esto, que hoy está más barato que siempre:', 'Buy this, cheaper than usual today:')}<div class="lista">${m.l.map(filaCompra).join('')}</div>`); p.push(L('Publicalo al precio que dice “vendé a”. Puede tardar un par de días.', 'Post it at the “sell at” price. It may take a couple of days.')) }
  if (t === 'receta') { lugar = L('vendedores con pocas unidades', 'vendors with limited stock'); p.push(`${L('Estos vendedores tienen una o dos y tardan en reponer. En la subasta valen mucho más:', 'These vendors carry one or two and restock slowly. They are worth much more at the auction house:')}<div class="lista">${m.l.map(x => fila(x.x, `${esc(n2(x.npc[0], x.npc[1]))}, ${zona(x.npc[2])} ${num(x.npc[3] / 10, 1)}, ${num(x.npc[4] / 10, 1)}`, [[L('cuesta', 'costs'), mon(x.p, 1)], [L('vendé a', 'sell at'), mon(x.vender)], [L('ganás', 'profit'), mon(x.gana), 'gana']], { cl: 'muchas' })).join('')}</div>`); p.push(L('Pasá cuando andes cerca. Si no hay, volvé más tarde.', 'Stop by when you are near. If it is sold out, come back later.')) }
  if (t === 'fabricar') {
    const f = m.f; lugar = `${prof(f.prof)}, ${L('pide', 'needs')} ${f.sk}`
    p.push(`${L(`Conseguí los materiales para ${m.veces}:`, `Get the materials for ${m.veces}:`)}<div class="lista">${f.re.map(r => fila(r.x, r.via === 'npc' ? L('lo vende un vendedor', 'sold by a vendor') : r.via === 'fabricar' ? L('fabricalo vos', 'craft it yourself') : L('en la subasta', 'at the auction house'), [[L('cada uno', 'each'), mon(r.c, 1)]], { q: r.n * m.veces })).join('')}</div>`)
    p.push(`${L('Fabricá', 'Craft')} <b>${num(m.veces)} × ${esc(N(f.x))}</b>.${f.cd ? ' ' + L(`Se puede cada ${horas(f.cd)}: poné una alarma.`, `Usable every ${horas(f.cd)}: set an alarm.`) : ''}`); p.push(L(`Publicá a ${plata(C.venta(f.x), 1)} cada uno.`, `Post at ${plata(C.venta(f.x), 1)} each.`)); if (f.w.includes('oferta')) notas.push(L('Hay muchos publicados: hacé pocos.', 'Many are listed: make only a few.'))
  }
  const act = S.curso?.id === m.id, h = gph(m)
  return `<article class="pergamino"><span class="sello">${med(wIcono[t], 76)}</span><h1>${esc(titulo(m))}</h1><p class="lugar">${lugar}</p>
   <div class="premio"><span>${mon(m.total)}</span><span class="gris">${h ? L(`en ${dura(m.min)} contando el viaje, a ${plata(h)} por hora`, `in ${dura(m.min)} including travel, at ${plata(h)} per hour`) : m.gasto ? L(`de ganancia, poniendo ${plata(m.gasto)}`, `profit, putting in ${plata(m.gasto)}`) : ''}${m.aj !== 1 ? L(', ajustado a tu ritmo', ', tuned to your pace') : ''}</span></div>
   <ol class="pasos">${p.map(x => `<li>${x}</li>`).join('')}</ol>${notas.map(x => `<p class="nota ojo">${x}</p>`).join('')}
   <div class="fil" style="margin-top:18px">${act ? '' : boton('empezar:' + m.id, L('Empezar misión', 'Start quest'), 'pri')}${n > 1 ? boton('otra', L('Otra misión', 'Another quest')) : ''}</div>
   <button class="lnk" data-a="claude:mision">${L('Preguntarle a Claude sobre esta misión', 'Ask Claude about this quest')}</button></article>`
}

const GANAS = () => [['todo', L('Lo que más deje', 'Whatever pays most'), 'n_oro'], ['matar', L('Matar', 'Kill'), 'n_matar'], ['juntar', L('Juntar', 'Gather'), 'n_farmear'], ['comerciar', L('Comerciar', 'Trade'), 'n_comerciar'], ['fabricar', L('Fabricar', 'Craft'), 'n_oficios']]
export let actual = null
V.mision = () => {
  const p = pj(), o = opciones(), i = (S.vista.mi || 0) % Math.max(1, o.length), m = actual = o[i], prof1 = Object.keys(p.prof || {})
  const c = S.curso, consejos = [...CONSEJOS(), ...(CLASE_TIP[p.clase]?.() || [])], d = Math.floor(Date.now() / 216e5) % consejos.length, hs = new Date().getHours(), tarde = hs >= 1 && hs < 5
  let h = c ? enCurso(c) : ''
  h += `<section class="placa"><h2>${L('¿Cuánto tiempo tenés?', 'How much time do you have?')}</h2><div style="height:9px"></div>${chips('min', [[30, '30 min'], [60, L('1 hora', '1 hour')], [120, L('2 horas', '2 hours')], [240, L('Tengo la noche libre', 'I have the whole night')]], S.min)}
   <h3>${L('¿Qué tenés ganas de hacer?', 'What do you feel like doing?')}</h3>${chips('ganas', GANAS().filter(x => (x[0] !== 'juntar' || prof1.some(y => C.JUNTAR.includes(y) && y !== 'desuello')) && (x[0] !== 'fabricar' || prof1.some(y => C.FABRICAR.includes(y)))), S.ganas)}</section>`
  h += m ? pergamino(m, i, o.length) : vacio(L('No encontré nada para ese pedido. Probá con otras ganas, o revisá el nivel y las profesiones de tu personaje.', 'Nothing found for that. Try something else, or check your character’s level and professions.'), boton('pj', L('Revisar mi personaje', 'Check my character')))
  if (avanzado() && o.length > 1) h += panel(L('Tablón de misiones', 'Quest board'), `<div class="lista">${o.slice(0, 12).map((x, k) => `<button class="fila" data-a="elegir:${k}" ${k === i ? 'aria-current="true"' : ''}>${med(wIcono[x.tipo], 44)}<span class="fn"><strong>${esc(titulo(x))}</strong><small>${x.g ? (x.tipo === 'matar' ? zona(x.g.z) : x.g.it.slice(0, 3).map(i => esc(N(i.x))).join(', ')) : L('poniendo ', 'putting in ') + plata(x.gasto)}${x.conf < .65 ? L(', menos seguro', ', less certain') : ''}</small></span><span class="fc gana"><small>${x.g ? L('por hora', 'per hour') : L('ganancia', 'profit')}</small>${mon(x.g ? gph(x) : x.total)}</span></button>`).join('')}</div>`)
  h += meta() + `<p class="nota">${tarde ? L(`${hs === 1 ? 'Es la 1' : 'Son las ' + hs}. El oro va a seguir ahí mañana, y los chicos se levantan temprano.`, `It is ${hs} am. The gold will still be there tomorrow, and the kids wake up early.`) : consejos[d]}</p>`
  return h
}
export function meta() {
  const t = S.ses.reduce((s, x) => s + x.real, 0) + S.ven.reduce((s, v) => s + v.q * (v.s * (1 - G.corte) - v.p), 0), R = [[0, L('Buscavidas', 'Drifter')], [10e4, L('Recolector', 'Gatherer')], [50e4, L('Mercader', 'Merchant')], [200e4, L('Maestre del oro', 'Gold master')], [1000e4, L('Leyenda de la hermandad', 'Legend of the brotherhood')]]
  let i = R.findLastIndex(r => t >= r[0]); if (i < 0) i = 0; const sig = R[i + 1], a = S.meta?.oro, hay = a ? Math.min(1, t / a) : sig ? (t - R[i][0]) / (sig[0] - R[i][0]) : 1
  return `<section class="placa"><header><h2>${R[i][1]}</h2><button class="lnk" data-a="meta">${a ? L('Cambiar meta', 'Change goal') : L('Poner una meta', 'Set a goal')}</button></header><div class="xp" role="progressbar" aria-valuenow="${Math.round(hay * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${(Math.max(.015, hay) * 100).toFixed(1)}%"></i></div><p class="gris" style="margin-top:8px">${L('Llevás', 'So far')} ${mon(Math.max(0, t))} ${L('con las misiones y reventas que anotaste.', 'from the quests and flips you recorded.')} ${a ? (t >= a ? L('¡Llegaste a tu meta', 'You reached your goal') + (S.meta.n ? ': ' + esc(S.meta.n) : '') + '!' : `${L('Te faltan', 'To go:')} ${mon(a - t)}${S.meta.n ? L(' para ', ' for ') + esc(S.meta.n) : ''}.`) : sig ? `${L('Próximo rango:', 'Next rank:')} ${sig[1]}, ${plata(sig[0])}.` : ''}</p></section>`
}
const paso = c => Math.max(0, Math.floor((c.p || Date.now() / 1e3) - c.t - (c.x || 0)))
const enCurso = c => { const s = paso(c); return `<section class="marco"><div class="fil" style="justify-content:space-between"><div><h2>${esc(c.n)}</h2><small>${c.p ? L('En pausa. La familia primero.', 'Paused. Family first.') : `${L('en curso, estimado', 'running, estimated')} ${mon(c.est)}`}</small></div><span class="reloj"${c.p ? ' style="opacity:.55"' : ' id="reloj"'}>${reloj(s)}</span></div><div class="fil" style="margin-top:14px">${boton('terminar', L('Misión cumplida', 'Quest complete'), 'pri')}${boton('pausa', c.p ? L('Seguir', 'Resume') : L('Pausa', 'Pause'))}<button class="lnk" data-a="abandonar">${L('Abandonar', 'Abandon')}</button></div></section>` }
const reloj = s => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0') }
setInterval(() => { const e = $('#reloj'); if (e && S.curso) e.textContent = reloj(paso(S.curso)) }, 1000)
A.pausa = () => { const c = S.curso, n = Math.floor(Date.now() / 1e3); if (c.p) { c.x = (c.x || 0) + n - c.p; c.p = 0 } else c.p = n }

A.min = k => { S.min = +k; S.vista.mi = 0 }; A.ganas = k => { S.ganas = k; S.vista.mi = 0 }
A.otra = () => { S.vista.mi = (S.vista.mi || 0) + 1; return 'arriba' }; A.elegir = k => { S.vista.mi = +k; return 'arriba' }
A.empezar = id => { const m = opciones().find(x => x.id === id); if (!m) return; S.curso = { id, tipo: m.tipo, n: titulo(m), t: Math.floor(Date.now() / 1e3), est: Math.round(m.total / m.aj), min: m.min, z: m.g?.z || 0 }; aviso(L('¡Suerte! El reloj ya corre.', 'Good luck! The clock is running.')); return 'arriba' }
A.abandonar = () => { S.curso = null }
A.terminar = () => {
  const c = S.curso, min = Math.max(1, paso(c) / 60), est = c.min >= 30 && !/ruta|npc|ganga|receta|fabricar/.test(c.tipo) ? c.est * Math.max(.05, (min - VIAJE * .7) / (c.min - VIAJE * .7)) : c.est
  ventana(`<div class="tit">${med('n_oro', 64)}<div><h2>${L('Misión cumplida', 'Quest complete')}</h2><small>${esc(c.n)}, ${horas(min * 60)}</small></div></div><p>${L('¿Cuánto vale lo que juntaste? No hace falta que sea exacto: con esto la app aprende tu ritmo.', 'What is your loot worth? It doesn’t need to be exact: this is how the app learns your pace.')}</p>
   <div class="dos">${[[.5, L('Menos', 'Less')], [1, L('Más o menos eso', 'About that')], [1.4, L('Más', 'More')]].map(([k, t]) => `<button class="btn anc" data-a="cerrarMision:${Math.round(est * k)}:${Math.round(est)}">${t}, ${plata(est * k)}</button>`).join('')}</div>
   <form data-f="cerrarMision" data-est="${Math.round(est)}" class="fil" style="margin-top:14px;align-items:end"><label style="flex:1">${L('O poné el número, en oro', 'Or type the number, in gold')}<input name="g" inputmode="decimal" placeholder="12,5" required></label><button class="btn">${L('Guardar', 'Save')}</button></form>`)
  return false
}
const anotar = (real, est) => { const c = S.curso; if (!c) return; const f = Math.floor(Date.now() / 1e3); S.ses.push({ t: f - paso(c), f, tipo: c.tipo, n: c.n, est, real, z: c.z, c: pj().clase }); S.curso = null; cerrar(); aviso(L('Anotado. ', 'Saved. ') + plata(real)) }
A.cerrarMision = a => { const [r, e] = a.split(':').map(Number); anotar(r, e) }
A['f:cerrarMision'] = f => { const g = parseFloat(String(f.g.value).replace(',', '.')); if (!(g >= 0)) return false; anotar(Math.round(g * 1e4), +f.dataset.est) }
A.meta = () => { ventana(`<h2>${L('Tu meta de oro', 'Your gold goal')}</h2><p class="gris">${L('Un número te ordena: la montura, las bolsas, un arma.', 'A number keeps you focused: a mount, bags, a weapon.')}</p><form data-f="meta" class="campos"><label class="todo">${L('¿Para qué?', 'What for?')}<input name="n" value="${esc(S.meta?.n || '')}" maxlength="40" placeholder="${L('La montura', 'My mount')}"></label><label>${L('¿Cuánto oro?', 'How much gold?')}<input name="g" inputmode="numeric" value="${S.meta?.oro ? S.meta.oro / 1e4 : ''}" required></label><button class="btn pri todo">${L('Guardar meta', 'Save goal')}</button></form>`); return false }
A['f:meta'] = f => { const g = parseFloat(String(f.g.value).replace(',', '.')); S.meta = g > 0 ? { n: f.n.value.trim(), oro: Math.round(g * 1e4) } : null; cerrar() }
A.listaBB = () => { const r = C.rutas(G, { oro: S.oro, share: S.share / 100, roi: S.rmin / 100, tengo }); copiar(textoLista('BB', r.aus), L('Lista copiada. En Auctionator: Shopping, Import, pegar.', 'List copied. In Auctionator: Shopping, Import, paste.')); return false }

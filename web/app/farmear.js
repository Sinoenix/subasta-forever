// Todas las granjas para tu personaje, con filtros. El detalle abre el mapa y el botín completo.
import * as C from './calculo.js'
import { $, A, V, G, S, L, N, n2, zona, pj, mon, plata, num, esc, med, fila, chips, vacio, panel, boton, ventana, clase, prof, horas, icono } from './base.js'
import { mapa, pintarMapas } from './mapa.js'
import { tituloMobs, nivelTxt, botin } from './mision.js'
import { LLEGAR, CLASE_TIP } from './guia.js'

const TIPO = () => [['', L('Todo', 'Everything')], ['matar', L('Matar', 'Kill'), 'n_matar'], ['desollar', L('Desollar', 'Skin'), 'p_desuello'], ['hierbas', L('Hierbas', 'Herbs'), 'p_herboristeria'], ['vetas', L('Vetas', 'Veins'), 'p_mineria'], ['pesca', L('Pesca', 'Fishing'), 'p_pesca']]
const ICO = { matar: 'n_matar', hierbas: 'p_herboristeria', vetas: 'p_mineria', pesca: 'p_pesca' }
let lim = 20
const nom = g => g.tipo === 'matar' ? tituloMobs(G.mobs[g.i]) : zona(g.z)
export const filaGranja = g => { const M = g.tipo === 'matar' && G.mobs[g.i], ali = C.ALIANZA[g.z]; return `<button class="fila" data-a="granja:${g.tipo}:${g.z}:${g.i ?? ''}">${med(ICO[g.tipo], 44)}<span class="fn"><strong>${esc(nom(g))}</strong><small>${M ? `${zona(g.z)}, ${nivelTxt(M)}` : L(`${num(g.nodos)} por hora`, `${num(g.nodos)} per hour`)}${ali === 2 ? L(', tierra de la Alianza', ', Alliance land') : ''}. ${g.it.slice(0, 3).map(i => esc(N(i.x))).join(', ')}</small></span><span class="fc gana"><small>${L('por hora', 'per hour')}</small>${mon(g.gph)}</span></button>` }
V.farmear = () => {
  const p = pj(), v = S.vista, t = v.ft || '', zs = v.fz || ''; let l = C.granjas(G, p, 1)
  l = l.filter(g => (!t || (t === 'desollar' ? g.piel : g.tipo === t)) && (!zs || String(g.z) === zs) && (v.ali || C.ALIANZA[g.z] !== 2 || String(g.z) === zs))
  const mio = Object.entries(S.imp?.nodos || {}).map(([z, d]) => [z, d]).filter(y => y[1].n >= 30).sort((a, b) => b[1].n / b[1].s - a[1].n / a[1].s)
  return `<section class="placa"><h2>${L('Dónde farmear', 'Where to farm')}</h2><p class="gris" style="margin:4px 0 12px">${clase(p.clase)} ${p.nivel}${Object.keys(p.prof || {}).length ? ', ' + Object.entries(p.prof).map(([k, s]) => `${prof(k)} ${s}`).join(', ') : ''}. <button class="lnk" style="padding:0;min-height:0" data-a="pj">${L('Cambiar', 'Change')}</button></p>
   <div class="pest">${TIPO().map(([k, n, m]) => `<button class="chip" data-a="ft:${k}" aria-pressed="${k === t}">${m ? med(m, 26) : ''}${n}</button>`).join('')}</div>
   <div class="campos" style="margin-top:12px"><label>${L('Zona', 'Zone')}<select data-s="fz"><option value="">${L('Todas', 'All')}</option>${Object.entries(G.zonas).map(([u]) => [u, zona(u)]).sort((a, b) => a[1].localeCompare(b[1])).map(([u, n]) => `<option value="${u}"${u === zs ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label><label class="tilde" style="display:flex;align-self:end"><input type="checkbox" data-s="ali"${v.ali ? ' checked' : ''}>${L('Mostrar zonas de la Alianza', 'Show Alliance zones')}</label></div></section>
   ${panel(L('De la que más deja a la que menos', 'Best paid first'), l.length ? `<div class="lista">${l.slice(0, lim).map(filaGranja).join('')}</div>${l.length > lim ? `<div class="cen" style="padding-top:26px">${boton('masG', L('Ver más', 'Show more'))}</div>` : ''}` : vacio(t && t !== 'matar' ? L('Para esto tu personaje necesita la profesión. Agregásela si ya la tiene.', 'Your character needs the profession for this. Add it if you have it.') : L('No hay nada para tu nivel con esos filtros.', 'Nothing for your level with those filters.'), boton('pj', L('Revisar mi personaje', 'Check my character'))))}
   ${mio.length ? panel(L('Lo que mediste vos', 'What you measured'), `<table class="tab"><thead><tr><th>${L('Zona', 'Zone')}</th><th>${L('Por hora', 'Per hour')}</th><th>${L('Juntadas', 'Gathered')}</th></tr></thead><tbody>${mio.slice(0, 8).map(([z, d]) => `<tr><td>${esc(z)}</td><td>${num(d.n / d.s * 3600)}</td><td>${num(d.n)}</td></tr>`).join('')}</tbody></table>`) : ''}
   ${CLASE_TIP[p.clase] ? panel(L(`Cómo rinde un ${clase(p.clase).toLowerCase()}`, `Getting the most out of a ${clase(p.clase).toLowerCase()}`), `<ul class="tips">${CLASE_TIP[p.clase]().map(t => `<li>${t}</li>`).join('')}</ul>`) : ''}
   <p class="nota">${L('El oro por hora es una estimación: ritmo de tu clase, tasas de botín medidas en Forever y precios de esta hora, con la comisión descontada. Lo verde y lo azul que caiga es aparte.', 'Gold per hour is an estimate: your class pace, drop rates measured in Forever and this hour’s prices, after the cut. Greens and blues come on top.')}</p>`
}
A.ft = k => { S.vista.ft = k; lim = 20 }; A.masG = () => { lim += 20; return 'igual' }
A.granja = a => {
  const [t, z, i] = a.split(':'), p = pj(), g = t === 'matar' ? C.granjaMobs(G, p, +i, 1) : C.granjaNodos(G, p, z, { hierbas: 'h', vetas: 'm', pesca: 'f' }[t], 1); if (!g) return false
  const M = t === 'matar' && G.mobs[g.i], v = G.zonas[z]?.v || []
  const c = ventana(`<div class="tit">${med(ICO[t], 60)}<div><h2>${esc(nom(g))}</h2><small>${zona(z)}${M ? `, ${L('nivel', 'level')} ${nivelTxt(M)}${M[3] ? L(', élite', ', elite') : ''}` : ''}</small></div></div>
   <div class="kpi" style="margin-bottom:14px"><div><strong>${mon(g.gph)}</strong><small>${L('por hora', 'per hour')}</small></div>${M ? `<div><strong>${num(g.k)}</strong><small>${L('muertes por hora', 'kills per hour')}</small></div><div><strong>${mon(g.moneda)}</strong><small>${L('en monedas', 'in coins')}</small></div><div><strong>${num(M[7])}</strong><small>${L('juntos en el campamento', 'together at the camp')}</small></div>` : `<div><strong>${num(g.nodos)}</strong><small>${t === 'pesca' ? L('pescas por hora', 'catches per hour') : L('nodos por hora', 'nodes per hour')}</small></div><div><strong>${num(g.cant)}</strong><small>${L('puntos en la zona', 'spots in the zone')}</small></div>`}</div>
   ${mapa(M ? { ui: z, mob: g.i, xy: g.xy } : { ui: z, tipos: g.tipos.slice(0, 5) })}
   <p style="margin-top:10px">${M ? `${L('El mejor lugar:', 'Best spot:')} <b>${num(g.xy[0] / 10, 1)}, ${num(g.xy[1] / 10, 1)}</b>. ` : ''}${LLEGAR[z]?.() || (v.length ? L('Vuelo: ', 'Flight: ') + v.map(x => esc(n2(x[0], x[1]))).join(L(' o ', ' or ')) + '.' : '')}${M && M[0] ? ' ' + L(`Reaparecen cada ${horas(M[0])}.`, `They respawn every ${horas(M[0])}.`) : ''}</p>
   ${M && M[12].length > 1 ? `<p class="gris">${M[12].map(x => `${esc(n2(x[1], x[2]))} (${x[3] === x[4] ? x[3] : x[3] + '–' + x[4]})`).join(', ')}</p>` : ''}
   <h3>${L('Qué cae en una hora', 'What drops in an hour')}</h3><div class="lista" style="margin:0 -16px">${botin(g, 14)}</div>
   <p class="gris" style="margin-top:14px">${M ? (M[9] ? L(`Medido sobre ${num(M[9])} muertes registradas.`, `Measured from ${num(M[9])} recorded kills.`) : L('Tasas de la base del juego original: todavía no hay muertes registradas en Forever.', 'Rates from the original game database: no Forever kills recorded yet.')) + (g.suerte > .1 ? ' ' + L(`Un ${Math.round(g.suerte * 100)}% depende de la suerte.`, `${Math.round(g.suerte * 100)}% depends on luck.`) : '') : L('Los puntos salen de la base del juego. Cuántas encontrás depende de cuánta gente haya.', 'Spots come from the game database. How many you find depends on how many people are around.')}</p>`)
  pintarMapas(c); return false
}

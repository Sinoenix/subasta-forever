// La entrada: elegir quién sos y armar el personaje con el que vas a hacer oro.
import { $, $$, A, S, H, G, L, PERFILES, abrirPerfil, guardar, guardarH, pj, med, clase, prof, CLASE, PROF, esc, ventana, cerrar, aviso, boton, num, avanzado } from './base.js'
import { riff } from './sonido.js'

export function mostrarPuerta() {
  const p = $('#puerta'), v = matchMedia('(min-aspect-ratio:1/1)').matches ? 'puerta_h' : 'puerta_v', hoja = c => `<img class="${c}" src="arte/${v}.webp" alt="">`
  p.hidden = false; p.className = ''; document.body.style.overflow = 'hidden'
  p.innerHTML = `<div class="esc"><div class="luz"></div>${hoja('h1')}${hoja('h2')}${hoja('muro')}<i class="llama"></i><i class="llama d"></i></div><div class="frente"><div class="cen"><img class="escudo" src="arte/escudo.webp" alt="" style="margin:auto"><h1>La Hermandad del Oro</h1><p class="elige">${L('¿Quién entra?', 'Who goes there?')}</p></div>
   <div class="abajo"><div class="ests">${Object.entries(PERFILES).map(([k, x]) => `<button class="est" data-a="entrar:${k}" aria-label="${x.nombre}"><img src="arte/${x.est}.webp" alt=""><b>${x.nombre}</b></button>`).join('')}</div></div>
   <div class="pie"><button data-a="sonidoP">${sonidoTxt()}</button></div></div>`
}
const sonidoTxt = () => H.sonido ? L('Sonido prendido', 'Sound on') : L('Sonido apagado, que los chicos duermen', 'Sound off, the kids are asleep')
A.sonidoP = (_, el) => { H.sonido = !H.sonido; guardarH(); el.textContent = sonidoTxt(); if (H.sonido) riff(); return false }
A.puerta = () => { mostrarPuerta(); return false }
A.entrar = k => {
  abrirPerfil(k); document.documentElement.dataset.perfil = k; document.documentElement.lang = S.idioma; $('#app').hidden = false; A.redibujar(); riff()
  const p = $('#puerta'); p.classList.add('abre'); document.body.style.overflow = ''; setTimeout(() => { p.hidden = true; p.innerHTML = '' }, matchMedia('(prefers-reduced-motion:reduce)').matches ? 60 : 1650)
  if (!S.pjs.length) setTimeout(() => A.pjNuevo(), 900); return false
}

// ---------- personajes
let E = null                                        // el que se está editando
const nuevo = () => { const p = PERFILES[H.perfil]; return { nombre: S.pjs.length ? '' : p.nombre, clase: p.clase, nivel: p.nivel, prof: {}, bb: false } }
A.pj = () => { if (!S.pjs.length) return A.pjNuevo(); if (S.pjs.length > 1 && !E) return elegir(); return A.pjEditar(S.pj) }
const elegir = () => { ventana(`<h2>${L('¿Con quién hacés oro hoy?', 'Who makes gold today?')}</h2><div class="lista" style="margin:12px -16px">${S.pjs.map((p, i) => `<div class="fila"><button data-a="usar:${i}" style="display:flex;align-items:center;gap:12px;flex:1">${med('c_' + p.clase, 54)}<span class="fn"><strong>${esc(p.nombre || clase(p.clase))}</strong><small>${clase(p.clase)} ${p.nivel}${Object.keys(p.prof || {}).length ? ', ' + Object.keys(p.prof).map(prof).join(', ') : ''}</small></span>${i === S.pj ? `<span class="et ok">${L('en uso', 'active')}</span>` : ''}</button><button class="chip" data-a="pjEditar:${i}">${L('Editar', 'Edit')}</button></div>`).join('')}</div>${boton('pjNuevo', L('Sumar otro personaje', 'Add another character'))}`); return false }
A.usar = i => { S.pj = +i; S.vista.mi = 0; cerrar() }
A.pjNuevo = () => { E = { i: -1, p: nuevo() }; form(); return false }
A.pjEditar = i => { E = { i: +i, p: structuredClone(S.pjs[+i]) }; form(); return false }
const PROFS = Object.keys(PROF)
function form() {
  const p = E.p, primero = !S.pjs.length
  ventana(`<h2>${primero ? L('¿Con qué personaje vas a hacer oro?', 'Which character will make gold?') : p.nombre ? esc(p.nombre) : L('Otro personaje', 'Another character')}</h2><p class="gris" style="margin:4px 0 12px">${L('Las misiones se arman para él. Lo cambiás cuando quieras tocando su medalla, arriba a la derecha.', 'Quests are built for them. Change it any time by tapping the medal, top right.')}</p>
   <div class="clases" id="pcl">${Object.keys(CLASE).map(c => `<button data-a="pcl:${c}" aria-pressed="${c === p.clase}">${med('c_' + c, 74)}${clase(c)}</button>`).join('')}</div>
   <div class="campos" style="margin-top:14px"><label>${L('Nombre', 'Name')}<input id="pn" value="${esc(p.nombre)}" maxlength="20" autocomplete="off"></label><label>${L('Oro que tenés', 'Gold you have')}<input id="po" inputmode="decimal" value="${String(Math.round(S.oro / 100) / 100).replace('.', S.idioma === 'en' ? '.' : ',')}"></label></div>
   <label class="nv" style="margin-top:14px;grid-template-columns:auto 1fr 2.4em;align-items:center;gap:12px;color:var(--tinta);font-size:18px">${L('Nivel', 'Level')}<input type="range" id="pl" min="1" max="60" value="${p.nivel}"><output id="plo">${p.nivel}</output></label>
   <h3>${L('Profesiones', 'Professions')}</h3><div class="ofis">${PROFS.map(k => `<button data-a="ppr:${k}" aria-pressed="${k in p.prof}">${med('p_' + k, 58)}${prof(k)}</button>`).join('')}</div><div class="niveles" id="pnv">${niveles()}</div>
   <label class="tilde" style="margin-top:12px"><input type="checkbox" id="pbb"${p.bb ? ' checked' : ''}>${L('Tengo un personaje en Booty Bay (Bahía del Botín)', 'I have a character in Booty Bay')}</label>
   ${primero ? `<details style="margin-top:4px"><summary>${L('Completarlo solo, con un archivo', 'Fill it in from a file')}</summary><p class="gris">${L('En la PC, elegí ForeverProfiteer.lua: está en la carpeta de WoW, en _forever_ \\ WTF \\ Account \\ tu cuenta \\ SavedVariables. En el celu, elegí la copia que te pasaste.', 'On your PC, pick ForeverProfiteer.lua: it is in your WoW folder, in _forever_ \\ WTF \\ Account \\ your account \\ SavedVariables. On your phone, pick the copy you sent yourself.')}</p><label class="btn">${L('Elegir archivo', 'Choose file')}<input type="file" accept=".lua,.txt,.hdo" multiple hidden data-archivo></label></details><div class="campos" style="margin-top:6px"><label>${L('Tu juego está en', 'Your game is in')}<select id="pj"><option value="en"${S.juego === 'en' ? ' selected' : ''}>English</option><option value="es"${S.juego === 'es' ? ' selected' : ''}>Español</option></select></label><label>${L('La app, en', 'App language')}<select id="pi"><option value="es"${S.idioma === 'es' ? ' selected' : ''}>Español</option><option value="en"${S.idioma === 'en' ? ' selected' : ''}>English</option></select></label></div>` : ''}
   <div class="fil" style="margin-top:20px">${boton('pjGuardar', primero ? L('Entrar al salón', 'Enter the hall') : L('Guardar', 'Save'), 'pri')}${E.i >= 0 && S.pjs.length > 1 ? `<button class="lnk" data-a="pjBorrar">${L('Quitar este personaje', 'Remove this character')}</button>` : ''}</div>`)
}
const niveles = () => Object.entries(E.p.prof).map(([k, v]) => `<label>${prof(k)}<input type="range" min="1" max="300" value="${v}" data-pr="${k}"><output>${v}</output></label>`).join('')
A.pcl = (c, el) => { E.p.clase = c; for (const b of el.parentElement.children) b.setAttribute('aria-pressed', b === el); return false }
A.ppr = (k, el) => { if (k in E.p.prof) delete E.p.prof[k]; else E.p.prof[k] = Math.min(300, Math.max(1, +$('#pl').value * 5)); el.setAttribute('aria-pressed', k in E.p.prof); $('#pnv').innerHTML = niveles(); return false }
document.addEventListener('input', e => { const t = e.target; if (t.id === 'pl') $('#plo').textContent = t.value; else if (t.dataset.pr) { E.p.prof[t.dataset.pr] = +t.value; t.nextElementSibling.textContent = t.value } })
A.pjGuardar = () => {
  const p = E.p; p.nombre = $('#pn').value.trim() || clase(p.clase); p.nivel = +$('#pl').value; p.bb = $('#pbb').checked; const o = parseFloat($('#po').value.replace(/[^\d.,]/g, '').replace(',', '.')); if (o >= 0) S.oro = Math.round(o * 1e4)
  if ($('#pj')) { S.juego = $('#pj').value; S.idioma = $('#pi').value }
  if (E.i < 0) { S.pjs.push(p); S.pj = S.pjs.length - 1 } else S.pjs[E.i] = p; E = null; S.vista.mi = 0; S.listo = true; cerrar(); return 'arriba'
}
A.pjBorrar = () => { S.pjs.splice(E.i, 1); S.pj = 0; E = null; cerrar() }
export const soltar = () => { E = null }

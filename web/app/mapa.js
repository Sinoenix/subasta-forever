// Mapa del tesoro: el contorno real de la zona, los puntos donde aparece lo que buscás y los vuelos de la Horda.
import { $$, G, L, n2, zona, esc, pedir, num } from './base.js'
// d: { ui, mob, tipos, xy }  ->  se dibuja solo cuando el navegador ya tiene el recuadro en pantalla
export const mapa = d => `<figure class="mapa" data-mapa="${esc(JSON.stringify(d))}"><svg viewBox="0 0 1000 667" role="img" aria-label="${L('Mapa de', 'Map of')} ${esc(zona(d.ui))}"></svg><figcaption>${esc(zona(d.ui))}</figcaption></figure>`
const pie = (d, extra) => `<b>${esc(zona(d.ui))}</b><span>${extra}</span>`
const K = .667, pts = (l, f) => { let s = ''; for (let i = 0; i < l.length; i += 2) s += f(l[i], l[i + 1] * K); return s }
const camino = l => 'M' + pts(l, (x, y) => x + ' ' + y.toFixed(0) + 'L').slice(0, -1) + 'Z'
export function pintarMapas(raiz) {
  for (const f of $$('[data-mapa]', raiz)) {
    const d = JSON.parse(f.dataset.mapa); delete f.dataset.mapa
    pedir(`datos/zona/${d.ui}.json?${G.juegoV || ''}`).then(z => {
      const svg = f.querySelector('svg'), id = 'z' + Math.random().toString(36).slice(2, 8), forma = z.b.length ? z.b.map(camino).join('') : 'M0 0H1000V667H0Z'
      let puntos = '', x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; for (const l of z.b) for (let i = 0; i < l.length; i += 2) { x0 = Math.min(x0, l[i]); x1 = Math.max(x1, l[i]); y0 = Math.min(y0, l[i + 1] * K); y1 = Math.max(y1, l[i + 1] * K) }
      if (!z.b.length) { x0 = y0 = 0; x1 = 1000; y1 = 667 }
      const an = Math.max(x1 - x0, (y1 - y0) * 1.5, 420) + 50, al = an * .66, vx = (x0 + x1 - an) / 2, vy = (y0 + y1 - al) / 2, ez = an / 1000; svg.setAttribute('viewBox', [vx, vy, an, al].map(v => v.toFixed(0)).join(' '))
      if (d.mob != null) { const m = z.m.find(x => x[0] === d.mob); if (m) puntos = pts(m[1], (x, y) => `<circle cx="${x}" cy="${y.toFixed(0)}" r="${(10 * ez).toFixed(1)}" fill="#e2452a" stroke="#2b0803" stroke-width="${(3 * ez).toFixed(1)}"/>`) }
      const col = ['#74c94b', '#e8c14a', '#7fb8ea', '#e88b4a', '#c98ae0'], ley = []
      ;(d.tipos || []).slice(0, 5).forEach((t, i) => { const l = z.n.filter(n => n[0] === t); if (!l.length) return; ley.push([col[i], n2(G.nodos.tipos[t].n, G.nodos.tipos[t].e)]); for (const n of l) { const paso = Math.max(1, Math.ceil((n.length - 1) / 2 / 160)); for (let j = 1; j < n.length; j += 2 * paso) puntos += `<circle cx="${n[j]}" cy="${(n[j + 1] * K).toFixed(0)}" r="${(8.5 * ez).toFixed(1)}" fill="${col[i]}" stroke="#1a1006" stroke-width="${(2.4 * ez).toFixed(1)}"/>` } })
      const vuelos = z.v.map(([n, e, x, y]) => { const yy = y * K, der = x > vx + an * .62; return `<g transform="translate(${x} ${yy.toFixed(0)}) scale(${ez.toFixed(2)})"><path d="M0-24 20 0 0 24-20 0Z" fill="#f0cf7c" stroke="#3a2208" stroke-width="3"/><text x="${der ? -30 : 30}" y="13" text-anchor="${der ? 'end' : 'start'}" stroke="#160d05" stroke-width="9" paint-order="stroke">${esc(n2(n, e))}</text></g>` }).join('')
      const X = d.xy ? `<g transform="translate(${d.xy[0]} ${(d.xy[1] * K).toFixed(0)}) scale(${(ez * 1.6).toFixed(2)})" fill="none" stroke-linecap="round"><path d="M-17-17 17 17M17-17-17 17" stroke="#170503" stroke-width="15"/><path d="M-17-17 17 17M17-17-17 17" stroke="#ff4a2b" stroke-width="8"/></g>` : ''
      svg.innerHTML = `<defs><linearGradient id="${id}t" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#8b6d42"/><stop offset=".55" stop-color="#6d5230"/><stop offset="1" stop-color="#57401f"/></linearGradient><pattern id="${id}g" width="100" height="66.7" patternUnits="userSpaceOnUse"><path d="M100 0H0V66.7" fill="none" stroke="#c9a56a" stroke-opacity=".11" stroke-width="1.5"/></pattern><clipPath id="${id}c"><path d="${forma}"/></clipPath></defs>
        <rect x="-300" y="-300" width="1700" height="1400" fill="#211a12"/><path d="${forma}" fill="url(#${id}t)" stroke="#0f0a05" stroke-width="16" stroke-linejoin="round"/><path d="${forma}" fill="url(#${id}t)" stroke="#d9b877" stroke-width="4" stroke-linejoin="round"/><g clip-path="url(#${id}c)"><path d="${forma}" fill="none" stroke="#2f1f0c" stroke-opacity=".55" stroke-width="42" stroke-linejoin="round"/></g><rect x="-300" y="-300" width="1700" height="1400" fill="url(#${id}g)"/>${puntos}${vuelos}${X}`
      if (ley.length) { const p = document.createElement('div'); p.className = 'leyenda'; p.style.cssText = 'padding:6px 10px;background:#17120c'; p.innerHTML = ley.map(([c, n]) => `<span><i style="background:${c};width:10px;height:10px;border-radius:50%"></i>${esc(n)}</span>`).join(''); f.append(p) }
      const cap = f.querySelector('figcaption'); cap.innerHTML = pie(d, d.xy ? `${num(d.xy[0] / 10, 1)}, ${num(d.xy[1] / 10, 1)}` : L('tocá para ver coordenadas', 'tap for coordinates'))
      svg.onclick = v => { const r = svg.getBoundingClientRect(), x = (vx + (v.clientX - r.left) / r.width * an) / 10, y = (vy + (v.clientY - r.top) / r.height * al) / 10 / K; if (x >= 0 && y >= 0 && x <= 100 && y <= 100) cap.innerHTML = pie(d, `${num(x, 1)}, ${num(y, 1)}`) }
    }).catch(() => { f.querySelector('figcaption').textContent = L('No pude bajar el mapa', 'Could not load the map') })
  }
}

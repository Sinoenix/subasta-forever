// Un riff propio y una moneda, hechos en el momento: no hay archivos de audio ni música de nadie.
import { H } from './base.js'
let ctx = null
const listo = () => { if (!H.sonido) return null; try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); return ctx } catch { return null } }
export function riff() {
  const c = listo(); if (!c) return; const t0 = c.currentTime + .05, out = c.createGain(); out.gain.value = .16; const comp = c.createDynamicsCompressor(); out.connect(comp).connect(c.destination)
  const curva = new Float32Array(1024).map((_, i) => Math.tanh((i / 512 - 1) * 14)), dist = c.createWaveShaper(); dist.curve = curva; dist.oversample = '4x'; const caja = c.createBiquadFilter(); caja.type = 'lowpass'; caja.frequency.value = 3400; const gra = c.createBiquadFilter(); gra.type = 'highpass'; gra.frequency.value = 85; dist.connect(caja).connect(gra).connect(out)
  const acorde = (n, t, d, v = .3) => { const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.setTargetAtTime(v * .7, t + .05, .25); g.gain.setTargetAtTime(0, t + d, .035); g.connect(dist); for (const k of [0, 7, 12]) for (const de of [-5, 5]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 73.42 * 2 ** ((n + k) / 12); o.detune.value = de; o.connect(g); o.start(t); o.stop(t + d + .3) } }
  const golpe = (t, f, d, v) => { const n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * d, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 2; n.buffer = b; const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = f; const g = c.createGain(); g.gain.value = v; n.connect(q).connect(g).connect(out); n.start(t) }
  golpe(t0, 190, 1.5, 3.2); const p = .165; [[0, 0, .1], [0, 1, .1], [3, 2, .28], [0, 4, .1], [0, 5, .1], [5, 6, .28], [-2, 8, .26], [0, 10, 1.5]].forEach(([n, i, d]) => acorde(n, t0 + .35 + i * p, d)); [0, 4, 8, 10].forEach(i => golpe(t0 + .35 + i * p, 130, .16, 4.5)); [2, 6, 10].forEach(i => golpe(t0 + .35 + i * p, 6500, .13, 1))
}
export function moneda() {
  const c = listo(); if (!c) return; const t = c.currentTime
  for (const [d, f] of [[0, 2217], [.07, 2960], [.15, 2489]]) for (const [k, v] of [[1, .07], [2.76, .035], [5.4, .015]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(v, t + d); g.gain.exponentialRampToValueAtTime(.0001, t + d + .5 / k + .12); o.connect(g).connect(c.destination); o.start(t + d); o.stop(t + d + .8) }
}

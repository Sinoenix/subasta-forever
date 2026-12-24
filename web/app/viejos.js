// Para celulares con un navegador de hace unos años: lo poco que les falta.
const agrega = (o, n, f) => { if (!o[n]) Object.defineProperty(o, n, { value: f, configurable: true, writable: true }) }
const at = function (i) { i = Math.trunc(i) || 0; return this[i < 0 ? this.length + i : i] }
agrega(Array.prototype, 'at', at); agrega(String.prototype, 'at', at)
agrega(Array.prototype, 'findLastIndex', function (f) { for (let i = this.length - 1; i >= 0; i--) if (f(this[i], i, this)) return i; return -1 })
agrega(Array.prototype, 'flatMap', function (f) { return [].concat(...this.map(f)) })
agrega(Object, 'fromEntries', l => { const o = {}; for (const [k, v] of l) o[k] = v; return o })
if (typeof structuredClone === 'undefined') window.structuredClone = x => JSON.parse(JSON.stringify(x))

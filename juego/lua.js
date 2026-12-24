// Lector de tablas Lua (solo datos: nunca ejecuta nada). El mismo archivo sirve en Node y en la pagina.
(function (raiz) {
  function leerLua(src, i0) {
    let i = i0 || 0; const n = src.length
    const err = m => { throw new Error(m + ' en ' + i + ': ' + JSON.stringify(src.slice(i, i + 40))) }
    function ws() {
      for (;;) {
        const c = src.charCodeAt(i)
        if (c === 32 || c === 10 || c === 13 || c === 9) i++
        else if (c === 45 && src.charCodeAt(i + 1) === 45) {
          const m = /^--\[(=*)\[/.exec(src.substr(i, 12))
          if (m) { const e = src.indexOf(']' + m[1] + ']', i); i = e < 0 ? n : e + 2 + m[1].length }
          else { const e = src.indexOf('\n', i); i = e < 0 ? n : e + 1 }
        } else return
      }
    }
    function str() {
      const q = src.charCodeAt(i++); let s = i, out = null
      for (;;) {
        const c = src.charCodeAt(i)
        if (c === q) { const r = src.slice(s, i++); return out === null ? r : out + r }
        if (i >= n) err('texto sin cerrar')
        if (c === 92) {
          out = (out === null ? '' : out) + src.slice(s, i); const d = src[i + 1]
          if (d >= '0' && d <= '9') { const m = /^\d{1,3}/.exec(src.substr(i + 1, 3))[0]; out += String.fromCharCode(+m); i += 1 + m.length }
          else { out += { n: '\n', t: '\t', r: '\r', a: '', b: '\b', f: '\f', v: '\v' }[d] ?? d; i += 2 }
          s = i
        } else i++
      }
    }
    const id = /[A-Za-z_][A-Za-z0-9_]*/y, nu = /-?(0[xX][0-9a-fA-F]+|(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?)/y
    function val() {
      ws(); const c = src.charCodeAt(i)
      if (c === 123) return tab()
      if (c === 34 || c === 39) return str()
      if (c === 91) { const m = /^\[(=*)\[/.exec(src.substr(i, 12)); if (!m) err('valor'); const a = i + m[0].length, e = src.indexOf(']' + m[1] + ']', a); i = e + 2 + m[1].length; return src.slice(a, e).replace(/^\n/, '') }
      nu.lastIndex = i; let m = nu.exec(src)
      if (m) { i += m[0].length; let v = Number(m[0]); ws(); if (src[i] === '/') { i++; ws(); nu.lastIndex = i; m = nu.exec(src); i += m[0].length; v /= Number(m[0]) } return v }
      id.lastIndex = i; m = id.exec(src)
      if (m) { i += m[0].length; if (m[0] === 'true') return true; if (m[0] === 'false') return false; if (m[0] === 'nil') return undefined; if (/^(math|inf|nan)$/.test(m[0])) { i = src.indexOf('\n', i); return null } err('palabra ' + m[0]) }
      err('valor')
    }
    // Las listas 1..n quedan como Array (corridas a base 0); lo demas, como objeto.
    function tab() {
      i++; const arr = []; let obj = null
      for (;;) {
        ws(); const c = src.charCodeAt(i)
        if (c === 125) { i++; break }
        if (c === 91 && src.charCodeAt(i + 1) !== 91 && src.charCodeAt(i + 1) !== 61) {
          i++; const k = val(); ws(); if (src[i] !== ']') err(']'); i++; ws(); if (src[i] !== '=') err('='); i++
          const v = val(); if (v !== undefined) (obj = obj || {})[k] = v
        } else {
          id.lastIndex = i; const m = id.exec(src); let conNombre = false
          if (m) { let j = i + m[0].length; while (src.charCodeAt(j) <= 32) j++; if (src[j] === '=' && src[j + 1] !== '=') { conNombre = true; i = j + 1; const v = val(); if (v !== undefined) (obj = obj || {})[m[0]] = v } }
          if (!conNombre) { const v = val(); arr.push(v === undefined ? null : v) }
        }
        ws(); const d = src.charCodeAt(i); if (d === 44 || d === 59) i++
      }
      if (!obj) return arr
      for (let k = 0; k < arr.length; k++) if (arr[k] !== null) obj[k + 1] = arr[k]
      return obj
    }
    const v = val(); return [v, i]
  }
  // Las variables globales de un archivo SavedVariables:  NOMBRE = valor
  function leerGuardado(src, solo) {
    const out = {}, re = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*/gm; let m
    while ((m = re.exec(src))) {
      if (solo && !solo.includes(m[1])) continue
      const [v, f] = leerLua(src, m.index + m[0].length); out[m[1]] = v; re.lastIndex = f
    }
    return out
  }
  const api = { leerLua, leerGuardado }
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Lua = api
})(typeof self !== 'undefined' ? self : this)

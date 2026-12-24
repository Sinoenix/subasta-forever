// Listas para pegar en Auctionator (Shopping, Import): "nombre exacto";...;precio máximo en oro;...;cantidad
import { N, S } from './base.js'
export const apto = x => !/["^;]|^Objeto #/.test(N(x))
export function textoLista(nom, l) {
  const f = new Date().toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', hour12: false }).replace(/\D+/g, '-')
  return `${nom} ${f}h^` + l.filter(([x]) => apto(x)).map(([x, tope, q]) => `"${N(x)}";;0;0;0;0;0;0;0;${(Math.floor(tope) / 1e4).toFixed(4)};;;;${q}`).join('^')
}

// Lo que sabe un jugador con experiencia y no sale de los precios. Todo verificado para WoW Forever o general del juego.
import { L, n2 } from './base.js'
export const LUG = { bb: ['Booty Bay', 'Bahía del Botín'], und: ['Undercity', 'Entrañas'], ston: ['Stonard', 'Rocal'], tm: ['Tarren Mill', 'Molino Tarren'], bul: ['The Bulwark', 'El Baluarte'], grom: ["Grom'gol", "Grom'gol"], fc: ['Flame Crest', 'Peñasco Llamarada'], ham: ['Hammerfall', 'Sentencia'], kar: ['Kargath', 'Kargath'], tha: ['Thandol Span', 'Puente Thandol'], zor: ["Zoram'gar Outpost", "Avanzada de Zoram'gar"], ever: ['Everlook', 'Vista Eterna'], cruce: ['The Crossroads', 'El Cruce'] }
export const lug = k => n2(...LUG[k])
// zonas sin vuelo de la Horda: por dónde se entra
export const LLEGAR = {
  1419: () => L(`Volá a ${lug('ston')} y salí por el sur.`, `Fly to ${lug('ston')} and leave by the south.`), 1422: () => L(`Desde ${lug('und')}, cruzá por ${lug('bul')}.`, `From ${lug('und')}, cross at ${lug('bul')}.`),
  1416: () => L(`Volá a ${lug('tm')} y subí hacia el norte.`, `Fly to ${lug('tm')} and head north.`), 1430: () => L(`Volá a ${lug('ston')} y andá hacia el oeste.`, `Fly to ${lug('ston')} and head west.`),
  1431: () => L(`Volá a ${lug('grom')} y subí hacia el norte.`, `Fly to ${lug('grom')} and head north.`), 1433: () => L(`Volá a ${lug('fc')} y bajá hacia el sur.`, `Fly to ${lug('fc')} and head south.`),
  1436: () => L(`Volá a ${lug('grom')}, subí hasta el bosque y seguí hacia el oeste.`, `Fly to ${lug('grom')}, go up to the woods and head west.`), 1437: () => L(`Volá a ${lug('ham')} y cruzá por ${lug('tha')}.`, `Fly to ${lug('ham')} and cross at ${lug('tha')}.`),
  1439: () => L(`Volá a ${lug('zor')} y subí por la costa.`, `Fly to ${lug('zor')} and follow the coast north.`), 1432: () => L(`Volá a ${lug('kar')} y salí hacia el norte.`, `Fly to ${lug('kar')} and head north.`),
  1411: () => L('Está al lado de Orgrimmar.', 'Right outside Orgrimmar.'), 1412: () => L(`Está al pie de ${n2('Thunder Bluff', 'Cima del Trueno')}.`, `At the foot of ${n2('Thunder Bluff', 'Cima del Trueno')}.`),
}
// Cómo juega cada clase para hacer oro
export const CLASE_TIP = {
  druida: () => [L('Herboristería es tu fuerte: juntás en forma de viaje y escapás fácil.', 'Herbalism is your strength: gather in travel form and escape easily.'), L('Para matar, forma felina. Curate entre peleas y casi no gastás en comida.', 'To kill, use cat form. Heal between fights and you barely spend on food.'), L('Con sigilo entrás a lugares donde otros no pueden.', 'Stealth gets you into places others can’t reach.')],
  guerrero: () => [L('Lo que te frena es la vida entre peleas: llevá vendas y comida barata.', 'What slows you down is health between fights: carry bandages and cheap food.'), L('Elegí mobs 2 o 3 niveles más bajos. Matás más por hora y descansás menos.', 'Pick mobs 2 or 3 levels below you. More kills per hour, less resting.'), L('Desde diciembre los mobs pegan 20% más: de a uno, no juntes tres.', 'Since December mobs hit 20% harder: pull one at a time, not three.')],
  cazador: () => [L('La mascota aguanta y vos no parás nunca: sos de los mejores para farmear solo.', 'The pet tanks and you never stop: one of the best solo farmers.'), L('Con Desuello sumás cuero en cada muerte.', 'With Skinning you add leather on every kill.'), L('Dejá siempre lugar en las bolsas: vas a llenar rápido.', 'Keep bag space free: you will fill up fast.')],
  mago: () => [L('Fabricás tu comida y agua: no gastás nada.', 'You make your own food and water: no costs.'), L('Vendé portales en Orgrimmar mientras se vende lo tuyo.', 'Sell portals in Orgrimmar while your auctions sell.'), L('Varias granjas en grupo de mago se cerraron en diciembre: mirá Novedades antes de copiar un video.', 'Several mage AoE farms were closed in December: check News before copying a video.')],
  picaro: () => [L('Robale el bolsillo a los humanoides antes de matarlos.', 'Pick pocket humanoids before killing them.'), L('Abrí las cajas de los demás en la ciudad por una propina.', 'Open other people’s lockboxes in town for a tip.'), L('Con sigilo llegás directo al mejor campamento.', 'Stealth takes you straight to the best camp.')],
  brujo: () => [L('Con el abisario y tus maldiciones matás varios sin parar.', 'With the voidwalker and your curses you chain several kills.'), L('Drenar vida reemplaza a la comida.', 'Drain Life replaces food.'), L('Guardá pocas piedras: ocupan lugar para lo que vale oro.', 'Keep few shards: they take space from what is worth gold.')],
  chaman: () => [L('Lobo fantasmal te mueve rápido entre mobs y entre plantas.', 'Ghost Wolf moves you fast between mobs and herbs.'), L('Los elementales te convienen: sueltan aire, fuego, tierra y agua, que se venden bien.', 'Elementals suit you: they drop air, fire, earth and water, which sell well.')],
  paladin: () => [L('Matás lento pero no parás nunca: juntá varios más débiles que vos.', 'You kill slowly but never stop: gather several weaker mobs.'), L('Los no-muertos son tu presa ideal.', 'Undead are your ideal prey.')],
  sacerdote: () => [L('Forma de las Sombras y varita: casi no gastás maná.', 'Shadowform and wand: you barely use mana.'), L('Buscá humanoides, que dan tela y monedas.', 'Look for humanoids: cloth and coins.')],
}
export const CONSEJOS = () => [
  L('Se vende más entre las 20 y las 23. Publicá antes de esa hora.', 'Most sales happen between 8 and 11 pm (Argentina). Post before that.'),
  L('De 8 a 10 de la mañana hay menos gente juntando: es el mejor momento para hierbas.', 'From 8 to 10 am (Argentina) fewer people gather: best time for herbs.'),
  L('El depósito vuelve si se vende. Con materiales es casi nada, con armas y armaduras cuesta: 8 horas sale la tercera parte que 24.', 'The deposit comes back if it sells. Tiny for materials, high for gear: 8 hours costs a third of 24.'),
  L('No bajes el precio de a mucho. Un cobre menos que el más barato alcanza.', 'Don’t undercut by a lot. One copper below the cheapest is enough.'),
  L('Lo gris se vende al vendedor. Lo verde, miralo acá antes: a veces vale más desencantado.', 'Greys go to the vendor. Check greens here first: sometimes they are worth more disenchanted.'),
  L('Si algo subió de golpe, vendé hoy y comprá otro día.', 'If something jumped in price, sell today and buy another day.'),
  L('Cuatro bolsas grandes valen más que un arma nueva: volvés menos a la ciudad.', 'Four big bags beat a new weapon: fewer trips to town.'),
  L('Nunca gastes más de un cuarto de tu oro en un solo objeto para revender.', 'Never put more than a quarter of your gold in a single item to flip.'),
  L('Los martes hay mantenimiento y cambios. Mirá Novedades antes de comprar mucho de algo.', 'Tuesdays bring maintenance and changes. Check News before buying a lot of something.'),
  L('¿Se despertó el más chico? Tocá Pausa sin culpa: los mobs no se van a ningún lado.', 'Did the little one wake up? Hit Pause without guilt: the mobs aren’t going anywhere.'),
  L('Con mate se farmea mejor. No está medido, pero todos lo sabemos.', 'Farming goes better with mate. It hasn’t been measured, but we all know it.'),
  L('Si vas a decir “una más y me voy a dormir”, elegí la misión de 30 minutos.', 'If you are about to say “one more and I’m off to bed”, pick the 30 minute quest.'),
  L('Primeros auxilios se sube con la tela que juntás y te ahorra comida toda la vida.', 'First Aid levels with the cloth you loot and saves you food forever.'),
]

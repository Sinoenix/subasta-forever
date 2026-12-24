# La Hermandad del Oro

Página para hacer oro en World of Warcraft: Forever (US, PvP, Horda): https://sinoenix.github.io/subasta-forever/

- **Misión**: qué hacer ahora con tu personaje, según el tiempo y las ganas que tengas, paso a paso y con mapa.
- **Farmear, Subasta, Oficios, Precios, Mi oro**: todo lo demás, con el botón Avanzado.
- En español e inglés, y con los nombres del juego en el idioma en que juega cada uno.
- `claude.txt`: los precios y las mejores jugadas de la hora, en texto, para pasarle el enlace a Claude.

## Cómo anda

1. `recolector.py` lee cada hora la subasta de la Horda y la neutral con la API de Blizzard y guarda la lectura en la rama `datos`.
2. `juego/generar.js` arma una vez por día los datos del juego (mobs, botín, recetas, mapas, novedades) desde [forever-db](https://github.com/foreverfraddons/forever-db).
3. `armar_sitio.py` junta todo en archivos chicos y `juego/resumen.mjs` escribe `claude.txt`.
4. `web/` es la página. Las cuentas están en `web/app/calculo.js`, sin nada de pantalla.

Las claves de Blizzard viven en los Secrets de GitHub (`BLIZZARD_ID` y `BLIZZARD_SECRET`). Los personajes, bolsas y anotaciones de cada uno quedan solo en su navegador.

Fuentes y licencias: [CREDITOS.md](CREDITOS.md).

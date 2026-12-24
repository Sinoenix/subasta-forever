"""Convierte las lecturas guardadas en los archivos que lee la pagina.

  python armar_sitio.py datos _site [juego/datos]
"""
import glob, hashlib, json, os, shutil, statistics, sys
from array import array
from collections import defaultdict
import subasta as S
from recolector import UTC3, como_uno, horas, leer_estado, leer_gz, lectura

AQUI = os.path.dirname(os.path.abspath(__file__))
PARTES = 64
NIVELES = 25
# Parches que cambiaron para siempre lo que vale un grupo: su precio habitual se calcula solo desde ahi.
EVENTOS = [{"t": 1797555840, "g": "hierbas", "x": "parche del 17/12: cada planta da el doble de hierbas"}]
SUFIJOS = {12688: "Intellect", 12689: "Spirit", 12690: "Stamina", 12691: "the Owl", 12718: "the Eagle", 12719: "the Whale", 12720: "the Owl", 12721: "the Monkey",
           12722: "the Bear", 12723: "the Gorilla", 12724: "the Falcon", 12725: "the Boar", 12726: "the Wolf", 12727: "the Tiger", 12728: "Agility", 12729: "Intellect",
           12730: "Spirit", 12731: "Stamina", 12732: "Strength", 12733: "Power", 12734: "Magic", 12735: "Healing", 12736: "Defense", 12737: "Regeneration",
           12738: "Concentration", 12739: "Eluding", 12740: "Arcane Protection", 12741: "Fire Protection", 12742: "Frost Protection", 12743: "Nature Protection",
           12744: "Shadow Protection", 12745: "the Sorcerer", 12746: "the Elder", 12747: "the Channeler", 12748: "the Physician", 12749: "the Prophet",
           12750: "the Hierophant", 12751: "the Bandit", 12752: "the Beast", 12753: "the Champion", 12754: "the Defender", 12755: "the Knight", 12756: "Arcane Wrath",
           12757: "Fiery Wrath", 12758: "Frozen Wrath", 12759: "Holy Wrath", 12760: "Nature's Wrath", 12761: "Shadow Wrath", 12918: "Magic", 12963: "Arcane Resistance",
           12986: "Frost Resistance", 12987: "Nature Resistance", 12988: "Shadow Resistance", 12989: "Fire Resistance"}
CLASES = {0: "Consumable", 1: "Container", 2: "Weapon", 4: "Armor", 7: "Trade Goods", 9: "Recipe"}


def grupo(en, cls, sub):
    g = S.group_of(en, sub, cls)
    if g:
        return g
    if cls == "Trade Goods":
        return {"Cooking": "cocina", "Cloth": "telas", "Metal & Stone": "minerales", "Enchanting": "encantamiento",
                "Elemental": "elementales"}.get(sub, "materiales")
    return {"Consumable": "consumibles", "Armor": "equipo", "Weapon": "equipo", "Recipe": "recetas",
            "Container": "bolsas"}.get(cls, "otros")


def leer_casa(d, casa):
    """Historial de una subasta: tiempos, puntos por objeto, vendidas en la ventana y dias resumidos."""
    hs = horas(d, casa)
    tss = sorted(hs)
    H, sold, cov = defaultdict(lambda: array("d")), defaultdict(float), 0
    desde = (tss[-1] if tss else 0) - S.REF_DAYS * 86400
    for i, t in enumerate(tss):
        c, rows = lectura(hs[t])
        if t >= desde:
            cov += c
        for r in rows:
            k = int(r[0])
            if r[4]:
                H[k].extend((i, r[2], r[1], r[4]))             # i, mercado, minimo, unidades
            if t >= desde:
                sold[k] += r[6]
    D, dts = defaultdict(list), []
    for p in sorted(glob.glob(os.path.join(d, casa + "d", "*.csv.gz")), key=lambda p: int(os.path.basename(p)[:-7])):
        t = int(os.path.basename(p)[:-7])
        if not tss or t + 86400 > tss[0]:
            continue
        for r in lectura(p)[1]:
            D[int(r[0])].append((len(dts), round(r[2]), round(r[1]), round(r[4])))
        dts.append(t + 43200)
    return tss, H, sold, cov, D, dts


def habitual(pts, tss, corte):
    """Mediana de las medianas de cada dia, si hay historia suficiente."""
    dias = defaultdict(list)
    for i, m, _, _ in pts:
        if tss[int(i)] >= corte:
            dias[(tss[int(i)] - UTC3) // 86400].append(m)
    if len(dias) >= S.MIN_DAYS and sum(map(len, dias.values())) >= S.MIN_SNAPS:
        return round(statistics.median(statistics.median(v) for v in dias.values())), len(dias)
    return None, len(dias)


def sufijo(clave):
    ids = [int(x) for x in clave.split(":")[1].split("-")]
    return next((SUFIJOS[i] for i in ids if i in SUFIJOS), None)


def main(d, out, juego=os.path.join(AQUI, "juego", "datos")):
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(os.path.join(out, "datos"))
    with open(os.path.join(d, "objetos.json"), encoding="utf-8") as f:
        items = json.load(f)
    base = {}                                                  # datos fijos de cada objeto (forever-db)
    if os.path.exists(os.path.join(juego, "objetos.json")):
        with open(os.path.join(juego, "objetos.json"), encoding="utf-8") as f:
            base = json.load(f)
    tss, H, sold, cov, D, dts = leer_casa(d, "")
    ntss, NH, nsold, ncov, _, _ = leer_casa(d, "n")
    ult = tss[-1]
    desde = ult - S.REF_DAYS * 86400
    st, nst = leer_estado(), leer_estado("n")
    lots, nlots, varia = defaultdict(lambda: defaultdict(int)), defaultdict(lambda: defaultdict(int)), defaultdict(dict)
    for k, q, u, _ in como_uno(st["lots"]).values():
        lots[int(k)][round(u)] += q
    for k, q, u, _ in como_uno(nst["lots"]).values():
        nlots[int(k)][round(u)] += q
    for k, q, u, _ in st["lots"].values():                     # "of the Bear": cada sufijo con su precio
        if ":" in k:
            s = sufijo(k) or "?"
            v = varia[int(k.split(":")[0])].setdefault(s, [round(u), 0])
            v[0], v[1] = min(v[0], round(u)), v[1] + q
    if not nlots and os.path.exists(os.path.join(d, "neutral.json.gz")):     # sin cache: queda la foto chica
        for k, ls in json.loads(leer_gz(os.path.join(d, "neutral.json.gz")))["n"].items():
            nlots[int(k)] = dict(ls)
    filas, partes, objetos = [], [dict() for _ in range(PARTES)], {}

    def ficha(k):
        en, es, cls, sub, vendor = items.get(str(k), ["", "", "", "", 0])
        b = base.get(str(k)) or [en, None, 0, 0, None, 0, 0, 0, 0]
        en = en or b[0] or "Objeto #%d" % k
        cls = cls or CLASES.get(b[4], "")
        # nombre en ingles, en español si cambia, grupo, calidad, nivel, nivel pedido, clase, lugar, icono, tabla de desencantar, vendedor
        return [en, es if es and es != en else 0, grupo(en, cls, sub), 1 if b[1] is None else b[1], b[2], b[3], b[4], b[5], b[6], b[7], vendor or b[8]]

    for k in sorted(set(H) | set(D) | set(NH)):
        pts = [tuple(H[k][j:j + 4]) for j in range(0, len(H[k]), 4)] if k in H else []
        npts = [tuple(NH[k][j:j + 4]) for j in range(0, len(NH[k]), 4)] if k in NH else []
        o = objetos[k] = ficha(k)
        corte = max([desde] + [e["t"] for e in EVENTOS if e["g"] == o[2] and e["t"] <= ult])
        ref, dias = habitual(pts, tss, corte)

        def hace(h):
            """Precio de hace h horas, si hay una lectura a menos de un 15% de esa distancia."""
            c = min(pts, key=lambda p: abs(ult - tss[int(p[0])] - h * 3600), default=None)
            return round(c[1]) if c and abs(ult - tss[int(c[0])] - h * 3600) <= h * 540 else None
        ahora = pts[-1] if pts and tss[int(pts[-1][0])] == ult else None
        nah = npts[-1] if npts and ntss[int(npts[-1][0])] == ntss[-1] else None
        filas.append([k, round(ahora[2]) if ahora else None, round(ahora[1]) if ahora else None, round(ahora[3]) if ahora else 0, ref, dias,
                      round(sold[k] / cov * 86400, 1) if cov >= 43200 else None, hace(24), hace(168),
                      round(nah[2]) if nah else None, round(nah[1]) if nah else None, round(nah[3]) if nah else 0,
                      round(nsold[k] / ncov * 86400, 1) if ncov >= 43200 else None])
        p = {"h": [[int(i), round(m), round(a), round(q)] for i, m, a, q in pts], "l": sorted(lots[k].items())[:NIVELES]}
        if D.get(k):
            p["d"] = D[k]
        if npts:
            p["n"] = [[int(i), round(m), round(a), round(q)] for i, m, a, q in npts]
            p["nl"] = sorted(nlots[k].items())[:NIVELES]
        if k in varia:
            p["v"] = sorted(([s, *v] for s, v in varia[k].items()), key=lambda v: v[1])[:40]
        partes[k % PARTES][k] = p
    ofertas, rutas, inversas = {}, {}, {}
    comision = 1 - S.DEFAULTS["corte"]
    for f in filas:
        k, mn, ref, vendor = f[0], f[1], f[4], objetos[f[0]][10]
        ls, nl = sorted(lots[k].items()), sorted(nlots[k].items())
        if ls and ls[0][0] < max((ref or 0) * comision, vendor):
            ofertas[k] = ls[:NIVELES]                          # barato en la Horda, para revender o para el vendedor
        if nl and mn and nl[0][0] < mn * comision:
            rutas[k] = nl[:NIVELES]                            # barato en Booty Bay, para vender en la Horda
        if ls and f[9] and ls[0][0] < f[9] * .85:
            inversas[k] = ls[:NIVELES]                         # barato en la Horda, para vender en Booty Bay (cobra 15%)
    for k, b in base.items():                                  # reactivos y botin que hoy no estan en la subasta
        if int(k) not in objetos:
            objetos[int(k)] = ficha(int(k))

    def guardar(n, x):
        p = os.path.join(out, "datos", n)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "w", encoding="utf-8") as fh:
            json.dump(x, fh, ensure_ascii=False, separators=(",", ":"))
    guardar("objetos.json", objetos)
    guardar("precios.json", {"jv": huella(os.path.join(juego, "*.json")), "ov": huella(os.path.join(out, "datos", "objetos.json")), "ts": ult, "tsn": nst["ts"] or (ntss[-1] if ntss else 0), "lecturas": len(tss),
            "dias": len({(t - UTC3) // 86400 for t in tss}) + len(dts), "min_dias": S.MIN_DAYS, "min_lecturas": S.MIN_SNAPS, "corte": S.DEFAULTS["corte"],
            "cubierto": cov, "ncubierto": ncov, "partes": PARTES, "th": tss, "td": dts, "tn": ntss, "eventos": EVENTOS, "f": filas})
    guardar("ofertas.json", {"ofertas": ofertas, "rutas": rutas, "inversas": inversas})
    for i, p in enumerate(partes):
        guardar("p/%d.json" % i, p)
    copiar_juego(juego, out, guardar)
    version = copiar_web(out)
    print("%d objetos, %d lecturas, %d dias resumidos, %d de la neutral, version %s" % (len(filas), len(tss), len(dts), len(ntss), version))


def huella(*patrones):
    h = hashlib.sha1()
    for p in sorted(x for pat in patrones for x in glob.glob(pat, recursive=True)):
        if os.path.isfile(p) and not p.endswith("meta.json"):
            with open(p, "rb") as f:
                h.update(f.read())
    return h.hexdigest()[:10]


def copiar_juego(juego, out, guardar):
    """Mobs, recetas y nodos van enteros; mapas y fuentes, en pedazos que la pagina pide cuando hacen falta."""
    def leer(n):
        with open(os.path.join(juego, n + ".json"), encoding="utf-8") as fh:
            return json.load(fh)
    if not os.path.isdir(juego):
        return
    for n in ("recetas", "vendedores", "desencantar", "noticias", "eventos", "fijos"):
        shutil.copy(os.path.join(juego, n + ".json"), os.path.join(out, "datos"))
    zonas, nodos, mobs, fuentes = leer("zonas"), leer("nodos"), leer("mobs"), leer("fuentes")
    mapas = {ui: {"b": z.pop("b"), "v": z["v"], "n": nodos["p"].get(ui, []), "m": []} for ui, z in zonas.items()}
    for i, m in enumerate(mobs):
        ui = str(m[4])
        if ui in mapas:
            mapas[ui]["m"].append([i, m.pop()])
        else:
            m.pop()
    guardar("mobs.json", mobs)
    guardar("nodos.json", {"tipos": nodos["tipos"], "z": {ui: [[n[0], (len(n) - 1) // 2] for n in l] for ui, l in nodos["p"].items()}})
    guardar("zonas.json", zonas)
    for ui, m in mapas.items():
        guardar("zona/%s.json" % ui, m)
    trozos = [dict() for _ in range(32)]
    for k, v in fuentes.items():
        trozos[int(k) % 32][k] = v
    for i, t in enumerate(trozos):
        guardar("f/%d.json" % i, t)


def copiar_web(out):
    """El codigo va en una carpeta con la huella de su contenido: asi el navegador nunca mezcla versiones."""
    web = os.path.join(AQUI, "web")
    lua = os.path.join(AQUI, "juego", "lua.js")                # el mismo lector de archivos que usa el generador
    v = huella(os.path.join(web, "app", "**"), lua)
    for n in os.listdir(web):
        o = os.path.join(web, n)
        if n == "app":
            shutil.copytree(o, os.path.join(out, "v", v))
            shutil.copy(lua, os.path.join(out, "v", v))
        elif os.path.isdir(o):
            shutil.copytree(o, os.path.join(out, n))
        else:
            with open(o, "rb") as f:
                t = f.read()
            with open(os.path.join(out, n), "wb") as f:
                f.write(t.replace(b"__V__", v.encode()))
    return v


if __name__ == "__main__":
    main(*(sys.argv[1:4] if len(sys.argv) > 2 else ("datos", "_site")))

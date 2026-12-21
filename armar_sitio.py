"""Convierte las lecturas guardadas en los archivos que lee la pagina."""
import glob, json, os, shutil, statistics, sys
from array import array
from collections import defaultdict
import subasta as S
from recolector import ESTADO, UTC3, horas, leer_gz, lectura

PARTES = 64
NIVELES = 25
# Parches que cambiaron para siempre lo que vale un grupo: su precio habitual se calcula solo desde ahi.
EVENTOS = [{"t": 1797555840, "g": "hierbas", "x": "parche del 17/12: cada planta da el doble de hierbas"}]


def grupo(en, cls, sub):
    g = S.group_of(en, sub, cls)
    if g:
        return g
    if cls == "Trade Goods":
        return {"Cooking": "cocina", "Cloth": "telas", "Metal & Stone": "minerales", "Enchanting": "encantamiento",
                "Elemental": "elementales"}.get(sub, "materiales")
    return {"Consumable": "consumibles", "Armor": "equipo", "Weapon": "equipo", "Recipe": "recetas",
            "Container": "bolsas"}.get(cls, "otros")


def main(d, out):
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(os.path.join(out, "datos"))
    shutil.copy(os.path.join(os.path.dirname(os.path.abspath(__file__)), "web", "index.html"), out)
    with open(os.path.join(d, "objetos.json"), encoding="utf-8") as f:
        items = json.load(f)
    st = json.loads(leer_gz(ESTADO)) if os.path.exists(ESTADO) else {"lots": {}}
    hs = horas(d)
    tss = sorted(hs)
    ult = tss[-1]
    desde = ult - S.REF_DAYS * 86400
    H = defaultdict(lambda: array("d"))             # id -> i, mercado, min, unidades (repetido)
    sold, cov = defaultdict(float), 0
    for i, t in enumerate(tss):
        c, rows = lectura(hs[t])
        if t >= desde:
            cov += c
        for r in rows:
            k = int(r[0])
            if r[4]:
                H[k].extend((i, r[2], r[1], r[4]))
            if t >= desde:
                sold[k] += r[6]
    D, dts = defaultdict(list), []                  # dias anteriores a las lecturas por hora
    for p in sorted(glob.glob(os.path.join(d, "d", "*.csv.gz")), key=lambda p: int(os.path.basename(p)[:-7])):
        t = int(os.path.basename(p)[:-7])
        if t + 86400 > tss[0]:
            continue
        for r in lectura(p)[1]:
            D[int(r[0])].append((len(dts), round(r[2]), round(r[1]), round(r[4])))
        dts.append(t + 43200)
    lots = defaultdict(lambda: defaultdict(int))
    for k, q, u, _ in st["lots"].values():
        lots[int(k)][round(u)] += q
    filas, partes = [], [dict() for _ in range(PARTES)]
    for k in sorted(set(H) | set(D)):
        pts = [tuple(H[k][j:j + 4]) for j in range(0, len(H[k]), 4)]
        en, es, cls, sub, vendor = items.get(str(k), ["", "", "", "", 0])
        g = grupo(en, cls, sub)
        corte = max([desde] + [e["t"] for e in EVENTOS if e["g"] == g and e["t"] <= ult])
        dias = defaultdict(list)
        for i, m, _, _ in pts:
            if tss[int(i)] >= corte:
                dias[(tss[int(i)] - UTC3) // 86400].append(m)
        n = sum(map(len, dias.values()))
        ref = statistics.median(statistics.median(v) for v in dias.values()) if len(dias) >= S.MIN_DAYS and n >= S.MIN_SNAPS else None

        def hace(h):
            """Precio de hace h horas, si hay una lectura a menos de un 15% de esa distancia."""
            c = min(pts, key=lambda p: abs(ult - tss[int(p[0])] - h * 3600), default=None)
            return round(c[1]) if c and abs(ult - tss[int(c[0])] - h * 3600) <= h * 540 else None
        ahora = pts[-1] if pts and tss[int(pts[-1][0])] == ult else None
        filas.append([k, en or "Objeto #%d" % k, es or en or "Objeto #%d" % k, g, vendor,
                      round(ahora[2]) if ahora else None, round(ahora[1]) if ahora else None,
                      round(ahora[3]) if ahora else 0, ref and round(ref), len(dias),
                      round(sold[k] / cov * 86400, 1) if cov >= 43200 else None, hace(24), hace(168)])
        partes[k % PARTES][k] = {"h": [[int(i), round(m), round(a), round(q)] for i, m, a, q in pts],
                                 "d": D.get(k, []), "l": sorted(lots[k].items())[:NIVELES]}
    ofertas = {}                                    # publicaciones baratas, para calcular con tu oro en la pagina
    for f in filas:
        tope = max((f[8] or 0) * (1 - S.DEFAULTS["corte"]), f[4])
        ls = sorted(lots[f[0]].items())
        if ls and ls[0][0] < tope:
            ofertas[f[0]] = ls[:NIVELES]

    np, neu = os.path.join(d, "neutral.json.gz"), {"ts": 0, "n": {}}
    if os.path.exists(np):
        neu = json.loads(leer_gz(np))
    rutas = {}                                      # mas barato en la neutral que lo que deja venderlo en la Horda
    for f in filas:
        ls = neu["n"].get(str(f[0]))
        if ls and f[5] and ls[0][0] < f[5] * (1 - S.DEFAULTS["corte"]):
            rutas[f[0]] = ls

    def guardar(n, x):
        with open(os.path.join(out, "datos", n), "w", encoding="utf-8") as fh:
            json.dump(x, fh, ensure_ascii=False, separators=(",", ":"))
    guardar("resumen.json", {"ts": ult, "lecturas": len(tss), "dias": len({(t - UTC3) // 86400 for t in tss}) + len(dts),
            "min_dias": S.MIN_DAYS, "min_lecturas": S.MIN_SNAPS, "corte": S.DEFAULTS["corte"], "cubierto": cov,
            "partes": PARTES, "th": tss, "td": dts, "filas": filas, "ofertas": ofertas,
            "rutas": rutas, "eventos": EVENTOS, "ts_neutral": neu["ts"]})
    for i, p in enumerate(partes):
        guardar("%d.json" % i, p)
    print("%d objetos, %d lecturas, %d dias resumidos" % (len(filas), len(tss), len(dts)))


if __name__ == "__main__":
    main(*(sys.argv[1:3] if len(sys.argv) > 2 else ("datos", "_site")))

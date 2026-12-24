"""Una lectura de las dos subastas (Horda y neutral) para la version que corre sola en GitHub.

  python recolector.py --dir datos      baja las subastas y guarda la lectura si es nueva

Las claves llegan por BLIZZARD_ID y BLIZZARD_SECRET (Secrets de GitHub). Nunca van en un archivo.

En "datos" quedan, por cada subasta ("" = Horda, "n" = neutral de Booty Bay, Gadgetzan y Everlook):
  h/ nh/     una lectura por archivo: id, minimo, mercado, mediana, unidades, publicaciones, vendidas
  d/ nd/     un resumen por dia
"""
import argparse, csv, glob, gzip, io, json, os, sys, time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from email.utils import parsedate_to_datetime
import subasta as S

NEUTRAL = 116              # Blackwater PvP: Booty Bay, Gadgetzan y Everlook
HORAS_DIAS = 21            # dias que se guardan lectura por lectura; despues queda un promedio por dia
ESTADO = os.environ.get("ESTADO", os.path.join("estado", "estado.json.gz"))
UTC3 = 3 * 3600            # los dias se cortan a la medianoche de Argentina


def leer_gz(path):
    with gzip.open(path, "rt", encoding="utf-8") as f:
        return f.read()


def escribir_gz(path, text):
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "wb") as f, gzip.GzipFile(fileobj=f, mode="wb", filename="", mtime=0) as g:
        g.write(text.encode())
    os.replace(tmp, path)


def lectura(path):
    """(segundos cubiertos para estimar ventas, [[id, min, mercado, mediana, unidades, publicaciones, vendidas]])"""
    head, _, body = leer_gz(path).partition("\n")
    return int(head[1:]), [[float(x) for x in r] for r in csv.reader(io.StringIO(body))]


def texto(covered, rows):
    return "#%d\n" % covered + "\n".join(",".join("%d" % round(x) for x in r) for r in rows)


def horas(d, casa=""):
    return {int(os.path.basename(p)[:-7]): p for p in sorted(glob.glob(os.path.join(d, casa + "h", "*.csv.gz")))}


def estado_de(casa=""):
    """Todas las publicaciones de la ultima lectura. Pesa mucho: va al cache, no al historial."""
    if not casa:
        return ESTADO
    return os.path.join(os.path.dirname(ESTADO), "neutral.json.gz")


def leer_estado(casa=""):
    p = estado_de(casa)
    return json.loads(leer_gz(p)) if os.path.exists(p) else {"ts": 0, "lots": {}}


def como_uno(lots):
    """El equipo que solo existe con sufijo al azar se sigue como un objeto unico: el precio de cualquier sufijo.
    Si tambien hay publicaciones sin sufijo, mandan esas."""
    lisos = {v[0] for v in lots.values() if ":" not in v[0]}
    out = {}
    for i, (k, q, u, t) in lots.items():
        base = k.split(":")[0]
        if k == base or base not in lisos:
            out[i] = [base, q, u, t]
    return out


def guardar(d, ts, lots, casa=""):
    """Devuelve False si la lectura ya estaba."""
    st = leer_estado(casa)
    ultima = max(horas(d, casa), default=0)
    if ts <= ultima:
        if st["ts"] != ts == ultima:
            escribir_gz(estado_de(casa), json.dumps({"ts": ts, "lots": lots}, separators=(",", ":")))
        return False
    gap = ts - st["ts"]
    ok = bool(st["lots"]) and gap <= S.SALES_GAP
    sold = defaultdict(int)
    if ok:
        for k, q in S.estimate_sales(st["lots"], lots).items():
            sold[k.split(":")[0]] += q
    now = S.summarize(como_uno(lots))
    rows = [[int(k), *v, sold.get(k, 0)] for k, v in now.items()]
    rows += [[int(k), 0, 0, 0, 0, 0, q] for k, q in sold.items() if k not in now]   # se agoto
    escribir_gz(os.path.join(d, casa + "h", "%d.csv.gz" % ts), texto(gap if ok else 0, sorted(rows)))
    escribir_gz(estado_de(casa), json.dumps({"ts": ts, "lots": lots}, separators=(",", ":")))
    cerrar_dias(d, ts, casa)
    return True


def cerrar_dias(d, ts, casa=""):
    """Resume cada dia terminado y borra las lecturas viejas, siempre en ese orden."""
    hoy, dias = (ts - UTC3) // 86400, {}
    for t, p in horas(d, casa).items():
        dias.setdefault((t - UTC3) // 86400, []).append(p)
    for dia, paths in dias.items():
        out = os.path.join(d, casa + "d", "%d.csv.gz" % (dia * 86400 + UTC3))
        if dia < hoy and not os.path.exists(out):
            acc, cov = {}, 0
            for p in paths:
                c, rows = lectura(p)
                cov += c
                for r in rows:
                    a = acc.setdefault(int(r[0]), [[], [], [], [], [], 0])
                    if r[4]:
                        for i in range(5):
                            a[i].append(r[i + 1])
                    a[5] += r[6]
            rows = [[k, min(a[0]), *(sum(a[i]) / len(a[i]) for i in range(1, 5)), a[5]]
                    for k, a in sorted(acc.items()) if a[0]]
            escribir_gz(out, texto(cov, rows))
        if dia < hoy - HORAS_DIAS and os.path.exists(out):
            for p in paths:
                os.remove(p)


def nombres(d, api, ids):
    path = os.path.join(d, "objetos.json")
    have = {}
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            have = json.load(f)
    todo = [i for i in ids if i not in have]

    def fetch(i):
        for ns in ("static-forever", "static-classic1x"):
            s, x, _ = api.get("/data/wow/item/%s" % i, ns)
            if s == 200:
                return i, [S.loc(x.get("name"), "en_US"), S.loc(x.get("name"), "es_MX"),
                           S.loc((x.get("item_class") or {}).get("name"), "en_US"),
                           S.loc((x.get("item_subclass") or {}).get("name"), "en_US"), int(x.get("sell_price") or 0)]
            if s != 404:
                return i, None                # fallo pasajero: se reintenta en la proxima lectura
        return i, ["", "", "", "", 0]         # la API no lo tiene: el nombre sale de la base del juego
    if todo:
        with ThreadPoolExecutor(8) as ex:
            have.update({i: v for i, v in ex.map(fetch, todo) if v})
        with open(path, "w", encoding="utf-8") as f:
            json.dump(have, f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)


def salida(nuevo, claves=True):
    out = os.environ.get("GITHUB_OUTPUT")
    if out:
        with open(out, "a") as f:
            f.write("nuevo=%s\nclaves=%s\n" % ("si" if nuevo else "no", "si" if claves else "no"))


def fecha(stamp):
    return int(parsedate_to_datetime(stamp).timestamp()) if stamp else int(time.time())


def bajar(api, cfg, casa_id):
    """(codigo, publicaciones, fecha)"""
    base = "/data/wow/ruleset/%s/auctions/%s" % (cfg["ruleset"], casa_id)
    c1, gear, lm = api.get(base, "dynamic-forever")
    if c1 != 200:
        return c1, None, 0
    c2, mats, lm2 = api.get(base + "/commodities", "dynamic-forever")
    if c2 != 200:
        return c2, None, 0
    if not (gear.get("auctions") and mats.get("auctions")):
        return 200, {}, 0
    return 200, S.lots_from(gear["auctions"], mats["auctions"]), fecha(lm2 or lm)


def neutral(d, api, cfg):
    """La subasta neutral. Si falla, la de la Horda sigue igual."""
    code, lots, ts = bajar(api, cfg, NEUTRAL)
    if not lots:
        print("::warning::No pude leer la subasta neutral (codigo %s). Queda la lectura anterior." % code)
        return set(), False
    lv = {}
    for k, q, u, _ in como_uno(lots).values():
        x = lv.setdefault(k, {})
        x[round(u)] = x.get(round(u), 0) + q
    path = os.path.join(d, "neutral.json.gz")
    nuevo = guardar(d, ts, lots, "n")
    if nuevo or not os.path.exists(path) or json.loads(leer_gz(path))["ts"] < ts:
        escribir_gz(path, json.dumps({"ts": ts, "n": {k: sorted(v.items())[:25] for k, v in sorted(lv.items())}}, separators=(",", ":")))
        nuevo = True
    return {v[0].split(":")[0] for v in lots.values()}, nuevo


def main(api=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", default="datos")
    a = ap.parse_args()
    cfg = {**S.DEFAULTS, "client_id": os.environ.get("BLIZZARD_ID", "").strip(),
           "client_secret": os.environ.get("BLIZZARD_SECRET", "").strip()}
    if not api and not (cfg["client_id"] and cfg["client_secret"]):
        print("::warning::Faltan las claves: carga BLIZZARD_ID y BLIZZARD_SECRET en Settings > Secrets and variables > Actions.")
        return salida(False, False)
    api = api or S.Blizzard(cfg)
    code, lots, ts = bajar(api, cfg, cfg["house"])
    if code != 200:
        sys.exit({401: "Blizzard rechazo las claves: revisa los dos Secrets.", 403: "Blizzard nego el acceso.",
                  404: "Blizzard no encuentra esa subasta."}.get(code, "Blizzard no responde (codigo %s)." % code))
    if not lots:
        sys.exit("Blizzard devolvio una lista vacia. No guardo nada.")
    nuevo = guardar(a.dir, ts, lots)
    ids = {v[0].split(":")[0] for v in lots.values()}
    ids_n, nuevo_n = neutral(a.dir, api, cfg)
    nombres(a.dir, api, sorted(ids | ids_n, key=int))
    salida(nuevo or nuevo_n)
    print("Lectura nueva guardada." if nuevo or nuevo_n else "Sin cambios desde la ultima lectura.")


if __name__ == "__main__":
    main()

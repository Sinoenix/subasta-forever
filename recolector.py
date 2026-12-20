"""Una lectura de la subasta para la version que corre sola en GitHub.

  python recolector.py --dir datos      baja la subasta y guarda la lectura si es nueva

Las claves llegan por BLIZZARD_ID y BLIZZARD_SECRET (Secrets de GitHub). Nunca van en un archivo.
Solo guarda objetos sin variantes: el equipo con sufijo al azar no tiene un precio unico.
"""
import argparse, csv, glob, gzip, io, json, os, sys, time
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


def horas(d):
    return {int(os.path.basename(p)[:-7]): p for p in sorted(glob.glob(os.path.join(d, "h", "*.csv.gz")))}


def guardar(d, ts, lots):
    """Devuelve False si la lectura ya estaba."""
    lots = {i: v for i, v in lots.items() if ":" not in v[0]}
    # El estado (todas las publicaciones de la ultima lectura) pesa mucho: va al cache, no al historial.
    st = json.loads(leer_gz(ESTADO)) if os.path.exists(ESTADO) else {"ts": 0, "lots": {}}
    ultima = max(horas(d), default=0)
    if ts <= ultima:
        if st["ts"] != ts == ultima:
            escribir_gz(ESTADO, json.dumps({"ts": ts, "lots": lots}, separators=(",", ":")))
        return False
    gap = ts - st["ts"]
    ok = bool(st["lots"]) and gap <= S.SALES_GAP
    sold = S.estimate_sales(st["lots"], lots) if ok else {}
    now = S.summarize(lots)
    rows = [[int(k), *v, sold.get(k, 0)] for k, v in now.items()]
    rows += [[int(k), 0, 0, 0, 0, 0, q] for k, q in sold.items() if k not in now]   # se agoto
    escribir_gz(os.path.join(d, "h", "%d.csv.gz" % ts), texto(gap if ok else 0, sorted(rows)))
    escribir_gz(ESTADO, json.dumps({"ts": ts, "lots": lots}, separators=(",", ":")))
    cerrar_dias(d, ts)
    return True


def cerrar_dias(d, ts):
    """Resume cada dia terminado y borra las lecturas viejas, siempre en ese orden."""
    hoy, dias = (ts - UTC3) // 86400, {}
    for t, p in horas(d).items():
        dias.setdefault((t - UTC3) // 86400, []).append(p)
    for dia, paths in dias.items():
        out = os.path.join(d, "d", "%d.csv.gz" % (dia * 86400 + UTC3))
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
                return None                       # fallo pasajero: se reintenta en la proxima
        return i, ["", "", "", "", 0]
    if todo:
        print("Bajando datos de %d objetos nuevos" % len(todo))
        with ThreadPoolExecutor(8) as ex:
            have.update(r for r in ex.map(fetch, todo) if r)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(have, f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)


def salida(nuevo, claves=True):
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as f:
            f.write("nuevo=%s\nclaves=%s\n" % ("si" if nuevo else "no", "si" if claves else "no"))


def neutral(d, api, cfg):
    """Guarda solo la ultima foto de la subasta neutral. Si falla, la de la Horda sigue igual."""
    base = "/data/wow/ruleset/%s/auctions/%s" % (cfg["ruleset"], NEUTRAL)
    c1, gear, lm = api.get(base, "dynamic-forever")
    c2, mats, lm2 = api.get(base + "/commodities", "dynamic-forever") if c1 == 200 else (c1, None, None)
    if c1 != 200 or c2 != 200:
        print("::warning::No pude leer la subasta neutral (codigo %s). Queda la lectura anterior." % (c1 if c1 != 200 else c2))
        return False
    lv = {}
    for k, q, u, _ in S.lots_from(gear.get("auctions"), mats.get("auctions")).values():
        if ":" not in k:
            x = lv.setdefault(k, {})
            x[round(u)] = x.get(round(u), 0) + q
    stamp = lm2 or lm
    ts = int(parsedate_to_datetime(stamp).timestamp()) if stamp else int(time.time())
    path = os.path.join(d, "neutral.json.gz")
    if not lv or (os.path.exists(path) and json.loads(leer_gz(path))["ts"] >= ts):
        return False
    escribir_gz(path, json.dumps({"ts": ts, "n": {k: sorted(v.items())[:25] for k, v in sorted(lv.items())}}, separators=(",", ":")))
    return True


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
    base = "/data/wow/ruleset/%s/auctions/%s" % (cfg["ruleset"], cfg["house"])
    c1, gear, lm = api.get(base, "dynamic-forever")
    c2, mats, lm2 = api.get(base + "/commodities", "dynamic-forever") if c1 == 200 else (c1, None, None)
    if c1 != 200 or c2 != 200:
        code = c1 if c1 != 200 else c2
        sys.exit({401: "Blizzard rechazo las claves: revisa los dos Secrets.", 403: "Blizzard nego el acceso.",
                  404: "Blizzard no encuentra esa subasta."}.get(code, "Blizzard no responde (codigo %s)." % code))
    if not (gear.get("auctions") and mats.get("auctions")):
        sys.exit("Blizzard devolvio una lista vacia. No guardo nada.")
    lots = S.lots_from(gear["auctions"], mats["auctions"])
    stamp = lm2 or lm
    ts = int(parsedate_to_datetime(stamp).timestamp()) if stamp else int(time.time())
    nuevo = guardar(a.dir, ts, lots)
    nombres(a.dir, api, sorted({v[0] for v in lots.values() if ":" not in v[0]}, key=int))
    nuevo = neutral(a.dir, api, cfg) or nuevo
    salida(nuevo)
    print("Lectura nueva guardada." if nuevo else "Sin cambios desde la ultima lectura.")


if __name__ == "__main__":
    main()

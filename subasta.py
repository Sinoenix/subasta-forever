"""Subasta Forever: tu propio analista de la casa de subastas de WoW Forever.

Lee solo la API oficial de Blizzard y guarda todo en esta carpeta.
No usa precios de terceros, no toca el juego y no compra ni vende nada.

  python subasta.py          abre el panel y baja precios cada hora
  python subasta.py --demo   muestra el panel con datos INVENTADOS
"""
import base64, gzip, json, math, os, random, re, sqlite3, statistics, sys, threading, time
import urllib.error, urllib.parse, urllib.request, webbrowser
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from email.utils import parsedate_to_datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
CONFIG = os.path.join(HERE, "config.json")
DEFAULTS = {
    "client_id": "", "client_secret": "",
    "region": "us", "ruleset": 1, "house": 113,   # PvP, Horda
    "corte": 0.05,            # comision de la subasta de faccion (Blackwater cobra 0.15)
    "puerto": 8765,
}
TOKEN_URL = "https://oauth.battle.net/token"
KEEP_HOURLY_DAYS = 45
REF_DAYS = 14                # ventana del precio habitual
MIN_SNAPS, MIN_DAYS = 12, 3  # historial minimo para sugerir una reventa
SALES_GAP = 2.5 * 3600       # si paso mas tiempo entre fotos, no se estiman ventas

HERBS = {"Peacebloom", "Silverleaf", "Earthroot", "Mageroyal", "Briarthorn", "Swiftthistle",
 "Stranglekelp", "Bruiseweed", "Wild Steelbloom", "Grave Moss", "Kingsblood", "Liferoot",
 "Fadeleaf", "Goldthorn", "Khadgar's Whisker", "Wintersbite", "Firebloom", "Purple Lotus",
 "Arthas' Tears", "Sungrass", "Blindweed", "Ghost Mushroom", "Gromsblood", "Golden Sansam",
 "Dreamfoil", "Mountain Silversage", "Plaguebloom", "Icecap", "Black Lotus"}
FISH = {"Oily Blackmouth", "Firefin Snapper", "Stonescale Eel", "Deviate Fish", "Essence of Water",
 "Elemental Water", "Globe of Water", "Large Raw Mightfish", "Darkclaw Lobster", "Winter Squid"}


# ------------------------------------------------------------ calculos puros
def lots_from(auctions, commodities):
    """Unifica las dos listas: {id: [clave, cantidad, precio por unidad, tiempo]}"""
    out = {}
    for a in auctions or []:
        it, q, b = a.get("item") or {}, int(a.get("quantity") or 1), int(a.get("buyout") or 0)
        if not it.get("id") or b <= 0 or q <= 0:
            continue                          # solo puja: no hay precio de compra directa
        variant = ""
        if it.get("bonus_lists"):             # sufijo al azar ("of the Bear"). Los "modifiers" solos no cambian el objeto
            variant = ":" + "-".join(str(x) for x in sorted(it["bonus_lists"]))
        out["a%s" % a["id"]] = ["%d%s" % (it["id"], variant), q, b / q, a.get("time_left", "")]
    for c in commodities or []:
        it, q, u = c.get("item") or {}, int(c.get("quantity") or 1), int(c.get("unit_price") or 0)
        if it.get("id") and u > 0 and q > 0:
            out["c%s" % c["id"]] = [str(it["id"]), q, u, c.get("time_left", "")]
    return out


def estimate_sales(prev, cur):
    """Unidades que desaparecieron con mucho tiempo restante. Es una ESTIMACION:
    la API no distingue una venta de una cancelacion."""
    sold, reposts = defaultdict(int), defaultdict(list)
    for i, (k, q, u, _) in cur.items():
        if i not in prev:
            reposts[(k, q)].append(u)
    for i, (k, q, u, left) in prev.items():
        if i in cur:
            if cur[i][0] == k and cur[i][1] < q:
                sold[k] += q - cur[i][1]
            continue
        if left not in ("LONG", "VERY_LONG"):
            continue                          # pudo vencer sola
        c = reposts.get((k, q), [])
        hit = next((x for x in c if 0.75 * u <= x <= u), None)
        if hit is not None:
            c.remove(hit)                     # cancelo y volvio a publicar mas barato
        else:
            sold[k] += q
    return sold


def summarize(lots):
    """Por objeto: (minimo, precio de mercado, mediana, unidades, publicaciones).
    Mercado = promedio del 15% mas barato, ignorando publicaciones absurdamente bajas."""
    by = defaultdict(list)
    for k, q, u, _ in lots.values():
        by[k].append((u, q))
    out = {}
    for k, ls in by.items():
        ls.sort()
        total, acc, med = sum(q for _, q in ls), 0, ls[-1][0]
        for u, q in ls:
            acc += q
            if acc >= total / 2:
                med = u
                break
        clean = [(u, q) for u, q in ls if u >= med * 0.4]
        want = left = max(1, math.ceil(sum(q for _, q in clean) * 0.15))
        val = 0
        for u, q in clean:
            t = min(q, left)
            val += t * u
            left -= t
            if not left:
                break
        out[k] = (ls[0][0], val / want, med, total, len(ls))
    return out


def plan_flip(ls, ref, cut, max_units, max_spend, min_roi):
    """Que publicaciones conviene comprar para revender, y cuanto queda limpio.
    Precio de reventa prudente: el menor entre el precio habitual y quedar 1 cobre
    por debajo de lo mas barato que siga publicado despues de tu compra."""
    ls, best = sorted(ls), None
    for n in range(1, len(ls) + 1):
        buy = ls[:n]
        qty, cost = sum(q for _, q in buy), sum(u * q for u, q in buy)
        if qty > max_units or cost > max_spend:
            break
        sell = min(ref, ls[n][0] - 1) if n < len(ls) else ref
        net = sell * (1 - cut) * qty - cost
        if net > 0 and net / cost >= min_roi and (best is None or net > best["net"]):
            best = {"qty": qty, "cost": cost, "max_unit": buy[-1][0], "sell": sell,
                    "net": net, "roi": net / cost, "lots": n}
    return best


# ------------------------------------------------------------ base de datos
class Store:
    def __init__(self, path):
        self.lock = threading.RLock()
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.db.executescript("""
        CREATE TABLE IF NOT EXISTS snap(k TEXT, ts INT, min REAL, mkt REAL, med REAL, qty INT, n INT,
          PRIMARY KEY(k, ts)) WITHOUT ROWID;
        CREATE TABLE IF NOT EXISTS sale(k TEXT, ts INT, qty INT, PRIMARY KEY(k, ts)) WITHOUT ROWID;
        CREATE TABLE IF NOT EXISTS taken(ts INTEGER PRIMARY KEY, covered INT);
        CREATE TABLE IF NOT EXISTS daily(k TEXT, day INT, mkt REAL, qty REAL, PRIMARY KEY(k, day)) WITHOUT ROWID;
        CREATE TABLE IF NOT EXISTS item(id INTEGER PRIMARY KEY, en TEXT, es TEXT, cls TEXT, sub TEXT, vendor INT);
        CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v BLOB);""")
        self.db.commit()

    def q(self, sql, a=()):
        with self.lock:
            return self.db.execute(sql, a).fetchall()

    def state(self):
        r = self.q("SELECT v FROM kv WHERE k='state'")
        return json.loads(gzip.decompress(r[0][0])) if r else {"ts": 0, "lots": {}}

    def add(self, ts, lots):
        """Guarda una foto completa de la subasta. Devuelve False si ya la teniamos."""
        with self.lock:
            st = self.state()
            if ts <= st["ts"]:
                return False
            gap = ts - st["ts"]
            valid = bool(st["lots"]) and gap <= SALES_GAP
            with self.db:
                self.db.executemany("INSERT OR REPLACE INTO snap VALUES(?,?,?,?,?,?,?)",
                    [(k, ts) + v for k, v in summarize(lots).items()])
                if valid:
                    self.db.executemany("INSERT OR REPLACE INTO sale VALUES(?,?,?)",
                        [(k, ts, q) for k, q in estimate_sales(st["lots"], lots).items()])
                self.db.execute("INSERT OR REPLACE INTO taken VALUES(?,?)", (ts, gap if valid else 0))
                self.db.execute("INSERT OR REPLACE INTO kv VALUES('state',?)",
                    (gzip.compress(json.dumps({"ts": ts, "lots": lots}).encode(), 5),))
                old = (ts - KEEP_HOURLY_DAYS * 86400) // 86400 * 86400
                self.db.execute("""INSERT OR REPLACE INTO daily SELECT k, ts/86400*86400, avg(mkt), avg(qty)
                    FROM snap WHERE ts<? GROUP BY k, ts/86400""", (old,))
                for t in ("snap", "sale", "taken"):
                    self.db.execute("DELETE FROM %s WHERE ts<?" % t, (old,))
            return True


# ------------------------------------------------------------ API de Blizzard
class Blizzard:
    def __init__(self, cfg):
        self.cfg, self.token, self.exp, self.lock = cfg, None, 0, threading.Lock()
        self.base = "https://%s.api.blizzard.com" % cfg["region"]

    def auth(self):
        with self.lock:
            if not self.token or time.time() > self.exp:
                key = base64.b64encode(("%(client_id)s:%(client_secret)s" % self.cfg).encode()).decode()
                r = urllib.request.Request(TOKEN_URL, b"grant_type=client_credentials",
                                           {"Authorization": "Basic " + key})
                with urllib.request.urlopen(r, timeout=30) as f:
                    d = json.load(f)
                self.token, self.exp = d["access_token"], time.time() + d.get("expires_in", 3600) - 120
            return self.token

    def get(self, path, ns):
        """Devuelve (codigo, datos, fecha de publicacion)."""
        url = "%s%s?namespace=%s-%s" % (self.base, path, ns, self.cfg["region"])
        code = 0
        for attempt in range(4):
            try:
                r = urllib.request.Request(url, headers={"Authorization": "Bearer " + self.auth(),
                                                         "Accept-Encoding": "gzip"})
                with urllib.request.urlopen(r, timeout=90) as f:
                    raw = f.read()
                    if f.headers.get("Content-Encoding") == "gzip":
                        raw = gzip.decompress(raw)
                    return 200, json.loads(raw), f.headers.get("Last-Modified")
            except urllib.error.HTTPError as e:
                code = e.code
                if code in (400, 403, 404):
                    break
                if code == 401:
                    if e.url == TOKEN_URL:
                        break
                    self.token = None
            except (OSError, ValueError):
                code = 0
            time.sleep(1.5 * 2 ** attempt)
        return code, None, None


def loc(v, lang):
    if isinstance(v, dict):
        return v.get(lang) or v.get("en_US") or ""
    return v or ""


STATUS = {"msg": "Arrancando...", "error": False, "demo": False}


def say(msg, error=False):
    STATUS.update(msg=msg, error=error)
    print(time.strftime("%H:%M ") + msg, flush=True)


def collect(cfg, api, store):
    base = "/data/wow/ruleset/%s/auctions/%s" % (cfg["ruleset"], cfg["house"])
    say("Bajando la subasta...")
    code, d, lm = api.get(base, "dynamic-forever")
    if code == 200:
        code, c, lm2 = api.get(base + "/commodities", "dynamic-forever")
    if code != 200:
        why = {401: "Blizzard rechazo las claves. Revisa config.json.", 403: "Blizzard nego el acceso.",
               404: "Blizzard no encuentra esa subasta (puede haber cambiado la API)."}
        say(why.get(code, "No pude conectar con Blizzard (codigo %s). Reintento en un rato." % code), True)
        return
    lots = lots_from(d.get("auctions"), c.get("auctions"))
    if not lots:
        say("Blizzard devolvio la subasta vacia. No guardo nada.", True)
        return
    stamp = lm or lm2
    ts = int(parsedate_to_datetime(stamp).timestamp()) if stamp else int(time.time())
    new = store.add(ts, lots)
    have = {r[0] for r in store.q("SELECT id FROM item")}
    todo = sorted({int(v[0].split(":")[0]) for v in lots.values()} - have)
    if todo:
        say("Bajando datos de %d objetos nuevos (solo la primera vez tarda)..." % len(todo))

        def fetch(i):
            for ns in ("static-forever", "static-classic1x"):
                s, x, _ = api.get("/data/wow/item/%d" % i, ns)
                if s == 200:
                    return (i, loc(x.get("name"), "en_US"), loc(x.get("name"), "es_MX"),
                            loc((x.get("item_class") or {}).get("name"), "en_US"),
                            loc((x.get("item_subclass") or {}).get("name"), "en_US"),
                            int(x.get("sell_price") or 0))
                if s != 404:
                    return None               # fallo pasajero: se reintenta la proxima hora
            return (i, "", "", "", "", 0)
        with ThreadPoolExecutor(8) as ex:
            rows = [r for r in ex.map(fetch, todo) if r]
        with store.lock, store.db:
            store.db.executemany("INSERT OR REPLACE INTO item VALUES(?,?,?,?,?,?)", rows)
    say("%s: %s publicaciones." % ("Precios nuevos" if new else "Sin cambios desde la ultima vez",
                                   format(len(lots), ",").replace(",", ".")))


def collector_loop(cfg, store):
    api = Blizzard(cfg)
    while True:
        try:
            collect(cfg, api, store)
        except Exception as e:
            say("Error inesperado: %s: %s" % (type(e).__name__, e), True)
        time.sleep(20 * 60)                   # Blizzard publica cerca de una vez por hora


# ------------------------------------------------------------ analisis
def group_of(en, sub, cls):
    if en in HERBS or sub == "Herb":
        return "hierbas"
    if cls == "Trade Goods" and (sub == "Leather" or re.search(r"\b(Leather|Hide|Scales?)$", en)):
        return "cueros"
    if en in FISH or en.startswith("Raw "):
        return "pesca"
    return ""


class Analyst:
    def __init__(self, cfg, store):
        self.cfg, self.s, self.cache, self.lock = cfg, store, None, threading.Lock()

    def base(self):
        """Estadisticas por objeto; se recalculan solo cuando hay una foto nueva."""
        with self.lock:
            st = self.s.state()
            items = {r[0]: r[1:] for r in self.s.q("SELECT id,en,es,cls,sub,vendor FROM item")}
            if self.cache and self.cache["key"] == (st["ts"], len(items)):
                return self.cache
            since = st["ts"] - REF_DAYS * 86400
            hist = defaultdict(lambda: defaultdict(list))
            for k, ts, m in self.s.q("SELECT k,ts,mkt FROM snap WHERE ts>=?", (since,)):
                hist[k][ts // 86400].append(m)
            cov = (self.s.q("SELECT sum(covered) FROM taken WHERE ts>=?", (since,))[0][0] or 0) / 86400
            sold = dict(self.s.q("SELECT k,sum(qty) FROM sale WHERE ts>=? GROUP BY k", (since,)))
            lots = defaultdict(list)
            for k, q, u, _ in st["lots"].values():
                lots[k].append((u, q))
            stats = {}
            for k, days in hist.items():
                stats[k] = {"ref": statistics.median(statistics.median(v) for v in days.values()),
                            "days": len(days), "snaps": sum(map(len, days.values())),
                            # se exige medio dia de fotos seguidas para hablar de ventas por dia
                            "spd": sold.get(k, 0) / cov if cov >= 0.5 else None}
            self.cache = {"key": (st["ts"], len(items)), "ts": st["ts"], "items": items, "lots": lots,
                          "stats": stats, "now": summarize(st["lots"])}
            return self.cache

    def label(self, b, k):
        i = int(k.split(":")[0])
        en, es, cls, sub, vendor = b["items"].get(i, ("", "", "", "", 0))
        return {"k": k, "id": i, "en": en or "Objeto #%d" % i, "es": es or en or "Objeto #%d" % i,
                "variant": ":" in k, "group": group_of(en, sub, cls), "vendor": vendor}

    def summary(self):
        b = self.base()
        n, first = self.s.q("SELECT count(*), min(ts) FROM taken")[0]
        days = self.s.q("SELECT count(DISTINCT ts/86400) FROM taken")[0][0]
        return {"status": STATUS, "ts": b["ts"], "snaps": n, "days": days, "min_days": MIN_DAYS,
                "min_snaps": MIN_SNAPS, "first": first, "cut": self.cfg["corte"]}

    def deals(self, gold, share, roi):
        b, out = self.base(), []
        for k, ls in b["lots"].items():
            s = b["stats"].get(k)
            if ":" in k or not s or s["days"] < MIN_DAYS or s["snaps"] < MIN_SNAPS or not s["spd"]:
                continue                      # sin historial o sin ventas estimadas: no se sugiere
            # nunca mas de lo que se vende en dos dias, ni mas de tu tope por objeto
            p = plan_flip(ls, s["ref"], self.cfg["corte"], s["spd"] * 2, gold * share, roi)
            if not p:
                continue
            risks = []
            if s["spd"] < 5:
                risks.append("se vende poco")
            if s["days"] < 7:
                risks.append("poco historial")
            if p["roi"] > 1:
                risks.append("demasiado bueno: revisalo en el juego")
            out.append({**self.label(b, k), **p, "ref": s["ref"], "spd": s["spd"], "risks": risks})
        return sorted(out, key=lambda d: -d["net"])[:60]

    def vendor(self, gold):
        b, out = self.base(), []
        for k, ls in b["lots"].items():
            v = self.label(b, k)
            qty = cost = top = 0
            for u, q in sorted(ls):
                if u >= v["vendor"] or cost + u * q > gold:
                    break
                qty, cost, top = qty + q, cost + u * q, u
            net = v["vendor"] * qty - cost
            if net >= 50:
                out.append({**v, "qty": qty, "cost": cost, "max_unit": top, "net": net, "sell": v["vendor"]})
        return sorted(out, key=lambda d: -d["net"])[:40]

    def row(self, b, k):
        s, now = b["stats"].get(k) or {}, b["now"].get(k)
        ready = s and s["days"] >= MIN_DAYS and s["snaps"] >= MIN_SNAPS
        r = {**self.label(b, k), "min": now and now[0], "mkt": now and now[1], "qty": now[3] if now else 0,
             "ref": s.get("ref") if ready else None, "spd": s.get("spd")}
        r["vs"] = r["mkt"] / r["ref"] - 1 if r["ref"] and r["mkt"] else None
        return r

    def mats(self, group):
        b = self.base()
        rows = [self.row(b, k) for k in b["now"] if ":" not in k and self.label(b, k)["group"] == group]
        # lo que mueve mas oro por dia arriba; sin ventas todavia, por precio
        return sorted(rows, key=lambda r: (-(r["spd"] or 0) * r["mkt"], -r["mkt"]))

    def search(self, text):
        b, t = self.base(), text.lower().strip()
        rows = [k for k in b["stats"] if t and (t in self.label(b, k)["en"].lower() or t in self.label(b, k)["es"].lower())]
        return [self.row(b, k) for k in sorted(rows, key=lambda k: (":" in k, len(self.label(b, k)["en"])))[:40]]

    def item(self, k):
        b = self.base()
        pts = self.s.q("SELECT ts,mkt,min,qty FROM snap WHERE k=? ORDER BY ts", (k,))
        old = self.s.q("SELECT day,mkt,mkt,qty FROM daily WHERE k=? ORDER BY day", (k,))
        # por hora: cada precio contra el promedio de SU dia, para no confundir hora con tendencia
        days, hours = defaultdict(list), defaultdict(list)
        for ts, m, _, _ in pts:
            lt = time.localtime(ts)
            days[(lt.tm_year, lt.tm_yday)].append((lt.tm_hour, m))
        for v in days.values():
            if len(v) >= 6:
                avg = sum(m for _, m in v) / len(v)
                for h, m in v:
                    hours[h].append(m / avg - 1)
        return {**self.row(b, k), "points": old + pts,
                "hours": [[h, statistics.median(v), len(v)] for h, v in sorted(hours.items()) if len(v) >= 3]}


# ------------------------------------------------------------ servidor local
def make_handler(an, port):
    with open(os.path.join(HERE, "panel.html"), encoding="utf-8") as f:
        page = f.read().encode()

    class H(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):
            if self.headers.get("Host") not in ("127.0.0.1:%d" % port, "localhost:%d" % port):
                return self.send_error(403)
            u = urllib.parse.urlparse(self.path)
            p = {k: v[0] for k, v in urllib.parse.parse_qs(u.query).items()}
            try:
                if u.path == "/":
                    return self.out(page, "text/html; charset=utf-8")
                gold = max(0, float(p.get("gold", 10))) * 10000
                fn = {"/api/summary": an.summary,
                      "/api/deals": lambda: an.deals(gold, float(p.get("share", .25)), float(p.get("roi", .15))),
                      "/api/vendor": lambda: an.vendor(gold),
                      "/api/mats": lambda: an.mats(p.get("group", "hierbas")),
                      "/api/search": lambda: an.search(p.get("q", "")),
                      "/api/item": lambda: an.item(p.get("k", ""))}.get(u.path)
                if not fn:
                    return self.send_error(404)
                self.out(json.dumps(fn()).encode(), "application/json")
            except ValueError:
                self.send_error(400)

        def out(self, body, kind):
            self.send_response(200)
            self.send_header("Content-Type", kind)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
    return H


# ------------------------------------------------------------ demo y arranque
def demo_fill(store):
    """Inventa 10 dias de subasta para ver como se usa el panel."""
    rnd = random.Random(7)
    goods = [(765, "Silverleaf", "Hojaplata", 60, 900, 10), (2447, "Peacebloom", "Flor de paz", 45, 900, 10),
             (785, "Mageroyal", "Marregal", 180, 600, 15), (2450, "Briarthorn", "Brezospina", 420, 500, 25),
             (2453, "Bruiseweed", "Hierba cardenal", 380, 400, 25), (3356, "Kingsblood", "Sangrerregia", 520, 420, 30),
             (3820, "Stranglekelp", "Alga estranguladora", 700, 380, 35), (3818, "Fadeleaf", "Palida", 800, 300, 40),
             (2318, "Light Leather", "Cuero ligero", 110, 1200, 15), (2319, "Medium Leather", "Cuero medio", 260, 900, 50),
             (4234, "Heavy Leather", "Cuero pesado", 480, 800, 150), (4304, "Thick Leather", "Cuero grueso", 750, 500, 300),
             (6358, "Oily Blackmouth", "Bocanegra aceitoso", 350, 350, 4), (6359, "Firefin Snapper", "Pargo Aletafuego", 600, 350, 5),
             (7080, "Essence of Water", "Esencia de agua", 42000, 30, 400)]
    with store.db:
        store.db.executemany("INSERT INTO item VALUES(?,?,?,'Trade Goods','Other',?)",
                             [(i, en, es, v) for i, en, es, _, _, v in goods])
    now, lots, nid = int(time.time()) // 3600 * 3600, {}, 0
    for h in range(240, -1, -1):
        ts = now - h * 3600
        for i, _, _, price, depth, _ in goods:
            wave = 1 + .10 * math.sin((time.localtime(ts).tm_hour - 9) / 24 * 2 * math.pi) + .05 * math.sin(h / 40 + i)
            mine = sorted((x for x in lots if lots[x][0] == str(i)), key=lambda x: lots[x][2])
            for x in mine[:rnd.randint(0, 3)]:
                del lots[x]
            while sum(v[1] for v in lots.values() if v[0] == str(i)) < depth:
                nid += 1
                lots["c%d" % nid] = [str(i), rnd.choice([1, 2, 3] if price > 9999 else [5, 10, 20, 20]),
                                     round(price * wave * rnd.uniform(1, 1.6)), "VERY_LONG"]
        if h == 0:
            for j, (i, q, u) in enumerate([(4234, 40, 300), (3820, 20, 410), (3356, 20, 330), (7080, 2, 26000), (4304, 10, 270)]):
                lots["c9%06d" % j] = [str(i), q, u, "LONG"]
        store.add(ts, dict(lots))


def load_config():
    cfg = dict(DEFAULTS)
    if os.path.exists(CONFIG):
        with open(CONFIG, encoding="utf-8") as f:
            cfg.update(json.load(f))
    if not cfg["client_id"] or not cfg["client_secret"]:
        print("\nPrimera vez: necesito tus claves gratuitas de Blizzard.\n"
              "Se crean en https://develop.battle.net (API Access > Create Client).\n"
              "Quedan guardadas solo en config.json, en esta carpeta. No se las pases a nadie.\n")
        cfg["client_id"] = input("Client ID: ").strip()
        cfg["client_secret"] = input("Client Secret: ").strip()
        with open(CONFIG, "w", encoding="utf-8") as f:
            json.dump(cfg, f, indent=2)
    return cfg


def main():
    demo = "--demo" in sys.argv
    cfg = dict(DEFAULTS) if demo else load_config()
    store = Store(":memory:" if demo else os.path.join(HERE, "subasta_%s_%s.db" % (cfg["region"], cfg["house"])))
    port = int(cfg["puerto"])
    server = ThreadingHTTPServer(("127.0.0.1", port), make_handler(Analyst(cfg, store), port))
    if demo:
        demo_fill(store)
        STATUS.update(msg="DEMO: todos los precios son inventados.", demo=True)
    else:
        threading.Thread(target=collector_loop, args=(cfg, store), daemon=True).start()
    url = "http://127.0.0.1:%d" % port
    print("\nPanel abierto en %s\nDeja esta ventana abierta para seguir juntando precios. Ctrl+C para salir.\n" % url, flush=True)
    if "--sin-navegador" not in sys.argv:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()

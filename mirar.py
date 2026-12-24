import collections, json, os
import subasta as S
cfg = {**S.DEFAULTS, "client_id": os.environ["BLIZZARD_ID"].strip(), "client_secret": os.environ["BLIZZARD_SECRET"].strip()}
api, out = S.Blizzard(cfg), {}
for casa in (113, 116):
    b = "/data/wow/ruleset/1/auctions/%d" % casa
    c, g, lm = api.get(b, "dynamic-forever"); c2, m, lm2 = api.get(b + "/commodities", "dynamic-forever")
    ga, ma = g["auctions"], m["auctions"]
    con = [a for a in ga if a["item"].get("bonus_lists") or a["item"].get("modifiers")]
    solo = [a for a in ga if a["item"].get("modifiers") and not a["item"].get("bonus_lists")]
    out[casa] = {"codigos": [c, c2], "claves": sorted(g), "equipo": len(ga), "materiales": len(ma), "con_variante": len(con), "solo_modificadores": len(solo),
      "bonus": collections.Counter("-".join(map(str, sorted(a["item"].get("bonus_lists") or [0]))) for a in con).most_common(80),
      "mods": collections.Counter(str(x.get("type")) for a in con for x in a["item"].get("modifiers") or []).most_common(12),
      "tiempos": collections.Counter(a.get("time_left") for a in ga + ma).most_common(),
      "ej_con": con[:12], "ej_solo": solo[:12], "ej_equipo": ga[:4], "ej_mat": ma[:4], "lm": [lm, lm2]}
probe = {}
for p, ns in (("/data/wow/item/8839", "static-forever"), ("/data/wow/media/item/8839", "static-forever"), ("/data/wow/media/item/249424", "static-forever"),
              ("/data/wow/media/item/8839", "static-classic1x"), ("/data/wow/item/273887", "static-forever"), ("/data/wow/item/15080", "static-forever"),
              ("/data/wow/ruleset/index", "dynamic-forever"), ("/data/wow/ruleset/1", "dynamic-forever"), ("/data/wow/ruleset/1/auctions/index", "dynamic-forever"),
              ("/data/wow/profession/index", "static-forever"), ("/data/wow/token/index", "dynamic-forever"), ("/data/wow/zone/index", "static-forever")):
    s, x, _ = api.get(p, ns)
    probe[p + " " + ns] = [s, x if x is None or len(json.dumps(x)) < 6000 else str(x)[:3000]]
out["api"] = probe
json.dump(out, open("muestra.json", "w"), ensure_ascii=False, indent=1)

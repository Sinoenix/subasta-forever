"""Pasa a archivos el historial que ya junto la PC. Uso unico: python sembrar.py base.db datos"""
import json, os, sqlite3, sys
from recolector import escribir_gz, texto
db, d = sqlite3.connect(sys.argv[1]), sys.argv[2]
for ts, cov in db.execute("SELECT ts,covered FROM taken ORDER BY ts").fetchall():
    sold = {k: q for k, q in db.execute("SELECT k,qty FROM sale WHERE ts=?", (ts,)) if ":" not in k}
    rows = [[int(r[0]), *r[1:], sold.pop(r[0], 0)] for r in
            db.execute("SELECT k,min,mkt,med,qty,n FROM snap WHERE ts=?", (ts,)) if ":" not in r[0]]
    rows += [[int(k), 0, 0, 0, 0, 0, q] for k, q in sold.items()]
    escribir_gz(os.path.join(d, "h", "%d.csv.gz" % ts), texto(cov, sorted(rows)))
with open(os.path.join(d, "objetos.json"), "w", encoding="utf-8") as f:
    json.dump({str(r[0]): list(r[1:]) for r in db.execute("SELECT id,en,es,cls,sub,vendor FROM item ORDER BY id")},
              f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)

# -*- coding: utf-8 -*-
"""Revisa qué tiendas de Yupoo tienen una sección de ofertas o rebajas.

Lee las tiendas de yupoo.txt y de tiendas_candidatas.txt, mira las categorías de cada una
(en paralelo, por HTTP) y con --write deja en yupoo.txt SOLO las que tienen una
categoría de ofertas (sale, clearance, 特价, 清仓, rebajas...). Las que no tienen se sacan.
El detalle queda en tiendas_ofertas.csv.

Uso:  python revisar_tiendas.py [--write]
"""
import csv
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import yupoo

HERE = Path(__file__).parent
CANDIDATES = HERE / "tiendas_candidatas.txt"
REPORT = HERE / "tiendas_ofertas.csv"


def names(path):
    if not path.exists():
        return []
    out = []
    for ln in path.read_text(encoding="utf-8").splitlines():
        ln = ln.strip()
        if ln and not ln.startswith("#"):
            out.append(ln.lower().replace("https://", "").split(".x.yupoo.com")[0].strip("/"))
    return out


def check(store):
    base = f"https://{store}.x.yupoo.com"
    html, err = yupoo._get(f"{base}/albums")
    if html is None:
        return store, "error", err, []
    cats = yupoo._sale_categories(html)
    if not cats:  # algunas tiendas muestran todas las categorías solo en /categories
        chtml, cerr = yupoo._get(f"{base}/categories")
        if chtml is None and cerr not in ("HTTP 404", "HTTP 410"):
            return store, "error", cerr, []
        if chtml:
            cats = yupoo._sale_categories(chtml)
    return store, ("con ofertas" if cats else "sin ofertas"), "", cats


def main():
    current = yupoo.stores()
    todo = list(dict.fromkeys(current + names(CANDIDATES)))
    t0 = time.time()
    with ThreadPoolExecutor(max_workers=8) as pool:
        res = {r[0]: r for r in pool.map(check, todo)}
    # Segunda pasada, más lenta, para las que fallaron (Yupoo corta con 429 si se pide rápido)
    retry = [s for s in todo if res[s][1] == "error" and res[s][2] not in ("con clave", "HTTP 404", "HTTP 410")]
    if retry:
        time.sleep(60)
        with ThreadPoolExecutor(max_workers=2) as pool:
            res.update({r[0]: r for r in pool.map(check, retry)})
    took = time.time() - t0
    results = [res[s] for s in todo]
    with REPORT.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["tienda", "estado", "error", "categorias_de_oferta"])
        for store, status, err, cats in results:
            w.writerow([store, status, err, " | ".join(n for _, n in cats)])
    ok = [s for s in todo if res[s][1] == "con ofertas"]
    errors = [s for s in todo if res[s][1] == "error"]
    print(f"revisadas {len(todo)} en {took:.0f} s · con ofertas {len(ok)} · "
          f"sin ofertas {len(todo) - len(ok) - len(errors)} · con error {len(errors)}")
    if "--write" not in sys.argv:
        return
    from collections import Counter
    print("errores:", dict(Counter(res[s][2] for s in errors)))
    # Solo quedan las que abrieron y tienen sección de ofertas.
    keep_on_error = set()
    lines, kept, removed = [], set(), []
    for ln in yupoo.LIST_FILE.read_text(encoding="utf-8").splitlines():
        s = ln.strip()
        if not s or s.startswith("#"):
            lines.append(ln)
            continue
        name = names_from_line(s)
        if name in ok or name in keep_on_error:
            if name not in kept:
                lines.append(ln)
                kept.add(name)
        else:
            removed.append(name)
    new = [s for s in ok if s not in kept]
    if new:
        lines += ["", "# Sumadas desde yupoo_tiendas.csv (tienen sección de ofertas)"] + new
    yupoo.LIST_FILE.write_text("\n".join(lines).rstrip() + "\n", encoding="utf-8")
    print(f"yupoo.txt: quedan {len(kept) + len(new)} tiendas · nuevas {len(new)} · "
          f"sacadas {len(removed)}: {' '.join(removed)}")


def names_from_line(s):
    return s.lower().replace("https://", "").split(".x.yupoo.com")[0].strip("/")


if __name__ == "__main__":
    main()

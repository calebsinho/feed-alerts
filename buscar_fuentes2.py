"""Segunda vuelta (solo lectura): tiendas de Yupoo listadas en páginas públicas de planillas
de reps, y prueba de leer la lista de productos de una tienda de Weidian sin login."""
import json, re, time
from concurrent.futures import ThreadPoolExecutor
import requests
import revisar_tiendas, yupoo

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")
PAGES = [
    "https://basetaospreadsheet-org.pages.dev/category/",
    "https://basetaospreadsheet-org.pages.dev/category/sneakers.html",
    "https://litbuy-spreadsheets-org.pages.dev/yupoo-reps.html",
    "https://usfans-spreadsheets-net.pages.dev/find/yupoo-clothing.html",
    "https://sites.google.com/view/dragonrepyupoo/",
    "https://repository-719.pages.dev/blog/how-to-find-items-yupoo",
    "https://yupoo-reps-com.pages.dev/reviews-1to1-yupoo",
    "https://yupoo-reps-com.pages.dev/reviews-8billion-yupoo",
    "https://docs.google.com/spreadsheets/d/1PnHJ7xHDXct6qR3pi8qe_CZ9SM0zlVh0C9lJhakEr_A/export?format=csv",
    "https://docs.google.com/spreadsheets/d/15C3ikou4KdOJ4WdjTRqSZ-D9gHSuiMNOF6YiKMFXRng/export?format=csv",
]
YUPOO = re.compile(r"([a-z0-9][a-z0-9-]{1,40})\.x\.yupoo\.com", re.I)
S = requests.Session(); S.headers["User-Agent"] = UA

have = set(revisar_tiendas.names(revisar_tiendas.CANDIDATES)) | set(yupoo.stores())
found = {}
for u in PAGES:
    try:
        r = S.get(u, timeout=20)
        subs = {m.lower() for m in YUPOO.findall(r.text)} - {"www", "x", "h5", "photo", "uvd"}
        print(f"PAGINA HTTP {r.status_code} · {len(subs)} tiendas · nuevas {len(subs - have)} · {u}")
        for s in subs - have:
            found.setdefault(s, u)
    except requests.RequestException as e:
        print(f"PAGINA error {e.__class__.__name__} · {u}")
new = sorted(found)
print(f"YUPOO nuevas para revisar {len(new)}")
with ThreadPoolExecutor(6) as ex:
    res = list(ex.map(revisar_tiendas.check, new))
retry = [r[0] for r in res if r[1] == "error" and r[2] not in ("con clave", "HTTP 404", "HTTP 410")]
if retry:
    time.sleep(60)
    with ThreadPoolExecutor(2) as ex:
        fixed = {r[0]: r for r in ex.map(revisar_tiendas.check, retry)}
    res = [fixed.get(r[0], r) for r in res]
from collections import Counter
print("YUPOO estados", dict(Counter(r[1] for r in res)), dict(Counter(r[2] for r in res if r[1] == "error")))
ok = [r for r in res if r[1] == "con ofertas"]
for s, _, _, cats in ok:
    print(f"YUPOO_OK {s} · {' | '.join(n for _, n in cats)[:80]}")
print("YUPOO_NUEVAS " + " ".join(r[0] for r in ok))

# --- Weidian: lista de productos de una tienda, sin login
def show(tag, r):
    t = r.text if r is not None else ""
    print(f"{tag}: HTTP {getattr(r, 'status_code', '-')} · {len(t)} bytes · {re.sub(r'\s+', ' ', t[:300])}")
    return t
sid = "1776674290"
for name, url, param in [
    ("getItemList", "https://thor.weidian.com/decorate/shopDetail.tab.getItemList/1.0",
     {"shopId": sid, "tabId": 0, "sortOrder": "desc", "offset": 0, "limit": 20, "from": "h5", "showItemTag": True}),
    ("getShopInfo", "https://thor.weidian.com/decorate/shopDetail.getShopInfo/1.0", {"shopId": sid}),
    ("shopItems", "https://thor.weidian.com/wditem/itemList/pub.getItemsByShopId/1.0",
     {"shopId": sid, "offset": 0, "limit": 20, "orderBy": "new"}),
]:
    try:
        show(f"WD {name}", S.get(url, params={"param": json.dumps(param)}, timeout=15,
                                  headers={"Referer": "https://weidian.com/"}))
    except requests.RequestException as e:
        print(f"WD {name}: error {e.__class__.__name__}")

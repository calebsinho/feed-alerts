"""Prueba (solo lectura): de los links de Weidian en los canales, sacar la tienda de cada
producto y ver qué datos da la lista de productos de una tienda."""
import json, re, time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import requests
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")
S = requests.Session(); S.headers.update({"User-Agent": UA, "Referer": "https://weidian.com/"})
WD_ITEM = re.compile(r"weidian\.com/[^\s\"'<>]*?itemid=(\d{6,})", re.I)
chs = [l.strip() for l in Path("canales.txt").read_text().splitlines() if l.strip() and not l.startswith("#")]
items = Counter()
def page(c):
    try:
        return requests.get(f"https://t.me/s/{c}", headers={"User-Agent": UA}, timeout=15).text
    except Exception:
        return ""
with ThreadPoolExecutor(6) as ex:
    for h in ex.map(page, chs):
        items.update(set(WD_ITEM.findall(h.lower())))
print("items weidian", len(items))
sample = [i for i, _ in items.most_common(60)]
def thor(path, param):
    r = S.get(f"https://thor.weidian.com/{path}", params={"param": json.dumps(param)}, timeout=15)
    return r.json()
# 1) item -> tienda
def shop_of(iid):
    out = {}
    try:
        j = thor("detail/getItemSkuInfo/1.0", {"itemId": iid})
        res = j.get("result") or {}
        out["sku_keys"] = sorted(res.keys())[:40]
        for k in ("shopId", "sellerId", "userId", "shop_id"):
            if k in res: out["sku_" + k] = res[k]
    except Exception as e:
        out["sku_err"] = repr(e)[:80]
    try:
        h = S.get(f"https://weidian.com/item.html?itemID={iid}", timeout=15).text
        for k in ("shopId", "sellerId", "userId", "userid", "shop_id", "sellerID"):
            m = re.search(rf'["\']?{k}["\']?\s*[:=]\s*["\']?(\d{{5,}})', h)
            if m: out["html_" + k] = m.group(1)
    except Exception as e:
        out["html_err"] = repr(e)[:80]
    return iid, out
res = list(ThreadPoolExecutor(6).map(shop_of, sample[:20]))
print("SKU keys", res[0][1].get("sku_keys"))
for iid, o in res[:20]:
    print("ITEM", iid, {k: v for k, v in o.items() if k != "sku_keys"})
shops = Counter()
for _, o in res:
    sid = o.get("html_shopId") or o.get("html_userid") or o.get("html_userId") or o.get("html_sellerId") or o.get("sku_shopId")
    if sid: shops[sid] += 1
print("SHOPS", dict(shops))
# 2) lista de productos de una tienda
for sid in list(shops)[:3]:
    for sort in ("desc",):
        j = thor("decorate/shopDetail.tab.getItemList/1.0",
                 {"shopId": sid, "tabId": 0, "sortOrder": sort, "offset": 0, "limit": 50, "from": "h5", "showItemTag": True})
        res_ = j.get("result") or {}
        lst = res_.get("itemList") or []
        print("SHOP", sid, "status", j.get("status"), "items", len(lst), "result keys", sorted(res_.keys()))
        if lst:
            print("ITEM_KEYS", sorted(lst[0].keys()))
            print("ITEM_EJ", json.dumps(lst[0], ensure_ascii=False)[:1500])
            disc = [x for x in lst if x.get("discount") or (x.get("originalPrice") and x.get("price") and x["originalPrice"] != x["price"])]
            print("CON_DESCUENTO", len(disc), [ (x.get("itemName","")[:30], x.get("price"), x.get("originalPrice"), x.get("discount")) for x in disc[:5]])
            print("ADDTIMES", [time.strftime('%Y-%m-%d', time.gmtime(x.get("addTime", 0)/1000)) for x in lst[:10]])
    for path in ("decorate/shopDetail.getTabList/1.0", "decorate/shopDetail.tab.getTabList/1.0", "decorate/shopDetail/1.0"):
        try:
            j = thor(path, {"shopId": sid})
            print("TABS", path, json.dumps(j, ensure_ascii=False)[:400])
        except Exception as e:
            print("TABS", path, repr(e)[:80])

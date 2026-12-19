"""Busca fuentes nuevas para el bot (solo lee páginas públicas, no cambia nada):
A) tiendas de Yupoo que aparecen en los canales y no tenemos -> revisa si tienen ofertas
B) canales de Telegram mencionados que no leemos -> activos y con links de tienda
C) prueba si se pueden leer tiendas de Weidian y 1688 sin login."""
import json, re, time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import requests
import revisar_tiendas, yupoo

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")
STORE = re.compile(r"weidian\.com|taobao\.com|tmall\.com|1688\.com|cssbuy\.com|cssb\.uy|kakobuy|cnfans|"
                   r"mulebuy|hoobuy|oopbuy|litbuy|allchinabuy|acbuy|joyagoo|sugargoo|superbuy|lovegobuy|"
                   r"orientdig|usfans|itaobuy|basetao|hipobuy|x\.yupoo\.com", re.I)
SKIP = {"s", "joinchat", "addstickers", "share", "proxy", "iv", "c", "addlist", "boost", "socks",
        "setlanguage", "contact", "telegram", "durov", "username", "gmail", "yahoo", "hotmail", "qq"}
NAME = re.compile(r"(?:t\.me/|telegram\.me/)(?:s/)?([A-Za-z][A-Za-z0-9_]{4,31})|(?<![\w.])@([A-Za-z][A-Za-z0-9_]{4,31})")
YUPOO = re.compile(r"([a-z0-9][a-z0-9-]{1,40})\.x\.yupoo\.com", re.I)
WD_ITEM = re.compile(r"weidian\.com/[^\s\"'<>]*?itemid=(\d{6,})", re.I)
WD_SHOP = re.compile(r"weidian\.com/(?:\?|[^\s\"'<>]*?[?&])userid=(\d{4,})", re.I)
ITEM_1688 = re.compile(r"1688\.com/offer/(\d{6,})", re.I)
S = requests.Session(); S.headers["User-Agent"] = UA


def get(url, tries=3, **kw):
    for i in range(tries):
        try:
            r = S.get(url, timeout=15, **kw)
            if r.status_code == 429:
                time.sleep(5 * (i + 1)); continue
            return r
        except requests.RequestException:
            time.sleep(2)
    return None


def channel_pages(ch, pages=3):
    out, before = [], ""
    for _ in range(pages):
        r = get(f"https://t.me/s/{ch}" + (f"?before={before}" if before else ""))
        if not r or not r.ok:
            break
        out.append(r.text)
        ids = [int(x) for x in re.findall(rf'data-post="{re.escape(ch)}/(\d+)"', r.text, re.I)]
        if not ids or min(ids) <= 1:
            break
        before = min(ids)
    return "\n".join(out)


def main():
    known = {ln.strip().lstrip("@").lower() for ln in Path("canales.txt").read_text().splitlines()
             if ln.strip() and not ln.startswith("#")}
    have_yupoo = set(revisar_tiendas.names(revisar_tiendas.CANDIDATES)) | set(yupoo.stores())
    mentions, yup, wd_items, wd_shops, it1688 = Counter(), Counter(), Counter(), Counter(), Counter()
    t0 = time.time()
    with ThreadPoolExecutor(6) as ex:
        for html in ex.map(channel_pages, sorted(known)):
            low = html.lower()
            for n in {(a or b).lower() for a, b in NAME.findall(html)} - known - SKIP:
                if not n.endswith("bot"):
                    mentions[n] += 1
            yup.update({m.lower() for m in YUPOO.findall(low)} - {"www", "x", "h5", "photo", "uvd"})
            wd_items.update(set(WD_ITEM.findall(low))); wd_shops.update(set(WD_SHOP.findall(low)))
            it1688.update(set(ITEM_1688.findall(low)))
    print(f"canales leídos {len(known)} (3 páginas c/u) en {time.time() - t0:.0f} s")

    # --- A) Yupoo
    new_y = [s for s, _ in yup.most_common() if s not in have_yupoo]
    print(f"YUPOO mencionadas {len(yup)} · nuevas {len(new_y)}")
    with ThreadPoolExecutor(6) as ex:
        res = list(ex.map(revisar_tiendas.check, new_y))
    retry = [r[0] for r in res if r[1] == "error" and r[2] not in ("con clave", "HTTP 404", "HTTP 410")]
    if retry:
        time.sleep(60)
        with ThreadPoolExecutor(2) as ex:
            fixed = {r[0]: r for r in ex.map(revisar_tiendas.check, retry)}
        res = [fixed.get(r[0], r) for r in res]
    ok = [r for r in res if r[1] == "con ofertas"]
    print(f"YUPOO revisadas {len(res)} · con ofertas {len(ok)} · sin ofertas "
          f"{sum(r[1] == 'sin ofertas' for r in res)} · error {sum(r[1] == 'error' for r in res)}")
    for s, _, _, cats in ok:
        print(f"YUPOO_OK {s} menciones {yup[s]} · {' | '.join(n for _, n in cats)[:80]}")
    print("YUPOO_NUEVAS " + " ".join(r[0] for r in ok))

    # --- B) canales
    now = time.time()
    from datetime import datetime

    def check(n):
        r = get(f"https://t.me/s/{n}")
        html = r.text if r and r.ok else ""
        msgs = html.split('class="tgme_widget_message ')[1:]
        if not msgs:
            return None
        times = re.findall(r'<time datetime="([^"]+)"', html)
        try:
            age = (now - datetime.fromisoformat(max(times)).timestamp()) / 3600
        except Exception:
            age = 9999
        store = sum(bool(STORE.search(m[:6000])) for m in msgs)
        title = re.search(r'<meta property="og:title" content="([^"]*)"', html)
        subs = re.search(r'([\d.,]+[KM]?) (?:subscribers|suscriptores)', html)
        return n, len(msgs), store, age, title.group(1) if title else "", subs.group(1) if subs else ""

    cands = [n for n, _ in mentions.most_common(400)]
    print(f"CANALES candidatos {len(cands)}")
    good = []
    with ThreadPoolExecutor(6) as ex:
        for res_ in ex.map(check, cands):
            if not res_:
                continue
            n, k, store, age, title, subs = res_
            if age <= 72 and k >= 5 and store / k >= 0.3:
                good.append(n)
                print(f"CANAL_OK {n:30} posts {k:3} tienda {store:3} último hace {age:5.0f} h · {subs:>6} · "
                      f"{title[:40]} · menciones {mentions[n]}")
    print("CANALES_NUEVOS " + " ".join(good))

    # --- C) Weidian y 1688
    print(f"WEIDIAN items mencionados {len(wd_items)} · tiendas (userid) {len(wd_shops)} · 1688 items {len(it1688)}")
    def show(tag, r):
        if r is None:
            print(f"{tag}: sin respuesta"); return ""
        t = r.text
        flags = [w for w in ("punish", "_____tmd_____", "captcha", "nocaptcha", "login", "x5sec", "滑动", "验证")
                 if w in t.lower()]
        print(f"{tag}: HTTP {r.status_code} · {len(t)} bytes · final {r.url[:90]} · marcas {flags} · "
              f"{re.sub(r'\s+', ' ', t[:250])}")
        return t
    for iid, _ in wd_items.most_common(3):
        p = json.dumps({"itemId": iid})
        t = show(f"WD item {iid} getItemSkuInfo", get("https://thor.weidian.com/detail/getItemSkuInfo/1.0",
                                                    params={"param": p}, tries=1))
        m = re.search(r'"(?:shopId|sellerId|userId)"\s*:\s*"?(\d+)', t or "")
        show(f"WD item {iid} página", get(f"https://weidian.com/item.html?itemID={iid}", tries=1))
        if m:
            sid = m.group(1)
            p = json.dumps({"shopId": sid, "tabId": 0, "sortOrder": "desc", "offset": 0, "limit": 20,
                            "from": "h5", "showItemTag": True})
            show(f"WD tienda {sid} getItemList", get(
                "https://thor.weidian.com/decorate/shopDetail.tab.getItemList/1.0", params={"param": p}, tries=1))
            show(f"WD tienda {sid} página", get(f"https://weidian.com/?userid={sid}", tries=1))
        break
    for sid, _ in wd_shops.most_common(1):
        show(f"WD tienda {sid} página (de un post)", get(f"https://weidian.com/?userid={sid}", tries=1))
    for iid, _ in it1688.most_common(2):
        show(f"1688 item {iid}", get(f"https://detail.1688.com/offer/{iid}.html", tries=1))
    show("1688 buscar tienda", get("https://s.1688.com/selloffer/offer_search.htm?keywords=nike", tries=1))


main()

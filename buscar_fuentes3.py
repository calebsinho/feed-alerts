"""Búsqueda grande de fuentes (solo lee páginas públicas, no cambia nada).
A) Reddit (archivo público Arctic Shift): tiendas de Yupoo y canales de Telegram que nombra
   la gente en los subs de reps.
B) Telegram: lee a fondo los canales actuales (varias páginas) y los canales que mencionan o
   reenvían, y también las páginas de esos candidatos (un nivel más).
C) Revisa: Yupoo con sección de ofertas; canales activos con links de tienda.
Escribe resultados_fuentes.txt y lo imprime."""
import json, re, sys, time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path
import requests
import revisar_tiendas, yupoo

T_START = time.time()
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")
S = requests.Session(); S.headers["User-Agent"] = UA
STORE = re.compile(r"weidian\.com|taobao\.com|tmall\.com|1688\.com|cssbuy\.com|cssb\.uy|kakobuy|cnfans|"
                   r"mulebuy|hoobuy|oopbuy|litbuy|allchinabuy|acbuy|joyagoo|sugargoo|superbuy|lovegobuy|"
                   r"orientdig|usfans|itaobuy|basetao|hipobuy|x\.yupoo\.com|loongbuy|fishgoo|ponybuy|"
                   r"kameymall|eastmallbuy|sifubuy|gtbuy|lovegobuy|blikbuy|hubbuycn|wegobuy|pandabuy", re.I)
SKIP = {"s", "joinchat", "addstickers", "share", "proxy", "iv", "c", "addlist", "boost", "socks",
        "setlanguage", "contact", "telegram", "durov", "username", "gmail", "yahoo", "hotmail", "qq",
        "everyone", "here", "admin", "channel", "gmailcom", "outlook", "icloud"}
NAME = re.compile(r"(?:t\.me/|telegram\.me/)(?:s/)?([A-Za-z][A-Za-z0-9_]{4,31})")
AT = re.compile(r"(?<![\w.])@([A-Za-z][A-Za-z0-9_]{4,31})")
FWD = re.compile(r'tgme_widget_message_forwarded_from_name"\s+href="https://t\.me/([A-Za-z][A-Za-z0-9_]{4,31})', re.I)
YUP = re.compile(r"([a-z0-9][a-z0-9-]{1,40})\.x\.yupoo\.com", re.I)
BAD_YUP = {"www", "x", "h5", "photo", "uvd", "pic", "img"}


def log(*a):
    print(f"[{time.time() - T_START:5.0f}s]", *a, flush=True)


def get(url, tries=3, **kw):
    for i in range(tries):
        try:
            r = S.get(url, timeout=20, **kw)
            if r.status_code == 429:
                time.sleep(6 * (i + 1)); continue
            return r
        except requests.RequestException:
            time.sleep(2)
    return None


# ---------------------------------------------------------------- A) Reddit
SUBS = ["FashionReps", "Repsneakers", "DesignerReps", "RepladiesDesigner", "QualityReps",
        "CloseToRetail", "FashionRepsBST", "cnfans", "Kakobuy", "Sugargoo", "WeidianWarriors",
        "RepTime", "Repbudgetfashion", "BudgetBatch", "RepLadies", "Allchinabuy", "MuleBuy",
        "LuxuryReps", "fashionrepsUK", "Pandabuy", "hoobuy", "OOPBuy", "Litbuy", "CSSBuy",
        "ACBuy", "Superbuy", "basetao", "Repfashion", "Fashionreps_", "RepsSneakers"]


ERRS = Counter()


def arctic(kind, field, sub, term, pages=15):
    """Posts o comentarios de un sub que contienen 'term' (de más nuevo a más viejo)."""
    out, before = [], None
    for _ in range(pages):
        if time.time() - T_START > 660:
            break
        params = {"subreddit": sub, "limit": 100, "sort": "desc", field: term}
        if before:
            params["before"] = before
        r = get(f"https://arctic-shift.photon-reddit.com/api/{kind}/search", params=params, tries=2)
        if not r or not r.ok:
            code = getattr(r, "status_code", "sin respuesta")
            if not ERRS[(kind, field, code)]:
                log(f"arctic {kind}/{field} {sub} {term}: {code} {getattr(r, 'text', '')[:200]}")
            ERRS[(kind, field, code)] += 1
            break
        try:
            data = r.json().get("data") or []
        except ValueError:
            break
        if not data:
            break
        for d in data:
            out.append(" ".join(str(d.get(k, "")) for k in ("body", "selftext", "title", "url")))
        before = int(min(d.get("created_utc", 0) for d in data))
        if len(data) < 100:
            break
    return out


def reddit_sources():
    yup, tg = Counter(), Counter()
    jobs = [(k, f, s, t) for s in SUBS for k, f in (("comments", "body"), ("posts", "selftext"),
                                                    ("posts", "url"), ("posts", "title"))
            for t in ("x.yupoo.com", "t.me", "yupoo")]
    with ThreadPoolExecutor(8) as ex:
        for texts in ex.map(lambda j: arctic(*j), jobs):
            for txt in texts:
                low = txt.lower()
                yup.update({m for m in YUP.findall(low)} - BAD_YUP)
                tg.update({m for m in NAME.findall(low)})
    log("arctic errores", dict(ERRS))
    return yup, tg


DIR_URLS = [f"https://tgstat.com/search?q={q}" for q in ("weidian", "cnfans", "kakobuy", "reps finds", "yupoo")] + \
           [f"https://telemetr.me/channels/?q={q}" for q in ("weidian", "cnfans", "kakobuy", "finds", "yupoo")] + \
           [f"https://tgstat.com/channel/@{c}/similar" for c in ("kakobuyfinds", "cnfansbuyfinds", "mulebuyfind")] + \
           [f"https://telemetr.me/similar/@{c}" for c in ("kakobuyfinds", "cnfansbuyfinds")]
DIR_NAME = re.compile(r"(?:/channel/@|t\.me/|/@|telemetr\.me/content/)([A-Za-z][A-Za-z0-9_]{4,31})")


def directory_sources():
    tg = Counter()
    for u in DIR_URLS:
        r = get(u, tries=1)
        names = set(n.lower() for n in DIR_NAME.findall(r.text)) if r is not None and r.ok else set()
        log(f"directorio {getattr(r, 'status_code', '-')} · {len(names)} nombres · {u}")
        tg.update(names)
    return tg


# ---------------------------------------------------------------- B) Telegram
def channel_pages(ch, pages):
    out, before = [], ""
    for _ in range(pages):
        r = get(f"https://t.me/s/{ch}" + (f"?before={before}" if before else ""), tries=2)
        if not r or not r.ok:
            break
        out.append(r.text)
        ids = [int(x) for x in re.findall(rf'data-post="{re.escape(ch)}/(\d+)"', r.text, re.I)]
        if not ids or min(ids) <= 1:
            break
        before = min(ids)
    return "\n".join(out)


def mine(html, known):
    low = html.lower()
    names = set(NAME.findall(low)) | set(AT.findall(low)) | set(FWD.findall(low))
    names = {n for n in names - known - SKIP if not n.endswith("bot")}
    return names, {m for m in YUP.findall(low)} - BAD_YUP


def check_channel(n):
    r = get(f"https://t.me/s/{n}", tries=2)
    html = r.text if r and r.ok else ""
    msgs = html.split('class="tgme_widget_message ')[1:]
    if not msgs:
        return None
    times = re.findall(r'<time datetime="([^"]+)"', html)
    try:
        age = (time.time() - datetime.fromisoformat(max(times)).timestamp()) / 3600
    except Exception:
        age = 9999
    store = sum(bool(STORE.search(m[:6000])) for m in msgs)
    title = re.search(r'<meta property="og:title" content="([^"]*)"', html)
    subs = re.search(r'([\d.,]+[KM]?) (?:subscribers|suscriptores)', html)
    return n, len(msgs), store, age, (title.group(1) if title else ""), (subs.group(1) if subs else ""), html


def main():
    known = {ln.strip().lstrip("@").lower() for ln in Path("canales.txt").read_text().splitlines()
             if ln.strip() and not ln.startswith("#")}
    have_yup = set(revisar_tiendas.names(revisar_tiendas.CANDIDATES)) | set(yupoo.stores())
    yup, tg = Counter(), Counter()

    ry, rt = reddit_sources()
    log(f"REDDIT tiendas yupoo {len(ry)} (nuevas {len(set(ry) - have_yup)}) · canales {len(rt)} "
        f"(nuevos {len(set(rt) - known)})")
    yup.update(ry); tg.update({k: v for k, v in rt.items() if k not in known and k not in SKIP})
    dt = directory_sources()
    tg.update({k: v for k, v in dt.items() if k not in known and k not in SKIP and not k.endswith("bot")})

    with ThreadPoolExecutor(6) as ex:
        for html in ex.map(lambda c: channel_pages(c, 2), sorted(known)):
            names, ys = mine(html, known)
            tg.update(names); yup.update(ys)
    log(f"TELEGRAM 1er nivel: candidatos {len(tg)} · yupoo vistas {len(yup)}")

    # revisar candidatos; de los que existen, minar un nivel más
    checked, good = {}, []

    def consider(names):
        todo = [n for n in names if n not in checked]
        with ThreadPoolExecutor(6) as ex:
            for res in ex.map(check_channel, todo):
                if not res:
                    continue
                n, k, store, age, title, subs, html = res
                checked[n] = res
                if age <= 72 and k >= 5 and store / k >= 0.3:
                    good.append(n)
        for n in todo:
            checked.setdefault(n, None)

    consider([n for n, _ in tg.most_common(600)])
    log(f"TELEGRAM revisados {len(checked)} · buenos {len(good)}")
    lvl2 = Counter()
    for n in list(good):
        names, ys = mine(checked[n][6], known | set(checked))
        lvl2.update(names); yup.update(ys)
    if time.time() - T_START < 900:
        consider([n for n, _ in lvl2.most_common(400)])
    log(f"TELEGRAM 2do nivel: candidatos {len(lvl2)} · revisados {len(checked)} · buenos {len(good)}")

    # ---------------------------------------------------------- C) Yupoo
    new_y = [s for s, _ in yup.most_common() if s not in have_yup]
    log(f"YUPOO nuevas para revisar {len(new_y)}")
    def chk(st_):  # corta a los 17 min para llegar a tiempo
        if time.time() - T_START > 1080:
            return st_, "sin revisar", "tiempo", []
        return revisar_tiendas.check(st_)
    with ThreadPoolExecutor(6) as ex:
        res = list(ex.map(chk, new_y))
    retry = [r[0] for r in res if r[1] == "error" and r[2] not in ("con clave", "HTTP 404", "HTTP 410")]
    if retry and time.time() - T_START < 1020:
        time.sleep(30)
        with ThreadPoolExecutor(2) as ex:
            fixed = {r[0]: r for r in ex.map(chk, retry)}
        res = [fixed.get(r[0], r) for r in res]
    ok_y = [r for r in res if r[1] == "con ofertas"]
    log("YUPOO estados", dict(Counter(r[1] for r in res)), dict(Counter(r[2] for r in res if r[1] == "error")))

    lines = []
    for n in good:
        _, k, store, age, title, subs, _ = checked[n]
        lines.append(f"CANAL_OK {n} · posts {k} · tienda {store} · último hace {age:.0f} h · {subs} · {title[:50]}")
    for s, _, _, cats in ok_y:
        lines.append(f"YUPOO_OK {s} · menciones {yup[s]} · {' | '.join(n for _, n in cats)[:80]}")
    lines.append("CANALES_NUEVOS " + " ".join(good))
    lines.append("YUPOO_NUEVAS " + " ".join(r[0] for r in ok_y))
    Path("resultados_fuentes.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    log("fin")


main()

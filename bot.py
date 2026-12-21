# -*- coding: utf-8 -*-
"""Bot de ofertas de reps: lee canales públicos de Telegram y te avisa por Telegram.

Variables de entorno:
  TELEGRAM_TOKEN      token del bot (de @BotFather)        [obligatoria]
  TELEGRAM_CHAT_ID    tu chat id                           [obligatoria]
  REDDIT_CLIENT_ID    app de Reddit tipo "script"          [opcional, recomendada]
  REDDIT_SECRET       secreto de esa app                   [opcional, recomendada]
  DRY_RUN=1           imprime los avisos en vez de mandarlos
"""
import html
import json
import os
import re
import sys
import time
import unicodedata
from datetime import datetime
from pathlib import Path
from urllib.parse import unquote

import requests

import config
import yupoo

config.EMOJI_MEANING.setdefault(yupoo.EMOJI, "viene de Yupoo")

SEEN_FILE = Path(__file__).with_name("seen.json")
STATE_FILE = Path(__file__).with_name("state.json")
MAX_SEEN = 3000
USER_AGENT = "linux:bot-ofertas-reps:v1.0 (personal deal alerts)"

# ------------------------------------------------------------ matching

PRICE_RE = re.compile(
    r"(?:[¥￥]\s?\d{1,2}(?:[.,]\d{1,2})?(?!\d))"                    # ¥6.8  ¥45
    r"|(?:(?<![\d.])\d{1,2}(?:[.,]\d{1,2})?\s?(?:元|yuan|rmb|cny)\b)"  # 45 yuan / 6.8元
    r"|(?:\$\s?\d(?:[.,]\d{1,2})?(?!\d))"                           # $1  $3.50
    r"|(?:(?<![\d.,])\d(?:[.,]\d{1,2})?\s?\$)"                     # 1$  5.99$ (no 11$ ni 31$)
    r"|(?:(?<![\d.])\d(?:[.,]\d{1,2})?\s?(?:usd|dollars?)\b)"       # 1 usd / 2 dollars
    r"|(?:€\s?\d(?:[.,]\d{1,2})?(?!\d))"                            # €5
    r"|(?:(?<![\d.])\d(?:[.,]\d{1,2})?\s?(?:€|eur|euro)(?![a-z0-9]))"         # 5€ / 5 eur
    r"|(?:(?<![\d.])\d{1,2}(?:[.,]\d{1,2})?\s?(?:zl|zł|pln|lei|ron|kr|sek)(?![a-z0-9]))"  # 19 zł / 20 lei / 50 kr
    r"|(?:(?:r\$|(?<![a-z])rs\.?|₹)\s?\d{1,3}(?!\d))",                        # R$20 / ₹299
    re.IGNORECASE,
)
STORE_LINK_RE = re.compile(
    r"(weidian\.com|1688\.com|taobao\.com|tmall\.com|yupoo\.com|cssbuy\.com|cssb\.uy|"
    r"kakobuy\.com|ikako\.vip|sugargoo\.com|superbuy\.com|hoobuy\.com)",
    re.IGNORECASE,
)


# Cualquier precio (sin límite de cifras) para comparar antes/ahora.
ANY_PRICE_RE = re.compile(
    r"(?P<cur1>[¥￥$])\s?(?P<v1>\d{1,5}(?:[.,]\d{1,2})?)"
    r"|(?P<cur3>€|r\$|(?<![a-z])rs\.?|₹)\s?(?P<v3>\d{1,5}(?:[.,]\d{1,2})?)"
    r"|(?P<v2>\d{1,5}(?:[.,]\d{1,2})?)\s?(?P<cur2>元|yuan|rmb|cny|usd|dollars?|\$|¥|€|eur|euros?|zl|zł|pln|lei|ron|kr|sek)(?![a-z0-9])",
    re.IGNORECASE,
)
BEFORE_WORDS = (r"(?:was|from|originally|orig|og|retail|normally|usually|regular|before|"
                r"antes|era|precio original|avant|prix normal|prima|prezzo pieno|"
                r"przed|bylo|cena regularna|vorher|statt|uvp|inainte|tidigare|"
                r"de|original|原价)")
AFTER_WORDS = (r"(?:now|for|only|just|today|ahora|por|solo|maintenant|seulement|ora|"
               r"solo|teraz|tylko|jetzt|nur|acum|doar|nu|bara|agora|so|apenas|现价|到手)")


def _cur(sym):
    s = sym.lower().rstrip(".")
    for out, names in (("$", ("$", "usd", "dollar", "dollars")),
                       ("€", ("€", "eur", "euro", "euros")),
                       ("zł ", ("zl", "zł", "pln")), ("lei ", ("lei", "ron")),
                       ("kr ", ("kr", "sek")), ("R$", ("r$",)), ("₹", ("rs", "₹"))):
        if s in names:
            return out
    return "¥"


def _prices_with_pos(text):
    out = []
    for m in ANY_PRICE_RE.finditer(text):
        cur = _cur(m.group("cur1") or m.group("cur3") or m.group("cur2"))
        val = float((m.group("v1") or m.group("v3") or m.group("v2")).replace(",", "."))
        out.append((m.start(), m.end(), cur, val))
    return out


def price_compare(text):
    """Busca 'antes → ahora' en el texto. Devuelve (antes, ahora, moneda) o None."""
    prices = _prices_with_pos(text)
    if len(prices) < 2:
        return None
    # 1) Precio tachado en markdown: ~~¥99~~ ¥6.8
    for s, e, cur, val in prices:
        before = text[max(0, s - 3):s]
        after = text[e:e + 3]
        if "~~" in before and "~~" in after:
            later = [p for p in prices if p[0] > e and p[2] == cur and p[3] < val]
            if later:
                return val, later[0][3], cur
    # 2) Palabras: "was ¥99 now ¥6.8", "retail $120 → $15", "¥99 -> ¥6.8"
    for i, (s, e, cur, val) in enumerate(prices[:-1]):
        s2, e2, cur2, val2 = prices[i + 1]
        if cur != cur2 or val2 >= val:
            continue
        gap = text[e:s2]
        if len(gap) > 40:
            continue
        lead = text[max(0, s - 20):s]
        if (re.search(BEFORE_WORDS, lead, re.I) or re.search(AFTER_WORDS, gap, re.I)
                or re.search(r"->|→|=>|➡|>", gap)):
            return val, val2, cur
    return None


# ------------------------------------------------------------ conversión a USD

CUR_CODE = {"¥": "CNY", "€": "EUR", "zł ": "PLN", "lei ": "RON", "kr ": "SEK",
            "R$": "BRL", "₹": "INR", "$": "USD"}
_RATES = None


def rates():
    """Tasas (unidades por 1 USD). Se piden una vez por corrida."""
    global _RATES
    if _RATES is None:
        _RATES = dict(config.FALLBACK_RATES)
        try:
            r = requests.get("https://open.er-api.com/v6/latest/USD", timeout=15)
            data = r.json()
            if data.get("result") == "success":
                _RATES.update(data["rates"])
        except (requests.RequestException, ValueError) as e:
            print(f"[tasas] uso las de respaldo: {e}", file=sys.stderr)
    return _RATES


def _num(v):
    return int(v) if v == int(v) else round(v, 2)


def _fmt(cur, v, usd=True):
    """'¥99 (~US$13.9)'. Si ya es USD, no agrega nada."""
    txt = f"{cur}{_num(v)}" if not cur.endswith(" ") else f"{_num(v)} {cur.strip()}"
    code = CUR_CODE.get(cur)
    if usd and code and code != "USD" and rates().get(code):
        txt += f" (~US${round(v / rates()[code], 2)})"
    return txt


def price_label(raw):
    """Convierte un precio detectado ('19 zł', '¥6.8') al formato con USD."""
    found = _prices_with_pos(raw)
    if not found:
        return raw
    _, _, cur, val = found[0]
    return _fmt(cur, val)


def norm(text):
    """Minúsculas y sin acentos (liquidación -> liquidacion). El chino no cambia."""
    text = unicodedata.normalize("NFKD", text.lower())
    return "".join(c for c in text if not unicodedata.combining(c))


def _term_re(term):
    """Palabras normales: límite de palabra. Con símbolos o chino: subcadena."""
    t = norm(term)
    if re.fullmatch(r"[a-z0-9][a-z0-9 \-]*", t):
        return re.compile(r"(?<![a-z0-9])" + re.escape(t) + r"(?![a-z0-9])")
    return re.compile(re.escape(t))


def _compile(terms):
    return [(t, _term_re(t)) for t in terms]


CATS = {
    name: {
        "emoji": c["emoji"],
        "strong": _compile(c["strong"]),
        "weak": _compile(c["weak"]),
    }
    for name, c in config.CATEGORIES.items()
}
STORES = _compile(config.STORES)
PRODUCTS = _compile(config.PRODUCTS)
EXCLUDE = _compile(config.EXCLUDE)


def _hits(compiled, text):
    return [t for t, rx in compiled if rx.search(text)]


BOILER = [norm(b) for b in config.BOILERPLATE]


def strip_boilerplate(body):
    """Saca las líneas publicitarias que el canal repite en todos los posts."""
    keep = [ln for ln in body.splitlines() if not any(b in norm(ln) for b in BOILER)]
    return "\n".join(keep)


URL_ANY_RE = re.compile(r"(?:https?://|www\.)\S+", re.I)
PRICE_LABEL_RE = re.compile(r"^[^\w(]*(?:price|precio|prix|prezzo|cena|preis|pre[cç]o|价格|价钱)\s*[:：-]?",
                            re.I)


def price_text(text):
    """Texto donde buscar precios: sin links (los links traen números sueltos) y, si
    hay una línea "Price:", solo esa línea, que es la del precio de verdad."""
    text = URL_ANY_RE.sub(" ", text)
    labeled = [ln for ln in text.splitlines() if PRICE_LABEL_RE.match(ln.strip())]
    return "\n".join(labeled) if labeled else text


def analyze(title, body="", url="", strict=False):
    """Devuelve None si no hay que avisar, o un dict con emojis y datos.
    strict=True (canales de Telegram): las palabras débiles solo cuentan si hay
    un precio, porque casi todos los posts traen link de tienda."""
    title_l = norm(title)
    text = norm(f"{title}\n{body}\n{url}")

    if _hits(EXCLUDE, title_l):
        return None

    prices = [m.group(0).strip() for m in PRICE_RE.finditer(norm(price_text(f"{title}\n{body}")))]
    store_link = bool(STORE_LINK_RE.search(text))
    stores = _hits(STORES, text)
    products = _hits(PRODUCTS, text)

    matched = []
    strong_deal = False  # palabra fuerte de oferta (flood, price error, clearance...)
    for name, c in CATS.items():
        hit = _hits(c["strong"], text)
        if hit and name != "price_threshold":
            strong_deal = True
        if not hit and (prices or (store_link and not strict)):
            hit = _hits(c["weak"], text)
        if hit:
            matched.append((name, c["emoji"], hit))

    compare = price_compare(URL_ANY_RE.sub(" ", f"{title}\n{body}"))
    big_drop = compare and compare[1] <= compare[0] * 0.5  # rebaja de 50% o más

    # Un precio bajo o una gran rebaja cuentan como 💸 aunque no diga "under".
    if (prices or big_drop) and not any(m[0] == "price_threshold" for m in matched):
        label = prices[:1] or [f"-{round((1 - compare[1] / compare[0]) * 100)}%"]
        matched.append(("price_threshold", CATS["price_threshold"]["emoji"], label))

    if not matched:
        return None
    if not (stores or products or store_link):
        return None

    order = list(CATS)
    matched.sort(key=lambda m: order.index(m[0]))
    return {
        "emojis": "".join(m[1] for m in matched),
        "keywords": sorted({k for m in matched for k in m[2]})[:6],
        "prices": list(dict.fromkeys(prices))[:3],
        "compare": compare,
        # Oferta real: precio antes/ahora o palabra fuerte de oferta.
        # Si no, solo es un precio bajo que puede ser el precio normal.
        "real": bool(compare) or strong_deal,
    }


# ------------------------------------------------------------ reddit

def _reddit_session():
    s = requests.Session()
    s.headers["User-Agent"] = USER_AGENT
    cid, secret = os.getenv("REDDIT_CLIENT_ID"), os.getenv("REDDIT_SECRET")
    if cid and secret:
        r = s.post(
            "https://www.reddit.com/api/v1/access_token",
            auth=(cid, secret),
            data={"grant_type": "client_credentials"},
            timeout=20,
        )
        r.raise_for_status()
        s.headers["Authorization"] = "bearer " + r.json()["access_token"]
        return s, "https://oauth.reddit.com"
    return s, "https://www.reddit.com"


def _get_listing(s, url, label):
    try:
        r = s.get(url, params={"limit": 100, "raw_json": 1}, timeout=20)
        if r.status_code != 200:
            print(f"[skip] {label}: HTTP {r.status_code}", file=sys.stderr)
            return None
        return [c["data"] for c in r.json().get("data", {}).get("children", [])]
    except (requests.RequestException, ValueError) as e:
        print(f"[skip] {label}: {e}", file=sys.stderr)
        return None


_REDDIT = {}


def fetch_posts():
    s, base = _reddit_session()
    _REDDIT.update(session=s, base=base)
    oauth = "oauth" in base
    suffix = "" if oauth else ".json"
    # Con credenciales Reddit deja ~100 pedidos/min; sin ellas, ~10.
    pause = 1 if oauth else 6
    posts = []
    subs = config.SUBREDDITS
    # Se piden de a 10 subreddits juntos para hacer pocos pedidos.
    for i in range(0, len(subs), 10):
        group = subs[i:i + 10]
        got = _get_listing(s, f"{base}/r/{'+'.join(group)}/new{suffix}", "+".join(group))
        if got is None:  # si el grupo falla (ej. uno no existe), se prueba de a uno
            for sub in group:
                time.sleep(pause)
                posts += _get_listing(s, f"{base}/r/{sub}/new{suffix}", f"r/{sub}") or []
        else:
            posts += got
        time.sleep(pause)
    return posts


# ------------------------------------------------------------ canales de Telegram

BROWSER_UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
              "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")


def _views(txt):
    """'1.2K' -> 1200"""
    txt = (txt or "").strip().upper().replace(",", ".")
    mult = 1000 if txt.endswith("K") else 1_000_000 if txt.endswith("M") else 1
    try:
        return int(float(txt.rstrip("KM")) * mult)
    except ValueError:
        return 0


def _fetch_channel(ch):
    """Posts de un canal público (t.me/s/<canal>)."""
    from bs4 import BeautifulSoup
    posts = []
    try:
        r = requests.get(f"https://t.me/s/{ch}", headers={"User-Agent": BROWSER_UA},
                         timeout=20)
    except requests.RequestException as e:
        print(f"[skip] {ch}: {e}", file=sys.stderr)
        return posts
    if r.status_code != 200:
        print(f"[skip] {ch}: HTTP {r.status_code}", file=sys.stderr)
        return posts
    soup = BeautifulSoup(r.text, "html.parser")
    msgs = soup.select("div.tgme_widget_message[data-post]")
    if not msgs:
        print(f"[skip] {ch}: sin posts públicos", file=sys.stderr)
        return posts
    for m in msgs:
        pid = m["data-post"]
        tdiv = m.select_one(".tgme_widget_message_text")
        text = tdiv.get_text("\n", strip=True) if tdiv else ""
        links = [a["href"] for a in (tdiv.select("a[href]") if tdiv else [])]
        prev = m.select_one("a.tgme_widget_message_link_preview")
        if prev and prev.get("href"):
            links.append(prev["href"])
        image = None
        ph = m.select_one(".tgme_widget_message_photo_wrap")
        if ph:
            mm = re.search(r"url\(['\"]?([^'\")]+)", ph.get("style", ""))
            image = mm.group(1) if mm else None
        v = m.select_one(".tgme_widget_message_views")
        ts = time.time()
        t = m.select_one("time[datetime]")
        if t:
            try:
                ts = datetime.fromisoformat(t["datetime"]).timestamp()
            except ValueError:
                pass
        lines = title_lines(text)
        ext = next((u for u in links if "t.me/" not in u), "")
        posts.append({
            "id": pid,
            "title": (lines[0] if lines else "(post sin texto)")[:150],
            "selftext": text + "\n" + "\n".join(links),
            "url": ext,
            "url_overridden_by_dest": ext,
            "source": ch,
            "link": f"https://t.me/{pid}",
            "image": image,
            "views": _views(v.get_text() if v else ""),
            "created_utc": ts,
        })
    return posts


def fetch_telegram():
    """Lee los últimos posts de todos los canales, varios a la vez para tardar menos."""
    from concurrent.futures import ThreadPoolExecutor
    posts = []
    with ThreadPoolExecutor(max_workers=6) as pool:
        for got in pool.map(_fetch_channel, config.TELEGRAM_CHANNELS):
            posts += got
    return posts


LABEL_RE = re.compile(r"^(?:article|find|product|item|name|title|art[ií]culo|producto|nombre)"
                      r"\s*[:：-]\s*", re.I)
PRICE_LINE_RE = re.compile(r"^(?:price|precio|prix|prezzo|cena|preis|pre[cç]o)\b", re.I)


def title_lines(text):
    """Líneas candidatas a título: con letras, sin links, sin publicidad del canal
    ni etiquetas tipo "Article:" o "Price:"."""
    out = []
    for ln in text.splitlines():
        ln = re.sub(r"^[^\w(]+", "", ln.strip())  # saca emojis y símbolos del principio
        if not re.search(r"[^\W\d_]", ln) or re.match(r"(?:https?://|www\.)", ln, re.I):
            continue
        if any(b in norm(ln) for b in BOILER) or PRICE_LINE_RE.match(norm(ln)):
            continue
        ln = LABEL_RE.sub("", ln).strip()
        if re.search(r"[^\W\d_]", ln):
            out.append(ln)
    return out


def post_link(post):
    return post.get("link") or "https://www.reddit.com" + post.get("permalink", "")


def post_source(post):
    if post.get("yupoo"):
        cat = post.get("sale_cat") or ""
        cat_en = to_english(cat)
        if cat_en:
            cat = f"{cat} ({cat_en})"
        sec = f" · {tr('sección', 'section')} {cat}" if cat else ""
        return f"{yupoo.EMOJI} Yupoo: {post['yupoo']}{sec}"
    if post.get("source"):
        return f"📢 t.me/{post['source']}"
    return f"r/{post.get('subreddit', '')}"


# ------------------------------------------------------------ confianza

TRUSTED = {x.lower() for x in config.TRUSTED_SUBS}
TRUSTED_CH = {x.lower() for x in config.TRUSTED_CHANNELS}
SCAM = _compile(config.SCAM_SIGNS)
URL_RE = re.compile(r"https?://([^/\s)\]]+)", re.IGNORECASE)


def author_info(name):
    """Edad de la cuenta (días) y karma total. None si no se puede saber."""
    if not name or name == "[deleted]" or not _REDDIT:
        return None
    s, base = _REDDIT["session"], _REDDIT["base"]
    url = f"{base}/user/{name}/about" + ("" if "oauth" in base else ".json")
    try:
        r = s.get(url, timeout=15)
        if r.status_code != 200:
            return None
        d = r.json().get("data", {})
        age = (time.time() - d.get("created_utc", time.time())) / 86400
        karma = d.get("total_karma") or (d.get("link_karma", 0) + d.get("comment_karma", 0))
        return age, karma
    except (requests.RequestException, ValueError):
        return None


def trust(post):
    """Devuelve (emoji, porcentaje de confianza, motivos)."""
    score, why = 0, []
    is_tg = bool(post.get("source"))
    if is_tg:
        if post["source"].lower() in TRUSTED_CH:
            score += 2; why.append("canal grande")
        if post.get("views", 0) >= config.VIEWS_TRUSTED:
            score += 1; why.append(f"{post['views']} vistas")
    else:
        sub = post.get("subreddit", "").lower()
        if sub in TRUSTED:
            score += 2; why.append("sub grande")
        if any(m in sub for m in config.BST_MARKERS):
            score -= 1; why.append("sub de compra-venta")

    text = norm(f"{post.get('title', '')}\n{strip_boilerplate(post.get('selftext', ''))}")
    scam = _hits(SCAM, text)
    if is_tg:  # en un canal de Telegram, que diga "telegram" es normal
        scam = [w for w in scam if w != "telegram"]
    if scam:
        score -= 3; why.append("⚠️ " + ", ".join(scam[:2]))

    urls = URL_RE.findall(f"{post.get('selftext', '')} {post.get('url', '')}")
    domains = {u.lower().removeprefix("www.") for u in urls}
    safe = [d for d in domains if any(d == x or d.endswith("." + x) for x in config.SAFE_DOMAINS)]
    unknown = [d for d in domains if d not in safe]
    if safe:
        score += 1; why.append("link de tienda conocida")
    if unknown:
        score -= 1; why.append("link raro: " + ", ".join(sorted(unknown)[:2]))

    if post.get("score", 0) >= 10:
        score += 1; why.append(f"{post['score']} upvotes")

    info = None if is_tg else author_info(post.get("author"))
    if info:
        age, karma = info
        if age < 30:
            score -= 2; why.append(f"cuenta de {int(age)} días")
        elif age < 180:
            score -= 1; why.append(f"cuenta de {int(age)} días")
        if karma < 100:
            score -= 1; why.append(f"karma {karma}")
        elif karma > 5000 and age > 365:
            score += 1; why.append("cuenta veterana")

    # Puntaje -> porcentaje: 0 puntos = 50%, cada punto suma o resta 10%.
    pct = max(0, min(100, 50 + score * 10))
    if pct >= 80:
        emoji = "⭐️"
    elif pct >= 70:
        emoji = "😁"
    elif pct >= 60:
        emoji = "😀"
    else:
        emoji = "🙂"
    return emoji, pct, why


# ------------------------------------------------------------ estado
# state.json guarda: pausa, lista de deseos agregada desde Telegram,
# precio máximo, confianza mínima, último comando leído y ofertas del día.

def load_state():
    if STATE_FILE.exists():
        try:
            return json.loads(STATE_FILE.read_text(encoding="utf-8"))
        except ValueError:
            pass
    return {}


def save_state(st):
    STATE_FILE.write_text(json.dumps(st, ensure_ascii=False, indent=1), encoding="utf-8")


def setting(st, key, default):
    return st.get(key, default)


def wishlist(st):
    words = [w for w in config.WISHLIST if w not in st.get("wish_removed", [])]
    return words + [w for w in st.get("wish_added", []) if w not in words]


# ------------------------------------------------------------ links a agentes

ITEM_PATTERNS = [
    ("weidian", re.compile(r"weidian\.com/[^\s)\]]*?itemid=(\d+)", re.I)),
    ("taobao", re.compile(r"(?:taobao|tmall)\.com/[^\s)\]]*?[?&]id=(\d+)", re.I)),
    ("1688", re.compile(r"1688\.com/offer/(\d+)", re.I)),
    ("weidian", re.compile(r"cssbuy\.com/item-micro-(\d+)", re.I)),
    ("1688", re.compile(r"cssbuy\.com/item-1688-(\d+)", re.I)),
    ("taobao", re.compile(r"cssbuy\.com/item-(\d+)", re.I)),
    ("1688", re.compile(r"goodsDetail\?[^\s\"']*?type=1688&(?:amp;)?id=(\d+)", re.I)),
    ("weidian", re.compile(r"goodsDetail\?[^\s\"']*?item-micro-(\d+)", re.I)),
    ("1688", re.compile(r"goodsDetail\?[^\s\"']*?item-1688-(\d+)", re.I)),
    ("taobao", re.compile(r"goodsDetail\?[^\s\"']*?item-(\d+)", re.I)),
    ("weidian", re.compile(r"goodsDetail\?[^\s\"']*?type=(?:micro|weidian)&(?:amp;)?id=(\d+)", re.I)),
    ("taobao", re.compile(r"goodsDetail\?[^\s\"']*?type=(?:taobao|tmall)&(?:amp;)?id=(\d+)", re.I)),
    ("weidian", re.compile(r"[?&]id=(\d+)&(?:amp;)?platform=weidian", re.I)),
    ("taobao", re.compile(r"[?&]id=(\d+)&(?:amp;)?platform=taobao", re.I)),
    ("1688", re.compile(r"[?&]id=(\d+)&(?:amp;)?platform=(?:ali_)?1688", re.I)),
    ("1688", re.compile(r"1688\.com/[^\s\"']*?offerid=(\d+)", re.I)),
]
WEIDIAN_JSON_RE = re.compile(r"\"itemid\"\s*:\s*\"?(\d{6,})", re.I)


def find_item(text):
    """Busca el primer link de producto. Devuelve (tienda, id, link original) o None."""
    for shop, rx in ITEM_PATTERNS:
        m = rx.search(text)
        if m:
            start = text.rfind("http", 0, m.start() + 1)
            raw = re.split(r"[\s)\]]", text[start:])[0] if start != -1 else m.group(0)
            return shop, m.group(1), raw
    return None


# Sitios que no esconden un producto de Weidian/Taobao/1688 (no vale la pena abrirlos).
NO_RESOLVE = ("t.me", "telegram.me", "docs.google.com", "discord", "linktr.ee", "instagram.com",
              "tiktok.com", "youtube.com", "youtu.be", "x.com", "twitter.com")
_RESOLVED = {}
_RESOLVE_BUDGET = [15]  # máximo de links a abrir por corrida, para no tardar de más


def resolve_item(text):
    """Busca el producto original. Primero en el texto; si no está, abre los links
    raros (acortadores, agentes poco conocidos) y sigue las redirecciones buscando
    un link de Weidian, Taobao o 1688 en la dirección final o en la página."""
    item = find_item(unquote(unquote(text)))
    if item:
        return item
    for url in URL_ANY_RE.findall(text)[:4]:
        url = url.rstrip(").,]")
        if not url.lower().startswith("http") or any(d in url.lower() for d in NO_RESOLVE):
            continue
        if url in _RESOLVED:
            found = _RESOLVED[url]
        elif _RESOLVE_BUDGET[0] <= 0:
            break
        else:
            _RESOLVE_BUDGET[0] -= 1
            found = None
            try:
                r = requests.get(url, headers={"User-Agent": BROWSER_UA}, timeout=6,
                                 allow_redirects=True)
                chain = " ".join([h.headers.get("location", "") for h in r.history]
                                 + [h.url for h in r.history] + [r.url])
                page = unquote(unquote(r.text[:400_000]))
                found = find_item(unquote(unquote(chain))) or find_item(page)
                if not found and "weidian" in (r.url + page[:50_000]).lower():
                    m = WEIDIAN_JSON_RE.search(page)  # página de Weidian con el id adentro
                    found = ("weidian", m.group(1), r.url) if m else None
            except requests.RequestException as e:
                print(f"[link] no pude abrir {url[:60]}: {e.__class__.__name__}", file=sys.stderr)
            _RESOLVED[url] = found
        if found:
            return found
    return None


def cssbuy_link(shop, iid):
    """Link de CSSBuy con tu código de promoción (te da comisión por cada compra)."""
    code = getattr(config, "CSSBUY_PROMO", "")
    if shop == "1688":  # igual al "Copy promotion link" de CSSBuy
        url = f"https://www.cssbuy.com/shop/goodsDetail?type=1688&id={iid}"
        return url + (f"&promotionCode={code}" if code else "")
    path = f"item-micro-{iid}" if shop == "weidian" else f"item-{iid}"
    return f"https://www.cssbuy.com/{path}.html" + (f"?promotionCode={code}" if code else "")


def kakobuy_link(shop, iid):
    """Link del producto en KakoBuy con tu código de afiliado."""
    code = getattr(config, "KAKOBUY_AFFCODE", "")
    orig = {"weidian": f"https://weidian.com/item.html?itemID={iid}",
            "taobao": f"https://item.taobao.com/item.htm?id={iid}",
            "1688": f"https://detail.1688.com/offer/{iid}.html"}.get(shop)
    if not orig:
        return ""
    url = "https://www.kakobuy.com/item/details?url=" + requests.utils.quote(orig, safe="")
    return url + (f"&affcode={code}" if code else "")


def agent_links(item):
    """Botones para abrir el producto en tus agentes."""
    shop, iid, raw = item
    orig = {
        "weidian": f"https://weidian.com/item.html?itemID={iid}",
        "taobao": f"https://item.taobao.com/item.htm?id={iid}",
        "1688": f"https://detail.1688.com/offer/{iid}.html",
    }
    out = []
    for agent in config.AGENTS:
        if agent == "cssbuy":
            out.append(("🛒 CSSBuy", cssbuy_link(shop, iid)))
        elif agent == "kakobuy":
            out.append(("🛒 KakoBuy", "https://www.kakobuy.com/item/details?url="
                        + requests.utils.quote(orig[shop], safe="")))
    out.append((f"🏪 {shop.capitalize()}", orig[shop]))
    return out


# ------------------------------------------------------------ foto

def post_image(post):
    """URL de la imagen del post (foto, galería o vista previa)."""
    if post.get("image"):
        return post["image"]
    url = post.get("url_overridden_by_dest") or post.get("url") or ""
    if re.search(r"\.(jpe?g|png|webp)(\?|$)", url, re.I) or "i.redd.it" in url:
        return url
    meta = post.get("media_metadata") or {}
    for item in meta.values():
        src = (item.get("s") or {}).get("u")
        if src:
            return src
    try:
        return post["preview"]["images"][0]["source"]["url"]
    except (KeyError, IndexError, TypeError):
        return None


# ------------------------------------------------------------ precio en USD

def lowest_usd(info):
    """Precio más bajo detectado, en dólares. None si no hay precio."""
    vals = []
    if info.get("compare"):
        _, now, cur = info["compare"]
        vals.append((cur, now))
    for p in info.get("prices", []):
        found = _prices_with_pos(p)
        if found:
            vals.append((found[0][2], found[0][3]))
    usd = []
    for cur, v in vals:
        code = CUR_CODE.get(cur)
        if code and rates().get(code):
            usd.append(v / rates()[code])
    return round(min(usd), 2) if usd else None


# ------------------------------------------------------------ precio normal

PRICE_REF = [(name, usd, _compile(terms)) for name, usd, terms in config.PRICE_REF]


def _category(text):
    t = norm(text)
    for name, usd, terms in PRICE_REF:
        if _hits(terms, t):
            return name, usd
    return None


STOP = {"o", "y", "de", "con", "sin", "la", "el", "los", "las", "par", "pack", "similar",
        "modelo", "colaboracion", "blanca", "negra", "low", "high", "air"}


# Otros nombres con los que los canales escriben algunas marcas.
BRAND_ALIASES = {"louis vuitton": ["lv"], "saint laurent": ["ysl"], "off-white": ["off white", "offwhite"],
                 "fear of god": ["fog"], "chrome hearts": ["chromehearts"], "stone island": ["stoney"],
                 "c.p. company": ["cp company", "c.p company"], "the north face": ["tnf", "north face"],
                 "maison margiela": ["margiela"], "comme des garcons play": ["cdg"]}


def _brand_terms(brand):
    """'Essentials (Fear of God)' -> ['essentials', 'fear of god']. Colaboraciones
    ('Nike x Corteiz') piden todas las marcas."""
    b = norm(brand)
    parts = [p.strip() for p in re.split(r"[()]", b) if p.strip()]
    parts += [a for p in list(parts) for a in BRAND_ALIASES.get(p, [])]
    return [[_term_re(x.strip()) for x in p.split(" x ")] for p in parts]


def _model_terms(product):
    """Palabras que identifican el modelo: 'Air Jordan 4 (Bred' -> jordan 4, bred."""
    words = re.findall(r"[a-z0-9][a-z0-9\-']*", norm(product))
    cat_words = {norm(t) for _, _, terms in config.PRICE_REF for t in terms}
    out = []
    for i, w in enumerate(words):
        if w.isdigit() and i:  # "jordan 4", "boost 350"
            out.append(f"{words[i - 1]} {w}")
        elif len(w) >= 3 and w not in STOP and w not in cat_words:
            out.append(w)
    return [_term_re(w) for w in dict.fromkeys(out)]


TABLE = []
for row in config.PRICE_TABLE:
    if row["marca"].lower().startswith("varias"):
        continue
    cat = "zapatillas" if row["seccion"] == "Zapatillas" else (_category(row["producto"]) or ("",))[0]
    TABLE.append({
        "brand": _brand_terms(row["marca"]), "model": _model_terms(row["producto"]),
        "cat": cat, "media": float(row["media_usd"]), "oferta": float(row["oferta_usd"]),
        "name": f"{row['marca']} {row['producto']}".replace('"', ""),
        "conf": row["confianza"],
    })


def ref_price(text):
    """Precio normal en reps del producto del post.
    Devuelve (nombre, precio normal US$, oferta hasta US$, confianza) o None."""
    t = norm(text)
    cat = _category(text)
    best, best_score = None, 0
    for row in TABLE:
        if not any(all(rx.search(t) for rx in alias) for alias in row["brand"]):
            continue
        if cat and row["cat"] and row["cat"] != cat[0]:
            continue  # otro tipo de prenda (ej. remera de Moncler no es campera)
        model_hits = sum(1 for rx in row["model"] if rx.search(t))
        same_cat = bool(cat and row["cat"] == cat[0])
        if not (model_hits or same_cat):
            continue
        score = model_hits * 4 + same_cat * 3  # el modelo pesa más que el tipo de prenda
        if score > best_score:
            best, best_score = row, score
    if best:
        return best["name"], best["media"], best["oferta"], best["conf"]
    if cat:  # sin marca conocida: precio general del tipo de prenda
        return cat[0], cat[1], round(cat[1] * config.DEAL_RATIO, 2), "general"
    return None


def table_deal(title, body):
    """Post sin palabras de oferta ni precio chico, pero de una marca y modelo de la
    tabla y bastante más barato que lo normal (ej. Moncler Maya a $31)."""
    text = f"{title}\n{body}"
    if _hits(EXCLUDE, norm(title)):
        return None
    ref = ref_price(text)
    if not ref or ref[3] == "general":
        return None
    pt = price_text(text)
    found = _prices_with_pos(pt)
    usd = []
    for s, e, cur, val in found:
        code = CUR_CODE.get(cur)
        if code and rates().get(code) and val > 0:
            usd.append((val / rates()[code], pt[s:e].strip()))
    if not usd:
        return None
    low, raw = min(usd)
    if low > ref[2]:
        return None
    return {"emojis": CATS["price_threshold"]["emoji"], "keywords": [raw], "prices": [raw],
            "compare": None, "real": True}


# ------------------------------------------------------------ telegram

def legend(emojis):
    """'🌊 inundado o con fallas · 💸 precio bajo'"""
    parts = []
    for e, meaning in config.EMOJI_MEANING.items():
        if e in emojis and not e in ("⭐️", "😁", "😀", "🙂"):
            parts.append(f"{e} {tr(meaning, config.EMOJI_MEANING_EN.get(e, meaning))}")
    return " · ".join(parts)


# ------------------------------------------------------------ idioma de los avisos

def tr(es, en):
    """Texto según config.LANG: "es", "en" o "es+en" (los dos, 'español / english')."""
    lang = getattr(config, "LANG", "es")
    return en if lang == "en" else f"{es} / {en}" if lang == "es+en" else es


NON_LATIN_RE = re.compile(r"[\u0400-\u04ff\u0e00-\u0e7f\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]")
_TR_CACHE = {}
_TR_BUDGET = [30]  # máximo de traducciones por corrida, para no tardar de más


def to_english(text):
    """Traduce al inglés un texto en chino, ruso, coreano... con el traductor web de
    Google (sin clave). Si falla o no hace falta, devuelve None y el aviso sale igual."""
    text = (text or "").strip()
    if (getattr(config, "LANG", "es") == "es" or not text or not NON_LATIN_RE.search(text)):
        return None
    if text in _TR_CACHE:
        return _TR_CACHE[text]
    if _TR_BUDGET[0] <= 0:
        return None
    _TR_BUDGET[0] -= 1
    out = None
    try:
        r = requests.get("https://translate.googleapis.com/translate_a/single",
                         params={"client": "gtx", "sl": "auto", "tl": "en", "dt": "t", "q": text[:500]},
                         headers={"User-Agent": BROWSER_UA}, timeout=5)
        if r.ok:
            out = "".join(part[0] for part in r.json()[0] if part and part[0]).strip() or None
    except (requests.RequestException, ValueError, IndexError, TypeError) as e:
        print(f"[traducir] falló: {e.__class__.__name__}", file=sys.stderr)
    _TR_CACHE[text] = out
    return out


WHY_EN = [("canal grande", "big channel"), ("vistas", "views"), ("sub de compra-venta", "buy/sell sub"),
          ("sub grande", "big sub"), ("link de tienda conocida", "known store link"),
          ("link raro", "odd link"), ("cuenta veterana", "veteran account"),
          ("cuenta de", "account age"), ("días", "days")]


def why_text(why):
    es = " · ".join(why)
    en = es
    for a, b in WHY_EN:
        en = en.replace(a, b)
    return tr(es, en) if en != es else es


def format_message(post, info):
    title = html.escape(post.get("title", ""))
    sub = html.escape(post_source(post))
    lines = []
    if info.get("wish"):
        lines.append(f"🎯 <b>{tr('LISTA DE DESEOS', 'WISHLIST')}</b> · {html.escape(', '.join(info['wish']))}")
    if info.get("real"):
        lines.append(f"✅ <b>{tr('OFERTA REAL', 'REAL DEAL')}</b>")
    else:
        lines.append(f"🤔 <b>{tr('Posible precio normal', 'Maybe regular price')}</b> "
                     f"({tr('barato, pero no dice que esté rebajado', 'cheap, but not marked as on sale')})")
    lines.append(f"{info['emojis']} <b>{title}</b>")
    title_en = to_english(post.get("title", ""))
    if title_en:
        lines.append(f"🇬🇧 <i>{html.escape(title_en)}</i>")
    lg = legend(info["emojis"])
    if lg:
        lines.append(f"<i>{lg}</i>")
    lines.append(sub)
    cmp_ = info.get("compare")
    if cmp_:
        before, now, cur = cmp_
        pct = round((1 - now / before) * 100)
        lines.append(f"💰 {tr('Antes', 'Before')}: <s>{html.escape(_fmt(cur, before))}</s> → "
                     f"{tr('Ahora', 'Now')}: <b>{html.escape(_fmt(cur, now))}</b> (-{pct}%)")
    elif info["prices"]:
        shown = ", ".join(price_label(p) for p in info["prices"])
        lines.append(f"💰 {html.escape(shown)}")
    if info.get("ref"):
        name, ref, deal, conf = info["ref"]
        usd = info.get("usd")
        vs = ""
        if usd is not None and ref:
            diff = round((1 - usd / ref) * 100)
            vs = (f" → <b>{diff}% {tr('menos', 'less')}</b>" if diff > 0 else
                  f" → {-diff}% {tr('más caro', 'more')}" if diff < 0 else
                  f" → {tr('igual al normal', 'same as usual')}")
        lines.append(f"📊 {tr('Normal en reps', 'Usual rep price')}: ~US${_num(ref)} ({html.escape(name)}){vs}")
    t_emoji, t_pct, t_why = info.get("trust") or trust(post)
    t_name = config.EMOJI_MEANING.get(t_emoji, "").split(" (")[0].replace("confianza ", "")
    t_name_en = config.EMOJI_MEANING_EN.get(t_emoji, "").split(" (")[0].replace(" trust", "")
    lines.append(f"{t_emoji} {tr('Confianza', 'Trust')} {t_pct}% ({tr(t_name, t_name_en)})")
    if t_why:
        lines.append("   ↳ " + html.escape(why_text(t_why)))
    if info["keywords"]:
        lines.append("🔎 " + html.escape(", ".join(info["keywords"])))
    return "\n".join(lines)


def buttons(post, info):
    rows = []
    item = info.get("item")
    if item is None:
        text = f"{post.get('url', '')} {post.get('url_overridden_by_dest', '')} {post.get('selftext', '')}"
        item = find_item(unquote(unquote(text)))
    if item:  # con link de producto: CSSBuy y KakoBuy con tus códigos, juntos arriba
        row = [{"text": "🛒 CSSBuy", "url": cssbuy_link(item[0], item[1])}]
        kako = kakobuy_link(item[0], item[1])
        if kako:
            row.append({"text": "🛒 KakoBuy", "url": kako})
        rows.append(row)
    label = (f"{yupoo.EMOJI} " + tr("Ver álbum en Yupoo", "View Yupoo album") if post.get("yupoo") else
             "🔗 " + tr("Ver en Telegram", "View on Telegram") if post.get("source") else
             "🔗 " + tr("Ver post en Reddit", "View on Reddit"))
    rows.append([{"text": label, "url": post_link(post)}])
    # quien se registra con estos links queda a tu nombre
    signup = [(name, url) for name, url in (("CSSBuy", getattr(config, "CSSBUY_INVITE", "")),
                                            ("KakoBuy", getattr(config, "KAKOBUY_INVITE", ""))) if url]
    if signup:
        rows.append([{"text": f"📝 {tr('Registro', 'Sign up')} {name}", "url": url} for name, url in signup])
    return {"inline_keyboard": rows}


def env(name):
    """Lee un secret sacándole espacios y saltos de línea que se cuelan al copiar."""
    return os.environ.get(name, "").strip().strip('"').strip("'").strip()


def tg(method, files=None, **data):
    token = env("TELEGRAM_TOKEN")
    try:
        r = requests.post(f"https://api.telegram.org/bot{token}/{method}", data=data,
                          files=files, timeout=30)
    except requests.RequestException as e:
        print(f"[telegram] {method}: {e.__class__.__name__}", file=sys.stderr)
        return requests.Response()  # status_code None: cuenta como que falló
    if r.status_code != 200:
        print(f"[telegram] {method} {r.status_code}: {r.text[:200]}", file=sys.stderr)
    return r


def download_image(url):
    """Baja la foto del post. None si falla o pesa más de 10 MB."""
    try:
        r = requests.get(url, headers={"User-Agent": BROWSER_UA}, timeout=20)
        if r.status_code == 200 and r.content and len(r.content) < 10_000_000:
            return r.content
        print(f"[foto] HTTP {r.status_code}: {url[:80]}", file=sys.stderr)
    except requests.RequestException as e:
        print(f"[foto] {e}", file=sys.stderr)
    return None


def yupoo_photo(post):
    """Foto del producto de Yupoo, ya bajada (bytes), o None.
    Sirve para los álbumes que lee el bot y para posts de Telegram con link a un álbum."""
    store, cover = post.get("yupoo"), post.get("yupoo_cover")
    url = post.get("url") if store else None
    if not store:
        text = f"{post.get('url', '')} {post.get('url_overridden_by_dest', '')} {post.get('selftext', '')}"
        m = yupoo.ALBUM_URL_RE.search(text)
        if not m:
            return None
        url, store = m.group(0), m.group(1).lower()
    for src in (cover, None):
        if src is None and url:
            src = yupoo.album_photo(url)
        if src:
            img = yupoo.download_photo(src, store)
            if img:
                return img
    return None


def send_telegram(text, markup=None, photo=None, photo_bytes=None):
    if os.getenv("DRY_RUN"):
        print("----" + (f"\n[foto] {photo}" if photo else "")
              + (f"\n[foto yupoo] {len(photo_bytes)} bytes" if photo_bytes else "") + "\n" + text)
        if markup:
            for row in markup["inline_keyboard"]:
                print("  [" + "] [".join(f'{b["text"]} {b["url"]}' for b in row) + "]")
        return
    chat = env("TELEGRAM_CHAT_ID")
    extra = {"reply_markup": json.dumps(markup)} if markup else {}
    sent = False
    if photo_bytes and len(text) <= 1024:
        r = tg("sendPhoto", files={"photo": ("foto.jpg", photo_bytes)}, chat_id=chat,
               caption=text, parse_mode="HTML", **extra)
        sent = r.status_code == 200
    if not sent and photo and len(text) <= 1024:
        # Telegram no puede bajar solo las fotos de telesco.pe: las bajo yo y las subo.
        img = download_image(photo)
        if img:
            r = tg("sendPhoto", files={"photo": ("foto.jpg", img)}, chat_id=chat,
                   caption=text, parse_mode="HTML", **extra)
        else:
            r = tg("sendPhoto", chat_id=chat, photo=photo, caption=text,
                   parse_mode="HTML", **extra)
        sent = r.status_code == 200
    if not sent:
        tg("sendMessage", chat_id=chat, text=text, parse_mode="HTML",
           disable_web_page_preview="true", **extra)
    time.sleep(1)


# ------------------------------------------------------------ comandos

HELP = (
    "<b>Comandos</b>\n"
    "/pausa · dejo de mandarte ofertas\n"
    "/seguir · vuelvo a mandarte ofertas\n"
    "/buscar palabra · la sumo a tu lista de deseos 🎯\n"
    "/borrar palabra · la saco de la lista\n"
    "/lista · te muestro la lista de deseos\n"
    "/max 20 · solo ofertas de hasta US$20 (/max 0 = sin límite)\n"
    "/confianza 60 · solo ofertas con 60% o más\n"
    "/resumen · te mando el resumen del día ahora\n"
    "/estado · cómo está configurado el bot\n"
    "/emojis · qué significa cada emoji\n\n"
    "⏳ Respondo en la próxima vuelta (hasta ~10 minutos)."
)


def emoji_help():
    return "<b>Qué significa cada emoji</b>\n" + "\n".join(
        f"{e} {m}" for e, m in config.EMOJI_MEANING.items())


COMMANDS = [
    ("ayuda", "Ver todos los comandos"), ("emojis", "Qué significa cada emoji"),
    ("pausa", "Dejar de recibir ofertas"), ("seguir", "Volver a recibir ofertas"),
    ("buscar", "Sumar a la lista de deseos"), ("borrar", "Sacar de la lista de deseos"),
    ("lista", "Ver la lista de deseos"), ("max", "Precio máximo en USD"),
    ("confianza", "Confianza mínima en %"), ("resumen", "Resumen del día ahora"),
    ("estado", "Ver la configuración"),
]


# Otras formas de escribir los comandos (sin tilde, en inglés, etc.).
ALIASES = {"/agregar": "/buscar", "/anadir": "/buscar", "/sumar": "/buscar", "/deseo": "/buscar",
           "/add": "/buscar", "/quitar": "/borrar", "/sacar": "/borrar", "/eliminar": "/borrar",
           "/deseos": "/lista", "/wishlist": "/lista", "/pausar": "/pausa", "/parar": "/pausa",
           "/continuar": "/seguir", "/reanudar": "/seguir", "/help": "/ayuda", "/comandos": "/ayuda",
           "/precio": "/max", "/maximo": "/max"}


def handle_commands(st):
    """Lee los mensajes nuevos que le mandaste al bot y los ejecuta."""
    if os.getenv("DRY_RUN"):
        return
    token = env("TELEGRAM_TOKEN")
    chat = env("TELEGRAM_CHAT_ID")
    if st.get("cmds_version") != len(COMMANDS):  # registra el menú de "/" una vez
        r = tg("setMyCommands", commands=json.dumps(
            [{"command": c, "description": d} for c, d in COMMANDS]))
        if r.status_code == 200:
            st["cmds_version"] = len(COMMANDS)
    try:
        r = requests.get(f"https://api.telegram.org/bot{token}/getUpdates",
                         params={"offset": st.get("tg_offset", 0), "timeout": 0}, timeout=20)
        updates = r.json().get("result", [])
    except (requests.RequestException, ValueError) as e:
        print(f"[comandos] {e}", file=sys.stderr)
        return
    for u in updates:
        st["tg_offset"] = u["update_id"] + 1
        msg = u.get("message") or {}
        if str(msg.get("chat", {}).get("id")) != chat:
            continue  # solo te hago caso a vos
        text = (msg.get("text") or "").strip()
        if not text.startswith("/"):
            continue
        cmd, _, arg = text.partition(" ")
        cmd = norm(cmd.split("@")[0])
        arg = norm(arg.strip())
        cmd = ALIASES.get(cmd, cmd)
        reply = None
        if cmd in ("/start", "/ayuda", "/help"):
            reply = HELP
        elif cmd == "/emojis":
            reply = emoji_help()
        elif cmd == "/pausa":
            st["paused"] = True
            reply = "⏸️ Pausado. Mandá /seguir para reanudar."
        elif cmd == "/seguir":
            st["paused"] = False
            reply = "▶️ Listo, vuelvo a mandarte ofertas."
        elif cmd in ("/buscar", "/borrar") and not arg:
            reply = (f"Escribí la palabra después del comando, en el mismo mensaje.\n"
                     f"Ejemplo: <code>{cmd} jordan 4</code>")
        elif cmd == "/buscar" and arg:
            st.setdefault("wish_added", [])
            if arg not in st["wish_added"]:
                st["wish_added"].append(arg)
            if arg in st.get("wish_removed", []):
                st["wish_removed"].remove(arg)
            reply = f"🎯 Agregado: {arg}"
        elif cmd == "/borrar" and arg:
            if arg in st.get("wish_added", []):
                st["wish_added"].remove(arg)
            elif arg in [norm(w) for w in config.WISHLIST]:
                st.setdefault("wish_removed", []).append(arg)
            reply = f"🗑️ Borrado: {arg}"
        elif cmd == "/lista":
            reply = "🎯 <b>Lista de deseos</b>\n" + "\n".join(f"• {w}" for w in wishlist(st))
        elif cmd == "/max":
            try:
                v = float(arg.replace(",", "."))
                st["max_usd"] = v if v > 0 else None
                reply = f"💵 Precio máximo: US${v:g}" if v > 0 else "💵 Sin precio máximo."
            except ValueError:
                reply = "Usá /max 20 (o /max 0 para quitarlo)."
        elif cmd == "/confianza":
            try:
                st["min_trust"] = max(0, min(100, int(arg)))
                reply = f"⭐️ Confianza mínima: {st['min_trust']}%"
            except ValueError:
                reply = "Usá /confianza 60"
        elif cmd == "/resumen":
            st["force_summary"] = True
        elif cmd == "/estado":
            mx = setting(st, "max_usd", config.MAX_PRICE_USD)
            reply = (f"<b>Estado</b>\n{'⏸️ Pausado' if st.get('paused') else '▶️ Activo'}\n"
                     f"💵 Máximo: {'US$' + format(mx, 'g') if mx else 'sin límite'}\n"
                     f"⭐️ Confianza mínima: {setting(st, 'min_trust', config.MIN_TRUST_PCT)}%\n"
                     f"🎯 Deseos: {len(wishlist(st))} palabras\n"
                     f"📋 Ofertas guardadas hoy: {len(st.get('today', []))}")
        else:
            reply = "No entendí. Mandá /ayuda para ver los comandos."
        if reply:
            send_telegram(reply)


# ------------------------------------------------------------ resumen diario

def local_now():
    return time.gmtime(time.time() + config.TZ_OFFSET * 3600)


def maybe_summary(st):
    now = local_now()
    today = time.strftime("%Y-%m-%d", now)
    due = now.tm_hour >= config.SUMMARY_HOUR and st.get("last_summary") != today
    if not (due or st.pop("force_summary", False)):
        return
    items = st.get("today", [])
    if not items:
        send_telegram("📋 <b>Resumen del día</b>\nHoy no encontré ofertas.")
    else:
        items.sort(key=lambda x: (bool(x.get("real")), x.get("trust", 0), x.get("discount", 0)),
                   reverse=True)
        lines = [f"📋 <b>Resumen del día</b> · {len(items)} ofertas\n"]
        for i, it in enumerate(items[:config.SUMMARY_TOP], 1):
            extra = []
            if it.get("discount"):
                extra.append(f"-{it['discount']}%")
            if it.get("usd") is not None:
                extra.append(f"~US${it['usd']}")
            lines.append(f"{i}. {'✅' if it.get('real') else '🤔'}{it['trust_emoji']}"
                         f"{' 🎯' if it.get('wish') else ''} "
                         f"<a href=\"{it['link']}\">{html.escape(it['title'][:70])}</a>"
                         + (f" · {' · '.join(extra)}" if extra else ""))
        send_telegram("\n".join(lines))
    if due:
        st["last_summary"] = today
        st["today"] = []


# ------------------------------------------------------------ yupoo

def yupoo_info(post, wish):
    """Yupoo es un catálogo: aviso solo si el álbum está en una sección de ofertas,
    si cuesta mucho menos de lo normal, o si es algo de tu lista de deseos."""
    title, body = post.get("title", ""), post.get("selftext", "")
    prices = [m.group(0).strip() for m in ANY_PRICE_RE.finditer(price_text(title))][:2]
    tag = yupoo.EMOJI
    if post.get("sale_cat") or post.get("sale_word"):
        return {"emojis": tag + CATS["clearance"]["emoji"],
                "keywords": [post.get("sale_cat") or post["sale_word"]],
                "prices": prices, "compare": None, "real": True}
    deal = table_deal(title, title)
    if deal:
        deal["emojis"] = tag + deal["emojis"]
        return deal
    text = norm(f"{title}\n{body}")
    if any(rx.search(text) for _, rx in wish):
        return {"emojis": tag, "keywords": [], "prices": prices, "compare": None, "real": False}
    return None


# ------------------------------------------------------------ repetidos

def dup_keys(post, body, item):
    """Huellas de una oferta para reconocerla si otro canal la vuelve a subir:
    el link del producto y el texto (título + precio, sin links ni símbolos)."""
    keys = []
    if item:
        keys.append(f"item:{item[0]}:{item[1]}")
    title = re.sub(r"[^a-z0-9一-鿿]+", " ", norm(post.get("title", ""))).strip()
    price = re.sub(r"[^0-9a-z$¥€.,]+", "", norm(price_text(body)))[:60]
    if len(title) < 8:  # título genérico ("article", "items"): sumo un pedazo del texto
        title += " " + re.sub(r"[^a-z0-9]+", " ", norm(URL_ANY_RE.sub(" ", body)))[:120]
    keys.append(f"txt:{title}|{price}")
    return keys


# ------------------------------------------------------------ tandas

TANDA_SECONDS = 30 * 60  # cuánto dura la pausa de una tanda (30 min)
CODE_RE = re.compile(r"\d{4,}")
# Código al final del título: "652506", "422 3540E249", "A123-45"...
TAIL_CODE_RE = re.compile(r"(?:\s+[A-Za-z]{0,3}\d[\w-]*)+\s*$")


def tanda_key(post):
    """(texto sin el código, primer número del código, código numérico o None) de un
    post tipo "¥~60 S⭐P⭐E⭐E T-SHIRT 652506" o "... T-SHIRT 422 3540E249".
    None si el título no tiene código."""
    title = post.get("title", "").strip()
    m = TAIL_CODE_RE.search(" " + title)
    if m and m.start() > 0:
        rest, code = (" " + title)[:m.start()], m.group(0).strip()
    else:
        codes = list(CODE_RE.finditer(title))
        if not codes:
            return None
        c = codes[-1]
        rest, code = title[:c.start()] + " " + title[c.end():], c.group(0)
    base = re.sub(r"\s+", " ", norm(rest)).strip()
    if len(base) < 3:
        return None
    first = re.search(r"\d+", code).group(0)
    num = int(code) if code.isdigit() and len(code) >= 4 else None
    return base, first, num


def tanda_skip(st, post, now):
    """True si el post sigue una tanda dentro de los 30 min desde el primero: mismo texto y
    (a) el mismo primer número del código (422 3540E249 → 422 3541A100) o
    (b) el código pegado (+1) a uno ya visto (652506 → 652507), o
    (c) en Yupoo, la misma tienda y sección aunque el código salte (0403B55 → 0427F79).
    Si no, lo anota como comienzo de una tanda nueva y devuelve False (se publica)."""
    key = tanda_key(post)
    if not key:
        return False
    base, first, num = key
    # (c) en Yupoo: misma tienda y misma sección, aunque el código no siga un patrón
    src = f"{post['yupoo']}|{post.get('sale_cat') or ''}" if post.get("yupoo") else None
    runs = st.setdefault("tandas", {}).setdefault(base, [])
    for r in runs:
        if now - r["start"] >= TANDA_SECONDS:
            continue
        same_first = r.get("first") == first
        next_num = num is not None and r.get("lo") is not None and r["lo"] - 1 <= num <= r["hi"] + 1
        same_src = src is not None and r.get("src") == src
        if same_first or next_num or same_src:
            if num is not None and r.get("lo") is not None:
                r["lo"], r["hi"] = min(r["lo"], num), max(r["hi"], num)
            r["first"] = first
            return True
    runs.append({"start": now, "first": first, "lo": num, "hi": num, "src": src})
    return False


# ------------------------------------------------------------ fuentes que inundan

CBA_OFFSET = -3 * 3600  # Córdoba, UTC-3 todo el año


def cba_day(ts):
    return time.strftime("%Y-%m-%d", time.gmtime(ts + CBA_OFFSET))


def flood_skip(st, post, now):
    """True si la fuente del post (canal de Telegram o tienda de Yupoo) ya subió más
    posts de la cuenta hoy (hora Córdoba): no se avisa nada más de ahí hasta mañana.
    Cuenta los posts nuevos que ve el bot, se manden o no."""
    if post.get("yupoo"):
        src, limit = f"yupoo:{post['yupoo']}", config.FLOOD_LIMIT_YUPOO
    elif post.get("source"):
        src, limit = f"tg:{post['source'].lower()}", config.FLOOD_LIMIT_TELEGRAM
    else:
        return False
    today = cba_day(now)
    fl = st.get("flood")
    if not fl or fl.get("day") != today:
        fl = st["flood"] = {"day": today, "src": {}}
    if cba_day(post.get("created_utc") or now) != today:
        return src in fl.get("blocked", [])  # post de otro día: no suma
    ids = fl["src"].setdefault(src, [])
    if post["id"] not in ids and len(ids) <= limit:
        ids.append(post["id"])
    if len(ids) > limit:
        if src not in fl.setdefault("blocked", []):
            fl["blocked"].append(src)
            print(f"[inunda] {src}: más de {limit} posts hoy, pausado hasta mañana",
                  file=sys.stderr)
        return True
    return False


def first_of_day(st, post, now):
    """True la primera vez en el día (hora Córdoba) que se avisa algo de esa fuente."""
    src = (f"yupoo:{post['yupoo']}" if post.get("yupoo")
           else f"tg:{post['source'].lower()}" if post.get("source") else None)
    if not src:
        return False
    fl = st.get("flood")
    if not fl or fl.get("day") != cba_day(now):
        fl = st["flood"] = {"day": cba_day(now), "src": {}}
    done = fl.setdefault("sent", [])
    if src in done:
        return False
    done.append(src)
    return True


def clean_tandas(st, now):
    out = {}
    for base, runs in st.get("tandas", {}).items():
        runs = [r for r in runs if now - r["start"] < TANDA_SECONDS]
        if runs:
            out[base] = runs
    st["tandas"] = out


# ------------------------------------------------------------ main

def load_seen():
    if SEEN_FILE.exists():
        return json.loads(SEEN_FILE.read_text(encoding="utf-8"))
    return []


def save_seen(seen):
    SEEN_FILE.write_text(json.dumps(seen[-MAX_SEEN:]), encoding="utf-8")


TIME_LIMIT = 7 * 60  # GitHub corta la corrida a los 10 min: a los 7 guardo y termino


def main():
    started = time.time()
    st = load_state()
    handle_commands(st)

    seen = load_seen()
    first_run = not seen
    seen_set = set(seen)
    now = time.time()
    wish = [(w, _term_re(w)) for w in wishlist(st)]
    max_usd = setting(st, "max_usd", config.MAX_PRICE_USD)
    min_trust = setting(st, "min_trust", config.MIN_TRUST_PCT)

    posts = sorted(fetch_telegram(), key=lambda p: p.get("created_utc", 0))
    try:
        if time.time() - started < TIME_LIMIT - 120:
            posts += yupoo.fetch_yupoo(st)
        else:
            print("[yupoo] sin tiempo en esta corrida, sigo en la próxima", file=sys.stderr)
    except Exception as e:  # si Yupoo falla, el resto del bot sigue andando
        print(f"[yupoo] error: {e}", file=sys.stderr)
    sent = skipped_tanda = skipped_flood = 0
    clean_tandas(st, now)
    # Ofertas ya avisadas hace poco (aunque haya sido en otra corrida), para no
    # repetir la misma publicación que otro canal sube unos minutos después.
    window = config.DEDUP_MINUTES * 60
    recent = {k: t for k, t in st.get("recent", {}).items() if now - t < window}
    for p in posts:
        pid = p.get("id")
        if not pid or pid in seen_set:
            continue
        if time.time() - started > TIME_LIMIT:
            print("[tiempo] corto acá; el resto queda para la próxima corrida", file=sys.stderr)
            break
        seen.append(pid)
        seen_set.add(pid)
        if first_run:
            continue  # la primera vez solo memoriza, para no llenarte de avisos viejos
        if now - p.get("created_utc", now) > config.MAX_AGE_HOURS * 3600:
            continue
        if flood_skip(st, p, now):
            skipped_flood += 1
            continue  # esa fuente ya subió más de la cuenta hoy
        tg_post = bool(p.get("source"))
        body = strip_boilerplate(p.get("selftext", "")) if tg_post else p.get("selftext", "")
        try:
            if p.get("yupoo"):
                info = yupoo_info(p, wish)
            else:
                info = (analyze(p.get("title", ""), body, p.get("url", ""), strict=tg_post)
                        or table_deal(p.get("title", ""), body))
        except Exception as e:  # un post raro no frena a los demás
            print(f"[post] {pid}: {e!r}", file=sys.stderr)
            continue
        if not info:
            continue
        if tanda_skip(st, p, now):
            skipped_tanda += 1
            continue  # parte de una tanda de 30 modelos del mismo producto: ya avisé el primero
        item = resolve_item(p.get("selftext", "") + " " + p.get("url", ""))
        info["item"] = item
        keys = dup_keys(p, body, item)
        if any(k in recent for k in keys):
            continue  # ya te avisé de esta misma oferta desde otro canal
        for k in keys:
            recent[k] = now

        usd = lowest_usd(info)
        if max_usd and usd is not None and usd > max_usd:
            continue
        info["usd"] = usd
        info["ref"] = ref_price(f"{p.get('title', '')}\n{body}")
        if not info["real"] and usd is not None and info["ref"] and usd <= info["ref"][2]:
            info["real"] = True  # bastante más barato de lo normal
        info["trust"] = trust(p)
        if info["trust"][1] < min_trust:
            continue
        text = norm(f"{p.get('title', '')}\n{p.get('selftext', '')}")
        info["wish"] = [w for w, rx in wish if rx.search(text)]

        discount = 0
        if info.get("compare"):
            b, n, _ = info["compare"]
            discount = round((1 - n / b) * 100)
        st.setdefault("today", []).append({
            "title": p.get("title", ""), "link": post_link(p),
            "trust": info["trust"][1], "trust_emoji": info["trust"][0],
            "discount": discount, "usd": usd, "wish": bool(info["wish"]),
            "real": info["real"],
        })
        if st.get("paused"):
            continue
        photo = post_image(p)
        photo_bytes = None if photo else yupoo_photo(p)
        msg = format_message(p, info)
        if first_of_day(st, p, now):
            msg = (f"1️⃣ <b>{tr('Primer post del día', 'First post today')}</b> "
                   f"{tr('de esta fuente', 'from this source')}\n" + msg)
        send_telegram(msg, buttons(p, info), photo, photo_bytes)
        sent += 1

    st["recent"] = recent
    maybe_summary(st)
    save_seen(seen)
    save_state(st)
    print(f"posts leídos: {len(posts)} · avisos enviados: {sent} · salteados por tanda: {skipped_tanda} · "
          f"pausados por inundar: {skipped_flood}"
          + (" · primera corrida: solo memoricé" if first_run else "")
          + (" · en pausa" if st.get("paused") else ""))


if __name__ == "__main__":
    main()

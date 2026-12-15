# -*- coding: utf-8 -*-
"""Lectura de tiendas de Yupoo para el bot de ofertas.

Por cada tienda de yupoo.txt:
  - lee la primera página de álbumes (los más nuevos);
  - busca las categorías de oferta (sale, clearance, 特价, 清仓...) y lee sus álbumes.
Devuelve los álbumes nuevos como "posts" con el mismo formato que los de Telegram.
La primera vez que ve una tienda solo memoriza sus álbumes, para no mandarte todo
el catálogo de golpe.
"""
import re
import sys
import time
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from html import unescape
from pathlib import Path

import requests

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")
LIST_FILE = Path(__file__).with_name("yupoo.txt")
KEEP_SEEN = 300          # álbumes recordados por tienda
CATS_REFRESH = 24 * 3600  # cada cuánto se vuelven a buscar las categorías de oferta

EMOJI = "🈯️"  # marca los avisos que vienen de Yupoo

# Palabras que indican ofertas (en nombres de categoría y títulos de álbum).
# Se comparan sin tildes y en minúscula.
SALE_WORDS_LATIN = [
    # inglés
    "sale", "sales", "on sale", "clearance", "discount", "discounted", "special price",
    "special offer", "offer", "offers", "outlet", "promo", "promotion", "deal", "deals",
    "bargain", "markdown", "closeout", "flash sale", "last stock", "final sale", "cheap",
    "price drop", "price cut", "reduced", "b grade", "defect", "flaw", "seconds",
    # español
    "oferta", "ofertas", "rebaja", "rebajas", "rebajado", "liquidacion", "descuento",
    "descuentos", "remate", "saldo", "saldos", "promocion", "ganga", "ultimas unidades",
    # portugués
    "promocao", "liquidacao", "desconto", "queima de estoque", "pechincha",
    # francés
    "soldes", "solde", "reduction", "destockage", "liquidation", "bonne affaire", "braderie",
    # italiano
    "saldi", "sconto", "sconti", "offerta", "svendita", "liquidazione", "occasione",
    # alemán
    "angebot", "angebote", "rabatt", "ausverkauf", "reduziert", "schnappchen", "restposten",
    # polaco
    "wyprzedaz", "promocja", "okazja", "przecena",
    # rumano
    "reduceri", "reducere", "lichidare",
    # neerlandés
    "uitverkoop", "korting", "aanbieding",
    # turco
    "indirim", "kampanya",
    # sueco
    "rea", "utforsaljning", "fynd",
]
SALE_WORDS_OTHER = [
    # chino
    "特价", "清仓", "折扣", "打折", "福利", "捡漏", "秒杀", "甩卖", "亏本", "瑕疵", "尾货", "优惠",
    "促销", "特惠", "低价", "断码", "特卖", "清货", "半价", "限时", "处理", "回馈", "让利",
    # japonés
    "セール", "特価", "割引", "在庫処分", "アウトレット", "値下げ",
    # coreano
    "세일", "할인", "특가", "땡처리",
    # ruso
    "распродажа", "скидка", "скидки", "акция",
    # árabe y tailandés
    "تخفيض", "تخفيضات", "عرض", "ลดราคา", "โปรโมชั่น",
]
SALE_RE = re.compile(
    r"(?<![a-z0-9])(?:" + "|".join(re.escape(w) for w in sorted(SALE_WORDS_LATIN, key=len, reverse=True))
    + r")(?![a-z0-9])|" + "|".join(re.escape(w) for w in SALE_WORDS_OTHER) + r"|\d\s?折|\d+\s?%\s?off",
    re.I,
)


def _norm(text):
    text = unicodedata.normalize("NFKD", text.lower())
    text = "".join(c for c in text if not unicodedata.combining(c))
    return unicodedata.normalize("NFC", text)  # vuelve a armar el coreano (할인)


def sale_word(text):
    """La palabra de oferta que aparece en el texto, o None."""
    m = SALE_RE.search(_norm(text))
    return m.group(0) if m else None


ALBUM_RE = re.compile(r'<a\b[^>]*href="(/albums/(\d+)[^"]*)"[^>]*>', re.I)
CATEGORY_RE = re.compile(r'<a\b[^>]*href="(/categories/(\d+)[^"]*)"[^>]*>(.*?)</a>', re.I | re.S)
TITLE_ATTR_RE = re.compile(r'title="([^"]*)"', re.I)
TAG_RE = re.compile(r"<[^>]+>")


def stores():
    if not LIST_FILE.exists():
        return []
    out = []
    for ln in LIST_FILE.read_text(encoding="utf-8").splitlines():
        ln = ln.strip()
        if ln and not ln.startswith("#"):
            out.append(ln.lower().replace("https://", "").split(".x.yupoo.com")[0].strip("/"))
    return list(dict.fromkeys(out))


def _get(url):
    try:
        r = requests.get(url, headers={"User-Agent": UA, "Referer": "https://yupoo.com/"},
                         timeout=10)
        if r.status_code != 200:
            return None, f"HTTP {r.status_code}"
        if "/password" in r.url or "请输入密码" in r.text[:20000]:
            return None, "con clave"
        return r.text, None
    except requests.RequestException as e:
        return None, e.__class__.__name__


def _albums(html):
    """[(id, título)] de una página de lista de álbumes, en orden."""
    out, seen = [], set()
    for m in ALBUM_RE.finditer(html):
        aid = m.group(2)
        if aid in seen:
            continue
        tag = m.group(0)
        t = TITLE_ATTR_RE.search(tag)
        title = unescape(t.group(1)).strip() if t else ""
        if not title:  # si el <a> no tiene title, uso el texto que le sigue
            after = html[m.end():m.end() + 600]
            title = unescape(TAG_RE.sub(" ", after.split("</a>")[0])).strip()
        title = re.sub(r"\s+", " ", title)
        if title:
            seen.add(aid)
            out.append((aid, title))
    return out


def _sale_categories(html):
    """[(id, nombre)] de las categorías de oferta de la tienda."""
    out = {}
    for m in CATEGORY_RE.finditer(html):
        cid = m.group(2)
        t = TITLE_ATTR_RE.search(m.group(0))
        name = unescape(t.group(1) if t else TAG_RE.sub(" ", m.group(3))).strip()
        name = re.sub(r"\s+", " ", name)
        if name and sale_word(name):
            out[cid] = name
    return list(out.items())


def _read_store(store, cats_cache):
    """Devuelve (store, [álbumes], [categorías de oferta], error)."""
    base = f"https://{store}.x.yupoo.com"
    html, err = _get(f"{base}/albums")
    if html is None:
        return store, [], cats_cache, err
    albums = [(aid, title, None) for aid, title in _albums(html)]
    cats = cats_cache
    if cats is None:
        cats = _sale_categories(html)
    for cid, cname in cats[:2]:
        chtml, _ = _get(f"{base}/categories/{cid}")
        if chtml:
            albums = [(aid, title, cname) for aid, title in _albums(chtml)] + albums
    return store, albums, cats, None


def fetch_yupoo(st):
    """Álbumes nuevos de todas las tiendas. Usa y actualiza st['yupoo']."""
    data = st.setdefault("yupoo", {})
    now = time.time()
    jobs = []
    for store in stores():
        info = data.get(store, {})
        fresh = info.get("cats_at", 0) > now - CATS_REFRESH
        jobs.append((store, info.get("cats") if fresh else None))

    with ThreadPoolExecutor(max_workers=12) as pool:
        results = list(pool.map(lambda j: _read_store(*j), jobs))

    posts, ok, fail = [], 0, 0
    for store, albums, cats, err in results:
        info = data.setdefault(store, {})
        if err:
            fail += 1
            print(f"[yupoo] {store}: {err}", file=sys.stderr)
            continue
        ok += 1
        if cats is not None and info.get("cats") != cats:
            info["cats"] = cats
        if "cats_at" not in info or info["cats_at"] <= now - CATS_REFRESH:
            info["cats_at"] = now
        seen = set(info.get("seen", []))
        first = not info.get("init")
        new_ids = []
        for aid, title, sale_cat in albums:
            if aid in seen or aid in new_ids:
                continue
            new_ids.append(aid)
            if first:
                continue  # primera vez: solo memorizo
            url = f"https://{store}.x.yupoo.com/albums/{aid}?uid=1"
            posts.append({
                "id": f"yupoo:{store}:{aid}",
                "title": title[:150],
                "selftext": f"{title}\n{sale_cat or ''}\n{url}",
                "url": url,
                "url_overridden_by_dest": url,
                "yupoo": store,
                "sale_cat": sale_cat,
                "sale_word": None if sale_cat else sale_word(title),
                "link": url,
                "image": None,
                "views": 0,
                "created_utc": now,
            })
        info["seen"] = (new_ids + info.get("seen", []))[:KEEP_SEEN]
        info["init"] = True
    print(f"[yupoo] tiendas leídas: {ok} · con error: {fail} · álbumes nuevos: {len(posts)}",
          file=sys.stderr)
    return posts

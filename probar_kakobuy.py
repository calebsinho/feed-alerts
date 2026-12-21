"""Prueba (solo lectura): cómo vienen los links de producto de KakoBuy con afiliado en los canales."""
import re
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import unquote
import requests
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
chs = [l.strip() for l in Path("canales.txt").read_text().splitlines() if l.strip() and not l.startswith("#")]
def page(c):
    try:
        return requests.get(f"https://t.me/s/{c}", headers={"User-Agent": UA}, timeout=15).text
    except Exception:
        return ""
links = []
with ThreadPoolExecutor(6) as ex:
    for h in ex.map(page, chs):
        links += re.findall(r'https?://(?:www\.)?(?:ikako\.vip|kakobuy\.com)/[^\s"\'<>]+', h.replace("&amp;", "&"))
print("links kakobuy", len(links))
shapes = Counter(re.sub(r"=[^&]*", "=…", l.split("://", 1)[1]) for l in links)
for s, n in shapes.most_common(15):
    print("FORMA", n, s[:150])
for l in [l for l in links if "affcode" in l][:5]:
    print("EJ", unquote(l)[:200])
for u in ["https://www.kakobuy.com/item/details?url=https%3A%2F%2Fweidian.com%2Fitem.html%3FitemID%3D7428273693&affcode=ja7md",
          "https://www.kakobuy.com/register?affcode=ja7md"]:
    try:
        r = requests.get(u, headers={"User-Agent": UA}, timeout=15)
        print("GET", r.status_code, r.url[:150], len(r.text))
    except Exception as e:
        print("GET error", repr(e)[:100])

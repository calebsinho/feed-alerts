"""Busca canales públicos de Telegram de reps que el bot todavía no lee.
1) Lee la vista web de cada canal de canales.txt y junta los canales que mencionan.
2) Revisa los candidatos: que sean públicos, que hayan posteado hace poco y que
   sus posts traigan links de tiendas o agentes (Weidian, Taobao, 1688, CSSBuy...).
Solo lee páginas públicas; no cambia nada. Imprime una tabla."""
import re, sys, time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import requests

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")
STORE = re.compile(r"weidian\.com|taobao\.com|tmall\.com|1688\.com|cssbuy\.com|cssb\.uy|kakobuy|"
                   r"cnfans|mulebuy|hoobuy|oopbuy|litbuy|allchinabuy|acbuy|joyagoo|sugargoo|"
                   r"superbuy|lovegobuy|orientdig|usfans|itaobuy|basetao|hipobuy|kakobuy", re.I)
SALE = re.compile(r"\bsale\b|% ?off|discount|deal|clearance|cheap|price drop|折|特价|优惠|oferta|rebaja", re.I)
SKIP = {"s", "joinchat", "addstickers", "share", "proxy", "iv", "c", "addlist", "boost",
        "socks", "setlanguage", "contact", "telegram", "durov", "username"}
NAME = re.compile(r"(?:t\.me/|telegram\.me/)(?:s/)?([A-Za-z][A-Za-z0-9_]{4,31})|(?<![\w.])@([A-Za-z][A-Za-z0-9_]{4,31})")


def page(ch):
    for i in range(3):
        try:
            r = requests.get(f"https://t.me/s/{ch}", headers={"User-Agent": UA}, timeout=15)
            if r.status_code == 429:
                time.sleep(5 * (i + 1)); continue
            return r.text if r.ok else ""
        except requests.RequestException:
            time.sleep(2)
    return ""


def main():
    known = {ln.strip().lstrip("@").lower() for ln in Path("canales.txt").read_text().splitlines()
             if ln.strip() and not ln.startswith("#")}
    mentions = Counter()
    with ThreadPoolExecutor(6) as ex:
        for ch, html in zip(known, ex.map(page, sorted(known))):
            found = {(a or b).lower() for a, b in NAME.findall(html)}
            for n in found - known - SKIP:
                if not n.endswith("bot"):
                    mentions[n] += 1
    cands = [n for n, c in mentions.most_common(200)]
    extra = [ln.strip().lower() for ln in sys.argv[1:]]
    cands = list(dict.fromkeys(extra + cands))
    print(f"canales leídos {len(known)} · candidatos {len(cands)}")
    now = time.time()
    rows = []

    def check(n):
        html = page(n)
        msgs = html.split('class="tgme_widget_message ')[1:]
        if not msgs:
            return None
        times = re.findall(r'<time datetime="([^"]+)"', html)
        last = max(times) if times else ""
        texts = [m[:6000] for m in msgs]
        store = sum(bool(STORE.search(t)) for t in texts)
        sale = sum(bool(SALE.search(t)) for t in texts)
        title = re.search(r'<meta property="og:title" content="([^"]*)"', html)
        subs = re.search(r'([\d.,]+[KM]?) (?:subscribers|suscriptores)', html)
        return n, len(msgs), store, sale, last, (title.group(1) if title else ""), (subs.group(1) if subs else "")

    with ThreadPoolExecutor(6) as ex:
        for res in ex.map(check, cands):
            if res:
                rows.append(res)
    from datetime import datetime, timezone
    def age_h(iso):
        try:
            return (now - datetime.fromisoformat(iso).timestamp()) / 3600
        except Exception:
            return 9999
    good = []
    for n, k, store, sale, last, title, subs in rows:
        a = age_h(last)
        ok = a <= 72 and k >= 5 and store / k >= 0.3
        if ok:
            good.append(n)
        print(f"{'SI ' if ok else 'no '} {n:32} posts {k:3} tienda {store:3} oferta {sale:3} "
              f"último hace {a:6.0f} h · {subs:>6} · {title[:40]} · menciones {mentions.get(n, 0)}")
    print("BUENOS " + " ".join(good))
    print(f"TOTAL_BUENOS {len(good)}")


main()

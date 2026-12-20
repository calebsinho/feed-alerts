"""Saca el fondo de la foto del producto y deja un PNG transparente recortado.

Uso:  python recortar.py foto.jpg public/producto.png
      python recortar.py https://... public/producto.png --referer https://TIENDA.x.yupoo.com/
      python recortar.py https://TIENDA.x.yupoo.com/albums/123?uid=1 public/producto.png
      (con el link del álbum baja sola la primera foto, igual que el bot)

1) Si tenés instalado rembg (pip install rembg), usa IA local: recorta bien
   cualquier fondo. La primera vez baja un modelo de ~170 MB.
2) Si no, usa un método simple: borra el color de fondo que toca los bordes
   (sirve para las fotos de Yupoo con fondo blanco, gris o liso).
"""
import argparse
import io
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter


def foto_de_album(url):
    """Si el link es un álbum de Yupoo, baja su primera foto con el mismo código del bot."""
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
    import yupoo  # yupoo.py del bot, en la carpeta de arriba
    m = yupoo.ALBUM_URL_RE.search(url)
    if not m:
        return None
    src = yupoo.album_photo(url)
    datos = yupoo.download_photo(src, m.group(1).lower()) if src else None
    if not datos:
        raise SystemExit(f"No pude bajar la foto del álbum: {url}")
    return Image.open(io.BytesIO(datos)).convert("RGB")


def cargar(origen, referer=None):
    if "yupoo.com/albums/" in origen:
        return foto_de_album(origen)
    if origen.startswith("http"):
        import requests
        h = {"User-Agent": "Mozilla/5.0"}
        if referer:
            h["Referer"] = referer
        r = requests.get(origen, headers=h, timeout=30)
        r.raise_for_status()
        return Image.open(io.BytesIO(r.content)).convert("RGB")
    return Image.open(origen).convert("RGB")


def con_rembg(img):
    try:
        from rembg import new_session, remove
    except ImportError:
        return None
    # u2net (~170 MB): las versiones nuevas de rembg usan por defecto un modelo de ~1 GB
    return remove(img, session=new_session("u2net")).convert("RGBA")


def por_bordes(img, tolerancia=38):
    a = np.asarray(img).astype(np.int16)
    h, w, _ = a.shape
    borde = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    fondo = np.median(borde, axis=0)
    cerca = np.abs(a - fondo).sum(axis=2) < tolerancia * 3
    visto = np.zeros((h, w), bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if cerca[y, x] and not visto[y, x]:
                visto[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if cerca[y, x] and not visto[y, x]:
                visto[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and cerca[ny, nx] and not visto[ny, nx]:
                visto[ny, nx] = True
                q.append((ny, nx))
    alfa = Image.fromarray(np.where(visto, 0, 255).astype(np.uint8))
    alfa = alfa.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    out = img.convert("RGBA")
    out.putalpha(alfa)
    return out


def main():
    p = argparse.ArgumentParser()
    p.add_argument("origen")
    p.add_argument("destino")
    p.add_argument("--referer")
    p.add_argument("--simple", action="store_true", help="no usar rembg aunque esté instalado")
    a = p.parse_args()
    img = cargar(a.origen, a.referer)
    out = None if a.simple else con_rembg(img)
    metodo = "rembg"
    if out is None:
        out, metodo = por_bordes(img), "bordes"
    caja = out.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox()
    if caja:
        m = 20
        out = out.crop((max(caja[0] - m, 0), max(caja[1] - m, 0),
                        min(caja[2] + m, out.width), min(caja[3] + m, out.height)))
    out.save(a.destino)
    print(f"Listo ({metodo}): {a.destino} {out.size}")


if __name__ == "__main__":
    sys.exit(main())

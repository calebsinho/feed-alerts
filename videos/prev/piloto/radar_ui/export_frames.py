#!/usr/bin/env python3
"""Exporta pantalla.html a frames PNG 1080x1920 (frames/f0000.png...) + tarjeta estatica.
Uso: python3 export_frames.py [fps=30] [duracion_s=9]
Si existe producto.jpg junto a pantalla.html se usa como foto; si no, placeholder."""
import sys, os, subprocess, time
from playwright.sync_api import sync_playwright
D = os.path.dirname(os.path.abspath(__file__)); VID = os.path.abspath(os.path.join(D, '..', '..', '..'))
fps = int(sys.argv[1]) if len(sys.argv) > 1 else 30
dur = float(sys.argv[2]) if len(sys.argv) > 2 else 9
os.makedirs(f'{D}/frames', exist_ok=True)
for f in os.listdir(f'{D}/frames'):
    if f.endswith('.png'): os.remove(f'{D}/frames/{f}')
subprocess.Popen('setsid nohup python3 -m http.server 8765 >/dev/null 2>&1 &', shell=True, cwd=VID); time.sleep(1.5)
rel = os.path.relpath(D, VID)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1080, 'height': 1920})
    pg.goto(f'http://localhost:8765/{rel}/pantalla.html'); pg.wait_for_timeout(500)
    n = int(dur * fps)
    for i in range(n):
        pg.evaluate(f'setT({i/fps})'); pg.screenshot(path=f'{D}/frames/f{i:04d}.png')
    # tarjeta estatica a pantalla completa (estado final del zoom)
    pg.evaluate('setT(8.0)'); pg.screenshot(path=f'{D}/tarjeta_campera.png')
    pg.evaluate('setT(2.9)'); pg.screenshot(path=f'{D}/lista.png')
    pg.evaluate('setT(3.9)'); pg.screenshot(path=f'{D}/ping.png')
    b.close()
print(n, 'frames en', f'{D}/frames', '| ffmpeg -framerate', fps, '-i frames/f%04d.png ...')

#!/usr/bin/env python3
"""Prueba rapida de cuadros (SwiftShader). Uso (desde cualquier carpeta): python3 prueba.py cap4.html 2 6 21 -> /tmp/<html>_t<t>.png"""
import sys, os, subprocess, time
from playwright.sync_api import sync_playwright
D = os.path.dirname(os.path.abspath(__file__)); VID = os.path.abspath(os.path.join(D, '..', '..', '..', '..'))
html = sys.argv[1]; ts = [float(x) for x in sys.argv[2:]]
subprocess.Popen('(setsid nohup python3 -m http.server 8765 >/dev/null 2>&1 &)', shell=True, cwd=VID); time.sleep(1.5)
rel = os.path.relpath(os.path.join(D, html), VID)
args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox']
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=args)
    pg = b.new_page(viewport={'width': 720, 'height': 1280})
    pg.on('console', lambda m: print('LOG', m.text) if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: print('PAGEERROR', e))
    pg.goto(f'http://localhost:8765/{rel}'); pg.wait_for_function('window.DONE===1', timeout=240000)
    for t in ts:
        pg.evaluate(f'setT({t})'); pg.wait_for_timeout(300); out = f'/tmp/{html[:-5]}_t{t}.png'; pg.screenshot(path=out); print(out)
    b.close()

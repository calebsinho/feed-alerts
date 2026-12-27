#!/usr/bin/env python3
"""Exporta la pantalla de Radar (radar_ui/pantalla.html) a 24 fps como JPG 1080x1920 en radar24/ (216 frames = 9 s).
Si aparece radar_ui/producto.jpg se usa automaticamente (la pantalla lo carga). Uso: python3 prep_radar.py"""
import os, subprocess, time
from playwright.sync_api import sync_playwright
D = os.path.dirname(os.path.abspath(__file__)); VID = os.path.abspath(os.path.join(D, '..', '..', '..'))
out = f'{D}/radar24'; os.makedirs(out, exist_ok=True)
subprocess.Popen('setsid nohup python3 -m http.server 8765 >/dev/null 2>&1 &', shell=True, cwd=VID); time.sleep(1.5)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1080, 'height': 1920})
    pg.goto('http://localhost:8765/prev/piloto/radar_ui/pantalla.html'); pg.wait_for_timeout(600)
    for i in range(216):
        pg.evaluate(f'setT({i/24})'); pg.screenshot(path=f'{out}/r{i:04d}.jpg', type='jpeg', quality=90)
    b.close()
print('ok 216 frames ->', out)

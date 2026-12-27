#!/usr/bin/env python3
"""Render del piloto (Cap. 1) -> piloto_prueba.mp4 (sin voz salvo --voz).
Uso: python3 render.py [--w 720 --h 1280] [--fps 24] [--voz voz.wav] [--out piloto_prueba.mp4] [--workers 1] [--solo-video] [--reusar]
  1) python3 prep_radar.py            (una vez; crea radar24/*.jpg)
  2) frames jpg -> /tmp/piloto_frames/f%04d.jpg  (window.setT(t) determinista por frame, SwiftShader/ANGLE)
  3) make_subs.py -> piloto.ass (subtitulos desde guion.json, estricto) ; audio.py -> piloto_audio.wav (musica+SFX [+voz])
  4) ffmpeg: frames + .ass + audio -> mp4 (H.264, yuv420p, aac)"""
import argparse, json, os, subprocess, sys, time
from multiprocessing import Process
D = os.path.dirname(os.path.abspath(__file__)); VID = os.path.abspath(f'{D}/../../..')
ap = argparse.ArgumentParser()
ap.add_argument('--w', type=int, default=720); ap.add_argument('--h', type=int, default=1280); ap.add_argument('--fps', type=int, default=24)
ap.add_argument('--voz'); ap.add_argument('--out', default=f'{D}/piloto_prueba.mp4'); ap.add_argument('--workers', type=int, default=1)
ap.add_argument('--frames', default='/tmp/piloto_frames'); ap.add_argument('--solo-video', action='store_true'); ap.add_argument('--reusar', action='store_true')
ap.add_argument('--crf', type=int, default=18); ap.add_argument('--sr', type=int, default=2048, help='resolucion del shadow map')
ap.add_argument('--desde', type=float, default=0); ap.add_argument('--hasta', type=float, default=41)
a = ap.parse_args()
DUR = 41.0; N = int(round(DUR * a.fps)); os.makedirs(a.frames, exist_ok=True)

def worker(idx, ids):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
        pg = b.new_page(viewport={'width': a.w, 'height': a.h})
        pg.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
        pg.goto(f'http://localhost:8765/prev/piloto/montaje/piloto.html?w={a.w}&h={a.h}&sr={a.sr}'); pg.wait_for_function('window.DONE===1', timeout=600000)
        t0 = time.time(); n = 0
        for i in ids:
            pg.evaluate(f'window.setT({i / a.fps})')
            pg.screenshot(path=f'{a.frames}/f{i:04d}.jpg', type='jpeg', quality=92); n += 1
            if idx == 0 and n % 50 == 0: print(f'  frame {i}/{N}  {(time.time() - t0) / n:.2f} s/frame', flush=True)
        if idx == 0: json.dump({'frames': n, 'seg_por_frame': (time.time() - t0) / max(n, 1), 'w': a.w, 'h': a.h}, open(f'{D}/render_tiempos.json', 'w'))
        b.close()

if not a.reusar:
    subprocess.Popen('setsid nohup python3 -m http.server 8765 >/dev/null 2>&1 &', shell=True, cwd=VID); time.sleep(1.5)
    ids = [i for i in range(N) if a.desde * a.fps <= i < a.hasta * a.fps]
    t0 = time.time(); ps = [Process(target=worker, args=(k, ids[k::a.workers])) for k in range(a.workers)]
    [p.start() for p in ps]; [p.join() for p in ps]
    print(f'frames: {len(ids)} en {time.time() - t0:.0f} s = {(time.time() - t0) / len(ids):.2f} s/frame (reloj, {a.workers} worker/s)')
if a.solo_video and not a.voz: pass
subprocess.run([sys.executable, f'{D}/make_subs.py'], check=True)
ac = [sys.executable, f'{D}/audio.py', '--out', f'{D}/piloto_audio.wav'] + (['--voz', a.voz] if a.voz else [])
subprocess.run(ac, check=True)
ass = f'{D}/piloto.ass'
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(a.fps), '-i', f'{a.frames}/f%04d.jpg', '-i', f'{D}/piloto_audio.wav',
                '-vf', f"ass='{ass}',format=yuv420p", '-c:v', 'libx264', '-crf', str(a.crf), '-preset', 'medium', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', a.out], check=True)
print('listo ->', a.out)

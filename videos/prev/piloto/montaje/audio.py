#!/usr/bin/env python3
"""Mezcla de audio del piloto ajustada a los planos reales del guion (usa sonido/mezclar.py, no modifica la carpeta sonido/).
Uso: python3 audio.py [--voz voz.wav] [--out piloto_audio.wav]
 1) arma musica_ajustada.wav: re-timea las 5 secciones de sonido/musica.wav a los cortes del montaje (atempo) y baja la musica en el plano 3
 2) escribe cue_ajustado.json con los SFX en los tiempos del montaje
 3) llama a mezclar.py (con --voz hace ducking + loudnorm a -16 LUFS)
La voz (WAV) se coloca desde t=0; para sincronizar frases con los planos editar los tiempos en voz o regenerarla con pausas."""
import argparse, json, os, subprocess, sys
D = os.path.dirname(os.path.abspath(__file__)); SND = os.path.abspath(f'{D}/../sonido')
ap = argparse.ArgumentParser(); ap.add_argument('--voz'); ap.add_argument('--out', default=f'{D}/piloto_audio.wav'); a = ap.parse_args()
# (inicio_orig, fin_orig, inicio_nuevo, fin_nuevo)
SEC = [(0, 4, 0, 3.5), (4, 14, 3.5, 14.0), (14, 18, 14.0, 18.0), (18, 28, 18.0, 29.0), (28, 34, 29.0, 36.0)]
parts = []; labels = []
for i, (o0, o1, n0, n1) in enumerate(SEC):
    k = (o1 - o0) / (n1 - n0)     # >1 acelera
    parts.append(f"[0:a]atrim={o0}:{o1},asetpts=PTS-STARTPTS,atempo={k:.5f}[s{i}]"); labels.append(f"[s{i}]")
fc = ';'.join(parts) + ';' + ''.join(labels) + f"concat=n={len(SEC)}:v=0:a=1,"
fc += "volume='1-0.72*clip(min((t-10.8)/0.4,(14.0-t)/0.3),0,1)':eval=frame,afade=t=out:st=35.7:d=0.3[m]"
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{SND}/musica.wav', '-filter_complex', fc, '-map', '[m]', '-ar', '44100', '-c:a', 'pcm_s16le', f'{D}/musica_ajustada.wav'], check=True)
S = lambda f, t, g: {'archivo': f'{SND}/sfx/{f}.wav', 't': t, 'gain_db': g}
sfx = [
 S('viento_frio', 0.0, -9), S('temblor', 0.5, -9), S('temblor', 2.35, -12),                       # plano 1
 S('whoosh_corto', 3.45, -12), S('murmullo', 3.5, -15), S('pop_sorpresa', 4.0, -15),               # plano 2: corte + 'ding' por campera
 S('whoosh_corto', 5.65, -12), S('pop_sorpresa', 6.1, -15), S('risitas', 5.9, -13),
 S('whoosh_corto', 7.85, -12), S('pop_sorpresa', 8.3, -15), S('risitas', 8.3, -14), S('whoosh_corto', 9.65, -13),
 S('viento_frio', 10.9, -10), S('temblor', 11.2, -8), S('temblor', 13.0, -9),                       # plano 3 (musica baja)
 S('corte_stinger', 14.0, -7), S('whoosh', 14.0, -10), S('pasos_nieve', 14.3, -14),                # plano 4: entra el ninja
 S('pop_sorpresa', 15.55, -12), S('pop_sorpresa', 16.4, -12), S('whoosh_corto', 17.85, -11),
 S('ping_radar', 18.1, -9), S('ping_radar', 21.0, -6), S('pop_sorpresa', 21.9, -12),                # plano 5: Radar
 S('ping_radar', 25.15, -9), S('riser', 25.0, -9), S('pop_sorpresa', 27.0, -12), S('whoosh_corto', 28.75, -10),
 S('ta_dan', 29.0, -5), S('gasp_multitud', 29.7, -10), S('murmullo', 30.0, -14), S('pop_sorpresa', 30.6, -14),   # plano 6
 S('pop_sorpresa', 33.1, -10),                                                                       # plano 7
 S('golpe_tension', 36.0, -4), S('viento_frio', 35.9, -8), S('viento_frio', 40.0, -9), S('riser_oscuro', 37.4, -10),   # plano 8
 S('pasos_nieve', 36.6, -13), S('pasos_nieve', 38.9, -12), S('golpe_tension', 40.0, -3),
]
cue = {'bpm': 120, 'sample_rate': 44100, 'duracion_video_s': 41.0,
       'musica': {'archivo': f'{D}/musica_ajustada.wav', 't': 0.0, 'gain_db': 0.0, 'fade_out_s': 0.05},
       'sfx': sorted(sfx, key=lambda x: x['t']), 'ducking': {'musica_db': -9, 'sfx_db': -3, 'attack_ms': 80, 'release_ms': 400, 'hold_ms': 150}}
json.dump(cue, open(f'{D}/cue_ajustado.json', 'w'), indent=1)
cmd = [sys.executable, f'{SND}/mezclar.py', '--cue', f'{D}/cue_ajustado.json', '--out', a.out, '--dur', '41']
if a.voz: cmd += ['--voz', a.voz]
subprocess.run(cmd, check=True)

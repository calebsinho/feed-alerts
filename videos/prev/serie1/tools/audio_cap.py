#!/usr/bin/env python3
"""Audio final de un capitulo: musica + SFX en los cortes + voz_sync (ducking, -16 LUFS) via piloto/sonido/mezclar.py.
Uso: python3 audio_cap.py N -> capN/capN_audio.wav"""
import sys, os, json, subprocess
N = int(sys.argv[1]); S = int(os.environ.get('SERIE', '1')); H = os.path.dirname(os.path.abspath(__file__)); D = os.path.abspath(f'{H}/../../serie{S}/cap{N}')
fp = lambda *c: next((p for p in c if os.path.exists(p)), c[0])
SND = os.path.abspath(f'{H}/../../piloto/sonido')
G = json.load(open(fp(f'{D}/guion.json', f'{D}/guion/guion.json'), encoding='utf8')); sh = G['shots']; DUR = float(G.get('duracion_s', 42))
S = lambda f, t, g: {'archivo': f'{SND}/sfx/{f}.wav', 't': round(t, 2), 'gain_db': g}
# musica: la de 42 s del piloto, recortada a DUR con fade-out
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{SND}/musica.wav', '-t', str(DUR), '-af', f'afade=t=out:st={DUR - 0.5:.2f}:d=0.50', '-ar', '44100', '-c:a', 'pcm_s16le', f'{D}/musica_cap.wav'], check=True)
t0s = [float(s.get('t0', s.get('inicio'))) for s in sh]
amb = 'pasos_nieve' if (S == 1 and N == 5) else 'viento_frio'
sfx = [S(amb, 0.0, -11), S(amb, DUR - 4.5, -10)]
for i, t in enumerate(t0s):
    if i: sfx.append(S('whoosh_corto', t - .1, -12))
sfx += [S('pop_sorpresa', t0s[1] + 1.2, -15), S('pop_sorpresa', t0s[1] + 3.0, -15), S('risitas', t0s[1] + 2.0, -15), S('murmullo', t0s[1], -16),
        S('temblor', t0s[2] + .4, -10), S('corte_stinger', t0s[3], -8), S('pop_sorpresa', t0s[3] + 1.5, -12),
        S('ping_radar', t0s[4] + .2, -9), S('ping_radar', t0s[4] + 3.2, -9), S('riser', t0s[4] + 6.0, -10), S('ping_radar', t0s[4] + 7.0, -6),
        S('ta_dan', t0s[5], -5), S('gasp_multitud', t0s[5] + .7, -11), S('pop_sorpresa', t0s[6] + 1.0, -11),
        S('riser_oscuro', t0s[7] + .3, -10), S('golpe_tension', t0s[7] + 2.0, -5), S('golpe_tension', DUR - 1.5, -3)]
cue = {'bpm': 120, 'sample_rate': 44100, 'duracion_video_s': DUR,
       'musica': {'archivo': f'{D}/musica_cap.wav', 't': 0.0, 'gain_db': 0.0, 'fade_out_s': 0.05},
       'sfx': sorted(sfx, key=lambda x: x['t']), 'ducking': {'musica_db': -9, 'sfx_db': -3, 'attack_ms': 80, 'release_ms': 400, 'hold_ms': 150}}
json.dump(cue, open(f'{D}/cue_cap.json', 'w'), indent=1)
subprocess.run([sys.executable, f'{SND}/mezclar.py', '--cue', f'{D}/cue_cap.json', '--voz', f'{D}/voz_sync.wav', '--out', f'{D}/cap{N}_audio.wav', '--dur', str(DUR)], check=True)
print('listo', f'{D}/cap{N}_audio.wav')

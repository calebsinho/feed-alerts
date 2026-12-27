#!/usr/bin/env python3
"""Genera subs.json + piloto.ass desde guion/guion.json (subtitulo de cada plano), partiendo el texto de cada plano en frases
con los tiempos del montaje, y corrigiendo ortografia/voseo (rioplatense). Corre radar_ui/subtitulos.py en modo --estricto.
Verifica que las frases partidas reconstruyan EXACTAMENTE el subtitulo del guion (salvo tildes/voseo corregidos)."""
import json, os, re, subprocess, sys, unicodedata
D = os.path.dirname(os.path.abspath(__file__)); G = json.load(open(f'{D}/../guion/guion.json', encoding='utf-8'))
CORR = {'MANANA': 'MAÑANA', 'POLICIA': 'POLICÍA', 'FRIO': 'FRÍO', 'ESPERA': 'ESPERÁ', 'MIRA': 'MIRÁ', 'CHEQUEA': 'CHEQUEÁ'}
def norm(t):
    t = t.upper().replace('\n', ' ')
    return ' '.join(CORR.get(w.strip('".,…!?:'), w.strip('".,…!?:')) if w.strip('".,…!?:') in CORR else w for w in t.split())
def key(t):   # comparacion sin tildes ni puntuacion
    t = ''.join(c for c in unicodedata.normalize('NFD', t.upper()) if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^A-Z0-9$%]', '', t)
# (shot id, [(t0, t1, texto)]) -- tiempos del montaje (voz se re-sincroniza despues)
PARTS = {
 1: [(0.3, 3.3, 'TODOS TIENEN CAMPERA NUEVA... MENOS YO')],
 2: [(3.6, 5.6, 'EL CHEF...'), (5.8, 7.8, 'LA DOCTORA...'), (8.0, 9.6, 'EL POLICÍA...'), (9.8, 11.0, 'YO, CON ESTE TRAPO')],
 3: [(11.2, 13.8, 'HACE UN FRÍO QUE PELA')],
 4: [(15.8, 17.9, '"ESPERÁ, MIRÁ ESTO"')],
 5: [(18.2, 20.0, 'RADAR DE OFERTAS'), (20.0, 23.0, 'CAMPERA MLB YANKEES - GRID'), (23.0, 27.8, 'PRECIO ACTUAL: $82.499 (-50%)')],
 6: [(29.4, 32.8, 'ME LA PONGO... Y AHORA ME MIRAN TODOS')],
 7: [(33.2, 35.9, 'CHEQUEÁ EL PRECIO EN RADAR - LINK EN LA BIO')],
 8: [(36.3, 39.9, 'PERO LLEGA ALGUIEN CON ALGO QUE NADIE VIO...')],   # "PARTE 2 - MAÑANA" sale como cartel en negro (40-41 s), no como subtitulo
}
items = []; ok = True
for sh in G['shots']:
    parts = PARTS[sh['id']]; joined = ' '.join(p[2] for p in parts)
    ref = norm(sh['subtitulo'])
    if sh['id'] == 8: ref = ref.replace(' PARTE 2 - MAÑANA', '')
    if key(joined) != key(ref): print('ERROR plano', sh['id'], 'no coincide con el guion:\n ', joined, '\n ', ref); ok = False
    for t0, t1, tx in parts: items.append({'t0': t0, 't1': t1, 'texto': tx})
if not ok: sys.exit(2)
json.dump(items, open(f'{D}/subs.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
r = subprocess.run([sys.executable, f'{D}/../radar_ui/subtitulos.py', f'{D}/subs.json', f'{D}/piloto', '--estricto', '--sin-png'], capture_output=True, text=True)
print(r.stdout, r.stderr); sys.exit(r.returncode)

#!/usr/bin/env python3
"""Subtitulos de un capitulo desde sync_report.json (tiempos reales de la voz). Uso: python3 make_subs_cap.py N -> capN/montaje/capN.ass"""
import sys, os, json, re, subprocess
N = int(sys.argv[1]); H = os.path.dirname(os.path.abspath(__file__)); D = os.path.abspath(f'{H}/../cap{N}')
SUB = os.path.abspath(f'{H}/../../piloto/radar_ui/subtitulos.py')
R = json.load(open(f'{D}/sync_report.json', encoding='utf8')); chunks = R['chunks']; ct = R['chunk_times']
PR = {2: ('224.999', 50), 3: ('159.999', 41), 4: ('66.999', 61), 5: ('85.929', 50)}[N]
groups = []; cur = []
for i, c in enumerate(chunks):
    cur.append(i)
    if not re.search(r'(\.\.\.|…|:)$', c.strip()): groups.append(cur); cur = []
if cur: groups.append(cur)
subs = []
for g in groups:
    txt = ' '.join(chunks[i] for i in g).strip(); t0 = ct[g[0]][0]; t1 = ct[g[-1]][1]
    low = txt.lower()
    if low.startswith('precio actual'): txt = f'PRECIO ACTUAL: ${PR[0]} (-{PR[1]}%)'
    elif low.startswith('menos ') and 'por ciento' in low:
        if subs: subs[-1]['t1'] = max(subs[-1]['t1'], t1 + .1)
        continue
    elif low.startswith('entro a radar'): txt = 'RADAR DE OFERTAS'
    else:
        m = re.match(r'^(Campera|Zapatillas|Mochila)\s+(.*?),\s+en\s+(\w+)\.?$', txt)
        if m: txt = f'{m.group(1)} {m.group(2)} - {m.group(3)}'.upper()
        elif low.startswith('cheque'): txt = 'CHEQUEÁ EL PRECIO EN RADAR - LINK EN LA BIO'
        else: txt = txt.rstrip('.').upper()
    subs.append({'t0': round(t0, 2), 't1': round(t1 + .12, 2), 'texto': txt})
for a, b in zip(subs, subs[1:]):
    a['t1'] = round(min(b['t0'] - .04, a['t1'] + 1.6), 2)
subs[-1]['t1'] = round(min(float(json.load(open(f'{D}/guion.json' if N < 4 else f'{D}/guion/guion.json', encoding='utf8')).get('duracion_s', 42)) - .15, subs[-1]['t1'] + .5), 2)
os.makedirs(f'{D}/montaje', exist_ok=True)
json.dump(subs, open(f'{D}/montaje/subs.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
r = subprocess.run([sys.executable, SUB, f'{D}/montaje/subs.json', f'{D}/montaje/cap{N}', '--estricto', '--sin-png'], capture_output=True, text=True); print(r.stdout[-800:], r.stderr[-800:]); sys.exit(r.returncode)

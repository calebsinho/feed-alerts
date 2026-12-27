#!/usr/bin/env python3
"""Subtitulos de un capitulo desde sync_report.json (tiempos reales de la voz). Uso: python3 make_subs_cap.py N -> capN/montaje/capN.ass"""
import sys, os, json, re, subprocess
N = int(sys.argv[1]); S = int(os.environ.get('SERIE', '1')); H = os.path.dirname(os.path.abspath(__file__)); D = os.path.abspath(f'{H}/../../serie{S}/cap{N}')
fp = lambda *c: next((p for p in c if os.path.exists(p)), c[0])
SUB = os.path.abspath(f'{H}/../../piloto/radar_ui/subtitulos.py')
R = json.load(open(f'{D}/sync_report.json', encoding='utf8')); chunks = R['chunks']; ct = R['chunk_times']
PR = {1: {2: ('224.999', 50), 3: ('159.999', 41), 4: ('66.999', 61), 5: ('85.929', 50)}, 2: {1: ('73.999', 59), 2: ('82.999', 69), 3: ('49.900', 55), 4: ('75.199', 53), 5: ('80.000', 60)}, 4: {1: ('47.422', 73), 2: ('48.330', 65), 3: ('47.999', 70), 4: ('53.005', 65), 5: ('189.999', 62)}, 3: {1: ('71.050', 65), 2: ('44.765', 65), 3: ('88.375', 65), 4: ('44.065', 65), 5: ('186.840', 73)}}[S][N]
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
        m = re.match(r'^(Campera|Zapatillas|Mochila|Perfume|Fragancia|EDT|EDP|Auriculares|Teclado|Parlante|Proyector)\s+(.*?),\s+en\s+(\w+)\.?$', txt)
        if m: txt = f'{m.group(1)} {m.group(2)} - {m.group(3)}'.upper()
        elif low.startswith('cheque'): txt = 'CHEQUEÁ EL PRECIO EN RADAR - LINK EN LA BIO'
        else: txt = txt.rstrip('.').upper()
    subs.append({'t0': round(t0, 2), 't1': round(t1 + .12, 2), 'texto': txt})
for a, b in zip(subs, subs[1:]):
    a['t1'] = round(min(b['t0'] - .04, a['t1'] + 1.6), 2)
subs[-1]['t1'] = round(min(float(json.load(open(fp(f'{D}/guion.json', f'{D}/guion/guion.json'), encoding='utf8')).get('duracion_s', 42)) - .15, subs[-1]['t1'] + .5), 2)
os.makedirs(f'{D}/montaje', exist_ok=True)
json.dump(subs, open(f'{D}/montaje/subs.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
r = subprocess.run([sys.executable, SUB, f'{D}/montaje/subs.json', f'{D}/montaje/cap{N}', *([] if os.environ.get('NOEST') else ['--estricto']), '--sin-png'], capture_output=True, text=True); print(r.stdout[-800:], r.stderr[-800:]); sys.exit(r.returncode)

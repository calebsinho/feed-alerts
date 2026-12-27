#!/usr/bin/env python3
"""Genera subs.json + cap2.ass (reusa prev/piloto/radar_ui/subtitulos.py en modo --estricto). Tiempos provisorios: se re-sincronizan con la voz."""
import json, os, subprocess, sys
D = os.path.dirname(os.path.abspath(__file__)); SUB = os.path.abspath(f'{D}/../../../piloto/radar_ui/subtitulos.py')
PARTS = [
 (0.2, 3.0, 'TODOS TIENEN ZAPATILLAS NUEVAS... MENOS YO'), (3.3, 5.1, 'ESTA NOCHE, LA CARRERA'),
 (5.3, 7.1, 'EL CHEF, ZAPATILLAS NUEVAS'), (7.3, 9.1, 'LA DOCTORA, TAMBIÉN'), (9.3, 10.9, 'Y YO, EN OJOTAS'),
 (11.2, 13.8, 'ASÍ NO LLEGO NI A LA ESQUINA'), (15.8, 17.9, '"ESPERÁ, MIRÁ ESTO"'),
 (18.2, 20.0, 'RADAR DE OFERTAS'), (20.0, 23.5, 'ZAPATILLAS NIKE AIR MAX DN8 - GRID'), (23.5, 29.0, 'PRECIO ACTUAL: $224.999 (-50%)'),
 (30.4, 33.0, 'ME LAS PONGO... Y SALGO VOLANDO'), (33.0, 34.4, 'PRIMERO EN LA META'),
 (34.7, 37.4, 'CHEQUEÁ EL PRECIO EN RADAR - LINK EN LA BIO'), (37.8, 40.7, 'PERO EL ENCAPUCHADO LEVANTA LA VISTA... Y EMPIEZA A LLOVER'),
]
json.dump([{'t0': a, 't1': b, 'texto': t} for a, b, t in PARTS], open(f'{D}/subs.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
r = subprocess.run([sys.executable, SUB, f'{D}/subs.json', f'{D}/cap2', '--estricto', '--sin-png'], capture_output=True, text=True); print(r.stdout, r.stderr); sys.exit(r.returncode)

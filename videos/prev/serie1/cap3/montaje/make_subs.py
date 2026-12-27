#!/usr/bin/env python3
"""Genera subs.json + cap3.ass (reusa prev/piloto/radar_ui/subtitulos.py en modo --estricto). Tiempos provisorios: se re-sincronizan con la voz."""
import json, os, subprocess, sys
D = os.path.dirname(os.path.abspath(__file__)); SUB = os.path.abspath(f'{D}/../../../piloto/radar_ui/subtitulos.py')
PARTS = [
 (0.2, 1.8, 'LLUEVE A BALDAZOS'), (1.9, 4.0, 'TODOS CON IMPERMEABLE... MENOS YO'),
 (4.1, 5.8, 'EL CHEF, SECO'), (6.3, 7.9, 'LA DOCTORA, TAMBIÉN'), (8.5, 9.8, 'EL POLICÍA, NI UNA GOTA'), (10.0, 11.0, 'YO, HECHO SOPA'),
 (11.4, 13.8, 'ME CALÉ HASTA LOS HUESOS'), (15.8, 17.9, '"ESPERÁ, MIRÁ ESTO"'),
 (18.2, 20.0, 'RADAR DE OFERTAS'), (20.0, 23.5, 'CAMPERA PUMA RAINCELL - GRID'), (23.5, 29.0, 'PRECIO ACTUAL: $159.999 (-41%)'),
 (30.4, 34.2, 'ME LA PONGO... Y YA NO ME IMPORTA LA LLUVIA'),
 (34.7, 37.4, 'CHEQUEÁ EL PRECIO EN RADAR - LINK EN LA BIO'), (37.8, 40.7, 'PERO EL ENCAPUCHADO SE BAJA LA CAPUCHA... Y ES ALGUIEN QUE CONOZCO'),
]
json.dump([{'t0': a, 't1': b, 'texto': t} for a, b, t in PARTS], open(f'{D}/subs.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
r = subprocess.run([sys.executable, SUB, f'{D}/subs.json', f'{D}/cap3', '--estricto', '--sin-png'], capture_output=True, text=True); print(r.stdout, r.stderr); sys.exit(r.returncode)

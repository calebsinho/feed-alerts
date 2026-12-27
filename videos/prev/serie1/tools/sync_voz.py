#!/usr/bin/env python3
"""Sincroniza voz cruda con los cortes del guion. Uso: python3 sync_voz.py N  (N=2..5) -> capN/voz_sync.wav + capN/sync_report.json
Alinea trozos de texto (por puntuacion) con segmentos de audio (por silencios) via DP sobre silabas, luego
acomoda cada plano para que arranque en t0+LEAD (acelerando hasta 1.18x o recortando silencios si no entra)."""
import sys, json, re, subprocess, os, wave, numpy as np
N = int(sys.argv[1]); S = int(os.environ.get('SERIE', '1')); D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', f'serie{S}', f'cap{N}')
fp = lambda *c: next((p for p in c if os.path.exists(p)), c[0])
gj = fp(os.path.join(D, 'guion.json'), os.path.join(D, 'guion', 'guion.json'))
G = json.load(open(gj, encoding='utf8')); shots = G['shots']; DUR = float(G.get('duracion_s', 42))
vt = fp(os.path.join(D, 'voz.txt'), os.path.join(D, 'guion', 'voz.txt'))
text = open(vt, encoding='utf8').read().strip()
raw = os.path.join(D, 'voz_raw.wav')
w = wave.open(raw); sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768; w.close()
if x.ndim > 1: x = x.mean(1)
TOT = len(x) / sr
# --- silencios (ventana 10 ms, umbral -38 dB, min 0.2 s)
win = int(sr * .01); n = len(x) // win; rms = np.sqrt((x[:n * win].reshape(n, win) ** 2).mean(1) + 1e-12); db = 20 * np.log10(rms)
sil = db < -38; sils = []; i = 0
while i < n:
    if sil[i]:
        j = i
        while j < n and sil[j]: j += 1
        if (j - i) * .01 >= .2: sils.append((i * .01, j * .01))
        i = j
    else: i += 1
sils = [s for s in sils if s[0] > .05 and s[1] < TOT - .05]
# segmentos de habla entre silencios
bounds = [0.0] + [v for s in sils for v in s] + [TOT]
segs = [(bounds[k], bounds[k + 1]) for k in range(0, len(bounds), 2) if bounds[k + 1] - bounds[k] > .05]
# --- trozos de texto por puntuacion
chunks = [c.strip() for c in re.split(r'(?<=[\.\:\!\?…])\s+', text) if c.strip()]
def syl(s): return max(1, len(re.findall(r'[aeiouáéíóúü]+', s.lower())))
cs = [syl(c) for c in chunks]
m, k = len(segs), len(chunks)
# DP: asignar a cada trozo 1..L segmentos contiguos (segmentos > trozos por pausas internas) -> minimiza error de duracion
rate = sum(e - s for s, e in segs) / sum(cs)
INF = 1e18; dp = [[INF] * (m + 1) for _ in range(k + 1)]; bk = [[0] * (m + 1) for _ in range(k + 1)]; dp[0][0] = 0
for a in range(1, k + 1):
    for b in range(a, m + 1):
        for L in range(1, 9):
            p = b - L
            if p < a - 1 or dp[a - 1][p] >= INF: continue
            dur = segs[b - 1][1] - segs[p][0]; exp = cs[a - 1] * rate
            cost = dp[a - 1][p] + (dur - exp) ** 2 / (exp + .3)
            if cost < dp[a][b]: dp[a][b] = cost; bk[a][b] = p
b = m; asg = [None] * k
if dp[k][m] >= INF: raise SystemExit('DP sin solucion: segmentos=%d trozos=%d' % (m, k))
for a in range(k, 0, -1):
    p = bk[a][b]; asg[a - 1] = (segs[p][0], segs[b - 1][1]); b = p
# --- indice del trozo donde empieza cada plano
def norm(s): return re.sub(r'[^a-záéíóúüñ ]', '', s.lower())
pos = 0; starts = []; full = norm(text)
for sh in shots:
    nar = norm(sh.get('narracion') or '').strip()
    if not nar: starts.append(None); continue
    idx = full.find(nar[:25], pos)
    starts.append(idx if idx >= 0 else None)
    if idx >= 0: pos = idx
cum = []; acc = 0
for c in chunks: cum.append(acc); acc += len(norm(c)) + 1
def chunk_at(ci):
    r = 0
    for q, cpos in enumerate(cum):
        if cpos <= ci: r = q
    return r
LEAD = .12; plan = []
for sh, ci in zip(shots, starts):
    if ci is None: continue
    q = chunk_at(ci); plan.append((float(sh.get('t0', sh.get('inicio'))) + LEAD, q))
# --- construir salida por tramos [inicio trozo q_i, inicio trozo q_{i+1})
out = np.zeros(int(DUR * sr) + sr, dtype=np.float32); rep = []; ctimes = {}
def tempo(y, f):
    if abs(f - 1) < .005: return y
    p = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', 'pipe:0', '-af', f'atempo={f}', '-f', 'f32le', 'pipe:1'], input=y.astype(np.float32).tobytes(), capture_output=True)
    return np.frombuffer(p.stdout, dtype=np.float32)
for i, (T, q) in enumerate(plan):
    r0 = asg[q][0]; r1 = asg[plan[i + 1][1]][0] - .02 if i + 1 < len(plan) else TOT
    seg = x[int(r0 * sr):int(r1 * sr)]
    room = (plan[i + 1][0] if i + 1 < len(plan) else DUR - .1) - T - .05
    L = len(seg) / sr; f = 1.0
    if L > room:
        # 1) comprimir silencios internos largos a 0.3 s
        parts = []; cur = r0
        for (a, bb) in sils:
            if a > r0 + .1 and bb < r1 - .1 and bb - a > .4:
                parts.append(x[int(cur * sr):int((a + .15) * sr)]); cur = bb - .15
        parts.append(x[int(cur * sr):int(r1 * sr)]); seg = np.concatenate(parts); L = len(seg) / sr
    if L > room:
        f = min(float(os.environ.get('MAXT', '1.15')), L / room); seg = tempo(seg, f)
        L = len(seg) / sr
        if L > room:  # aun largo: recorta silencios internos largos
            seg = seg[:int(room * sr)]; rep.append(f'plano {i + 1}: RECORTADO final {L - room:.2f}s')
    qn = plan[i + 1][1] if i + 1 < len(plan) else k
    ratio = (len(seg) / sr) / max(.01, (r1 - r0))
    for qq in range(q, qn):
        a0, a1 = asg[qq]; ctimes[qq] = (round(T + (a0 - r0) * ratio, 2), round(T + (min(a1, r1) - r0) * ratio, 2))
    o = int(T * sr); out[o:o + len(seg)] += seg[:len(out) - o]
    rep.append(f'plano {i + 1}: T={T:.2f} raw={r0:.2f}-{r1:.2f} largo={len(seg) / sr:.2f} hueco={room:.2f} tempo={f:.2f}')
out = out[:int(DUR * sr)]
pk = np.abs(out).max()
if pk > .98: out *= .98 / pk
w = wave.open(os.path.join(D, 'voz_sync.wav'), 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((out * 32767).astype(np.int16).tobytes()); w.close()
json.dump({'segs': segs, 'chunks': chunks, 'asignacion': asg, 'plan': plan, 'chunk_times': [ctimes.get(q) for q in range(k)], 'reporte': rep}, open(os.path.join(D, 'sync_report.json'), 'w'), ensure_ascii=False, indent=1)
print('\n'.join(rep))

#!/usr/bin/env python3
"""Genera musica + SFX sinteticos (numpy/scipy) para el piloto de Radar de Ofertas.
Reproducible (semillas fijas). Uso: python3 generar.py"""
import numpy as np, json, os, re, subprocess
from scipy.signal import fftconvolve, butter, sosfilt
from scipy.io import wavfile

SR = 44100
OUT = os.path.dirname(os.path.abspath(__file__))
SFXD = os.path.join(OUT, "sfx")
os.makedirs(SFXD, exist_ok=True)
R = lambda s: np.random.default_rng(s)

# ---------------------------------------------------------------- utilidades
def mtof(m): return 440.0 * 2 ** ((m - 69) / 12)
def tt(d): return np.arange(int(round(d * SR))) / SR
def st(x):
    x = np.asarray(x, float)
    return np.stack([x, x], 1) if x.ndim == 1 else x
def panm(x, p):
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1)
def edge(x, a=0.006, r=0.015):
    """fades de entrada/salida (mono o estereo) para evitar clics"""
    x = np.array(x, float); n = len(x)
    ia, ir = min(int(a * SR), n), min(int(r * SR), n)
    sh = (-1, 1) if x.ndim == 2 else (-1,)
    if ia: x[:ia] *= np.linspace(0, 1, ia).reshape(sh)
    if ir: x[-ir:] *= np.linspace(1, 0, ir).reshape(sh)
    return x
def lp(x, fc, o=2): return sosfilt(butter(o, fc, fs=SR, output="sos"), x, axis=0)
def hp(x, fc, o=2): return sosfilt(butter(o, fc, 'high', fs=SR, output="sos"), x, axis=0)
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output="sos"), x, axis=0)
def nrm(x, p=1.0): return x / (np.max(np.abs(x)) + 1e-12) * p

def svf_bp(x, fc, q=2.0):
    n = len(x); fc = np.broadcast_to(np.asarray(fc, float), (n,))
    f = (2 * np.sin(np.pi * np.minimum(fc, 7000) / SR)).tolist(); d = 1.0 / q
    low = band = 0.0; out = [0.0] * n; xs = x.tolist()
    for i in range(n):
        low += f[i] * band
        high = xs[i] - low - d * band
        band += f[i] * high
        out[i] = band
    return np.array(out)

def saw(f, n, K=24, roll=0.0):
    t = np.arange(n) / SR
    K = max(1, min(K, int(9000 / f)))
    k = np.arange(1, K + 1)[:, None]
    return (np.sin(2 * np.pi * f * k * t[None, :]) / k * np.exp(-roll * k)).sum(0) * (2 / np.pi)

def make_ir(dec, seed, fc=5000):
    r = R(seed); n = int(dec * SR); t = np.arange(n) / SR
    ir = np.stack([r.standard_normal(n) * np.exp(-t * 6.9 / dec) for _ in range(2)], 1)
    ir = lp(ir, fc); k = int(0.015 * SR); ir[:k] *= np.linspace(0, 1, k)[:, None]
    return ir / np.sqrt((ir ** 2).sum(0, keepdims=True))

def reverb(x, ir):
    return np.stack([fftconvolve(x[:, c], ir[:, c]) for c in range(2)], 1)

class Mix:
    def __init__(s, dur):
        s.n = int(dur * SR); s.dry = np.zeros((s.n, 2)); s.wet = np.zeros((s.n, 2))
    def add(s, sig, t0, p=0.0, g=1.0, send=0.0):
        sig = np.asarray(sig, float); sig = st(sig) if sig.ndim == 2 else panm(sig, p)
        i = int(round(t0 * SR)); j = min(s.n, i + len(sig))
        if j <= i: return
        seg = sig[: j - i] * g
        s.dry[i:j] += seg
        if send: s.wet[i:j] += seg * send

# ---------------------------------------------------------------- instrumentos
def mallet(m, d=0.5):
    f = mtof(m); n = int((d + 0.06) * SR); t = np.arange(n) / SR
    x = np.sin(2*np.pi*f*t)*np.exp(-t/0.30) + 0.3*np.sin(2*np.pi*4*f*t)*np.exp(-t/0.07)
    if f < 1800: x += 0.12*np.sin(2*np.pi*10*f*t)*np.exp(-t/0.03)
    return edge(x, 0.006, 0.02)

def musicbox(m, d=0.8):
    f = mtof(m); n = int((d + 0.1) * SR); t = np.arange(n) / SR
    x = (np.sin(2*np.pi*f*t) + .5*np.sin(2*np.pi*2*f*t)*np.exp(-t/.4) +
         .3*np.sin(2*np.pi*3*f*t)*np.exp(-t/.25) + .15*np.sin(2*np.pi*5.4*f*t)*np.exp(-t/.12)) * np.exp(-t/.55)
    return edge(x, 0.006, 0.03)

def bass(m, d=0.4):
    f = mtof(m); n = int((d + 0.02) * SR); t = np.arange(n) / SR
    x = np.sin(2*np.pi*f*t) + 0.35 * lp(saw(f, n, 6), 600)
    x *= np.minimum(t / 0.008, 1) * np.exp(-t / (d * 1.1))
    return edge(x, 0.006, 0.02)

def pad(m, d, fc=1400, a=0.4, r=0.4):
    n = int((d + r) * SR); t = np.arange(n) / SR
    L = saw(mtof(m) * 2 ** (6/1200), n, 10, 0.08); Rr = saw(mtof(m) * 2 ** (-6/1200), n, 10, 0.08)
    x = lp(np.stack([L, Rr], 1), fc)
    e = np.minimum(t / a, 1) * np.clip((d + r - t) / r, 0, 1)
    return edge(x * e[:, None], 0.01, 0.01)

def brass(m, d=0.4):
    f = mtof(m); n = int((d + 0.05) * SR); t = np.arange(n) / SR
    x = lp(saw(f, n, 16, 0.1) + saw(f * 1.004, n, 16, 0.1), 3200)
    x *= np.minimum(t / 0.02, 1) * (0.65 + 0.35 * np.exp(-t / 0.18))
    return edge(x, 0.012, 0.04)

def lead(m, d=0.3):
    f = mtof(m); n = int((d + 0.05) * SR); t = np.arange(n) / SR
    x = lp(saw(f, n, 12, 0.12), 4500) * np.minimum(t / 0.01, 1) * np.exp(-t / (d * 1.4))
    return edge(x, 0.008, 0.03)

def kick(g=1.0):
    n = int(0.32 * SR); t = np.arange(n) / SR
    f = 45 + 105 * np.exp(-t / 0.035); ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * np.exp(-t / 0.11) + 0.3 * R(1).standard_normal(n) * np.exp(-t / 0.004)
    return edge(x * g, 0.002, 0.02)
def clap():
    r = R(2); n = int(0.28 * SR); t = np.arange(n) / SR
    nz = bp(r.standard_normal(n), 1000, 3500)
    e = sum(np.exp(-np.clip(t - d, 0, None) / 0.03) * (t >= d) for d in (0, .011, .022)) * .5 + np.exp(-t / .09) * .5 * (t >= .03)
    return edge(nz * e, 0.001, 0.02)
def hat(open_=False):
    r = R(3 if not open_ else 4); n = int((0.25 if open_ else 0.07) * SR); t = np.arange(n) / SR
    return edge(hp(r.standard_normal(n), 7000) * np.exp(-t / (0.12 if open_ else 0.02)), 0.001, 0.01)
def crash():
    r = R(5); n = int(1.8 * SR); t = np.arange(n) / SR
    return edge(hp(r.standard_normal(n), 4500) * np.exp(-t / 0.5), 0.002, 0.05)

CH = {'C': (36, [60, 64, 67]), 'G': (43, [59, 62, 67]), 'Am': (45, [57, 60, 64]),
      'F': (41, [57, 60, 65]), 'Dm': (38, [57, 62, 65]), 'E7': (40, [56, 59, 62, 64]),
      'Fmaj7': (41, [57, 60, 64, 65]), 'E7b9': (40, [56, 59, 62, 65])}
BAR = 2.0; BEAT = 0.5; E8 = 0.25; S16 = 0.125   # 120 bpm
DUR = 42.0

def compose():
    M = Mix(DUR)
    KI, CL, HC, HO = kick(), clap(), hat(), hat(True)
    def pad_chord(name, t0, g=0.1, fc=1400, oct_=0, a=0.4, r=0.4, send=0.35):
        for m in CH[name][1]:
            M.add(pad(m + oct_, BAR - r + 0.1 if False else BAR, fc, a, r), t0 - 0.0, g=g, send=send)
    def drums(t0, kick_beats, clap_beats, hat16=False, hat8=True, kg=0.8, cg=0.4, hg=0.12):
        for b in kick_beats: M.add(KI, t0 + b * BEAT, g=kg)
        for b in clap_beats: M.add(CL, t0 + b * BEAT, g=cg, p=0.1, send=0.15)
        if hat16:
            for i in range(16):
                M.add(HC, t0 + i * S16, g=hg * (1.0 if i % 4 == 2 else 0.5), p=0.3 if i % 2 else -0.3)
        elif hat8:
            for i in range(8):
                M.add(HC if i % 2 == 0 else HO, t0 + i * E8, g=hg * (1.2 if i % 2 else 0.7), p=0.3 if i % 2 else -0.3)

    MEL = {'C': [72, 0, 76, 79, 0, 76, 72, 0], 'G': [71, 0, 74, 79, 0, 74, 71, 0],
           'Am': [72, 0, 76, 81, 0, 76, 72, 0], 'F': [72, 0, 77, 81, 0, 77, 72, 0]}
    MEL_END = [72, 76, 79, 84, 0, 0, 79, 0]

    # A: 0-4 s  frio/tristeza (Am, Fmaj7), escaso, music box
    for i, c in enumerate(['Am', 'Fmaj7']):
        t0 = i * BAR
        pad_chord(c, t0, g=0.09, fc=900, a=0.6, r=0.5, send=0.5)
        M.add(bass(CH[c][0], 1.6), t0, g=0.22)
        tri = [m + 12 for m in CH[c][1][:3]]
        for b, ix in enumerate([0, 1, 2, 1]):
            M.add(musicbox(tri[ix] + (12 if b == 3 else 0), 0.7), t0 + b * BEAT, p=-0.3 + 0.2 * b, g=0.22, send=0.7)
    # B: 4-14 s  presumen, jaunty (C G Am F C)
    prog = ['C', 'G', 'Am', 'F', 'C']
    for i, c in enumerate(prog):
        t0 = 4 + i * BAR; bs, tri = CH[c]
        pad_chord(c, t0, g=0.06, fc=1800, a=0.3, r=0.3)
        for (tb, mm, dd) in [(0, bs, .4), (.75, bs + 12, .2), (1.0, bs, .4), (1.5, bs + 7, .2)]:
            M.add(bass(mm, dd), t0 + tb, g=0.34)
        drums(t0, [0, 2], [1, 3], hat16=False)
        for k in range(4):   # skank stabs en contratiempos
            for m in tri[:3]: M.add(mallet(m, 0.12), t0 + E8 + k * BEAT, g=0.06, p=0.35)
        mel = MEL_END if i == 4 else MEL[c]
        for s, m in enumerate(mel):
            if m: M.add(mallet(m, 0.3), t0 + s * E8, g=0.26, p=-0.15, send=0.25)
    # C: 14-18 s  corte, tension menor y mas lenta (Dm, E7)
    for i, c in enumerate(['Dm', 'E7']):
        t0 = 14 + i * BAR
        pad_chord(c, t0, g=0.11, fc=1000, a=0.35, r=0.4, send=0.5, oct_=-12 if i == 0 else 0)
        M.add(bass(CH[c][0], 1.9), t0, g=0.3)
        M.add(KI, t0, g=0.55); M.add(KI, t0 + 1.0, g=0.4)
        for b in range(4): M.add(mallet(CH[c][1][b % 3] + 12, 0.25), t0 + b * BEAT + 0.25 * (b % 2), g=0.14, p=0.3 - 0.2 * b, send=0.4)
    # D: 18-28 s  Radar, 4x4 y arpegios brillantes (C G Am F C)
    for i, c in enumerate(prog):
        t0 = 18 + i * BAR; bs, tri = CH[c]
        pad_chord(c, t0, g=0.07, fc=2200, a=0.2, r=0.25)
        for e in range(8):
            M.add(bass(bs + (12 if e % 4 == 3 else 0), 0.2), t0 + e * E8, g=0.3)
        drums(t0, [0, 1, 2, 3], [1, 3], hat16=True, hg=0.10, kg=0.75)
        arp = [tri[0], tri[1], tri[2], tri[1] + 12]
        for s in range(16):
            M.add(mallet(arp[s % 4] + 12, 0.14), t0 + s * S16, p=-0.5 + (s % 8) / 8, g=0.10, send=0.2)
        mel = MEL_END if i == 4 else MEL[c]
        for s, m in enumerate(mel):
            if m: M.add(lead(m + 12, 0.25), t0 + s * E8, g=0.13, p=0.1, send=0.2)
    # E: 28-34 s  triunfo (F G C)
    M.add(crash(), 28.0, g=0.35, send=0.2)
    for i, c in enumerate(['F', 'G', 'C']):
        t0 = 28 + i * BAR; bs, tri = CH[c]
        last = (i == 2)
        pad_chord(c, t0, g=0.09, fc=2500, a=0.15, r=0.3)
        if not last:
            for e in range(8): M.add(bass(bs + (12 if e % 2 else 0), 0.2), t0 + e * E8, g=0.3)
            drums(t0, [0, 1, 2, 3], [1, 3], hat16=True, hg=0.11, kg=0.8)
            for tb, dd in [(0, .4), (.5, .18), (.75, .18), (1.0, .4), (1.5, .4)]:
                for m in tri: M.add(brass(m, dd), t0 + tb, g=0.065, p=-0.2, send=0.2)
            fan = {'F': [77, 0, 81, 84, 0, 81, 84, 0], 'G': [79, 0, 83, 86, 0, 83, 86, 0]}[c]
            for s, m in enumerate(fan):
                if m: M.add(lead(m, 0.25), t0 + s * E8, g=0.17, p=0.15, send=0.25)
        else:
            M.add(KI, t0, g=0.8); M.add(bass(bs, 1.4), t0, g=0.35)
            for m in tri + [72]: M.add(brass(m, 1.3), t0, g=0.07, send=0.3)
            M.add(lead(84, 1.4), t0, g=0.16, send=0.3)
            M.add(crash(), t0, g=0.18, send=0.2)
    # F: 34-42 s  suspenso (Am F Dm E7b9 abierto) -> vuelve a Am: loop
    hi = {'Am': 76, 'F': 81, 'Dm': 77, 'E7b9': 77}
    for i, c in enumerate(['Am', 'F', 'Dm', 'E7b9']):
        t0 = 34 + i * BAR; bs, tri = CH[c]
        lastb = (c == 'E7b9')
        pad_chord(c, t0, g=0.12, fc=800, a=0.5, r=1.2 if lastb else 0.5, send=0.6, oct_=-12)
        pad_chord(c, t0, g=0.05, fc=1800, a=0.8, r=1.2 if lastb else 0.5, send=0.6)
        M.add(bass(bs, 1.9), t0, g=0.3)
        if i < 3:
            M.add(KI, t0, g=0.45); M.add(KI, t0 + 0.3, g=0.28)
        M.add(musicbox(hi[c], 1.2), t0 + 0.5, g=0.2, send=0.8, p=0.3 * (-1) ** i)
        M.add(musicbox(hi[c] + (1 if lastb else 7), 1.2), t0 + 1.25, g=0.12, send=0.8, p=-0.3 * (-1) ** i)
    # reverb y cola circular (loop sin costura)
    ir = make_ir(2.2, 11)
    w = reverb(M.wet, ir); n = M.n
    out = M.dry + w[:n]; tail = w[n:]; out[:len(tail)] += tail[:n]
    return edge(out, 0.01, 0.01)

# ---------------------------------------------------------------- medicion
def measure(path):
    r = subprocess.run(["ffmpeg", "-nostats", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True).stderr
    I = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", r)[-1])
    LRA = float(re.findall(r"LRA:\s+(-?[\d.]+) LU", r)[-1])
    TP = float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", r)[-1])
    return dict(lufs=I, lra=LRA, true_peak_dbfs=TP)

def write(path, x, peak_db=None):
    x = np.asarray(x, float)
    if peak_db is not None: x = nrm(x, 10 ** (peak_db / 20))
    wavfile.write(path, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))

# ---------------------------------------------------------------- SFX
def sfx_ping():
    def bell(f, d=1.0):
        t = tt(d)
        x = (np.sin(2*np.pi*f*t) + .35*np.sin(2*np.pi*2.0*f*t)*np.exp(-t/.25) +
             .2*np.sin(2*np.pi*3.01*f*t)*np.exp(-t/.15) + .08*np.sin(2*np.pi*4.2*f*t)*np.exp(-t/.08)) * np.exp(-t/.28)
        return edge(x, 0.005, 0.02)
    M = Mix(1.6)
    M.add(bell(1046.5), 0.0, p=-0.15); M.add(bell(1568.0), 0.13, p=0.15, g=0.9)
    w = reverb(M.dry, make_ir(0.8, 21))[:M.n]
    return edge(M.dry + 0.25 * w, 0.005, 0.03)

def sfx_whoosh(d=0.9, lo=250, hi=3600, seed=31, q=1.6, p0=-0.8, p1=0.8):
    r = R(seed); n = int(d * SR); t = np.arange(n) / SR; u = t / d
    fc = lo * (hi / lo) ** np.sin(np.pi * u)          # sube y baja
    x = np.stack([svf_bp(r.standard_normal(n), fc, q), svf_bp(r.standard_normal(n), fc * 1.05, q)], 1)
    e = np.sin(np.pi * u) ** 1.5
    pan = np.linspace(p0, p1, n); a = (pan + 1) * np.pi / 4
    x = x * e[:, None]; x[:, 0] *= np.cos(a) * 1.4; x[:, 1] *= np.sin(a) * 1.4
    return edge(nrm(lp(x, 6500)), 0.02, 0.03)

def sfx_viento(d=6.0):
    r = R(41); n = int(d * SR); t = np.arange(n) / SR
    slow = lp(r.standard_normal(n), 0.6, 2); slow = slow / np.max(np.abs(slow))
    fc = 650 + 350 * slow
    ch = [svf_bp(r.standard_normal(n), fc * (1 + 0.04 * c), 3.0) for c in range(2)]
    gust = 0.55 + 0.45 * np.sin(2*np.pi*0.35*t + 1) * np.sin(2*np.pi*0.13*t)
    x = np.stack(ch, 1) * np.abs(gust)[:, None]
    f0 = 1100 + 120 * np.sin(2*np.pi*0.5*t) + 60 * slow
    whis = np.sin(2*np.pi*np.cumsum(f0)/SR) * 0.02 * np.abs(gust) * 40   # silbido fino
    x = nrm(x) + 0.12 * whis[:, None]
    e = np.minimum(t / 0.8, 1) * np.minimum((d - t) / 0.8, 1)
    return edge(nrm(x * e[:, None]), 0.01, 0.01)

def sfx_temblor(d=2.4):
    r = R(51); n = int(d * SR); t = np.arange(n) / SR
    trem = 0.5 + 0.5 * np.sign(np.sin(2*np.pi*11*t)) * 0.8
    x = bp(r.standard_normal(n), 2500, 5500) * np.clip(trem, 0, 1)
    clicks = np.zeros(n)
    for k in np.cumsum(r.uniform(0.04, 0.11, 60)):       # castañeteo de dientes
        i = int(k * SR)
        if i < n - 400:
            m = np.arange(400) / SR
            clicks[i:i+400] += np.sin(2*np.pi*r.uniform(1800, 2800)*m) * np.exp(-m/0.004)
    low = np.sin(2*np.pi*(150 + 6*np.sin(2*np.pi*11*t))*t) * 0.08
    x = nrm(x) * 0.5 + nrm(clicks) * 0.7 + low
    e = np.minimum(t / 0.15, 1) * np.minimum((d - t) / 0.3, 1)
    return edge(st(nrm(x * e)), 0.01, 0.02)

def voice_src(f0, formants, n, q=7, breath=0.15, seed=0):
    r = R(seed)
    ph = np.cumsum(f0) / SR
    src = 2 * (ph % 1.0) - 1
    src = src + breath * r.standard_normal(n)
    return svf_bp(src, formants[0], q) + 0.6 * svf_bp(src, formants[1], q)

def sfx_risitas(d=2.6):
    n = int(d * SR); t = np.arange(n) / SR; out = np.zeros((n, 2)); r = R(61)
    for v, (base, fm, off, p) in enumerate([(210, (750, 1250), 0.0, -0.5), (270, (850, 1500), 0.11, 0.0), (340, (700, 1700), 0.19, 0.5)]):
        env = np.zeros(n); sylls = 7; sp = 0.15 - 0.01 * v
        for k in range(sylls):
            s0 = off + k * sp + r.uniform(-0.01, 0.01)
            e = np.clip(t - s0, 0, None); on = (t >= s0)
            env += on * np.minimum(e / 0.008, 1) * np.exp(-e / 0.045) * (0.95 ** k) * (1 if k else 1.2)
        f0 = (base * (1 + 0.12 * np.exp(-t / 0.5)) * (1 + 0.025 * np.sin(2*np.pi*6*t + v)))
        sig = voice_src(f0, fm, n, seed=70 + v) * env
        out += panm(sig, p) * (0.5 / (1 + v * 0.1))
    return edge(nrm(out) , 0.01, 0.05)

def sfx_murmullo(d=6.0):
    r = R(81); n = int(d * SR); t = np.arange(n) / SR; out = np.zeros((n, 2))
    for v in range(6):
        base = r.uniform(110, 300)
        wob = lp(r.standard_normal(n), 3, 2); wob = wob / np.max(np.abs(wob))
        f0 = base * (1 + 0.08 * wob)
        env = np.zeros(n); tcur = r.uniform(0, .3)
        while tcur < d - 0.3:
            ln = r.uniform(0.07, 0.2); i0, i1 = int(tcur*SR), int((tcur+ln)*SR)
            env[i0:i1] = np.hanning(i1 - i0) * r.uniform(0.5, 1)
            tcur += ln + r.uniform(0.03, 0.4)
        v1 = 400 + 500 * (0.5 + 0.5 * np.sin(2*np.pi*r.uniform(.5, 2)*t + v))
        v2 = 1100 + 900 * (0.5 + 0.5 * np.sin(2*np.pi*r.uniform(.5, 2)*t + 2*v))
        sig = voice_src(f0, (v1, v2), n, q=5, breath=0.3, seed=90 + v) * env
        out += panm(sig, r.uniform(-0.8, 0.8))
    bed = lp(np.stack([r.standard_normal(n) for _ in range(2)], 1), 900) * 0.04
    x = nrm(out) + bed * 3
    e = np.minimum(t / 0.6, 1) * np.minimum((d - t) / 0.6, 1)
    return edge(nrm(x * e[:, None]), 0.01, 0.01)

def sfx_pop(d=0.35):
    n = int(d * SR); t = np.arange(n) / SR
    f = 350 + 1100 * (1 - np.exp(-t / 0.025)); x = np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-t/0.07)
    x2 = np.sin(2*np.pi*np.cumsum(180 + 500*(1-np.exp(-t/.04)))/SR) * np.exp(-t/.09) * 0.4
    click = R(95).standard_normal(n) * np.exp(-t/0.002) * 0.3
    return edge(st(x + x2 + click), 0.002, 0.03)

def sfx_tadan(d=3.0):
    M = Mix(d); KI = None
    for m in (67, 72):  # "ta"
        M.add(brass(m, 0.14), 0.0, g=0.3)
    for m in (60, 64, 67, 72, 76):  # "dan"
        M.add(brass(m, 1.6), 0.22, g=0.2, p=(m - 66) / 20, send=0.3)
    M.add(bass(36, 1.6), 0.22, g=0.5)
    for k, m in enumerate([84, 88, 91, 96, 100, 103]):  # destellos
        M.add(musicbox(m, 0.8), 0.15 + k * 0.07, p=-0.7 + k * 0.28, g=0.25, send=0.8)
    M.add(crash(), 0.22, g=0.25, send=0.2)
    w = reverb(M.wet, make_ir(1.8, 111))[:M.n]
    return edge(M.dry + w, 0.004, 0.08)

def sfx_pasos(n_steps=6, gap=0.33, soft=1.0):
    r = R(121); d = n_steps * gap + 0.4; n = int(d * SR); out = np.zeros((n, 2))
    for k in range(n_steps):
        i = int((0.05 + k * gap + r.uniform(-.015, .015)) * SR); L = int(0.25 * SR); t = np.arange(L) / SR
        thud = np.sin(2*np.pi*(95 - 30*t/0.25) * t) * np.exp(-t/0.05)
        crunch = bp(r.standard_normal(L), 1800, 4500) * np.exp(-t/0.07) * (1 + 0.8*np.sign(np.sin(2*np.pi*r.uniform(40, 70)*t)))/2
        s = (thud * 0.8 + nrm(crunch) * 0.6) * r.uniform(0.75, 1.0) * soft
        out[i:i+L] += panm(s, -0.25 if k % 2 == 0 else 0.25)
    return edge(out, 0.004, 0.05)

def sfx_golpe(d=4.5):
    r = R(131); n = int(d * SR); t = np.arange(n) / SR
    sub = np.sin(2*np.pi*np.cumsum(38 + 70*np.exp(-t/0.12))/SR) * np.exp(-t/1.1)
    nz = lp(r.standard_normal(n), 2500) * np.exp(-t/0.07)
    clus = sum(lp(saw(f, n, 10, .1), 900) for f in (110, 116.5, 155.6, 164.8)) * np.exp(-t/1.6) * np.minimum(t/.02, 1) * 0.25
    x = st(sub * 1.0 + nz * 0.9 + clus)
    w = reverb(x, make_ir(2.6, 133))[:n]
    return edge(x + 0.7 * w, 0.003, 0.15)

def sfx_riser(d=4.0, seed=141, dark=False, f_end=4200):
    r = R(seed); n = int(d * SR); t = np.arange(n) / SR; u = t / d
    fc = 250 * (f_end / 250) ** u
    x = np.stack([svf_bp(r.standard_normal(n), fc, 2.0), svf_bp(r.standard_normal(n), fc * 1.03, 2.0)], 1)
    f0 = (110 if dark else 220) * 2 ** (u * (2.0 if dark else 3.2))
    tone = np.sin(2*np.pi*np.cumsum(f0)/SR) + 0.6*np.sin(2*np.pi*np.cumsum(f0*1.5 if not dark else f0*1.06)/SR)
    x = nrm(x) * 0.7 + st(tone) * 0.25
    e = (u ** 2.2)
    if dark: x = lp(x, 2500)
    return edge(nrm(lp(x * e[:, None], 6500)), 0.02, 0.012)

def sfx_gasp(d=1.0):
    n = int(d * SR); t = np.arange(n) / SR; out = np.zeros((n, 2)); r = R(151)
    for v in range(6):
        off = r.uniform(0, 0.12); u = np.clip((t - off) / 0.45, 0, 1)
        fc = 1200 + 1400 * u + r.uniform(-200, 200)
        s = svf_bp(r.standard_normal(n), fc, 3.0) * np.sin(np.pi * u) ** 1.2 * (t > off)
        out += panm(s, r.uniform(-.8, .8))
    return edge(nrm(out), 0.02, 0.04)

def sfx_corte(d=0.9):
    n = int(d * SR); t = np.arange(n) / SR
    sweep = np.sin(2*np.pi*np.cumsum(1000 * np.exp(-t/0.08) + 70)/SR) * np.exp(-t/0.25)
    thump = np.sin(2*np.pi*np.cumsum(70 + 80*np.exp(-t/.04))/SR) * np.exp(-t/0.18)
    nz = lp(R(161).standard_normal(n), 3000) * np.exp(-t/0.03)
    return edge(st(sweep * 0.6 + thump + 0.5 * nz), 0.002, 0.05)

def main():
    # ---- musica
    mus = compose()
    wav_tmp = os.path.join(OUT, "_tmp.wav"); write(wav_tmp, mus * 0.5)
    m0 = measure(wav_tmp)
    g = 10 ** ((-20.0 - m0["lufs"]) / 20) * 0.5
    mus = mus * g
    write(os.path.join(OUT, "musica.wav"), mus); os.remove(wav_tmp)
    loopjump = float(np.max(np.abs(mus[0] - mus[-1])))
    # ---- sfx
    sfx = {
        "ping_radar": sfx_ping(), "whoosh": sfx_whoosh(), "whoosh_corto": sfx_whoosh(0.45, 350, 4200, 32, 1.4, -0.5, 0.5),
        "viento_frio": sfx_viento(), "temblor": sfx_temblor(), "risitas": sfx_risitas(), "murmullo": sfx_murmullo(),
        "pop_sorpresa": sfx_pop(), "ta_dan": sfx_tadan(), "pasos_nieve": sfx_pasos(), "golpe_tension": sfx_golpe(),
        "riser": sfx_riser(4.0), "riser_corto": sfx_riser(1.5, 142), "riser_oscuro": sfx_riser(2.2, 143, True, 3000),
        "gasp_multitud": sfx_gasp(), "corte_stinger": sfx_corte(),
    }
    rep = {}
    for k, v in sfx.items():
        p = os.path.join(SFXD, k + ".wav"); write(p, st(v) - np.mean(st(v), 0), -3.0)
        x = wavfile.read(p)[1] / 32768.0
        jump = float(np.max(np.abs(np.diff(x, axis=0))))
        rep[k] = dict(dur_s=round(len(x) / SR, 2), **{kk: round(vv, 1) for kk, vv in measure(p).items()},
                      inicio_abs=round(float(np.max(np.abs(x[:3]))), 4), fin_abs=round(float(np.max(np.abs(x[-3:]))), 4),
                      max_salto=round(jump, 3))
    # ---- cue sheet
    cues = [
        ("viento_frio", 0.0, -9), ("temblor", 0.5, -9), ("temblor", 2.3, -12),
        ("murmullo", 4.0, -15), ("risitas", 5.2, -12), ("risitas", 8.6, -13), ("risitas", 11.6, -13),
        ("corte_stinger", 14.0, -7), ("whoosh", 14.8, -10), ("pasos_nieve", 15.2, -15), ("pop_sorpresa", 17.2, -9),
        ("whoosh_corto", 17.65, -11),
        ("ping_radar", 18.9, -6), ("ping_radar", 22.4, -9),
        ("riser", 24.0, -9), ("whoosh_corto", 27.55, -10), ("ta_dan", 28.0, -5),
        ("gasp_multitud", 30.8, -10), ("pop_sorpresa", 32.2, -13),
        ("riser_oscuro", 32.3, -10), ("golpe_tension", 34.5, -4), ("viento_frio", 35.2, -17), ("pasos_nieve", 36.8, -17),
    ]
    sheet = {
        "bpm": 120, "sample_rate": SR, "duracion_video_s": 40.0,
        "nota": "gain_db es relativo al WAV (pico -3 dBFS). musica.wav ya esta a -20 LUFS (bajo la voz). t en segundos desde el inicio del video.",
        "musica": {"archivo": "musica.wav", "t": 0.0, "gain_db": 0.0, "duracion_s": DUR, "fade_out_s": 0.6,
                   "secciones": [
                       {"t": 0, "fin": 4, "nombre": "gancho: frio/triste (La menor, music box, sin bateria)"},
                       {"t": 4, "fin": 14, "nombre": "presumen: groove pícaro (Do mayor)"},
                       {"t": 14, "fin": 18, "nombre": "corte: tension lenta (Re menor / Mi7)"},
                       {"t": 18, "fin": 28, "nombre": "Radar: 4x4 + arpegios brillantes"},
                       {"t": 28, "fin": 34, "nombre": "transformacion: triunfo (Fa-Sol-Do, metales)"},
                       {"t": 34, "fin": 42, "nombre": "cliffhanger: suspenso, acorde abierto Mi7b9 (loop vuelve a La menor)"}]},
        "sfx": [{"archivo": f"sfx/{f}.wav", "t": t, "gain_db": gdb} for f, t, gdb in cues],
        "ducking": {"musica_db": -9, "sfx_db": -3, "attack_ms": 80, "release_ms": 400, "hold_ms": 150},
    }
    json.dump(sheet, open(os.path.join(OUT, "cue_sheet.json"), "w"), ensure_ascii=False, indent=2)
    # ---- mezcla demo
    subprocess.run(["python3", os.path.join(OUT, "mezclar.py"), "--cue", os.path.join(OUT, "cue_sheet.json"),
                    "--out", os.path.join(OUT, "mezcla_demo.wav")], check=True)
    rep_all = {"musica": dict(measure(os.path.join(OUT, "musica.wav")), salto_loop=round(loopjump, 5)),
               "mezcla_demo": measure(os.path.join(OUT, "mezcla_demo.wav")), "sfx": rep}
    json.dump(rep_all, open(os.path.join(OUT, "niveles.json"), "w"), indent=1)
    print(json.dumps(rep_all, indent=1))

if __name__ == "__main__":
    main()

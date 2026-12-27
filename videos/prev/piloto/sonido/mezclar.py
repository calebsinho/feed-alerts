#!/usr/bin/env python3
"""Arma el audio final desde cue_sheet.json (+ voz opcional) con ducking.
Uso: python3 mezclar.py --cue cue_sheet.json [--voz voz.wav] [--out final.wav] [--dur 40] [--lufs -16]
Sin voz: solo limita picos (no re-normaliza, la musica queda a ~-20 LUFS de stem).
Con voz: ducking de musica (-9 dB) y sfx (-3 dB) mientras habla, y loudnorm a --lufs (default -16)."""
import argparse, json, os, re, subprocess, tempfile
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly
SR = 44100

def load(path):
    sr, x = wavfile.read(path)
    x = x.astype(np.float64) / (32768.0 if x.dtype == np.int16 else (2147483648.0 if x.dtype == np.int32 else 1.0))
    if x.ndim == 1: x = np.stack([x, x], 1)
    if sr != SR:
        from math import gcd
        g = gcd(sr, SR); x = resample_poly(x, SR // g, sr // g, axis=0)
    return x

def place(buf, sig, t0, gain_db=0.0):
    sig = sig * 10 ** (gain_db / 20)
    i = int(round(t0 * SR)); j = min(len(buf), i + len(sig))
    if j > i: buf[i:j] += sig[: j - i]

def duck_curve(voice, n, depth_db, atk_ms, rel_ms, hold_ms):
    """ganancia lineal por muestra (1 = sin ducking)"""
    fr = int(SR * 0.01)                       # frames de 10 ms
    m = voice.mean(1); k = len(m) // fr
    rms = np.sqrt((m[: k * fr].reshape(k, fr) ** 2).mean(1) + 1e-12)
    db = 20 * np.log10(rms); thr = max(-50.0, db.max() - 32)
    on = db > thr
    h = int(hold_ms / 10)
    if h: on = np.convolve(on.astype(float), np.ones(h + 1), 'full')[: len(on)] > 0
    tgt = np.where(on, 10 ** (-abs(depth_db) / 20), 1.0)
    a = 1 - np.exp(-10 / atk_ms); r = 1 - np.exp(-10 / rel_ms)
    g = np.ones(k); cur = 1.0
    for i in range(k):
        cur += (a if tgt[i] < cur else r) * (tgt[i] - cur); g[i] = cur
    xs = np.arange(k) * fr + fr / 2
    full = np.interp(np.arange(n), xs, g)
    return full

def measure(path, extra=""):
    r = subprocess.run(["ffmpeg", "-nostats", "-i", path, "-af", "ebur128=peak=true" + extra, "-f", "null", "-"],
                       capture_output=True, text=True).stderr
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", r)[-1]), float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", r)[-1])

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cue", required=True); ap.add_argument("--voz"); ap.add_argument("--out", default="final.wav")
    ap.add_argument("--dur", type=float); ap.add_argument("--lufs", type=float, default=-16.0)
    ap.add_argument("--sin-ducking", action="store_true")
    a = ap.parse_args()
    base = os.path.dirname(os.path.abspath(a.cue)); cue = json.load(open(a.cue))
    voz = load(a.voz) if a.voz else None
    dur = a.dur or cue.get("duracion_video_s", 40.0)
    if voz is not None: dur = max(dur, len(voz) / SR + 0.3) if not a.dur else dur
    n = int(dur * SR)
    mus = np.zeros((n, 2)); sfx = np.zeros((n, 2)); vb = np.zeros((n, 2))
    mc = cue["musica"]; place(mus, load(os.path.join(base, mc["archivo"])), mc["t"], mc.get("gain_db", 0))
    for c in cue["sfx"]: place(sfx, load(os.path.join(base, c["archivo"])), c["t"], c.get("gain_db", 0))
    if voz is not None:
        place(vb, voz, 0.0)
        if not a.sin_ducking:
            d = cue["ducking"]
            mus *= duck_curve(vb, n, d["musica_db"], d["attack_ms"], d["release_ms"], d["hold_ms"])[:, None]
            sfx *= duck_curve(vb, n, d["sfx_db"], d["attack_ms"], d["release_ms"], d["hold_ms"])[:, None]
    # fade de salida de la musica (cierre limpio al final del video)
    fo = int(mc.get("fade_out_s", 0.5) * SR)
    mus[-fo:] *= np.linspace(1, 0, fo)[:, None]
    mix = mus + sfx + vb
    mix[:int(0.005 * SR)] *= np.linspace(0, 1, int(0.005 * SR))[:, None]
    mix[-int(0.01 * SR):] *= np.linspace(1, 0, int(0.01 * SR))[:, None]
    def w(p, x): wavfile.write(p, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))
    tmp = tempfile.mktemp(suffix=".wav")
    if voz is not None:   # loudnorm 2 pasadas lineal
        w(tmp, mix * 0.5)
        r = subprocess.run(["ffmpeg", "-nostats", "-i", tmp, "-af", f"loudnorm=I={a.lufs}:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
                           capture_output=True, text=True).stderr
        j = json.loads(r[r.rindex("{"):])
        flt = (f"loudnorm=I={a.lufs}:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:"
               f"measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-af", flt, "-ar", str(SR), "-c:a", "pcm_s16le", a.out], check=True)
        os.remove(tmp)
    else:                 # solo proteger picos a -1.5 dBFS
        pk = np.max(np.abs(mix)); lim = 10 ** (-1.5 / 20)
        if pk > lim: mix *= lim / pk
        w(a.out, mix)
    I, TP = measure(a.out); print(f"{a.out}: {I} LUFS, true peak {TP} dBFS, {dur:.1f}s")

if __name__ == "__main__": main()

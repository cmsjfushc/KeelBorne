"""Builds the combat sounds: Kenney's CC0 recordings layered with synthesized punch.
   python make.py <folder with sci-fi-sounds/ and impact-sounds/> <out.json>"""
import base64, glob, json, os, subprocess, sys, tempfile
import numpy as np
from scipy.signal import butter, sosfilt, resample
SR = 44100; SRC, OUT = sys.argv[1], sys.argv[2]; rng = np.random.default_rng(7)
def load(name):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{SRC}/{name}.mp3', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float); a = np.abs(x); i = np.argmax(a > a.max() * 0.06); return x[i:] / a.max()
def flt(x, lo=None, hi=None):
    if lo: x = sosfilt(butter(2, lo, 'high', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(2, hi, 'low', fs=SR, output='sos'), x)
    return x
def rec(name, dur, gain, pitch=1.0, lo=None, hi=None, decay=None):
    x = load(name); x = resample(x, int(len(x) / pitch)); x = flt(x[:int(dur * SR)], lo, hi); n = len(x); t = np.arange(n) / SR
    e = np.exp(-t / (decay or dur * 0.45)); e[-min(n, 900):] *= np.linspace(1, 0, min(n, 900)); x = x * e; return gain * x / (np.abs(x).max() + 1e-9)
def thump(f0, f1, dur, gain, bend=18):
    t = np.arange(int(dur * SR)) / SR; f = f1 + (f0 - f1) * np.exp(-t * bend); return gain * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 4.2 / dur) * np.minimum(1, t / 0.0015)
def crack(dur, gain, lo, hi=16000):
    t = np.arange(int(dur * SR)) / SR; x = flt(rng.standard_normal(len(t)), lo, hi) * np.exp(-t * 6 / dur); return gain * x / np.abs(x).max()
def growl(f, dur, gain, ratio=1.41, idx=5, drop=0.6):
    """FM buzz: an electrical edge without the falling 'pew'."""
    t = np.arange(int(dur * SR)) / SR; g = f * (1 - (1 - drop) * t / dur); ph = 2 * np.pi * np.cumsum(g) / SR; return gain * np.sin(ph + idx * np.exp(-t * 5 / dur) * np.sin(ph * ratio)) * np.exp(-t * 5 / dur)
def mix(*layers, drive=1.8, peak=0.92, pres=1.6):
    n = max(int(at * SR) + len(x) for at, x in layers); y = np.zeros(n)
    for at, x in layers: i = int(at * SR); y[i:i + len(x)] += x
    y = np.tanh((0.8 * y + pres * flt(y, 900)) * drive)  # presence, so small speakers still get the punch
    f = min(n, 1200); y[-f:] *= np.linspace(1, 0, f); return peak * y / np.abs(y).max()
S, I = 'sci-fi-sounds/', 'impact-sounds/'
J = lambda: rng.uniform(0.95, 1.05)
B = {}
B['pulse'] = [mix((0, crack(0.022, 0.9, 2200)), (0, thump(260 * J(), 62, 0.15, 1.1, 34)), (0, rec(f'{S}explosionCrunch_00{i}', 0.17, 0.75, 1.5 * J(), 180, 7000, 0.05)), (0.002, growl(310 * J(), 0.09, 0.4)), (0.004, rec(f'{I}impactPlate_light_00{i}', 0.1, 0.2, 1.1, 900, None, 0.03))) for i in range(5)]
B['foe'] = [mix((0, crack(0.016, 0.5, 2600)), (0, growl(190 * J(), 0.13, 0.9, 2.02, 7)), (0, rec(f'{S}laserSmall_00{i}', 0.16, 0.5, 0.62, 200, 4200, 0.06)), drive=1.4) for i in range(3)]
B['cannon'] = [mix((0, crack(0.13, 0.9, 900)), (0, thump(200, 46, 0.45, 1.0, 14)), (0, rec(f'{S}explosionCrunch_00{i}', 0.8, 1.0, 0.82, 40, 6000, 0.24)), (0.01, growl(140, 0.3, 0.4)), (0.05, rec(f'{I}impactPlate_heavy_00{i}', 0.5, 0.35, 0.7, 150, None, 0.14)), drive=2.3) for i in range(2)]
B['rail'] = [mix((0, crack(0.03, 1.2, 3000)), (0, thump(300, 45, 0.4, 1.1, 26)), (0, rec(f'{S}forceField_00{i}', 0.6, 0.55, 1.7, 500, None, 0.16)), (0.004, growl(620, 0.24, 0.6, 1.5, 9, 0.3)), (0.02, rec(f'{I}impactMetal_heavy_00{i}', 0.45, 0.4, 1.3, 400, None, 0.13)), drive=2.2) for i in range(2)]
B['missile'] = [mix((0, thump(150, 50, 0.22, 1.0)), (0, crack(0.03, 0.5, 1200)), (0, rec(f'{S}thrusterFire_00{i}', 0.75, 0.9, 1.25, 120, 8000, 0.26)), (0, rec(f'{I}impactPlate_medium_00{i}', 0.14, 0.4, 1, 300, None, 0.04))) for i in range(3)]
B['flak'] = [mix((0, crack(0.03, 1.0, 1500)), (0, thump(230, 48, 0.26, 1.3, 22)), (0, rec(f'{S}explosionCrunch_00{i + 2}', 0.4, 1.0, 1.12, 90, 8000, 0.11)), (0.09, rec(f'{I}impactMetal_light_00{i}', 0.16, 0.25, 0.9, 600, None, 0.05)), drive=2.4) for i in range(2)]
B['blast'] = [mix((0, crack(0.16, 0.9, 900)), (0, thump(220, 44, 0.5, 1.0, 12)), (0, rec(f'{S}explosionCrunch_00{i + 1}', 0.7, 0.9, 0.95, 60, 7000, 0.2)), (0, rec(f'{S}forceField_00{i + 2}', 0.6, 0.5, 0.9, 200, 6000, 0.2)), (0.004, growl(170, 0.35, 0.5)), drive=2.2) for i in range(2)]
B['boom'] = [mix((0, crack(0.35, 0.8, 500, 9000)), (0, thump(130 * J(), 38, 0.7, 0.85, 9)), (0, rec(f'{S}explosionCrunch_00{i}', 1.5, 1.2, 0.78 * J(), None, 7500, 0.42)), (0.12, rec(f'{I}impactPlate_heavy_00{i}', 0.6, 0.22, 0.62, 200, None, 0.16)), drive=2.0) for i in range(4)]
B['bigboom'] = [mix((0, crack(0.8, 0.9, 400, 8000)), (0, thump(100, 30, 1.3, 0.9, 6)), (0, rec(f'{S}lowFrequency_explosion_00{i}', 2.4, 1.1, 0.9, None, 5000, 0.8)), (0, rec(f'{S}explosionCrunch_00{i + 3}', 1.8, 1.0, 0.58, None, 7000, 0.55)), (0.2, rec(f'{I}impactMetal_heavy_00{i}', 0.9, 0.2, 0.5, 150, None, 0.25)), drive=2.1) for i in range(2)]
B['hit'] = [mix((0, crack(0.01, 0.7, 3000)), (0, rec(f'{I}impactMetal_medium_00{i}', 0.13, 1.0, 1.15 * J(), 350, None, 0.035)), (0, thump(320, 110, 0.06, 0.7, 40)), drive=1.6) for i in range(5)]
B['crit'] = [mix((0, crack(0.014, 0.8, 3200)), (0, rec(f'{I}impactPlate_heavy_00{i}', 0.3, 1.0, 1.3, 300, None, 0.08)), (0, thump(260, 70, 0.12, 0.9, 30)), (0.03, rec(f'{I}impactBell_heavy_00{i}', 0.3, 0.25, 1.9, 900, None, 0.09))) for i in range(3)]
B['kill'] = [mix((0, thump(190, 52, 0.22, 0.8, 16)), (0, rec(f'{I}impactPlate_heavy_00{i}', 0.45, 0.9, 0.78, 120, None, 0.12)), (0.045, rec(f'{I}impactMetal_heavy_00{i}', 0.45, 0.6, 1.0, 300, None, 0.12)), drive=2.0) for i in range(3)]
B['hurt'] = [mix((0, thump(180, 55, 0.18, 1.0)), (0, rec(f'{I}impactPunch_heavy_00{i}', 0.25, 0.8, 0.9, None, 5000, 0.08)), (0, rec(f'{I}impactPlate_medium_00{i}', 0.25, 0.7, 0.8, 200, None, 0.07))) for i in range(3)]
out, total = {}, 0
for k, v in B.items():
    out[k] = []
    for y in v:
        p = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '80k', '-f', 'mp3', '-write_xing', '1', '-'], input=y.astype(np.float32).tobytes(), capture_output=True)
        assert p.returncode == 0, p.stderr; out[k].append(base64.b64encode(p.stdout).decode())
    y = v[0]; F = np.abs(np.fft.rfft(y)) ** 2; f = np.fft.rfftfreq(len(y), 1 / SR); print(f'{k:8} x{len(v)} {len(y)/SR:.2f}s peak@{np.argmax(np.abs(y))/SR*1000:.0f}ms rms {np.sqrt(np.mean(y[:int(.1*SR)]**2)):.2f} low {F[f<150].sum()/F.sum():.0%} mid {F[(f>=150)&(f<2000)].sum()/F.sum():.0%} high {F[f>=2000].sum()/F.sum():.0%}')
json.dump(out, open(OUT, 'w')); print(os.path.getsize(OUT) // 1024, 'KB')

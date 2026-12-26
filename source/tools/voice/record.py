"""Records the lines with Kokoro-82M (Apache 2.0): python record.py lines.json model.onnx voices.bin out.json
Needs: pip install kokoro-onnx soundfile, and ffmpeg."""
import base64, json, re, subprocess, sys, tempfile, os
from concurrent.futures import ThreadPoolExecutor
import numpy as np, soundfile as sf, kokoro_onnx
lines, model, voices, out = json.load(open(sys.argv[1])), *sys.argv[2:5]
k = kokoro_onnx.Kokoro(model, voices); V = k.get_voice_style
WREN = V('bf_emma') * 0.6 + V('af_heart') * 0.4; VALE = V('bm_george') * 0.6 + V('bm_fable') * 0.4
SAY = [(r'\bImani\b', 'Imarni'), (r'\bWREN\b', 'Wren'), (r'\bLATTICE\b', 'Lattice'), (r'\bROOT\b', 'root'), (r'THE FOREMAN', 'The Foreman'), (r'THE ARBOR', 'The Arbor'), (r'MAGPIE', 'Magpie')]
def pace(l):
    # orders are clipped, remarks are easy: one speed for everything is what sounds like a machine
    if l['who'] == 'MAGPIE': return 0.94
    n = len(l['t']); return 1.08 if l['p'] >= 3 else 1.06 if n < 34 and l['p'] >= 2 else 0.97 if n > 60 else 1.02
def trim(a, th=0.006):
    i = np.where(np.abs(a) > th)[0]; return a[max(0, i[0] - 480): i[-1] + 2400] if len(i) else a
def rec(l):
    t = l['t'].replace('’', "'")
    for a, b in SAY: t = re.sub(a, b, t)
    s = pace(l)
    a, sr = k.create(t, voice=VALE if l['who'] == 'MAGPIE' else WREN, speed=s, lang='en-gb'); a = trim(a)
    fd, w = tempfile.mkstemp('.wav'); os.close(fd); sf.write(w, a, sr)
    fx = 'highpass=f=380,lowpass=f=3600,acompressor=threshold=-22dB:ratio=5:attack=4:release=90,volume=3dB,asoftclip=type=tanh' if l['who'] == 'MAGPIE' else 'highpass=f=85,equalizer=f=220:t=q:w=1:g=1.5,equalizer=f=3200:t=q:w=1.2:g=1.5,deesser=i=0.25,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120,aecho=0.9:0.6:13|21:0.1|0.06'
    mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-i', w, '-af', fx + ',loudnorm=I=-17:TP=-1.5:LRA=11,aresample=24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '40k', '-write_xing', '0', '-map_metadata', '-1', '-f', 'mp3', '-'], capture_output=True, check=True).stdout; os.unlink(w)
    return l['who'] + '|' + l['t'], base64.b64encode(mp3).decode(), len(a) / sr
old = json.load(open(out)) if os.path.exists(out) else {}   # only new lines are recorded; delete the file to redo them all
key = lambda l: l['who'] + '|' + l['t']
with ThreadPoolExecutor(2) as ex: r = list(ex.map(rec, [l for l in lines if key(l) not in old]))
old.update({a: b for a, b, _ in r})
json.dump({key(l): old[key(l)] for l in lines}, open(out, 'w'), separators=(',', ':'), ensure_ascii=False)
odd = [(a, round(d, 1)) for a, _, d in r if not 0.028 < d / len(a.split('|')[1]) < 0.13]
print(len(r), 'lines', round(sum(x[2] for x in r)), 'seconds', round(os.path.getsize(out) / 1e6, 2), 'MB', 'odd lengths:', odd)

"""Sound for a series reel: the reference soundtrack (first 20 s) + this reel's own hit effects -> audio/mix.wav"""
import numpy as np, wave, os, subprocess
SR, DUR = 48000, 20.0
N = int(SR * DUR); rng = np.random.default_rng(7)
HERE = os.path.dirname(os.path.abspath(__file__))
ref = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(HERE, '..', 'template', 'ref20.wav'), '-f', 's16le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout, '<i2').reshape(-1, 2) / 32768
L = np.zeros(N); Rt = np.zeros(N); n = min(N, len(ref)); L[:n] += ref[:n, 0]; Rt[:n] += ref[:n, 1]
def put(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= N: return
    sig = sig[:N - i]; L[i:i + len(sig)] += sig * gain * (1 - max(0, pan)); Rt[i:i + len(sig)] += sig * gain * (1 + min(0, pan))
def env(n, a, d): tt = np.arange(n) / SR; return np.minimum(1, tt / max(a, 1e-4)) * np.exp(-tt / d)
def lp(x, k):
    y = np.zeros_like(x); acc = 0.0
    for i, v in enumerate(x): acc += k * (v - acc); y[i] = acc
    return y
def whoosh(dur, up=True):
    n = int(dur * SR); x = rng.standard_normal(n); out = np.zeros(n); acc = 0.0
    for i in range(n): u = i / n; k = .02 + .25 * (u if up else 1 - u); acc += k * (x[i] - acc); out[i] = acc
    return out * np.sin(np.pi * np.linspace(0, 1, n)) ** 1.5
def shimmer(dur, f0=1200):
    n = int(dur * SR); tt = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * f0 * (1 + k * .37) * tt) * np.exp(-tt * (3 + k)) * (1 + np.sin(2 * np.pi * (9 + k) * tt)) * .5 for k in range(8))
    return s / 6 * np.minimum(1, tt / .02)
def impact():
    n = int(.9 * SR); tt = np.arange(n) / SR
    return np.sin(2 * np.pi * (40 + 120 * np.exp(-tt * 25)) * tt) * env(n, .002, .22) * .9 + rng.standard_normal(n) * env(n, .0005, .045) * .55
G = .45   # effects sit under the soundtrack
for tc in (.7, 3.1, 5.15):
    put(whoosh(.75), tc, .3 * G, .3); put(shimmer(.9, 800), tc + .05, .25 * G, .35); put(whoosh(.5, False), tc + .68, .3 * G)
for th in (2.55, 4.55, 7.05):
    put(whoosh(.22), th - .2, .3 * G); put(impact(), th, .9 * G)
    for k in range(6):
        m = int(.08 * SR); put(lp(rng.standard_normal(m), .5) * env(m, .001, .02), th + .12 + k * .08, .3 * G * np.exp(-k * .25), rng.uniform(-.5, .5))
put(whoosh(.35), 8.0, .35 * G, .3)
m = int(.3 * SR); put(lp(rng.standard_normal(m), .12) * env(m, .01, .08) * 2, 8.38, .5 * G)
put(impact(), 8.55, 1.0 * G); put(whoosh(1.0, False), 8.6, .4 * G, .5)
tt = np.arange(int(2.4 * SR)) / SR
put(sum(np.sin(2 * np.pi * f * tt) * np.exp(-tt * 1.6) * g for f, g in [(880, .5), (1318.5, .3), (1760, .2)]), 17.85, .3 * G)
for k in range(10):
    m = int(.05 * SR); put(rng.standard_normal(m) * env(m, .0005, .01), 17.9 + k * .06, .12 * G, rng.uniform(-.6, .6))
t = np.arange(N) / SR; fade = np.clip((DUR - .1 - t) / 1.0, 0, 1); L *= fade; Rt *= fade
mix = np.stack([L, Rt], 1); mix /= max(1e-9, np.abs(mix).max()) / .89
os.makedirs('audio', exist_ok=True)
with wave.open('audio/mix.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote audio/mix.wav')

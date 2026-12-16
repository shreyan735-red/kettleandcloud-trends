"""Synthesised sound for the 10 s Discipline reel -> audio/mix.wav (48 kHz stereo)."""
import numpy as np, wave, os

SR, DUR = 48000, 10.0
N = int(SR * DUR)
rng = np.random.default_rng(4)
L = np.zeros(N); Rt = np.zeros(N)

def put(sig, t, gain=1.0, pan=0.0):
    i = int(t * SR); sig = sig[: max(0, N - i)]
    L[i:i + len(sig)] += sig * gain * (1 - max(0, pan)); Rt[i:i + len(sig)] += sig * gain * (1 + min(0, pan))

def env(n, a, d):  # attack/decay envelope in seconds
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)

def lp(x, k):  # cheap one-pole low-pass
    y = np.zeros_like(x); acc = 0.0
    for i, v in enumerate(x): acc += k * (v - acc); y[i] = acc
    return y

t = np.arange(N) / SR
# --- dark pad: A minor drone, slow swell, brightens at the summit
pad = np.zeros(N)
for f, g in [(55, .5), (110, .35), (164.8, .18), (220, .12), (261.6, .08)]:
    pad += g * np.sin(2 * np.pi * f * t + np.sin(2 * np.pi * .13 * t) * 1.5)
lift = np.clip((t - 7.2) / 1.8, 0, 1)
for f, g in [(329.6, .1), (440, .08), (523.3, .06), (659.3, .05)]:
    pad += g * lift * np.sin(2 * np.pi * f * t)
pad *= np.clip(t / .4, 0, 1) * (1 - np.clip((t - 9.5) / .5, 0, 1)) * .16
L += pad; Rt += pad
# slow heartbeat pulse under the climb
for k, tb in enumerate(np.arange(0.0, 7.0, 0.8)):
    n = int(.35 * SR); tt = np.arange(n) / SR
    kick = np.sin(2 * np.pi * (48 + 40 * np.exp(-tt * 30)) * tt) * env(n, .004, .12)
    put(kick, tb, .32)

# --- footsteps: the engine plants a foot each time progress crosses k + .5
S_KEYS = [(0, 0), (1.2, 3, 'lin'), (2.1, 4.5, 'out'), (2.95, 4.5), (4.3, 7.5), (5.05, 7.5), (6.1, 10.5), (7.05, 10.5), (9.35, 16.5), (10, 16.5)]
E = {'lin': lambda x: x, 'out': lambda x: 1 - (1 - x) ** 2, 'io': lambda x: 2 * x * x if x < .5 else 1 - (-2 * x + 2) ** 2 / 2}
def sD(x):
    if x <= S_KEYS[0][0]: return S_KEYS[0][1]
    for i in range(1, len(S_KEYS)):
        if x <= S_KEYS[i][0]:
            t0, v0 = S_KEYS[i - 1][:2]; t1, v1 = S_KEYS[i][:2]; e = S_KEYS[i][2] if len(S_KEYS[i]) > 2 else 'io'
            return v0 + (v1 - v0) * E[e]((x - t0) / (t1 - t0))
    return S_KEYS[-1][1]
prev = sD(0)
for f in range(1, 300):
    cur = sD(f / 30)
    if np.floor(cur - .5) > np.floor(prev - .5):
        n = int(.08 * SR); tap = lp(rng.standard_normal(n), .25) * env(n, .001, .018)
        tap += np.sin(2 * np.pi * 140 * np.arange(n) / SR) * env(n, .001, .03) * .6
        put(tap, f / 30, .22, pan=rng.uniform(-.2, .2))
    prev = cur

def whoosh(dur, up=True):
    n = int(dur * SR); x = rng.standard_normal(n); out = np.zeros(n); acc = 0.0
    for i in range(n):
        u = i / n; k = .02 + .25 * (u if up else 1 - u); acc += k * (x[i] - acc); out[i] = acc
    return out * np.sin(np.pi * np.linspace(0, 1, n)) ** 1.5
def shimmer(dur, f0=1200):
    n = int(dur * SR); tt = np.arange(n) / SR; s = np.zeros(n)
    for k in range(8):
        f = f0 * (1 + k * .37) * rng.uniform(.97, 1.03)
        s += np.sin(2 * np.pi * f * tt) * np.exp(-tt * (3 + k)) * (1 + np.sin(2 * np.pi * (9 + k) * tt)) * .5
    return s / 6 * np.minimum(1, tt / .02)
def impact():
    n = int(.9 * SR); tt = np.arange(n) / SR
    boom = np.sin(2 * np.pi * (40 + 120 * np.exp(-tt * 25)) * tt) * env(n, .002, .22)
    crack = rng.standard_normal(n) * env(n, .0005, .045)
    return boom * .9 + crack * .55
def glass():
    n = int(.8 * SR); tt = np.arange(n) / SR; s = np.zeros(n)
    for _ in range(24):
        i = int(rng.uniform(0, .35) * SR); m = int(.12 * SR); f = rng.uniform(2500, 7000)
        g = np.sin(2 * np.pi * f * np.arange(m) / SR) * env(m, .0005, .03)
        s[i:i + m] += g[: n - i]
    return s * .25

# --- the two casts (charge, stream, puff)
for tc in (.7, 3.1):
    put(whoosh(.75, True), tc, .35, pan=.3)
    put(shimmer(.9, 700), tc + .05, .28, pan=.35)
    put(whoosh(.5, False), tc + .68, .35)
# --- the donut: a sugary sparkle while it floats, then the uppercut splats it into crumbs
put(shimmer(1.0, 1500), 1.5, .18, pan=-.2)
put(whoosh(.25, True), 2.32, .4); put(impact(), 2.55, .85)
m = int(.35 * SR); splat = lp(rng.standard_normal(m), .15) * env(m, .002, .07) * 2
put(splat, 2.56, .5)
for k in range(8):
    m = int(.06 * SR); put(lp(rng.standard_normal(m), .5) * env(m, .001, .015), 2.7 + k * .09 + rng.uniform(0, .05), .25 * np.exp(-k * .2), pan=rng.uniform(-.5, .5))
# --- the pillow fort puffs up, then the kick: soft thumps and feathers
n = int(.5 * SR); puff = lp(rng.standard_normal(n), .03) * np.sin(np.pi * np.linspace(0, 1, n)) * 3
put(puff, 3.8, .4)
put(whoosh(.22, True), 4.36, .35); put(impact(), 4.55, .9)
for k in range(6):
    m = int(.18 * SR); tt = np.arange(m) / SR
    thump = np.sin(2 * np.pi * (90 + 40 * np.exp(-tt * 20)) * tt) * env(m, .004, .05)
    put(thump, 4.7 + k * .12 + rng.uniform(0, .05), .4 * np.exp(-k * .2), pan=rng.uniform(-.5, .5))
put(shimmer(1.4, 2600), 4.6, .08)
# --- comfort leaps in with a blanket, it lands over grind, he bursts out and charges
put(whoosh(.35, True), 6.0, .4, pan=.3)
n = int(.3 * SR); fl = lp(rng.standard_normal(n), .12) * env(n, .01, .08) * 2
put(fl, 6.33, .5)
put(whoosh(.2, True), 6.4, .4); put(impact(), 6.5, .95)
put(whoosh(1.0, False), 6.55, .45, pan=.5)
# --- summit swell + chime
put(whoosh(1.6, True), 7.4, .25)
n = int(2.2 * SR); tt = np.arange(n) / SR
chime = sum(np.sin(2 * np.pi * f * tt) * np.exp(-tt * 1.6) * g for f, g in [(880, .5), (1318.5, .3), (1760, .2)])
put(chime, 8.75, .3)

mix = np.stack([L, Rt], 1)
mix /= max(1e-9, np.abs(mix).max()) / .89
os.makedirs('audio', exist_ok=True)
with wave.open('audio/mix.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote audio/mix.wav')

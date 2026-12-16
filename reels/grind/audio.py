"""Music + sound for the 20 s GRIND vs COMFORT reel -> audio/mix.wav (48 kHz stereo). Everything is synthesised here."""
import numpy as np, wave, os

SR, DUR = 48000, 20.0
N = int(SR * DUR)
rng = np.random.default_rng(4)
L = np.zeros(N); Rt = np.zeros(N)
t = np.arange(N) / SR

def put(sig, at, gain=1.0, pan=0.0, bus=None):
    i = int(at * SR)
    if i >= N: return
    sig = sig[: N - i]
    (bus[0] if bus else L)[i:i + len(sig)] += sig * gain * (1 - max(0, pan))
    (bus[1] if bus else Rt)[i:i + len(sig)] += sig * gain * (1 + min(0, pan))
def env(n, a, d):
    tt = np.arange(n) / SR
    return np.minimum(1, tt / max(a, 1e-4)) * np.exp(-tt / d)
def lp(x, k):
    y = np.zeros_like(x); acc = 0.0; ks = np.broadcast_to(np.asarray(k, float), x.shape)
    for i, v in enumerate(x): acc += ks[i] * (v - acc); y[i] = acc
    return y
def mtof(m): return 440 * 2 ** ((m - 69) / 12)

# ================= MUSIC =================
ML = np.zeros(N); MR = np.zeros(N); MB = (ML, MR)
BEAT = .6; BAR = 4 * BEAT; DROP = 9.05; T0 = DROP - 4 * BAR   # bars land on the drop
CHORDS = [(57, [57, 60, 64]), (53, [53, 57, 60]), (48, [55, 60, 64]), (55, [55, 59, 62])]   # Am F C G
def chord_at(x): return CHORDS[int(np.floor((x - T0) / BAR)) % 4]
def piano(f, n, g=1.0):
    tt = np.arange(n) / SR
    return g * (np.sin(2*np.pi*f*tt) + .45*np.sin(2*np.pi*2*f*tt)*np.exp(-tt*3) + .2*np.sin(2*np.pi*3*f*tt)*np.exp(-tt*5)) * env(n, .004, .55)
def kick(g=1.0):
    n = int(.35 * SR); tt = np.arange(n) / SR
    return g * np.sin(2*np.pi*(45 + 110*np.exp(-tt*28))*tt) * env(n, .002, .16)
def clap(g=1.0):
    n = int(.25 * SR); x = rng.standard_normal(n); x = x - lp(x, .15)
    e = env(n, .001, .06) + .6 * np.concatenate([np.zeros(int(.012*SR)), env(n - int(.012*SR), .001, .03)])
    return g * x * e
def hat(open_=False, g=1.0):
    n = int((.3 if open_ else .06) * SR); x = rng.standard_normal(n); x = x - lp(x, .5)
    return g * x * env(n, .001, .12 if open_ else .018)
def crash(g=1.0):
    n = int(2.5 * SR); x = rng.standard_normal(n); x = x - lp(x, .3)
    return g * x * env(n, .002, .7)

# intro + build (until the drop): piano arpeggios, a soft kick, hats come in
for k in range(int((DROP - 0) / (BEAT / 2)) + 2):
    at = DROP - (k + 1) * BEAT / 2
    if at < 0: continue
    root, ch = chord_at(at + .001); step = int(round((at - T0) / (BEAT / 2))) % 8
    note = (ch + [n + 12 for n in ch])[[0, 1, 2, 3, 4, 2, 3, 1][step]]
    put(piano(mtof(note + 12), int(1.2 * SR), .5), at, .22, pan=(-.2 if step % 2 else .2), bus=MB)
for b in np.arange(T0, DROP - .01, BAR):           # pad + low piano on each bar
    root, ch = chord_at(b + .001)
    if b + BAR < 0: continue
    for n in ch: put(piano(mtof(n), int(2.6 * SR), .7), max(0, b), .16, bus=MB)
    put(piano(mtof(root - 12), int(2.6 * SR), 1), max(0, b), .2, bus=MB)
for x in np.arange(T0, DROP - .01, BEAT):
    if x < 0: continue
    beat_i = int(round((x - T0) / BEAT)) % 4
    if beat_i in (0, 2): put(kick(), x, .5 if x < 5 else .7, bus=MB)
    if x > 3.0: put(hat(), x + BEAT / 2, .18, pan=.3, bus=MB)
    if x > 5.0 and beat_i in (1, 3): put(clap(), x, .35, bus=MB)
# riser + snare roll into the drop
n = int((DROP - 7.6) * SR); tt = np.arange(n) / SR; x = rng.standard_normal(n)
riser = (x - lp(x, .02 + .4 * tt / tt[-1])) * (tt / tt[-1]) ** 2
put(riser, 7.6, .35, bus=MB)
for k, at in enumerate(np.arange(8.0, DROP, .075)): put(clap(), at, .08 + .25 * k / 14, bus=MB)
# the drop: four-on-the-floor, claps, open hats, bass, a heroic lead until the summit
END = 16.85
for x in np.arange(DROP, END, BEAT):
    beat_i = int(round((x - T0) / BEAT)) % 4
    put(kick(), x, .95, bus=MB)
    if beat_i in (1, 3): put(clap(), x, .55, bus=MB)
    put(hat(True), x + BEAT / 2, .22, pan=.35, bus=MB); put(hat(), x + BEAT / 4, .12, pan=-.3, bus=MB); put(hat(), x + 3 * BEAT / 4, .12, pan=-.3, bus=MB)
for x in np.arange(DROP, END, BEAT / 2):            # bass: driving 8ths on the chord root
    root, ch = chord_at(x + .001); n = int(.28 * SR); tt = np.arange(n) / SR
    f = mtof(root - 12); s = np.sign(np.sin(2*np.pi*f*tt)) * .5 + np.sin(2*np.pi*f*tt)
    put(lp(s, .12) * env(n, .005, .18), x, .5, bus=MB)
for b in np.arange(DROP, END, BAR):                 # chords on every bar (stabbed)
    root, ch = chord_at(b + .001)
    for k in range(4):
        for n_ in ch: put(piano(mtof(n_ + 12), int(.5 * SR), .8), b + k * BEAT + (BEAT / 2 if k % 2 else 0), .12, bus=MB)
LEAD = [(0, 76, 1), (1, 76, .5), (1.5, 79, .5), (2, 81, 1.5), (4, 77, 1), (5, 76, .5), (5.5, 74, .5), (6, 72, 2), (8, 72, 1), (9, 74, .5), (9.5, 76, .5),
        (10, 79, 1.5), (12, 79, 1), (13, 81, .5), (13.5, 83, .5), (14, 84, 2)]
for rep in range(2):
    for b0, m, d in LEAD:
        at = DROP + (rep * 16 + b0) * BEAT
        if at >= END: continue
        n = int(d * BEAT * SR); tt = np.arange(n) / SR; f = mtof(m)
        saw = sum(np.sin(2*np.pi*f*h*tt + .003 * np.sin(2*np.pi*5.5*tt)) / h for h in range(1, 7))
        put(lp(saw, .25) * np.minimum(1, tt / .02) * np.exp(-tt * .6) * np.minimum(1, (n - np.arange(n)) / (SR * .04)), at, .12, pan=.1, bus=MB)
# summit: final big chord + crash, ringing out
WIN = 17.0
for n_ in [45, 57, 60, 64, 69, 72, 76]: put(piano(mtof(n_), int(3.2 * SR), 1), WIN, .2, bus=MB)
put(kick(1.2), WIN, .9, bus=MB); put(crash(), WIN, .4, bus=MB)
pad = sum(g * np.sin(2*np.pi*mtof(n_)*t) for n_, g in [(57, .4), (60, .3), (64, .3), (69, .2)])
pad *= np.clip((t - WIN) / .6, 0, 1) * .05; ML += pad; MR += pad
# music sits under the effects: gentle sidechain on each hit
duck = np.ones(N)
for at in [2.55, 4.55, 7.3, DROP]:
    i = int(at * SR); n = int(.35 * SR); duck[i:i + n] *= 1 - .5 * np.exp(-np.arange(n) / (SR * .12))
L += ML * duck * .9; Rt += MR * duck * .9

# ================= SOUND EFFECTS =================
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
    return np.sin(2 * np.pi * (40 + 120 * np.exp(-tt * 25)) * tt) * env(n, .002, .22) * .9 + rng.standard_normal(n) * env(n, .0005, .045) * .55

# footsteps from the gait: a foot lands whenever progress crosses k + .5
S_KEYS = [(0, 0), (1.2, 3, 'lin'), (2.1, 4.5, 'out'), (2.95, 4.5), (4.3, 7.5), (5.05, 7.5), (6.2, 10.5), (7.55, 10.5), (8.6, 13.5), (9.6, 13.5), (10.3, 15.5, 'in'), (15.4, 29.5, 'lin'), (16.6, 31.5, 'out'), (20, 31.5)]
E = {'lin': lambda x: x, 'out': lambda x: 1 - (1 - x) ** 2, 'in': lambda x: x * x, 'io': lambda x: 2 * x * x if x < .5 else 1 - (-2 * x + 2) ** 2 / 2}
def sD(x):
    if x <= 0: return 0
    for i in range(1, len(S_KEYS)):
        if x <= S_KEYS[i][0]:
            t0, v0 = S_KEYS[i - 1][:2]; t1, v1 = S_KEYS[i][:2]; e = S_KEYS[i][2] if len(S_KEYS[i]) > 2 else 'io'
            return v0 + (v1 - v0) * E[e]((x - t0) / (t1 - t0))
    return S_KEYS[-1][1]
prev = 0
for f in range(1, int(DUR * 30)):
    cur = sD(f / 30)
    if np.floor(cur - .5) > np.floor(prev - .5):
        n = int(.08 * SR); tap = lp(rng.standard_normal(n), .25) * env(n, .001, .018) + np.sin(2 * np.pi * 140 * np.arange(n) / SR) * env(n, .001, .03) * .6
        put(tap, f / 30, .2, pan=rng.uniform(-.2, .2))
    prev = cur

# the three casts
for tc in (.7, 3.1, 5.4):
    put(whoosh(.75, True), tc, .3, pan=.3); put(shimmer(.9, 700), tc + .05, .25, pan=.35); put(whoosh(.5, False), tc + .68, .3)
# donut: sugary sparkle, uppercut, splat and crumbs
put(shimmer(1.0, 1500), 1.5, .15, pan=-.2)
put(whoosh(.25, True), 2.32, .35); put(impact(), 2.55, .85)
m = int(.35 * SR); put(lp(rng.standard_normal(m), .15) * env(m, .002, .07) * 2, 2.56, .5)
for k in range(8):
    m = int(.06 * SR); put(lp(rng.standard_normal(m), .5) * env(m, .001, .015), 2.7 + k * .09, .22 * np.exp(-k * .2), pan=rng.uniform(-.5, .5))
# pillow fort: soft puff, kick, pillow thumps and feathers
n = int(.5 * SR); put(lp(rng.standard_normal(n), .03) * np.sin(np.pi * np.linspace(0, 1, n)) * 3, 3.8, .4)
put(whoosh(.22, True), 4.36, .3); put(impact(), 4.55, .9)
for k in range(6):
    m = int(.18 * SR); tt = np.arange(m) / SR
    put(np.sin(2 * np.pi * (90 + 40 * np.exp(-tt * 20)) * tt) * env(m, .004, .05), 4.7 + k * .12, .4 * np.exp(-k * .2), pan=rng.uniform(-.5, .5))
put(shimmer(1.4, 2600), 4.6, .07)
# bed: the alarm rings until the punch, wood cracks
n = int((7.3 - 6.2) * SR); tt = np.arange(n) / SR
ring = np.sign(np.sin(2 * np.pi * 2300 * tt)) * (np.sin(2 * np.pi * 16 * tt) > 0) * .25
put(lp(ring, .5), 6.2, .12, pan=.4)
put(whoosh(.22, True), 7.1, .3); put(impact(), 7.3, .95)
for k in range(5):
    m = int(.1 * SR); put(lp(rng.standard_normal(m), .6) * env(m, .0005, .02), 7.32 + k * .05, .45 * np.exp(-k * .3), pan=rng.uniform(-.4, .4))
# blanket finisher on the drop
put(whoosh(.35, True), 8.55, .35, pan=.3)
n = int(.3 * SR); put(lp(rng.standard_normal(n), .12) * env(n, .01, .08) * 2, 8.88, .5)
put(impact(), DROP, 1.0); put(whoosh(1.0, False), DROP + .05, .4, pan=.5)
# sprint whoosh and the summit
put(whoosh(1.4, True), 14.2, .2)
n = int(2.4 * SR); tt = np.arange(n) / SR
put(sum(np.sin(2 * np.pi * f * tt) * np.exp(-tt * 1.6) * g for f, g in [(880, .5), (1318.5, .3), (1760, .2)]), WIN + .05, .25)
for k in range(10):   # confetti pops
    m = int(.05 * SR); put(rng.standard_normal(m) * env(m, .0005, .01), WIN + .1 + k * .06 + rng.uniform(0, .04), .12, pan=rng.uniform(-.6, .6))

fade = np.clip((DUR - .1 - t) / .9, 0, 1); L *= fade; Rt *= fade
mix = np.stack([L, Rt], 1)
mix /= max(1e-9, np.abs(mix).max()) / .89
os.makedirs('audio', exist_ok=True)
with wave.open('audio/mix.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote audio/mix.wav')

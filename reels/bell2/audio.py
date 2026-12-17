"""Sound for The Bell, part 2: local narration + synthesised music, bells, ambience and foley -> audio/mix.wav"""
import numpy as np, wave, subprocess
SR, DUR = 48000, 58.0
N = int(SR * DUR); rng = np.random.default_rng(9)
L = np.zeros(N); Rr = np.zeros(N); t = np.arange(N) / SR
def put(sig, at, g=1.0, pan=0.0):
    i = int(at * SR)
    if i >= N: return
    sig = sig[:N - i]; L[i:i+len(sig)] += sig * g * (1 - max(0, pan)); Rr[i:i+len(sig)] += sig * g * (1 + min(0, pan))
def env(n, a, d): tt = np.arange(n) / SR; return np.minimum(1, tt / max(a, 1e-4)) * np.exp(-tt / d)
def lp(x, k):
    y = np.empty_like(x); a = 0.0
    for i, v in enumerate(x): a += k * (v - a); y[i] = a
    return y
def win(a, b, f=.4): return np.clip((t - a) / f, 0, 1) * np.clip((b - t) / f, 0, 1)
vo = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', 'audio/vo.wav', '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout, '<i2') / 32768
vpad = np.zeros(N); vpad[:min(N, len(vo))] = vo[:N]
duck = np.convolve(np.abs(vpad), np.ones(4800) / 4800, 'same'); duck = 1 - .6 * np.clip(duck / .05, 0, 1)
# music: a music-box motif for the recap, then a low drone that tightens toward the reveal
def box(f, n):
    tt = np.arange(n) / SR; return (np.sin(2*np.pi*f*tt) + .3*np.sin(2*np.pi*2*f*tt) + .12*np.sin(2*np.pi*3.01*f*tt)) * env(n, .003, .45)
mel = [76, 72, 69, 72, 76, None, 74, 71, 67, None, 69, 72, 71, None, 69, None]
at, k = 0.0, 0
while at < 9.6:
    m = mel[k % 16]
    if m: put(box(440 * 2 ** ((m - 69) / 12), int(1.6 * SR)) * duck[int(at * SR)], at, .14)
    at += .45; k += 1
drone = sum(g * np.sin(2*np.pi*f*t + np.sin(2*np.pi*.2*t)) for f, g in [(55, .6), (82.4, .35), (77.8, .3), (110, .12)])
tension = win(10, 46.5, 1.2) * (1 + 1.2 * win(24.8, 36.6, 1.5) + 2.2 * win(36.7, 46.4, .6)) + 1.4 * win(46.4, 55.6, .6)
mus = drone * tension * .055
for bt in np.arange(32.2, 46.4, .7):      # heartbeat from the names to the slam
    n = int(.35 * SR); tt = np.arange(n) / SR; b = np.sin(2*np.pi*(48 + 40*np.exp(-tt*30))*tt) * env(n, .004, .12); put(b, bt, .35); put(b, bt + .22, .22)
L += mus * duck; Rr += mus * duck
# bells
def bellsnd(f0, dur=3.4):
    n = int(dur * SR); tt = np.arange(n) / SR
    return sum(g * np.sin(2*np.pi*f0*r*tt) * np.exp(-tt * d) for r, g, d in [(.5, .5, .8), (1, 1, 1.1), (1.19, .45, 1.6), (1.5, .35, 1.9), (2, .3, 2.4), (2.74, .18, 3.5), (3.76, .1, 4.5)]) * np.minimum(1, tt / .002)
for at, f in [(2.75, 196), (5.35, 185), (5.95, 185), (8.2, 208), (8.75, 208), (9.3, 208)]: put(lp(bellsnd(f), .35), at, .35)   # recap: a little muffled
for k in range(6): put(bellsnd(165, 2.0) * .5, 22.4 + k * 1.5, .22)                     # the bell still swinging, nobody pulling it
n = int(3.0 * SR); tt = np.arange(n) / SR; put(bellsnd(110, 5.0), 51.6, .5)              # one deep toll in the dark
# ambience: morning birds outdoors, wind up in the belfry, crickets at night
def chirp(a, g):
    n = int(.12 * SR); tt = np.arange(n) / SR; put(np.sin(2*np.pi*(3200 + 900*np.sin(tt*60))*tt) * env(n, .005, .04), a, g, pan=rng.uniform(-.6, .6))
for a in np.arange(10.1, 20.0, .9): chirp(a + rng.uniform(0, .3), .04)
wind = lp(rng.standard_normal(N), .01) * (1 + .5 * np.sin(2*np.pi*.15*t)) * (win(22.3, 46.4, .3) + win(51.6, 55.6, .3))
L += wind * .2; Rr += np.roll(wind, 5000) * .2
# foley
def step(a, g=.2): m = int(.07 * SR); put(lp(rng.standard_normal(m), .3) * env(m, .001, .02), a, g, pan=rng.uniform(-.3, .3))
def knock(a): m = int(.12 * SR); tt = np.arange(m) / SR; put(np.sin(2*np.pi*(180 + 80*np.exp(-tt*60))*tt) * env(m, .001, .03) + lp(rng.standard_normal(m), .4) * env(m, .0005, .01), a, .5)
for a in [12.9, 13.2, 13.5]: knock(a)
for a in np.arange(14.7, 17.4, .32): step(a, .16)
n = int(1.4 * SR); tt = np.arange(n) / SR                       # door creak
put(np.sin(2*np.pi*(220 + 140*np.sin(tt*3))*tt + 3*np.sin(2*np.pi*31*tt)) * np.sin(np.pi*tt/1.4) * .35, 18.6, .25)
for a in np.arange(20.2, 22.2, .22): step(a, .22)                # wooden stairs
for k in range(8): put(lp(rng.standard_normal(int(.03*SR)), .6) * env(int(.03*SR), .001, .01), 32.3 + k * .3, .08)   # wood shavings ticking
n = int(2.0 * SR); tt = np.arange(n) / SR                       # the whisper: breathy noise swell
put(lp(rng.standard_normal(n), .2) * np.sin(np.pi*tt/2.0) ** 2 * .8, 37.9, .25, pan=.4)
m = int(.4 * SR); tt = np.arange(m) / SR; put(lp(rng.standard_normal(m), .08) * env(m, .002, .12) * 2, 42.4, .3)   # rope drop
m = int(.5 * SR); tt = np.arange(m) / SR                        # the slam
put(np.sin(2*np.pi*(60 + 70*np.exp(-tt*25))*tt) * env(m, .001, .14) + lp(rng.standard_normal(m), .5) * env(m, .0005, .03), 44.95, .9)
put(echo := (lambda x: x)(np.zeros(1)), 0)
for k in range(10):                                              # lights clicking off
    m = int(.03 * SR); put(rng.standard_normal(m) * env(m, .0005, .006), 48.9 + rng.uniform(0, 1.7), .25, pan=rng.uniform(-.6, .6))
L += vpad * .95; Rr += vpad * .95
fade = np.clip((DUR - .2 - t) / 1.5, 0, 1); L *= fade; Rr *= fade
mix = np.stack([L, Rr], 1); mix /= np.abs(mix).max() / .89
with wave.open('audio/mix.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote audio/mix.wav')

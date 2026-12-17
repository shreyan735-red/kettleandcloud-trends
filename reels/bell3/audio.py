"""Sound for The Bell, part 3: local narration + synthesised music, bells, ambience and foley -> audio/mix.wav"""
import numpy as np, wave, subprocess
SR, DUR = 48000, 67.0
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
# music: recap music box, then a tightening drone that cuts dead when the rope is cut; a warm major music box once the lights come back
def box(f, n):
    tt = np.arange(n) / SR; return (np.sin(2*np.pi*f*tt) + .3*np.sin(2*np.pi*2*f*tt) + .12*np.sin(2*np.pi*3.01*f*tt)) * env(n, .003, .45)
def melody(notes, t0, t1, step, g, f=lp, k=None):
    at, i = t0, 0
    while at < t1:
        m = notes[i % len(notes)]
        if m: s_ = box(440 * 2 ** ((m - 69) / 12), int(1.6 * SR)); put((lp(s_, k) if k else s_) * duck[min(N - 1, int(at * SR))], at, g)
        at += step; i += 1
melody([76, 72, 69, 72, 76, None, 74, 71, 67, None, 69, 72, 71, None, 69, None], 0, 9.6, .45, .14)
melody([69, 72, 76, 72, 69, None, 67, 71, 74, None], 13.6, 16.6, .5, .12, k=.08)           # the town asleep: a muffled lullaby
melody([72, 76, 79, 76, 72, 74, 77, 81, 77, 74, 76, 79, 84, 79, 76, None], 42.0, 59.6, .42, .13)   # lights back on: warm, major
drone = sum(g * np.sin(2*np.pi*f*t + np.sin(2*np.pi*.2*t)) for f, g in [(55, .6), (82.4, .35), (77.8, .3), (110, .12)])
tension = win(10, 34.4, .8) * (1 + 1.0 * win(21.3, 34.4, 1.5) + 1.6 * win(30.9, 34.4, .5)) * np.clip((34.42 - t) / .02, 0, 1) + 1.8 * win(37.7, 40.0, .3) + 1.0 * win(60.4, 67, 1.2)
mus = drone * tension * .055
pad = sum(np.sin(2*np.pi*f*t) for f in [261.6, 329.6, 392.0, 523.3]) * (win(42.0, 60.2, 1.5) * .018 + win(58.2, 60.2, .4) * .02)
for bt in np.concatenate([np.arange(16.8, 30.9, .75), np.arange(30.9, 34.4, .5)]):     # heartbeat, faster before the cut
    n = int(.35 * SR); tt = np.arange(n) / SR; b = np.sin(2*np.pi*(48 + 40*np.exp(-tt*30))*tt) * env(n, .004, .12); put(b, bt, .35); put(b, bt + .22, .22)
L += (mus + pad) * duck; Rr += (mus + pad) * duck
# bells
def bellsnd(f0, dur=3.4):
    n = int(dur * SR); tt = np.arange(n) / SR
    return sum(g * np.sin(2*np.pi*f0*r*tt) * np.exp(-tt * d) for r, g, d in [(.5, .5, .8), (1, 1, 1.1), (1.19, .45, 1.6), (1.5, .35, 1.9), (2, .3, 2.4), (2.74, .18, 3.5), (3.76, .1, 4.5)]) * np.minimum(1, tt / .002)
for at in [2.1, 2.7, 3.3]: put(lp(bellsnd(208), .35), at, .35)                        # recap: three times
put(bellsnd(98, 5.0), 12.75, .45)                                                      # "ring it": one deep toll
for at in [27.3, 28.05, 28.8]: put(lp(bellsnd(196), .25), at, .3)                     # flashback: the old ringers
def far_bell(at, g):                                                                   # far away: thin, echoing
    b = lp(bellsnd(233, 4.0), .2)
    for k, (d, gg) in enumerate([(0, 1), (.31, .45), (.67, .25), (1.1, .14)]): put(b, at + d, g * gg, pan=.3 - .2 * k)
for at in [62.5, 63.7, 64.9, 66.1]: far_bell(at, .3)
# ambience: wind up in the belfry, crickets at night, birds in the morning
belfry = win(9.9, 13.5, .2) + win(16.8, 27.1, .2) + win(30.9, 41.8, .2)
wind = lp(rng.standard_normal(N), .01) * (1 + .5 * np.sin(2*np.pi*.15*t)) * belfry
L += wind * .2; Rr += np.roll(wind, 5000) * .2
def chirp(a, g):
    n = int(.12 * SR); tt = np.arange(n) / SR; put(np.sin(2*np.pi*(3200 + 900*np.sin(tt*60))*tt) * env(n, .005, .04), a, g, pan=rng.uniform(-.6, .6))
for a in np.arange(44.7, 61.0, .8): chirp(a + rng.uniform(0, .3), .045)
# foley
def step(a, g=.2): m = int(.07 * SR); put(lp(rng.standard_normal(m), .3) * env(m, .001, .02), a, g, pan=rng.uniform(-.3, .3))
def whoosh(a, d, g, k=.06): m = int(d * SR); tt = np.arange(m) / SR; put(lp(rng.standard_normal(m), k) * np.sin(np.pi * tt / d) ** 2 * 2, a, g)
def sparkle(a, d, g, n_=26):
    for k in range(n_):
        m = int(.25 * SR); tt = np.arange(m) / SR; f = rng.uniform(1800, 4200); put(np.sin(2*np.pi*f*tt) * env(m, .002, .08), a + rng.uniform(0, d), g, pan=rng.uniform(-.7, .7))
n = int(.9 * SR); tt = np.arange(n) / SR; put(lp(rng.standard_normal(n), .2) * np.sin(np.pi*tt/.9) ** 2 * .8, 6.4, .2, pan=.4)   # recap whisper
whoosh(28.9, .8, .3); sparkle(29.2, 1.2, .05)                                          # the old ringer vanishes
for nm in [23.68, 24.83, 25.97]: put(box(659.3, int(1.4 * SR)) + .5 * box(987.8, int(1.4 * SR)), nm, .09)   # one chime per name
m = int(.5 * SR); tt = np.arange(m) / SR; put(np.sin(2*np.pi*(2400 + 1800*tt)*tt) * env(m, .002, .15) * .6 + lp(rng.standard_normal(m), .5) * env(m, .001, .05), 32.4, .2)   # knife out
step(33.8, .3); step(34.05, .3); whoosh(34.15, .3, .45, .2)
m = int(.4 * SR); tt = np.arange(m) / SR; put(lp(rng.standard_normal(m), .7) * env(m, .0005, .03) * 1.5 + np.sin(2*np.pi*90*tt) * env(m, .001, .08), CUT := 34.4, .7)   # rope snaps
m = int(.3 * SR); tt = np.arange(m) / SR; put(lp(rng.standard_normal(m), .15) * env(m, .001, .06) * 1.6, 34.95, .3)   # rope hits the floor
m = int(2.3 * SR); tt = np.arange(m) / SR                                              # the scream: a rising, tearing screech
scr = np.sin(2*np.pi*(380 + 700*tt**1.5)*tt + 6*np.sin(2*np.pi*37*tt)) * .5 + lp(rng.standard_normal(m), .35) * .7
put(np.tanh(scr * 2.5) * np.clip(tt / .2, 0, 1) * np.clip((2.3 - tt) / .1, 0, 1), 37.75, .22)
m = int(2.5 * SR); tt = np.arange(m) / SR                                              # shatter: boom + glass
put(np.sin(2*np.pi*(45 + 60*np.exp(-tt*8))*tt) * env(m, .001, .6) + lp(rng.standard_normal(m), .6) * env(m, .0005, .12), 40.0, .8)
sparkle(40.0, 2.0, .07, 60); whoosh(39.6, .5, .4, .12)
for k in range(14):                                                                     # lights clicking back on
    m = int(.03 * SR); put(rng.standard_normal(m) * env(m, .0005, .006), 42.1 + rng.uniform(0, 2.2), .22, pan=rng.uniform(-.6, .6))
for i in range(3):                                                                      # doors creaking open
    n = int(1.0 * SR); tt = np.arange(n) / SR; put(np.sin(2*np.pi*(260 + 120*np.sin(tt*3 + i))*tt + 3*np.sin(2*np.pi*29*tt)) * np.sin(np.pi*tt/1.0) * .3, 44.75 + i * .35, .16, pan=-.4 + .4 * i)
for a in np.arange(46.2, 47.4, .3): step(a, .12)
for a in np.arange(51.6, 53.2, .3): step(a, .16)
put(bellsnd(65, 6.0) * .6, 62.45, .3)                                                   # low sting under the far bell
L += vpad * .95; Rr += vpad * .95
fade = np.clip((DUR - .2 - t) / 1.8, 0, 1); L *= fade; Rr *= fade
mix = np.stack([L, Rr], 1); mix /= np.abs(mix).max() / .89
with wave.open('audio/mix.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote audio/mix.wav')

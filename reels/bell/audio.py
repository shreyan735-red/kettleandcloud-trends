"""Sound for the 1-minute bell reel: local Kokoro narration + synthesised music, bells, ambience and foley -> audio/mix.wav"""
import numpy as np, wave, subprocess
SR, DUR = 48000, 60.0
N = int(SR * DUR); rng = np.random.default_rng(5)
L = np.zeros(N); Rr = np.zeros(N); t = np.arange(N) / SR

def put(sig, at, g=1.0, pan=0.0):
    i = int(at * SR); sig = sig[:max(0, N - i)]
    L[i:i+len(sig)] += sig * g * (1 - max(0, pan)); Rr[i:i+len(sig)] += sig * g * (1 + min(0, pan))
def env(n, a, d): tt = np.arange(n) / SR; return np.minimum(1, tt / max(a, 1e-4)) * np.exp(-tt / d)
def lp(x, k):
    y = np.empty_like(x); a = 0.0
    for i, v in enumerate(x): a += k * (v - a); y[i] = a
    return y
def win(a, b, fade=.4): return np.clip((t - a) / fade, 0, 1) * np.clip((b - t) / fade, 0, 1)

# --- narration
vo = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', 'audio/vo.wav', '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout, '<i2') / 32768
vpad = np.zeros(N); vpad[:min(N, len(vo))] = vo[:N]
duck = np.convolve(np.abs(vpad), np.ones(4800) / 4800, 'same'); duck = 1 - .6 * np.clip(duck / .05, 0, 1)

# --- music: music box melody (dusk + morning), dark drone at night, a heartbeat for the reveal
mus = np.zeros(N)
melody = [76, 72, 69, 72, 76, None, 74, 71, 67, None, 69, 72, 71, None, 69, None]
def box(f, n):
    tt = np.arange(n) / SR
    return (np.sin(2*np.pi*f*tt) + .3*np.sin(2*np.pi*2*f*tt) + .12*np.sin(2*np.pi*3.01*f*tt)) * env(n, .003, .45)
for start, end in [(0, 8.2), (49.9, 60)]:
    k = 0; at = start
    while at < end - .5:
        m = melody[k % len(melody)]
        if m: put(box(440 * 2 ** ((m - 69) / 12), int(1.6 * SR)) * duck[int(at * SR)], at, .16)
        at += .45; k += 1
night = win(8.24, 49.9, .6)
dark = sum(g * np.sin(2*np.pi*f*t + np.sin(2*np.pi*.2*t)) for f, g in [(55, .6), (82.4, .35), (77.8, .25), (110, .12)])
tension = 1 + 1.5 * win(20.5, 33.8, 2) + 1.2 * win(43.5, 49.5, 1)
mus += dark * night * tension * .06
pad = sum(g * np.sin(2*np.pi*f*t) for f, g in [(110, .5), (130.8, .3), (164.8, .3)]) * .045 * (1 - night)
mus += pad
L += mus * duck; Rr += mus * duck
for bt in np.arange(43.6, 49.6, .75):                       # heartbeat under "she went pale ... a hundred years ago"
    n = int(.35 * SR); tt = np.arange(n) / SR
    beat = np.sin(2*np.pi*(48 + 40*np.exp(-tt*30))*tt) * env(n, .004, .12)
    put(beat, bt, .35); put(beat, bt + .22, .22)

# --- bells
def bellsnd(f0, dur=3.4):
    n = int(dur * SR); tt = np.arange(n) / SR
    return sum(g * np.sin(2*np.pi*f0*r*tt) * np.exp(-tt * d) for r, g, d in [(.5, .5, .8), (1, 1, 1.1), (1.19, .45, 1.6), (1.5, .35, 1.9), (2, .3, 2.4), (2.74, .18, 3.5), (3.76, .1, 4.5)]) * np.minimum(1, tt / .002)
def echo(x, d=.28, g=.45, n=4):
    y = x.copy()
    for k in range(1, n + 1): s = int(d * k * SR); y[s:] += x[:len(x) - s] * g ** k
    return y
put(bellsnd(196), 2.15, .32)                                  # once
put(bellsnd(185), 9.65, .4, -.1); put(bellsnd(185), 10.25, .45, .1)   # twice
for k in range(5):                                            # the empty tower: the bell creaks as it swings
    n = int(.5 * SR); tt = np.arange(n) / SR
    creak = lp(rng.standard_normal(n), .03) * np.sin(2*np.pi*(9 + 4*tt)*tt) * env(n, .05, .2) * 3
    put(creak, 29.6 + k * 1.3, .3)
flash = lp(echo(bellsnd(175, 3.0)), .25)                      # a hundred years ago: muffled, echoing
put(flash, 47.65, .3); put(flash, 48.25, .3)
for k, at in enumerate([52.05, 52.65, 53.25]): put(bellsnd(208), at, .5, (-.2, 0, .2)[k])   # three times
put(echo(bellsnd(208, 4.0), .35, .5, 5), 53.25, .15)

# --- ambience: dusk birds, night crickets + wind, morning birds
def chirp(at, g):
    n = int(.12 * SR); tt = np.arange(n) / SR
    put(np.sin(2*np.pi*(3200 + 900*np.sin(tt*60))*tt) * env(n, .005, .04), at, g, pan=rng.uniform(-.6, .6))
for k in range(9): chirp(.2 + k * .8 + rng.uniform(0, .3), .04)
for k in range(14): chirp(49.95 + k * .7 + rng.uniform(0, .3), .05)
cr = np.sin(2*np.pi*4300*t) * (np.sin(2*np.pi*28*t) > .3) * (np.sin(2*np.pi*1.1*t) > -.2)
outdoor_night = win(8.24, 11.12, .2) + win(12.16, 13.92, .2) + win(15.2, 38.56, .2) + win(44.96, 47.2, .2)
L += cr * outdoor_night * .02; Rr += np.roll(cr, 9000) * outdoor_night * .018
wind = lp(rng.standard_normal(N), .01) * (1 + .5 * np.sin(2*np.pi*.15*t)) * outdoor_night * .5
L += wind * .25; Rr += np.roll(wind, 5000) * .25

# --- foley
def step(at, g=.2):
    m = int(.07 * SR); put(lp(rng.standard_normal(m), .3) * env(m, .001, .02), at, g, pan=rng.uniform(-.3, .3))
def slam(at, g=.45, pan=0):
    m = int(.4 * SR); tt = np.arange(m) / SR
    put(np.sin(2*np.pi*(70 + 60*np.exp(-tt*30))*tt) * env(m, .001, .09) + lp(rng.standard_normal(m), .5) * env(m, .0005, .02), at, g, pan)
def knock(at):
    m = int(.12 * SR); tt = np.arange(m) / SR
    put(np.sin(2*np.pi*(180 + 80*np.exp(-tt*60))*tt) * env(m, .001, .03) + lp(rng.standard_normal(m), .4) * env(m, .0005, .01), at, .5)
def clink(at, g=.25):
    m = int(.3 * SR); tt = np.arange(m) / SR
    put(sum(np.sin(2*np.pi*f*tt) * np.exp(-tt*k) for f, k in [(2400, 14), (3700, 18), (5200, 25)]) * .4, at, g)
for at in np.arange(3.15, 4.45, .14): step(at + rng.uniform(0, .04), .22)            # villagers run
slam(4.53, .5, -.3)                                                                    # door slams
clink(14.48); clink(14.6, .15)                                                         # lantern picked up
for at in np.arange(15.25, 16.7, .2): step(at, .25)                                    # running out
for at in [17.0, 17.3, 17.6, 18.0]: knock(at)                                          # locked door
for at in np.arange(18.5, 20.4, .32): step(at, .15)                                    # walking down the dark street
for at in np.arange(35.06, 37.1, .15): step(at, .25)                                   # running home
for at in np.arange(37.15, 38.2, .15): step(at, .22)
slam(38.38, .55, .3)                                                                   # home door
m = int(.25 * SR); tt = np.arange(m) / SR                                              # bolt slides + clack
put(lp(rng.standard_normal(m), .2) * env(m, .02, .08), 38.95, .3); clink(39.13, .35)
n = int(2.5 * SR); tt = np.arange(n) / SR                                              # swell into the morning
put(lp(rng.standard_normal(n), .02) * (tt / 2.5) ** 2 * 1.5, 47.4, .2)

L += vpad * .95; Rr += vpad * .95
fade = np.clip((DUR - .3 - t) / 1.2, 0, 1); L *= fade; Rr *= fade
mix = np.stack([L, Rr], 1); mix /= np.abs(mix).max() / .89
with wave.open('audio/mix.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote audio/mix.wav')

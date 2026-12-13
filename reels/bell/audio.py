"""Sound for the bell reel: ElevenLabs voice + synthesised music box, bells, ambience, foley -> audio/mix.wav"""
import numpy as np, wave, subprocess
SR, DUR = 48000, 11.0
N = int(SR * DUR); rng = np.random.default_rng(5)
L = np.zeros(N); Rr = np.zeros(N)
def put(sig, t, g=1.0, pan=0.0):
    i = int(t * SR); sig = sig[:max(0, N - i)]
    L[i:i+len(sig)] += sig * g * (1 - max(0, pan)); Rr[i:i+len(sig)] += sig * g * (1 + min(0, pan))
def env(n, a, d): t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)
def lp(x, k):
    y = np.empty_like(x); a = 0.0
    for i, v in enumerate(x): a += k * (v - a); y[i] = a
    return y
# voice
vo = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', 'audio/vo.wav', '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout, '<i2') / 32768
vo = vo[:N]; vpad = np.zeros(N); vpad[:len(vo)] = vo
duck = np.convolve(np.abs(vpad), np.ones(4800) / 4800, 'same'); duck = 1 - .55 * np.clip(duck / .05, 0, 1)
# music box (A minor), quiet, under the voice
t = np.arange(N) / SR; mus = np.zeros(N)
notes = [(0.0, 76), (0.45, 72), (0.9, 69), (1.35, 72), (1.8, 76), (2.7, 74), (3.15, 71), (3.6, 67), (4.5, 69), (4.95, 72), (5.4, 71)]
for st, m in notes:
    f = 440 * 2 ** ((m - 69) / 12); n = int(1.6 * SR); tt = np.arange(n) / SR
    s = (np.sin(2*np.pi*f*tt) + .3*np.sin(2*np.pi*2*f*tt) + .12*np.sin(2*np.pi*3.01*f*tt)) * env(n, .003, .45)
    i = int(st * SR); mus[i:i+n] += s[:N-i]
pad = sum(g * np.sin(2*np.pi*f*t) for f, g in [(110, .5), (130.8, .3), (164.8, .3)]) * .25
pad *= np.clip(t / 1.0, 0, 1)
night = np.clip((t - 5.45) * 4, 0, 1)
dark = sum(g * np.sin(2*np.pi*f*t + np.sin(2*np.pi*.2*t)) for f, g in [(55, .6), (82.4, .35), (77.8, .25)]) * night * (1 + 1.2 * np.clip((t - 9.3) / 1.2, 0, 1))
music = (mus * .16 * (1 - .7 * night) + pad * .05 * (1 - night) + dark * .07) * duck
L += music; Rr += music
# bells: inharmonic partials, long decay
def bellsnd(f0, dur=3.2):
    n = int(dur * SR); tt = np.arange(n) / SR
    return sum(g * np.sin(2*np.pi*f0*r*tt) * np.exp(-tt * d) for r, g, d in [(.5, .5, .8), (1, 1, 1.1), (1.19, .45, 1.6), (1.5, .35, 1.9), (2, .3, 2.4), (2.74, .18, 3.5), (3.76, .1, 4.5)]) * np.minimum(1, tt / .002)
put(bellsnd(196), 2.62, .32)
put(bellsnd(185), 7.17, .38, pan=-.1); put(bellsnd(185), 7.79, .42, pan=.1)
# dusk birds, night crickets
for k in range(6):
    st = .2 + k * .55 + rng.uniform(0, .2); n = int(.12 * SR); tt = np.arange(n) / SR
    put(np.sin(2*np.pi*(3200 + 900*np.sin(tt*60))*tt) * env(n, .005, .04), st, .05, pan=rng.uniform(-.6, .6))
n = N - int(5.45 * SR); tt = np.arange(n) / SR
cr = np.sin(2*np.pi*4300*tt) * (np.sin(2*np.pi*28*tt) > .3) * (np.sin(2*np.pi*1.1*tt) > -.2) * .025
put(cr, 5.45, 1, pan=.4); put(np.roll(cr, 9000) * .8, 5.45, 1, pan=-.4)
# running footsteps and doors slamming
for k, st in enumerate(np.arange(3.65, 4.95, .14)):
    m = int(.07 * SR); put(lp(rng.standard_normal(m), .3) * env(m, .001, .02), st + rng.uniform(0, .04), .22, pan=rng.uniform(-.3, .3))
for st, pan in [(4.98, -.4), (5.05, .4), (5.12, -.2)]:
    m = int(.4 * SR); tt = np.arange(m) / SR
    put((np.sin(2*np.pi*(70 + 60*np.exp(-tt*30))*tt) * env(m, .001, .09) + lp(rng.standard_normal(m), .5) * env(m, .0005, .02)), st, .45, pan=pan)
# voice on top
L += vpad * .95; Rr += vpad * .95
mix = np.stack([L, Rr], 1); mix /= np.abs(mix).max() / .89
with wave.open('audio/mix.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote audio/mix.wav')

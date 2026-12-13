#!/usr/bin/env python3
"""Synthesized soundtrack for The Last Ferry, timed from the film's own clock.

Layers, in the skill's order: continuous bike chain, tyres and wind from the
rider's real speed; harbor ambience (water, gulls, ferry engine); contact and
handling (parcel, strap, buckle, kickstand, steps, foot down); major impacts
(crate drop, splash, landing clang); and a short musical button at the end.

Usage: python3 audio.py out.wav
"""
import math
import sys
import wave

import numpy as np
from scipy import signal

import film

SR = 48000
N = int(film.DUR * SR)
rng = np.random.default_rng(7)


def T(t):
    return int(t * SR)


def noise(n):
    return rng.standard_normal(n).astype(np.float64)


def lp(x, fc, order=2):
    b, a = signal.butter(order, min(fc / (SR / 2), 0.99), 'low')
    return signal.lfilter(b, a, x)


def hp(x, fc, order=2):
    b, a = signal.butter(order, min(fc / (SR / 2), 0.99), 'high')
    return signal.lfilter(b, a, x)


def bp(x, lo, hi, order=2):
    b, a = signal.butter(order, [lo / (SR / 2), min(hi / (SR / 2), 0.99)], 'band')
    return signal.lfilter(b, a, x)


def env(n, attack, decay):
    t = np.arange(n) / SR
    e = np.minimum(1.0, t / max(attack, 1e-4)) * np.exp(-np.maximum(0, t - attack) / decay)
    return e


L = np.zeros(N)
R = np.zeros(N)


def add(sig, t0, gain=1.0, pan=0.0):
    i = T(t0)
    if i >= N:
        return
    if i < 0:
        sig = sig[-i:]
        i = 0
    sig = sig[:N - i]
    gl = gain * math.cos((pan + 1) * math.pi / 4) * math.sqrt(2)
    gr = gain * math.sin((pan + 1) * math.pi / 4) * math.sqrt(2)
    L[i:i + len(sig)] += sig * gl
    R[i:i + len(sig)] += sig * gr


# --------------------------------------------------------------- per-sample clock
ts = np.arange(N) / SR
taus = np.array([film.tau(t) for t in ts[::480]])
t_ctl = ts[::480]
speed = np.array([film.rider_state(tt)['spd'] if t > 5.3 else 0.0 for t, tt in zip(t_ctl, taus)])
speed_s = np.interp(ts, t_ctl, speed)
pedaling = np.array([1.0 if any(a <= tt < b for a, b in film.PEDAL) else 0.0 for tt in taus])
ped_s = np.interp(ts, t_ctl, pedaling)
slomo = ((ts >= film.SLO0) & (ts < film.SLO1)).astype(float)
slomo = np.convolve(slomo, np.ones(2400) / 2400, mode='same')
exterior = np.ones(N)

# --------------------------------------------------------------- ambience
water = lp(noise(N), 500) * 0.5
swell = 0.6 + 0.4 * np.sin(2 * math.pi * 0.18 * ts) * np.sin(2 * math.pi * 0.07 * ts + 1)
lap = bp(noise(N), 300, 1800) * (0.5 + 0.5 * np.sin(2 * math.pi * 0.9 * ts) ** 8)
amb = (water * swell + lap * 0.25) * 0.11
L += amb
R += amb * 0.95 + np.roll(amb, 900) * 0.05


def gull(t0, pitch=1.0, pan=0.0, gain=0.07):
    n = T(0.42)
    t = np.arange(n) / SR
    f = (1900 - 900 * t / 0.42) * pitch * (1 + 0.04 * np.sin(2 * math.pi * 28 * t))
    ph = 2 * math.pi * np.cumsum(f) / SR
    s = np.sin(ph) + 0.4 * np.sin(2 * ph) + 0.15 * np.sin(3 * ph)
    s *= env(n, 0.03, 0.16) * (0.6 + 0.4 * np.sin(2 * math.pi * 9 * t))
    add(s, t0, gain, pan)
    add(s * 0.8, t0 + 0.5, gain * 0.7, pan)


for t0, p, pan in [(0.6, 1.0, 0.5), (3.2, 1.1, -0.4), (6.5, 0.95, 0.6), (9.0, 1.05, -0.5),
                   (15.6, 1.0, 0.4), (19.4, 1.1, -0.3), (26.0, 1.0, 0.5), (28.6, 0.9, -0.5)]:
    gull(t0, p, pan)

# ferry engine idle, rising as she departs
eng_amt = np.clip((ts - 3.5) / 2, 0, 1) * 0.35 + np.clip((ts - 19.0) / 3, 0, 1) * 0.65
eng = (np.sin(2 * math.pi * 46 * ts) + 0.5 * np.sin(2 * math.pi * 92 * ts + 0.3)) * (
    0.7 + 0.3 * np.sin(2 * math.pi * 7.6 * ts))
eng = lp(eng + 0.3 * lp(noise(N), 160), 220)
L += eng * eng_amt * 0.06
R += eng * eng_amt * 0.07

# --------------------------------------------------------------- bike (continuous)
v = speed_s / 600.0
tyre = lp(hp(noise(N), 80), 900) * (v ** 1.5) * 0.16
wind = bp(noise(N), 400, 3000) * (v ** 2) * 0.05
chain = bp(noise(N), 2500, 6000) * ped_s * v * 0.06
cad = np.cumsum(speed_s / SR) / 124.0
chain *= 0.6 + 0.4 * np.abs(np.sin(cad * 2))
# freewheel ticks while coasting with speed
tick_ph = np.cumsum(speed_s / SR) / 9.0
ticks = (np.diff(np.floor(tick_ph), prepend=0) > 0).astype(float)
tick_sig = np.convolve(ticks, np.exp(-np.arange(240) / 30.0) * np.sin(np.arange(240) * 0.9), mode='same')
tick_sig *= (1 - ped_s) * np.clip(v, 0, 1) * 0.12
bike = (tyre + wind + chain + tick_sig) * (1 - 0.7 * slomo)
L += bike
R += bike

# --------------------------------------------------------------- contact and handling
def thump(fc=90, dec=0.12, n_s=0.35, click=0.0):
    n = T(n_s)
    t = np.arange(n) / SR
    s = np.sin(2 * math.pi * fc * t * (1 - 0.3 * t)) * env(n, 0.003, dec)
    s += lp(noise(n), 900) * env(n, 0.002, dec * 0.6) * 0.6
    if click:
        s += hp(noise(n), 3000) * env(n, 0.0005, 0.01) * click
    return s


def click(freq=3500, dec=0.012, gain=1.0):
    n = T(0.08)
    t = np.arange(n) / SR
    return (np.sin(2 * math.pi * freq * t) * 0.6 + hp(noise(n), 2000) * 0.8) * env(n, 0.0005, dec) * gain


def rustle(dur, gain=1.0):
    n = T(dur)
    s = bp(noise(n), 1500, 7000) * (0.5 + 0.5 * np.abs(np.sin(np.arange(n) / SR * 2 * math.pi * 11)))
    return s * env(n, dur * 0.3, dur * 0.4) * gain


def creak(dur, gain=1.0):
    n = T(dur)
    t = np.arange(n) / SR
    f = 180 + 60 * np.sin(2 * math.pi * 3 * t)
    s = signal.sawtooth(2 * math.pi * np.cumsum(f) / SR) * (np.sin(2 * math.pi * 31 * t) > 0.2)
    return bp(s, 300, 2500) * env(n, dur * 0.2, dur * 0.5) * gain


# S1 ritual
add(rustle(0.5, 0.25), 0.15, pan=0.2)
add(thump(130, 0.08, 0.3), 1.35, 0.35, 0.2)
add(creak(0.7, 0.10), 1.8, pan=0.2)
add(click(3800, 0.01), 2.55, 0.45, 0.25)
add(creak(0.18, 0.12), 2.72, pan=0.25)
add(click(2400, 0.02), 5.2, 0.35, -0.1)

# horns: long blast as the trigger, a shorter distant one as the clock runs down
def horn(dur, gain, f0=92.0):
    n = T(dur + 0.8)
    t = np.arange(n) / SR
    f = f0 * (1 + 0.004 * np.sin(2 * math.pi * 5 * t))
    ph = 2 * math.pi * np.cumsum(f) / SR
    s = sum(np.sin(k * ph + k) / k ** 0.7 for k in range(1, 9))
    s += 0.6 * sum(np.sin(k * ph * 1.5 + k) / k for k in range(1, 5))
    e = np.clip(t / 0.18, 0, 1) * np.clip((dur + 0.6 - t) / 0.6, 0, 1)
    return lp(s * e, 1600) * gain


add(horn(2.2, 0.10), 4.15, pan=0.5)
add(lp(horn(1.4, 0.06), 700), 18.3, pan=0.7)

# crane release and crate drop
add(click(1800, 0.03, 1.3), film.CRATE_REL, 0.6, 0.3)
n = T(0.7)
whoosh = bp(noise(n), 300, 2500) * np.linspace(0, 1, n) ** 2
add(whoosh, film.CRATE_HIT_T - 0.7, 0.05, 0.3)
add(thump(48, 0.35, 0.9), film.CRATE_HIT_T, 0.9, 0.3)
for k in range(9):
    add(thump(160 + 40 * k % 120, 0.05, 0.2, click=0.6), film.CRATE_HIT_T + 0.03 + k * 0.06 + 0.02 * (k % 3), 0.35, 0.3)
for k in range(5):
    add(thump(120, 0.05, 0.2, click=0.4), film.CRATE_HIT_T + 0.5 + k * 0.11, 0.18, 0.35)

# skid
n = T(0.75)
sq_t = np.arange(n) / SR
squeal = np.sin(2 * math.pi * (2700 + 120 * np.sin(2 * math.pi * 13 * sq_t)) * sq_t) * 0.35
skid = (bp(noise(n), 600, 4000) + squeal) * env(n, 0.04, 0.35)
add(skid, 10.72, 0.16, 0.0)

# steps and slipway
for h in film.STEP_HITS:
    add(thump(95, 0.07, 0.25, click=0.3), h, 0.32, 0.0)
add(thump(80, 0.1, 0.3), film.Tat(film.SLIP_X1 - 102), 0.25)

# splash
if film.SPLASH_T:
    n = T(1.3)
    sp = hp(noise(n), 400) * env(n, 0.01, 0.35) + lp(noise(n), 300) * env(n, 0.005, 0.15)
    add(sp, film.SPLASH_T, 0.35, -0.6)

# ramp hydraulics and chain clanks
r0 = film.real(film.RAMP_T0)
hyd_amt = np.clip((ts - r0) / 0.4, 0, 1) * np.clip((27.5 - ts) / 1.0, 0, 1)
hyd = np.sin(2 * math.pi * 60 * ts) + 0.4 * np.sin(2 * math.pi * 120 * ts) + 0.2 * bp(noise(N), 800, 1600)
hyd = lp(hyd, 900) * hyd_amt * 0.035 * (1 - 0.6 * slomo)
L += hyd * 0.8
R += hyd
for k in range(10):
    add(thump(220, 0.04, 0.2, click=0.8), r0 + 0.2 + k * 0.55, 0.12, 0.5)

# launch, slow-motion apex, landing
add(creak(0.15, 0.15), film.LAUNCH_T - 0.05, pan=0.0)
n = T(1.4)
apex = lp(noise(n), 260) * np.sin(np.linspace(0, math.pi, n)) ** 2
add(apex, film.SLO0 - 0.15, 0.25)
lt = film.real(film.LAND_T)
n = T(2.2)
tt_ = np.arange(n) / SR
clang = sum(np.sin(2 * math.pi * f * tt_) * math.exp(-k * 0.5) for k, f in enumerate([212, 563, 911, 1340, 1887]))
clang = clang * env(n, 0.002, 0.45)
add(clang, lt, 0.16, 0.2)
add(thump(55, 0.25, 0.8, click=0.6), lt, 0.9, 0.2)
add(creak(0.3, 0.12), lt + 0.05)
# tyres on the steel deck, then brakes to a stop
st_ = film.real(film.STOP_T)
n = T(st_ - lt)
deck = bp(noise(n), 300, 2400) * np.linspace(1, 0.1, n) * 0.08
add(deck, lt)
n = T(0.9)
sq_t = np.arange(n) / SR
squeal = np.sin(2 * math.pi * (3100 + 90 * np.sin(2 * math.pi * 17 * sq_t)) * sq_t) * env(n, 0.08, 0.4)
add(squeal, st_ - 0.85, 0.045, 0.1)

# hand-off
h0 = film.HAND_T
add(thump(110, 0.05, 0.2), h0 - 0.1, 0.25)              # foot down on the deck
add(click(3600, 0.012), h0 + 0.42, 0.4, 0.1)           # buckle opens
add(creak(0.3, 0.08), h0 + 0.5, pan=0.1)
add(rustle(0.5, 0.2), h0 + 1.2, pan=0.1)               # parcel lifted
add(rustle(0.4, 0.22), h0 + 2.35, pan=0.25)            # parcel changes hands
add(thump(100, 0.05, 0.2), h0 + 1.2, 0.12, 0.4)        # deckhand footsteps
add(thump(100, 0.05, 0.2), h0 + 1.55, 0.12, 0.4)

# --------------------------------------------------------------- musical button
b0 = 27.8
n = N - T(b0)
tb = np.arange(n) / SR
pad = np.zeros(n)
for f, g in [(220.0, 1.0), (277.18, 0.7), (329.63, 0.8), (440.0, 0.5), (554.37, 0.3)]:
    pad += g * (np.sin(2 * math.pi * f * tb) + 0.3 * np.sin(2 * math.pi * f * 2.003 * tb))
pad = lp(pad, 2200) * np.clip(tb / 1.2, 0, 1)
pluck_t = [0.0, 0.35, 0.7]
for k, f in enumerate([659.25, 554.37, 880.0]):
    m = T(1.6)
    tm = np.arange(m) / SR
    pl = (np.sin(2 * math.pi * f * tm) + 0.3 * np.sin(4 * math.pi * f * tm)) * env(m, 0.005, 0.5)
    add(pl, b0 + 0.3 + pluck_t[k], 0.05, -0.3 + 0.3 * k)
add(pad, b0, 0.03, 0.0)

# --------------------------------------------------------------- voice-over
# One ElevenLabs take (audio/vo_take.mp3, voice "Gigi Noir", eleven_v4), cut into
# lines by its word timings and placed on the beats they comment on.
# (source start, source end, film time, gain)
VO_LINES = [
    (0.15, 4.78, 0.25, 1.0),    # Seal checked. Strap tight. The last ferry leaves at sunset.
    (4.93, 5.82, 5.0, 1.0),     # That's my cue.
    (6.13, 8.32, 7.3, 1.0),     # Eight hundred meters of quay. Easy.
    (8.62, 9.58, 11.25, 1.0),   # ...Not easy.
    (9.94, 11.72, 12.2, 1.0),   # Plan B. The water steps.
    (11.88, 13.42, 18.6, 1.0),  # Come on, come on.
    (13.70, 14.85, 21.0, 1.1),  # Don't look down.
    (15.10, 16.62, 23.6, 1.0),  # (exhales) Made it.
    (16.95, 19.33, 26.0, 1.0),  # Signed, sealed... delivered.
]


def load_vo(path):
    import subprocess
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<i2').astype(np.float64) / 32768.0


import os
VO_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'audio', 'vo_take.mp3')
vo = np.zeros(N)
if os.path.exists(VO_PATH):
    take = load_vo(VO_PATH)
    take = take / (np.max(np.abs(take)) + 1e-9)
    for s0, s1, at, g in VO_LINES:
        seg_ = take[T(s0):T(s1)].copy()
        f = min(len(seg_) // 4, T(0.03))
        seg_[:f] *= np.linspace(0, 1, f)
        seg_[-f:] *= np.linspace(1, 0, f)
        i = T(at)
        seg_ = seg_[:N - i]
        vo[i:i + len(seg_)] += seg_ * g
    # warm it slightly and keep it centered
    vo = hp(vo, 90)

# duck everything else under the voice
vo_env = np.convolve(np.abs(vo) > 0.01, np.ones(T(0.25)) / T(0.25), mode='same')
vo_env = np.clip(vo_env * 3, 0, 1)
duck = 1 - 0.45 * vo_env

# --------------------------------------------------------------- master
fade = np.clip(ts / 0.4, 0, 1) * np.clip((film.DUR - ts) / 0.8, 0, 1)
fx_peak = max(np.max(np.abs(L)), np.max(np.abs(R)))
L = L / fx_peak * 0.55 * duck + vo * 0.62
R = R / fx_peak * 0.55 * duck + vo * 0.62
L *= fade
R *= fade
mix = np.stack([L, R], axis=1)
peak = np.max(np.abs(mix))
mix = np.tanh(mix / peak * 1.4) / math.tanh(1.4) * 0.89
out = sys.argv[1] if len(sys.argv) > 1 else 'last_ferry.wav'
with wave.open(out, 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print(out, f'{film.DUR:.1f}s')

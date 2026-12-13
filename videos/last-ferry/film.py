#!/usr/bin/env python3
"""The Last Ferry: a 30-second painterly short, rendered entirely in code.

Story: a harbor courier must get one sealed parcel onto the last ferry before
its ramp lifts. A crane drops a load of crates across the quay, so she takes the
harbor steps down to the waterline walkway, climbs the slipway back up, and
jumps the rising ramp onto the departing ferry, where she hands the parcel over.

Everything is drawn here: painted background layers (rough polygons filled with
brush strokes), a jointed rider and bicycle, the ferry, crates, water and spray,
then a moving brush-texture overlay so the frame reads as a moving painting.

Usage:
  python3 film.py --still T [out.png]   render the frame at time T (seconds)
  python3 film.py --render out.mp4      render every frame to a silent video
"""
import math
import os
import random
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

VERT = os.environ.get('LF_ASPECT', '16x9') == '9x16'   # vertical 1080x1920 for social
W, H = (1080, 1920) if VERT else (1920, 1080)
FPS, DUR = 30, 30.0
NF = int(DUR * FPS)


# ---------------------------------------------------------------- helpers
def clamp(v, a, b):
    return a if v < a else b if v > b else v


def lerp(a, b, t):
    return a + (b - a) * t


def ease(t):
    t = clamp(t, 0.0, 1.0)
    return t * t * (3 - 2 * t)


def seg(t, a, b):
    return ease((t - a) / (b - a))


def lerp2(p, q, t):
    return (lerp(p[0], q[0], t), lerp(p[1], q[1], t))


def sc(c, k):
    return tuple(int(clamp(v * k, 0, 255)) for v in c[:3])


def mixc(a, b, t):
    return tuple(int(lerp(x, y, t)) for x, y in zip(a, b))


def rot(v, a):
    ca, sa = math.cos(a), math.sin(a)
    return (v[0] * ca - v[1] * sa, v[0] * sa + v[1] * ca)


def keys(t, ks):
    """Piecewise eased interpolation through (time, value) keys; value = number or tuple."""
    if t <= ks[0][0]:
        return ks[0][1]
    for (t0, v0), (t1, v1) in zip(ks, ks[1:]):
        if t <= t1:
            k = ease((t - t0) / (t1 - t0)) if t1 > t0 else 1.0
            if isinstance(v0, tuple):
                return lerp2(v0, v1, k)
            return lerp(v0, v1, k)
    return ks[-1][1]


def rough(pts, seed, amp, step=14.0):
    """Subdivide a polygon and jitter its edges so it reads as a painted shape."""
    rng = random.Random(seed)
    out = []
    n = len(pts)
    for i in range(n):
        x0, y0 = pts[i]
        x1, y1 = pts[(i + 1) % n]
        dx, dy = x1 - x0, y1 - y0
        L = math.hypot(dx, dy)
        if L < 1e-6:
            continue
        nx, ny = -dy / L, dx / L
        k = max(1, int(L / step))
        for j in range(k):
            t = j / k
            a = rng.uniform(-amp, amp)
            out.append((x0 + dx * t + nx * a, y0 + dy * t + ny * a))
    return out if len(out) >= 3 else pts


# ---------------------------------------------------------------- timeline
# Slow motion at the jump apex: real time t maps to story time tau.
SLO0, SLO1, SLO_RATE = 22.1, 22.8, 0.35


def tau(t):
    if t <= SLO0:
        return t
    if t <= SLO1:
        return SLO0 + (t - SLO0) * SLO_RATE
    return SLO0 + (SLO1 - SLO0) * SLO_RATE + (t - SLO1)


def real(tt):
    if tt <= SLO0:
        return tt
    s1 = SLO0 + (SLO1 - SLO0) * SLO_RATE
    if tt <= s1:
        return SLO0 + (tt - SLO0) / SLO_RATE
    return SLO1 + (tt - s1)


# Rider ground speed (units/s) through the story, by story time.
VKEYS = [(0, 0), (5.4, 0), (7.0, 520), (10.7, 520), (11.4, 170), (11.9, 240),
         (13.2, 240), (14.5, 540), (17.4, 540), (18.4, 450), (19.6, 560), (21.9, 600)]
PEDAL = [(5.4, 10.7), (13.2, 21.9)]
LAUNCH_T = 21.9
X0 = 200.0

_DT = 1 / 1000.0
TAB_T = np.arange(0, LAUNCH_T + _DT, _DT)
_v = np.array([keys(t, VKEYS) for t in TAB_T])
_ped = np.array([1.0 if any(a <= t < b for a, b in PEDAL) else 0.0 for t in TAB_T])
TAB_X = X0 + np.concatenate([[0], np.cumsum(_v[:-1]) * _DT])
TAB_P = np.concatenate([[0], np.cumsum((_v * _ped)[:-1]) * _DT])
TAB_V = _v


def Xat(tt):
    return float(np.interp(tt, TAB_T, TAB_X))


def Tat(x):
    i = np.searchsorted(TAB_X, x)
    i = clamp(int(i), 1, len(TAB_X) - 1)
    x0, x1 = TAB_X[i - 1], TAB_X[i]
    return float(TAB_T[i - 1] + (x - x0) / max(1e-9, x1 - x0) * _DT)


# World layout, derived from the timeline so the action lands where it must.
STEP_RUN, STEP_DROP, NSTEP = 52.0, 30.0, 5
STEP_X0 = Xat(11.9) - 20
STEP_X1 = STEP_X0 + STEP_RUN * NSTEP
WALK_Y = STEP_DROP * NSTEP
SLIP_X0, SLIP_X1 = Xat(17.4), Xat(18.4)
QX = Xat(LAUNCH_T)            # quay edge at the ferry berth
CR_X = STEP_X0 + 330          # crane hook over the lane
WATER_Y = 196.0

# Ferry: departs at FERRY_T0, ramp starts lifting at RAMP_T0.
DECK_Y = -12.0
RAMP_L = 300.0
FERRY_T0, FERRY_A = 19.2, 40.0
RAMP_T0, RAMP_RATE = 19.9, 3.5   # degrees per second


def hinge_x(tt):
    d = max(0.0, tt - FERRY_T0)
    return QX + 240 + 0.5 * FERRY_A * d * d


def ferry_v(tt):
    return FERRY_A * max(0.0, tt - FERRY_T0)


def ramp_phi(tt):
    return math.radians(clamp((tt - RAMP_T0) * RAMP_RATE, 0, 80))


def ramp_surface(x, tt):
    hx = hinge_x(tt)
    ph = ramp_phi(tt)
    lx = hx - RAMP_L * math.cos(ph)
    if x >= hx:
        return DECK_Y
    if x >= lx:
        return DECK_Y - (hx - x) * math.tan(ph)
    return None


# Jump: launch off the quay edge, find where the wheels meet the ramp.
VX, VY, G = 600.0, -600.0, 1500.0
_t = 0.12
while True:
    _x = QX + VX * _t
    _y = VY * _t + 0.5 * G * _t * _t
    _s = ramp_surface(_x, LAUNCH_T + _t)
    if _s is not None and _y >= _s:
        break
    _t += 0.0005
LAND_T = LAUNCH_T + _t
LAND_X = _x
U_L = LAND_X - hinge_x(LAND_T)
VREL = VX - ferry_v(LAND_T)
U_STOP = 380.0
ACC = VREL * VREL / (2 * (U_STOP - U_L))
STOP_T = LAND_T + VREL / ACC
D_LAUNCH = TAB_X[-1] - X0
D_LAND = D_LAUNCH + VX * (LAND_T - LAUNCH_T)
CRANK_LAUNCH = 0.6 + TAB_P[-1] / 124.0
HAND_T = real(STOP_T) + 0.25   # real time the hand-off sequence starts


def gs(x):
    """Wheel-contact height along the quay route (smoothed stair profile)."""
    acc = 0.0
    for k in range(-4, 5):
        xx = x + k * 6
        if xx < STEP_X0:
            g = 0.0
        elif xx < STEP_X1:
            g = min(NSTEP, int((xx - STEP_X0) / STEP_RUN) + 1) * STEP_DROP
        elif xx < SLIP_X0:
            g = WALK_Y
        elif xx < SLIP_X1:
            g = lerp(WALK_Y, 0.0, (xx - SLIP_X0) / (SLIP_X1 - SLIP_X0))
        else:
            g = 0.0
        acc += g
    return acc / 9.0


def _bump(d):
    if d < 0:
        return 0.0
    if d < 0.06:
        return d / 0.06
    return math.exp(-(d - 0.06) / 0.13)


STEP_HITS = sorted([Tat(STEP_X0 + k * STEP_RUN - 102) for k in range(NSTEP)] +
                   [Tat(STEP_X0 + k * STEP_RUN + 98) for k in range(NSTEP)])


def rider_state(tt):
    """Bike root (ground point under the bottom bracket), pitch, wheel and crank."""
    if tt <= LAUNCH_T:
        x = Xat(tt)
        yr, yf = gs(x - 98), gs(x + 102)
        comp = sum(0.55 * _bump(tt - h) for h in STEP_HITS)
        comp += 0.6 * _bump(tt - Tat(SLIP_X1 - 102))
        return dict(x=x, y=(yr + yf) / 2, pitch=math.atan2(yf - yr, 200), dist=x - X0,
                    crank=0.6 + float(np.interp(tt, TAB_T, TAB_P)) / 124.0,
                    spd=float(np.interp(tt, TAB_T, TAB_V)), comp=min(comp, 1.0))
    if tt <= LAND_T:
        s = tt - LAUNCH_T
        return dict(x=QX + VX * s, y=VY * s + 0.5 * G * s * s,
                    pitch=0.5 * math.atan2(VY + G * s, VX), dist=D_LAUNCH + VX * s,
                    crank=CRANK_LAUNCH, spd=VX, comp=0.0)
    s = min(tt - LAND_T, STOP_T - LAND_T)
    u = U_L + VREL * s - 0.5 * ACC * s * s
    hx = hinge_x(tt)
    x = hx + u
    y = ramp_surface(x, tt)
    if y is None:
        y = DECK_Y
    pitch = ramp_phi(tt) if u < 0 else 0.0
    return dict(x=x, y=y, pitch=pitch, dist=D_LAND + (u - U_L), crank=CRANK_LAUNCH,
                spd=max(0.0, VREL - ACC * s), comp=_bump(tt - LAND_T), u=u)


# ---------------------------------------------------------------- crates
CRATE_REL = 10.35         # hook releases the pallet
TOPPLE = 3                # this crate later slides off into the water
CRATE_SZ = 62.0


def _sim_crates():
    rng = random.Random(9)
    py = -440.0
    offs = [(-68, -32), (0, -32), (68, -32), (-34, -96), (34, -96), (0, -160)]
    floors = [-31, -31, -31, -31, -93, -93]
    scat = [-150, 40, 210, 70, 90, 150]
    spin = [-2.0, 1.5, 3.0, -4.0, 2.5, 3.5]
    tilt = [0.05, -0.08, 0.3, 0.12, -0.2, 0.42]
    ts = np.arange(CRATE_REL, 16.0, 1 / 600.0)
    out = []
    splash_t = None
    for i, (ox, oy) in enumerate(offs):
        x, y, vx, vy, r, w = CR_X + ox, py + oy, 0.0, 0.0, 0.0, 0.0
        landed = False
        xs, ys, rs = [], [], []
        phase = 0
        for t in ts:
            dt = 1 / 600.0
            if i == TOPPLE and t >= 13.85:
                # slides off the quay front, hits the walkway, rolls into the water
                if phase == 0:
                    phase, vy, vx, w = 1, -60.0, 40.0, 3.0
                vy += 1800 * dt
                y += vy * dt
                x += vx * dt
                r += w * dt
                if phase == 1 and y >= WALK_Y - 31:
                    phase, vy, vx, w = 2, -260.0, 90.0, 6.0
                    y = WALK_Y - 31
                if phase == 2 and y > WATER_Y and splash_t is None:
                    splash_t = t
                if y > WATER_Y + 90:
                    y = WATER_Y + 90
                    vy = 0
            else:
                vy += 1800 * dt
                y += vy * dt
                x += vx * dt
                r += w * dt
                if y >= floors[i]:
                    y = floors[i]
                    if not landed:
                        landed = True
                        vy = -0.28 * vy
                        vx = scat[i] + rng.uniform(-20, 20)
                        w = spin[i]
                    elif abs(vy) < 80:
                        vy = 0.0
                    else:
                        vy = -0.3 * vy
                    vx -= math.copysign(min(abs(vx), 900 * dt), vx)
                    target = round(r / (math.pi / 2)) * (math.pi / 2) + tilt[i]
                    r += (target - r) * min(1.0, 9 * dt)
                    w *= 0.97
            xs.append(x)
            ys.append(y)
            rs.append(r)
        out.append((np.array(xs), np.array(ys), np.array(rs)))
    return ts, out, splash_t


CRATE_TS, CRATES, SPLASH_T = _sim_crates()
CRATE_HIT_T = CRATE_REL + math.sqrt(2 * (440 + 32 - 31 - 32) / 1800.0)


# ---------------------------------------------------------------- camera
class Cam:
    def __init__(s, x, y, z):
        s.x, s.y, s.z = x, y, z

    def ws(s, x, y, par=1.0):
        zz = s.z ** par
        return ((x - s.x * par) * zz + W / 2, (y - s.y * par) * zz + H / 2)


def fy(rs, z, extra=0.0):
    """Camera y that keeps the rider a little below frame centre in 9:16."""
    return rs['y'] - 150 - 0.07 * H / z + extra


def camera_vertical(t):
    """9:16 framing: same shots, re-centred on the subject with tighter horizontal
    coverage; the extra height shows more sky, town and water."""
    tt = tau(t)
    rs = rider_state(tt)
    if t < 4.0:
        return Cam(250, -250, lerp(1.75, 1.9, ease(t / 4))), {}
    if t < 4.9:
        return Cam(QX + 1150 + (t - 4) * 25, -330, 0.52), {}
    if t < 7.0:
        return Cam(max(250.0, rs['x'] + 60), fy(rs, 1.5), 1.5), {}
    if t < 9.2:
        return Cam(rs['x'] + 70, fy(rs, 1.4), 1.4), {'posts': 1}
    if t < 10.6:
        return Cam(rs['x'] + 20, fy(rs, 1.9, -60), 1.9), {}
    if t < 12.0:
        return Cam(STEP_X0 + 100 + (t - 10.6) * 30, -380, 0.56), {}
    if t < 13.6:
        return Cam(rs['x'] + 30, fy(rs, 1.5), 1.5), {}
    if t < 17.2:
        return Cam(rs['x'] + 120, fy(rs, 1.25), 1.25), {}
    if t < 19.0:
        return Cam(max(SLIP_X1 - 50, rs['x'] + 150), -120, 0.75), {}
    if t < 20.6:
        return Cam(rs['x'] + 120, fy(rs, 1.2), 1.2), {'posts': 1}
    if t < 21.5:
        return Cam(QX + 260, -330, 0.55), {}
    hx = hinge_x(tt)
    if t < 25.0:
        k = seg(t, 22.0, 22.5) * (1 - seg(t, 22.7, 23.3))
        settle = seg(t, 23.4, 24.9)
        cx = lerp(rs['x'] + 120, hx + 490, settle)
        return Cam(cx, lerp(-280, -270, settle), lerp(0.85, 1.05, k) * lerp(1, 1.2, settle)), {}
    if t < 28.0:
        return Cam(hx + 490, -260, 1.6), {}
    k = ease((t - 28.0) / 2.0)
    return Cam(hx + lerp(490, 860, k), lerp(-260, -380, k), 1.6 * (0.36 / 1.6) ** k), {}


def camera(t):
    """Returns (Cam, flags) for real time t."""
    if VERT:
        return camera_vertical(t)
    tt = tau(t)
    rs = rider_state(tt)
    if t < 4.0:
        return Cam(300, -205, lerp(1.8, 1.98, ease(t / 4))), {}
    if t < 4.9:
        return Cam(QX + 640 + (t - 4) * 25, -300, 0.55), {}
    if t < 7.0:
        return Cam(320 + max(0.0, rs['x'] - 260), -190, 1.3), {}
    if t < 9.2:
        return Cam(rs['x'] + 170, -120, 1.12), {'posts': 1}
    if t < 10.6:
        return Cam(rs['x'] + 60, -255, 1.75), {}
    if t < 12.0:
        return Cam(STEP_X0 + 40 + (t - 10.6) * 30, -300, 0.56), {}
    if t < 13.6:
        return Cam(rs['x'] + 50, 20, 1.4), {}
    if t < 17.2:
        return Cam(rs['x'] + 220, 40, 1.0), {}
    if t < 19.0:
        return Cam(max(SLIP_X1 + 120, rs['x'] + 80), -60, 0.88), {}
    if t < 20.6:
        return Cam(rs['x'] + 260, -200, 0.95), {'posts': 1}
    if t < 21.5:
        return Cam(QX + 260, -260, 0.6), {}
    if t < 25.0:
        k = seg(t, 22.0, 22.5) * (1 - seg(t, 22.7, 23.3))
        hx = hinge_x(tt)
        settle = seg(t, 23.4, 24.9)
        cx = lerp(rs['x'] + 200, hx + 430, settle)
        return Cam(cx, lerp(-235, -225, settle), lerp(0.85, 1.05, k) * lerp(1, 1.25, settle)), {}
    hx = hinge_x(tt)
    if t < 28.0:
        return Cam(hx + 470, -215, 1.72), {}
    k = ease((t - 28.0) / 2.0)
    return Cam(hx + lerp(470, 760, k), lerp(-215, -330, k), 1.72 * (0.42 / 1.72) ** k), {}


# ---------------------------------------------------------------- painting
def paint_poly(img, pts, col, seed, amp=3.0, density=0.5, slen=(8, 30), sw=(2, 6),
               var=14, angle=0.0, angvar=0.4, step=16.0, alpha=255, lights=None):
    """Fill a rough polygon on img and texture it with short brush strokes."""
    rng = random.Random(seed)
    pts = rough(pts, seed, amp, step)
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    x0 = int(max(0, min(xs) - 2))
    y0 = int(max(0, min(ys) - 2))
    x1 = int(min(img.width, max(xs) + 2))
    y1 = int(min(img.height, max(ys) + 2))
    if x1 <= x0 + 1 or y1 <= y0 + 1:
        return
    w, h = x1 - x0, y1 - y0
    mask = Image.new('L', (w, h), 0)
    ImageDraw.Draw(mask).polygon([(x - x0, y - y0) for x, y in pts], fill=alpha)
    tile = Image.new('RGBA', (w, h), tuple(col[:3]) + (255,))
    if density > 0:
        td = ImageDraw.Draw(tile)
        n = min(25000, int(w * h * density / 100.0))
        for _ in range(n):
            cx, cy = rng.uniform(0, w), rng.uniform(0, h)
            L = rng.uniform(*slen)
            a = angle + rng.gauss(0, angvar)
            k = rng.uniform(-var, var)
            if lights and rng.random() < lights[1]:
                c = tuple(int(clamp(v + rng.uniform(-8, 8), 0, 255)) for v in lights[0])
            else:
                c = tuple(int(clamp(v + k + rng.uniform(-5, 5), 0, 255)) for v in col[:3])
            dx, dy = math.cos(a) * L / 2, math.sin(a) * L / 2
            td.line([(cx - dx, cy - dy), (cx + dx, cy + dy)], fill=c + (255,),
                    width=int(rng.uniform(*sw)))
    img.paste(tile, (x0, y0), mask)


class Layer:
    def __init__(s, x0, y0, x1, y1, res):
        s.x0, s.y0, s.res = x0, y0, res
        s.img = Image.new('RGBA', (int((x1 - x0) * res), int((y1 - y0) * res)), (0, 0, 0, 0))

    def lp(s, p):
        return ((p[0] - s.x0) * s.res, (p[1] - s.y0) * s.res)

    def paint(s, pts, col, seed, **kw):
        kw.setdefault('amp', 3.0)
        kw['amp'] = kw['amp'] * s.res
        if 'slen' in kw:
            kw['slen'] = (kw['slen'][0] * s.res, kw['slen'][1] * s.res)
        if 'sw' in kw:
            kw['sw'] = (max(1, kw['sw'][0] * s.res), max(1, kw['sw'][1] * s.res))
        paint_poly(s.img, [s.lp(p) for p in pts], col, seed, **kw)

    def line(s, pts, col, w):
        ImageDraw.Draw(s.img).line([s.lp(p) for p in pts], fill=tuple(col) + (255,) if len(col) == 3 else col,
                                   width=max(1, int(w * s.res)), joint='curve')

    def blit(s, frame, cam, par):
        zz = cam.z ** par
        cx, cy = cam.x * par, cam.y * par
        a = s.res / zz
        c = (cx - W / 2 / zz - s.x0) * s.res
        f = (cy - H / 2 / zz - s.y0) * s.res
        out = s.img.transform((W, H), Image.Transform.AFFINE, (a, 0, c, 0, a, f),
                              resample=Image.Resampling.BILINEAR)
        frame.alpha_composite(out)


def rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


# ---------------------------------------------------------------- palette
SKY_STOPS = [(0.0, (64, 80, 142)), (0.22, (124, 98, 150)), (0.40, (214, 126, 118)),
             (0.56, (248, 164, 102)), (0.70, (252, 204, 138)), (1.0, (246, 196, 146))]
COURIER = dict(kind='courier', skin=(158, 100, 68), skin_sh=(116, 68, 48), hair=(30, 24, 30),
               top=(228, 178, 44), top_sh=(170, 118, 34), sleeve=(228, 178, 44),
               sleeve_sh=(170, 118, 34), forearm=(228, 178, 44), forearm_sh=(170, 118, 34),
               shirt=(36, 112, 114), stripe=(228, 214, 178), trousers=(46, 54, 86),
               trousers_sh=(28, 32, 58), cuff=(72, 82, 116), shoe=(200, 46, 48),
               shoe_sh=(140, 28, 36), sole=(238, 228, 202), strap=(112, 62, 34))
DECKHAND = dict(kind='deckhand', skin=(214, 160, 126), skin_sh=(162, 110, 86), hair=(168, 166, 170),
                top=(238, 236, 230), top_sh=(176, 180, 198), sleeve=(238, 236, 230),
                sleeve_sh=(176, 180, 198), forearm=(214, 160, 126), forearm_sh=(162, 110, 86),
                shirt=(238, 236, 230), stripe=None, trousers=(52, 54, 64), trousers_sh=(32, 32, 40),
                cuff=(52, 54, 64), shoe=(34, 30, 32), shoe_sh=(18, 16, 18), sole=(70, 66, 66),
                strap=None, cap=(34, 48, 92))
SUN = (0.8, -0.6)


# ---------------------------------------------------------------- dynamic painter
class Painter:
    def __init__(s, img, cam, frame):
        s.img = img
        s.d = ImageDraw.Draw(img, 'RGBA')
        s.cam = cam
        s.boil = frame // 3
        s.ampk = clamp(cam.z, 0.5, 2.0)

    def S(s, p, par=1.0):
        return s.cam.ws(p[0], p[1], par)

    def poly(s, pts, col, seed=1, amp=1.4, par=1.0, step=12.0):
        sp = [s.S(p, par) for p in pts]
        sd = seed * 7919 + s.boil * 31
        c = tuple(col) if len(col) == 4 else tuple(col) + (255,)
        s.d.polygon(rough(sp, sd, amp * s.ampk, step), fill=c)

    def circle(s, c, r, col, seed=1, amp=1.0, par=1.0, n=None):
        n = n or max(10, min(28, int(r * s.cam.z / 3)))
        pts = [(c[0] + r * math.cos(2 * math.pi * i / n), c[1] + r * math.sin(2 * math.pi * i / n))
               for i in range(n)]
        s.poly(pts, col, seed, amp, par, step=1e9)

    def line(s, pts, col, w, par=1.0):
        sp = [s.S(p, par) for p in pts]
        c = tuple(col) if len(col) == 4 else tuple(col) + (255,)
        s.d.line(sp, fill=c, width=max(1, int(round(w * s.cam.z ** par))), joint='curve')

    def limb(s, a, b, w0, w1, col, sh, seed):
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dy) or 1e-6
        nx, ny = -dy / L, dx / L
        if nx * SUN[0] + ny * SUN[1] > 0:
            nx, ny = -nx, -ny
        pa = (a[0] + nx * w0 / 2, a[1] + ny * w0 / 2)
        pb = (b[0] + nx * w1 / 2, b[1] + ny * w1 / 2)
        qa = (a[0] - nx * w0 / 2, a[1] - ny * w0 / 2)
        qb = (b[0] - nx * w1 / 2, b[1] - ny * w1 / 2)
        s.circle(a, w0 / 2, col, seed)
        s.circle(b, w1 / 2, col, seed + 1)
        s.poly([pa, pb, qb, qa], col, seed + 2, amp=0.8)
        ma = (a[0] + nx * w0 * 0.08, a[1] + ny * w0 * 0.08)
        mb = (b[0] + nx * w1 * 0.08, b[1] + ny * w1 * 0.08)
        s.poly([ma, mb, pb, pa], sh, seed + 3, amp=0.8)


def mkxf(root, ang, f, s):
    ca, sa = math.cos(ang), math.sin(ang)

    def X(q):
        x, y = f * s * q[0], s * q[1]
        return (root[0] + x * ca - y * sa, root[1] + x * sa + y * ca)
    return X


def ik(a, t, l1, l2, bend):
    dx, dy = t[0] - a[0], t[1] - a[1]
    d = clamp(math.hypot(dx, dy), abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3)
    ang = math.atan2(dy, dx)
    A = math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1))
    j = (a[0] + l1 * math.cos(ang + bend * A), a[1] + l1 * math.sin(ang + bend * A))
    e = (a[0] + d * math.cos(ang), a[1] + d * math.sin(ang))
    return j, e


# ---------------------------------------------------------------- characters
def draw_char(p, X, s, pal, pose, part, seed, f=1):
    hip = pose['hip']
    lean = pose['lean']
    u = (math.sin(lean), -math.cos(lean))
    n = (math.cos(lean), math.sin(lean))

    def T(a, b):
        return (hip[0] + n[0] * a + u[0] * b, hip[1] + n[1] * a + u[1] * b)

    def XL(pts):
        return [X(q) for q in pts]

    shN, shF = T(4, 88), T(-4, 90)
    hpN, hpF = T(4, 2), T(-5, 2)
    front_lit = (X(T(10, 0))[0] - X(T(0, 0))[0]) > 0

    def shoe(an, dim, sd):
        pitch = pose.get('fp', 0.0)
        shape = [(-11, -10), (9, -11), (16, 0), (32, 5), (33, 13), (-12, 13)]
        sole = [(-12, 9), (33, 9), (33, 14), (-12, 14)]

        def L(q):
            r = rot(q, pitch)
            return X((an[0] + r[0], an[1] + r[1]))
        p.poly([L(q) for q in shape], sc(pal['shoe'], dim), sd)
        p.poly([L(q) for q in [(-11, -10), (2, -11), (0, 13), (-12, 13)]], sc(pal['shoe_sh'], dim), sd + 1)
        p.poly([L(q) for q in sole], sc(pal['sole'], dim), sd + 2, amp=0.6)
        if pal['kind'] == 'courier':
            p.line([L((1, -6)), L((14, 3))], sc(pal['sole'], dim) + (230,), 2.2 * s)

    def leg(hp, foot, dim, sd):
        kn, an = ik(hp, foot, 88, 86, -1)
        tr, trs = sc(pal['trousers'], dim), sc(pal['trousers_sh'], dim)
        p.limb(X(hp), X(kn), 31 * s, 25 * s, tr, trs, sd)
        p.limb(X(kn), X(an), 25 * s, 20 * s, tr, trs, sd + 5)
        cu = lerp2(an, kn, 0.17)
        p.limb(X(cu), X(an), 25 * s, 23 * s, sc(pal['cuff'], dim), sc(pal['cuff'], dim * 0.78), sd + 9)
        shoe(an, dim, sd + 12)

    def arm(sh, hand, dim, sd):
        el, hd = ik(sh, hand, 60, 58, 1)
        p.limb(X(sh), X(el), 22 * s, 19 * s, sc(pal['sleeve'], dim), sc(pal['sleeve_sh'], dim), sd)
        wr = lerp2(hd, el, 0.18)
        p.limb(X(el), X(wr), 19 * s, 16 * s, sc(pal['forearm'], dim), sc(pal['forearm_sh'], dim), sd + 4)
        p.limb(X(wr), X(hd), 12 * s, 12 * s, sc(pal['skin'], dim), sc(pal['skin_sh'], dim), sd + 6)
        p.circle(X(hd), 8.5 * s, sc(pal['skin'], dim), sd + 8)

    if part == 'far':
        leg(hpF, pose['footF'], 0.74, seed + 100)
        arm(shF, pose['handF'], 0.74, seed + 140)
        return
    if part == 'near':
        leg(hpN, pose['footN'], 1.0, seed + 200)
        if not pose.get('hide_near_arm'):
            arm(shN, pose['handN'], 1.0, seed + 240)
        return
    if part == 'nearleg':
        leg(hpN, pose['footN'], 1.0, seed + 200)
        return
    if part == 'neararm':
        arm(shN, pose['handN'], 1.0, seed + 240)
        return

    # body
    p.circle(X(T(0, 1)), 24 * s, pal['trousers'], seed + 40)
    p.poly(XL([T(-23, -6), T(23, -6), T(21, 24), T(-21, 24)]), pal['trousers'], seed + 41)
    if pal['kind'] == 'courier':
        p.poly(XL([T(-21, 18), T(21, 18), T(22, 40), T(-22, 40)]), pal['shirt'], seed + 42)
        for b in (25, 32):
            p.line([X(T(-20, b)), X(T(20, b))], pal['stripe'], 3 * s)
        jacket = [T(24, 34), T(28, 62), T(23, 92), T(10, 101), T(-6, 104), T(-18, 110),
                  T(-31, 97), T(-28, 64), T(-25, 37)]
        p.poly(XL(jacket), pal['top'], seed + 43)
        if front_lit:
            shp = [T(-6, 104), T(-18, 110), T(-31, 97), T(-28, 64), T(-25, 37), T(-6, 36), T(-9, 70)]
        else:
            shp = [T(4, 36), T(24, 34), T(28, 62), T(23, 92), T(10, 101), T(6, 70)]
        p.poly(XL(shp), pal['top_sh'], seed + 44)
        p.line([X(T(15, 37)), X(T(19, 94))], sc(pal['top'], 0.72), 2.2 * s)
        p.line([X(T(-17, 100)), X(T(20, 28))], pal['strap'], 5.5 * s)
        p.poly(XL([T(1, 60), T(9, 60), T(9, 68), T(1, 68)]), (200, 196, 186), seed + 45, amp=0.5)
    else:
        shirt = [T(23, 4), T(26, 60), T(22, 92), T(10, 101), T(-12, 101), T(-26, 90), T(-25, 4)]
        p.poly(XL(shirt), pal['top'], seed + 43)
        shp = ([T(-12, 101), T(-26, 90), T(-25, 4), T(-6, 4), T(-8, 70)] if front_lit
               else [T(6, 4), T(23, 4), T(26, 60), T(22, 92), T(10, 101), T(6, 70)])
        p.poly(XL(shp), pal['top_sh'], seed + 44)
        p.poly(XL([T(-24, -2), T(24, -2), T(24, 7), T(-24, 7)]), (40, 34, 30), seed + 46, amp=0.6)
    # neck and head
    ha = lean + pose.get('head', 0.0)
    hn = (math.cos(ha), math.sin(ha))
    hu = (math.sin(ha), -math.cos(ha))
    neck = T(5, 102)
    p.limb(X(T(4, 90)), X(neck), 15 * s, 14 * s, pal['skin'], pal['skin_sh'], seed + 50)
    hc = (neck[0] + hu[0] * 22, neck[1] + hu[1] * 22)

    def Hh(a, b):
        return X((hc[0] + hn[0] * a + hu[0] * b, hc[1] + hn[1] * a + hu[1] * b))
    face = [Hh(21 * math.cos(2 * math.pi * i / 16), 23 * math.sin(2 * math.pi * i / 16)) for i in range(16)]
    p.poly(face, pal['skin'], seed + 51, amp=0.7)
    p.poly([Hh(12, -12), Hh(20, -6), Hh(18, -20), Hh(7, -24), Hh(-2, -18)], pal['skin'], seed + 52, amp=0.5)
    p.poly([Hh(18, 6), Hh(27, -2), Hh(19, -6)], pal['skin'], seed + 53, amp=0.4)
    p.poly([Hh(-21, 0), Hh(-14, 16), Hh(-8, 2), Hh(-10, -16), Hh(-20, -12)], pal['skin_sh'], seed + 54, amp=0.4)
    p.circle(Hh(12, 5), 2.6 * s, (34, 24, 28), seed + 55, amp=0.2)
    p.line([Hh(17, -12), Hh(21, -11)], (120, 52, 52), 2.0 * s)
    if pal['kind'] == 'courier':
        hair = [Hh(17, 8), Hh(20, 20), Hh(10, 30), Hh(-4, 32), Hh(-19, 25), Hh(-26, 10),
                Hh(-27, -8), Hh(-23, -21), Hh(-12, -20), Hh(-9, -5), Hh(0, 6), Hh(9, 9)]
        p.poly(hair, pal['hair'], seed + 56, amp=0.8)
        p.poly([Hh(-2, 30), Hh(12, 25), Hh(4, 23), Hh(-10, 27)], (78, 64, 72), seed + 57, amp=0.4)
        p.line([Hh(8, 11), Hh(17, 11)], pal['hair'], 2.6 * s)
    else:
        p.poly([Hh(-22, 14), Hh(-23, -6), Hh(-13, -3), Hh(-12, 12)], pal['hair'], seed + 56, amp=0.4)
        p.poly([Hh(20, -5), Hh(17, -19), Hh(6, -26), Hh(-7, -21), Hh(-11, -6), Hh(0, -2), Hh(10, -5)],
               pal['hair'], seed + 57, amp=0.5)
        p.poly([Hh(-23, 12), Hh(-21, 26), Hh(-4, 33), Hh(14, 29), Hh(21, 16)], pal['cap'], seed + 58, amp=0.5)
        p.poly([Hh(15, 17), Hh(37, 12), Hh(37, 16), Hh(16, 21)], sc(pal['cap'], 0.7), seed + 59, amp=0.3)
        p.line([Hh(8, 9), Hh(17, 9)], pal['hair'], 2.6 * s)


def stand_pose(dx=0.0, handN=(20, -96), handF=(-12, -94), head=0.0, lean=0.03):
    return dict(hip=(dx, -172), lean=lean, head=head, handN=handN, handF=handF,
                footN=(dx + 10, -13), footF=(dx - 10, -13), fp=0.0)


def blend(a, b, k):
    out = {}
    for key in a:
        va, vb = a[key], b.get(key, a[key])
        if isinstance(va, tuple):
            out[key] = lerp2(va, vb, k)
        elif isinstance(va, (int, float)):
            out[key] = lerp(va, vb, k)
        else:
            out[key] = va if k < 0.5 else vb
    return out


def pedals(c):
    near = (22 * math.cos(c), -58 + 22 * math.sin(c))
    far = (-22 * math.cos(c), -58 - 22 * math.sin(c))
    return (near[0] - 3, near[1] - 13), (far[0] - 3, far[1] - 13)


GRIP_N, GRIP_F = (46, -205), (42, -207)


def bike_pose(name, rs, tt):
    pn, pf = pedals(rs['crank'])
    base = dict(handN=GRIP_N, handF=GRIP_F, footN=pn, footF=pf, fp=0.15)
    if name == 'ride':
        base.update(hip=(-32, -196), lean=0.42, head=-0.32)
    elif name == 'brake':
        base.update(hip=(-44, -192), lean=0.2, head=-0.05, handN=(50, -204), handF=(46, -206))
    elif name == 'crouch':
        base.update(hip=(-22, -214), lean=0.62, head=-0.5)
    elif name == 'sprint':
        bob = 7 * math.sin(2 * rs['crank'])
        base.update(hip=(-6, -214 + bob), lean=0.74, head=-0.62)
    elif name == 'air':
        base.update(hip=(-16, -214), lean=0.6, head=-0.45)
    elif name == 'foot':
        base.update(hip=(-30, -194), lean=0.1, head=0.0, footN=(-10, -13), fp=0.0)
    c = rs.get('comp', 0.0)
    base['hip'] = (base['hip'][0] - 6 * c, base['hip'][1] + 24 * c)
    base['lean'] = base['lean'] + 0.15 * c
    return base


POSE_KEYS = [(5.35, 'ride'), (10.62, 'ride'), (10.85, 'brake'), (11.75, 'brake'), (11.98, 'crouch'),
             (13.25, 'crouch'), (13.55, 'ride'), (18.3, 'ride'), (18.6, 'sprint'), (21.86, 'sprint'),
             (21.96, 'air'), (LAND_T + 0.08, 'air'), (LAND_T + 0.35, 'brake'), (STOP_T - 0.1, 'brake'),
             (STOP_T + 0.25, 'foot')]


def ritual(t):
    """S1, bike-local: she loads the parcel, buckles the strap, looks to the ferry."""
    hn = keys(t, [(0, (84, -248)), (0.25, (84, -248)), (1.25, (110, -238)), (1.4, (104, -228)),
                  (1.75, (86, -200)), (2.2, (110, -262)), (2.55, (148, -224)), (2.7, (138, -220)),
                  (2.85, (148, -224)), (3.25, GRIP_N)])
    hf = keys(t, [(0, (80, -244)), (0.25, (80, -244)), (1.25, (106, -234)), (1.4, (100, -224)),
                  (1.75, (104, -228)), (2.85, (104, -228)), (3.25, (30, -118))])
    head = keys(t, [(0, 0.32), (1.3, 0.4), (1.8, 0.3), (2.9, 0.3), (3.3, 0.0), (3.6, -0.14)])
    lean = keys(t, [(0, 0.06), (1.3, 0.14), (2.9, 0.1), (3.3, 0.02), (3.7, -0.03)])
    breath = 1.5 * math.sin(t * 3.1)
    p = stand_pose(40, hn, hf, head, lean)
    p['hip'] = (p['hip'][0], p['hip'][1] + breath)
    return p


def rider_pose(t, tt, rs):
    if t < 4.9:
        return ritual(min(t, 4.0))
    ride = None
    for (t0, n0), (t1, n1) in zip(POSE_KEYS, POSE_KEYS[1:]):
        if tt <= t1:
            k = ease((tt - t0) / (t1 - t0)) if t1 > t0 else 1
            ride = blend(bike_pose(n0, rs, tt), bike_pose(n1, rs, tt), k)
            break
    if ride is None:
        ride = bike_pose('foot', rs, tt)
    if t < 5.35:
        k = ease((t - 4.9) / 0.45)
        st = ritual(4.0)
        p = blend(st, ride, k)
        p['hip'] = (p['hip'][0], p['hip'][1] - 26 * math.sin(math.pi * k))
        return p
    if t >= HAND_T:
        h = t - HAND_T
        ride['handN'] = keys(h, [(0, GRIP_N), (0.4, (148, -224)), (0.6, (114, -262)), (0.8, (86, -200)),
                                 (1.1, (100, -236)), (1.5, (104, -262)), (2.2, (168, -254)),
                                 (2.45, (164, -250)), (2.9, GRIP_N)])
        ride['handF'] = keys(h, [(0, GRIP_F), (0.8, GRIP_F), (1.1, (134, -236)), (1.5, (132, -262)),
                                 (2.2, (190, -254)), (2.45, (184, -250)), (2.9, (22, -150))])
        ride['head'] = keys(h, [(0, 0.0), (0.4, 0.3), (1.5, 0.2), (2.2, -0.05), (2.9, -0.1)])
        ride['lean'] = keys(h, [(0, 0.1), (0.4, 0.3), (1.5, 0.22), (2.2, 0.3), (2.9, 0.08)])
    return ride


# Parcel and strap state (bike-local), shared by the ritual and the hand-off.
STRAP_ANCHOR, STRAP_TOP, STRAP_SHUT, STRAP_OPEN = (88, -222), (117, -251), (148, -222), (86, -196)


def strap_end(t):
    if t < 4.9:
        if t < 1.75:
            return STRAP_OPEN
        if t < 2.55:
            return ritual(t)['handN']
        return STRAP_SHUT
    if t < HAND_T + 0.4:
        return STRAP_SHUT
    if t < HAND_T + 0.8:
        return keys(t - HAND_T, [(0.4, (148, -224)), (0.6, (114, -262)), (0.8, (86, -200))])
    return STRAP_OPEN


def parcel_mode(t):
    if t < 1.35:
        return 'hands'
    if t < HAND_T + 1.1:
        return 'basket'
    if t < HAND_T + 2.45:
        return 'hands'
    return 'deckhand'


# ---------------------------------------------------------------- props
def draw_parcel(p, c, ang, s, seed):
    def L(q):
        r = rot(q, ang)
        return (c[0] + r[0] * s, c[1] + r[1] * s)
    p.poly([L(q) for q in [(-26, -16), (26, -16), (26, 16), (-26, 16)]], (206, 162, 104), seed, amp=0.6)
    p.poly([L(q) for q in [(-26, 6), (26, 6), (26, 16), (-26, 16)]], (166, 124, 80), seed + 1, amp=0.5)
    p.line([L((-26, -2)), L((26, -2))], (240, 228, 206), 2.0 * s)
    p.line([L((-2, -16)), L((-2, 16))], (240, 228, 206), 2.0 * s)
    p.circle(L((6, -6)), 5.5 * s, (178, 30, 36), seed + 2, amp=0.4)


def draw_bike(p, X, st, seed=300, back=True, front=True):
    red, redsh = (188, 44, 44), (126, 26, 32)
    tire, dark = (236, 222, 184), (40, 34, 38)
    R, F, BB, SC = (-98, -62), (102, -62), (0, -58), (-30, -150)
    HB, HT = (80, -138), (74, -180)
    c = st['crank']
    fpd = (-22 * math.cos(c), -58 - 22 * math.sin(c))
    npd = (22 * math.cos(c), -58 + 22 * math.sin(c))
    if back:
        p.line([X(BB), X(fpd)], sc(dark, 0.8), 5)
        p.line([X((fpd[0] - 9, fpd[1])), X((fpd[0] + 9, fpd[1]))], sc(dark, 0.8), 6)
        for C, k in ((R, 0), (F, 1)):
            fen = [X((C[0] + 71 * math.cos(a), C[1] + 71 * math.sin(a)))
                   for a in np.linspace(math.radians(195), math.radians(345), 9)]
            p.line(fen, red, 8)
            ring = [X((C[0] + 62 * math.cos(a), C[1] + 62 * math.sin(a)))
                    for a in np.linspace(0, 2 * math.pi, 30)]
            p.line(ring, tire, 10)
            rim = [X((C[0] + 54 * math.cos(a), C[1] + 54 * math.sin(a)))
                   for a in np.linspace(0, 2 * math.pi, 26)]
            p.line(rim, (150, 146, 140), 3)
            wa = st['dist'] / 62.0 + k * 0.4
            if st['spd'] > 320:
                p.circle(X(C), 52, (190, 186, 176, 60), seed + k, amp=0.3)
                for j in range(3):
                    a = wa + j * 2.1
                    p.line([X(C), X((C[0] + 52 * math.cos(a), C[1] + 52 * math.sin(a)))],
                           (170, 170, 170, 110), 1.5)
            else:
                for j in range(10):
                    a = wa + j * math.pi / 5
                    p.line([X(C), X((C[0] + 52 * math.cos(a), C[1] + 52 * math.sin(a)))],
                           (160, 160, 160, 200), 1.4)
            p.circle(X(C), 6, (120, 116, 112), seed + 5 + k, amp=0.3)
        p.line([X((-120, -112)), X((-40, -112))], dark, 4)
        p.line([X((-118, -112)), X(R)], dark, 3)
        p.line([X((-50, -112)), X((-28, -142))], dark, 3)
        p.line([X((0, -73)), X((-98, -70))], (70, 66, 66), 2)
        p.line([X((0, -43)), X((-98, -54))], (70, 66, 66), 2)
        p.circle(X(BB), 15, (60, 56, 58), seed + 7, amp=0.4)
        p.line([X(BB), X(R)], red, 8)
        p.line([X(SC), X(R)], red, 8)
        p.line([X(SC), X((-34, -178))], (150, 150, 156), 7)
        p.line([X(BB), X(SC)], red, 11)
        p.line([X(HB), X((40, -94)), X((14, -66)), X(BB)], red, 12)
        p.line([X((40, -88)), X((14, -60))], redsh, 4)
        p.line([X(HB), X((94, -100)), X(F)], red, 8)
        p.line([X(HB), X(HT)], red, 13)
        p.line([X(HT), X((72, -200))], dark, 6)
        p.line([X((72, -200)), X((62, -211)), X((44, -207))], dark, 6)
        p.line([X((50, -206)), X((36, -206))], (110, 66, 40), 8)
        p.poly([X(q) for q in [(-58, -188), (-18, -192), (-8, -185), (-28, -176), (-56, -178)]],
               (112, 64, 40), seed + 8, amp=0.6)
        p.poly([X(q) for q in [(-56, -188), (-18, -192), (-12, -188), (-50, -185)]],
               (170, 108, 64), seed + 9, amp=0.4)
        if st.get('stand'):
            p.line([X((-8, -56)), X((-30, 0))], dark, 5)
    if front:
        if st.get('parcel_in_basket'):
            draw_parcel(p, X((117, -235)), st.get('pitch', 0.0), 1.0, seed + 20)
        basket = [(84, -222), (152, -222), (146, -170), (90, -170)]
        p.poly([X(q) for q in basket], (196, 146, 74), seed + 10, amp=0.8)
        for yy in range(-214, -172, 9):
            p.line([X((86, yy)), X((150, yy))], (150, 100, 52), 2)
        for xx in range(94, 148, 11):
            p.line([X((xx, -220)), X((xx - 1, -172))], (166, 116, 60), 2)
        p.line([X((84, -222)), X((152, -222))], (226, 186, 112), 4)
        p.line([X((118, -170)), X((102, -62))], dark, 3)
        e = st['strap']
        path = [STRAP_ANCHOR, e] if e[0] < 110 else [STRAP_ANCHOR, STRAP_TOP, e]
        p.line([X(q) for q in path], (30, 28, 30), 5)
        p.poly([X((e[0] - 4, e[1] - 4)), X((e[0] + 4, e[1] - 4)), X((e[0] + 4, e[1] + 4)),
                X((e[0] - 4, e[1] + 4))], (206, 204, 196), seed + 12, amp=0.3)
        p.circle(X((158, -196)), 7, (250, 238, 196), seed + 13, amp=0.4)
        p.line([X((-4, -58)), X(npd)], dark, 5)
        p.line([X((npd[0] - 9, npd[1])), X((npd[0] + 9, npd[1]))], dark, 6)


def crate_at(i, tt):
    xs, ys, rs = CRATES[i]
    if tt < CRATE_REL:
        sway = 10 * math.sin(tt * 1.7)
        offs = [(-68, -32), (0, -32), (68, -32), (-34, -96), (34, -96), (0, -160)]
        return CR_X + offs[i][0] + sway, -440 + offs[i][1], 0.0
    return (float(np.interp(tt, CRATE_TS, xs)), float(np.interp(tt, CRATE_TS, ys)),
            float(np.interp(tt, CRATE_TS, rs)))


def draw_crates(p, tt):
    jib = (CR_X + 10, -850)
    if tt < CRATE_REL:
        sway = 10 * math.sin(tt * 1.7)
        hook = (CR_X + sway, -476)
        p.line([jib, hook], (40, 36, 40), 3)
        p.line([hook, (CR_X - 100 + sway, -440)], (60, 56, 56), 2)
        p.line([hook, (CR_X + 100 + sway, -440)], (60, 56, 56), 2)
        pal = (CR_X + sway, -432)
    else:
        k = min(1.0, (tt - CRATE_REL) / 1.4)
        hook = (CR_X + 40 * math.sin((tt - CRATE_REL) * 5) * (1 - k), lerp(-476, -700, ease(k)))
        p.line([jib, hook], (40, 36, 40), 3)
        p.line([hook, (hook[0] - 12, hook[1] + 30)], (60, 56, 56), 2)
        p.line([hook, (hook[0] + 12, hook[1] + 30)], (60, 56, 56), 2)
        fall = (tt - CRATE_REL)
        py = min(-8.0, -432 + 0.5 * 1800 * fall * fall)
        pal = (CR_X + (20 if py > -9 else 0), py)
    p.poly(rect(pal[0] - 104, pal[1] - 8, pal[0] + 104, pal[1] + 8), (150, 104, 60), 401, amp=0.8)
    for i in range(len(CRATES)):
        x, y, r = crate_at(i, tt)
        h = CRATE_SZ / 2

        def L(q):
            rr = rot(q, r)
            return (x + rr[0], y + rr[1])
        p.poly([L(q) for q in [(-h, -h), (h, -h), (h, h), (-h, h)]], (178, 122, 70), 410 + i, amp=0.9)
        p.poly([L(q) for q in [(-h, -h), (-h * 0.4, -h), (-h * 0.4, h), (-h, h)]], (132, 86, 50), 420 + i, amp=0.6)
        for yy in (-h * 0.33, h * 0.33):
            p.line([L((-h, yy)), L((h, yy))], (110, 70, 40), 2.2)
        p.line([L((-h, -h)), L((h, h))], (120, 78, 44), 3)
        p.line([L((-h, -h)), L((h, -h))], (232, 184, 120), 3)


def draw_ferry(p, tt, part, t, seed=600):
    hx = hinge_x(tt)
    ph = ramp_phi(tt)

    def F(u, y):
        return (hx + u, y)
    if part == 'back':
        # stern gantry and chains (behind ramp)
        p.poly(rect(hx + 8, -320, hx + 30, DECK_Y), (210, 210, 214), seed, amp=0.8)
        p.poly(rect(hx - 4, -330, hx + 44, -306), (200, 200, 206), seed + 1, amp=0.8)
        lip = (hx - RAMP_L * math.cos(ph), DECK_Y - RAMP_L * math.sin(ph))
        p.line([(hx + 20, -312), lip], (60, 60, 66), 3)
        # superstructure
        p.poly([F(700, DECK_Y), F(700, -190), F(1640, -190), F(1700, DECK_Y)], (238, 234, 224), seed + 2)
        p.poly([F(700, -60), F(700, -190), F(760, -190), F(760, -60)], (184, 184, 198), seed + 3)
        for k in range(14):
            u = 790 + k * 60
            p.poly(rect(hx + u, -158, hx + u + 40, -112), (52, 74, 112), seed + 10 + k, amp=0.6)
            p.poly(rect(hx + u + 22, -158, hx + u + 40, -112), (232, 160, 110), seed + 30 + k, amp=0.4)
        p.poly([F(820, -190), F(820, -330), F(1480, -330), F(1520, -190)], (240, 236, 228), seed + 4)
        p.poly([F(1360, -330), F(1360, -440), F(1580, -440), F(1640, -330)], (236, 232, 224), seed + 5)
        for k in range(5):
            u = 1390 + k * 44
            p.poly(rect(hx + u, -420, hx + u + 32, -380), (46, 66, 104), seed + 50 + k, amp=0.5)
        p.poly([F(1050, -330), F(1080, -600), F(1190, -600), F(1170, -330)], (238, 236, 230), seed + 6)
        p.poly([F(1062, -440), F(1068, -500), F(1182, -500), F(1176, -440)], (40, 80, 156), seed + 7)
        p.poly([F(1078, -580), F(1080, -604), F(1190, -604), F(1188, -580)], (34, 32, 36), seed + 8)
        p.line([F(1540, -440), F(1550, -700)], (70, 70, 80), 5)
        p.line([F(1500, -620), F(1600, -620)], (70, 70, 80), 3)
        for k in range(3):
            u = 880 + k * 170
            p.poly([F(u, -236), F(u + 130, -236), F(u + 118, -206), F(u + 12, -206)], (234, 112, 46), seed + 60 + k, amp=0.6)
        # hull
        hull = [F(-6, DECK_Y), F(1780, -64), F(1880, -50), F(1740, 236), F(30, 236), F(-14, 60)]
        p.poly(hull, (236, 232, 222), seed + 9)
        p.poly([F(-12, 30), F(1830, -6), F(1800, 30), F(-6, 70)], (180, 178, 192), seed + 11)
        p.poly([F(-10, 70), F(1800, 30), F(1770, 92), F(0, 110)], (40, 80, 152), seed + 12)
        p.poly([F(4, 150), F(1740, 140), F(1720, 236), F(30, 236)], (30, 40, 70), seed + 13)
        p.line([F(-4, DECK_Y), F(1780, -62)], (255, 220, 178), 5)
        for k in range(18):
            u = 760 + k * 56
            p.circle(F(u, 4 - k * 1.5), 9, (50, 64, 96), seed + 70 + k, amp=0.4)
        # ramp
        d = (-math.cos(ph), -math.sin(ph))
        nrm = (math.sin(ph), -math.cos(ph))
        a0 = (hx, DECK_Y)
        a1 = (hx + d[0] * RAMP_L, DECK_Y + d[1] * RAMP_L)
        th = 16
        p.poly([a0, a1, (a1[0] - nrm[0] * th, a1[1] - nrm[1] * th), (a0[0] - nrm[0] * th, a0[1] - nrm[1] * th)],
               (124, 128, 138), seed + 14, amp=0.7)
        p.line([a0, a1], (236, 200, 160), 4)
        for k in range(1, 6):
            q = (hx + d[0] * RAMP_L * k / 6, DECK_Y + d[1] * RAMP_L * k / 6)
            p.line([q, (q[0] - nrm[0] * th, q[1] - nrm[1] * th)], (90, 92, 102), 2.5)
        p.line([(hx + 20, -312), a1], (52, 52, 58), 3)
        # horn steam
        for tk in (4.15, 18.3):
            if tk <= tt < tk + 1.8:
                s = tt - tk
                for j in range(5):
                    k = s - j * 0.16
                    if k <= 0:
                        continue
                    c = F(1150 + 40 * k + j * 6, -610 - 140 * k - j * 10)
                    r = 18 + 70 * k
                    a = int(220 * clamp(1.4 - k * 0.8, 0, 1))
                    p.circle(c, r, (252, 244, 236, a), seed + 90 + j, amp=2.0)
    else:
        # aft-deck railing, drawn in front of people on deck
        for k in range(15):
            u = 40 + k * 46
            p.line([F(u, DECK_Y), F(u, DECK_Y - 78)], (232, 232, 236), 3.5)
        p.line([F(30, DECK_Y - 78), F(700, DECK_Y - 78)], (232, 232, 236), 4)
        p.line([F(30, DECK_Y - 40), F(700, DECK_Y - 40)], (222, 222, 228), 3)


def deckhand_pose(t, tt):
    if t < HAND_T + 1.0:
        wave = (lambda tt_: (26 + 24 * math.sin(tt_ * 9), -370))
        if t < 4.9 or (19.0 < t < real(LAND_T) + 0.6):
            p = stand_pose(0, wave(tt), (-8, -92), -0.12, 0.0)
        else:
            p = stand_pose(0, (16, -96), (-10, -94), 0.0, 0.02)
        return p, 690.0
    h = t - HAND_T
    walk = seg(h, 1.0, 1.9)
    root_u = lerp(690, 640, walk)
    step = math.sin(walk * math.pi * 3) * (1 - abs(2 * walk - 1) ** 4)
    p = stand_pose(0, (16, -96), (-10, -94), 0.0, 0.02)
    p['footN'] = (10 + 14 * step, -13 - 8 * max(0, step))
    p['footF'] = (-10 - 14 * step, -13 - 8 * max(0, -step))
    if h > 1.7:
        k = seg(h, 1.7, 2.2)
        p['handN'] = lerp2((16, -96), (76, -238), k)
        p['handF'] = lerp2((-10, -94), (54, -238), k)
        p['lean'] = 0.12 * k
    if h > 2.45:
        k = seg(h, 2.45, 2.9)
        p['handN'] = lerp2((76, -238), (34, -226), k)
        p['handF'] = lerp2((54, -238), (14, -226), k)
        p['lean'] = lerp(0.12, 0.02, k)
        p['head'] = 0.28 * math.sin(math.pi * seg(h, 2.9, 3.4))
    return p, root_u


# ---------------------------------------------------------------- environment
def build_sky():
    img = Image.new('RGBA', (W, H), (0, 0, 0, 255))
    nb = 16
    for i in range(nb):
        y0, y1 = i / nb, (i + 1.6) / nb
        yc = (y0 + y1) / 2

        def col_at(y):
            for (a, ca), (b, cb) in zip(SKY_STOPS, SKY_STOPS[1:]):
                if y <= b:
                    return mixc(ca, cb, (y - a) / (b - a))
            return SKY_STOPS[-1][1]
        paint_poly(img, rect(-40, y0 * H - 10, W + 40, y1 * H + 10), col_at(yc), 10 + i, amp=14,
                   density=0.25, slen=(30, 120), sw=(4, 12), var=10, angle=0.0, angvar=0.08, step=60)
    rng = random.Random(77)
    for i in range(16):
        cx, cy = rng.uniform(-100, W + 100), rng.uniform(60, 470) * H / 1080
        L, h = rng.uniform(260, 700), rng.uniform(26, 70)
        lit = cy > 250 * H / 1080
        base = (236, 150, 130) if lit else (160, 116, 152)
        hi = (255, 210, 156) if lit else (232, 160, 150)
        pts = [(cx - L / 2, cy), (cx - L * 0.3, cy - h), (cx + L * 0.1, cy - h * 1.2),
               (cx + L * 0.45, cy - h * 0.5), (cx + L / 2, cy), (cx, cy + h * 0.25)]
        paint_poly(img, pts, base, 200 + i, amp=10, density=0.6, slen=(30, 90), sw=(5, 12), var=14,
                   angle=0.0, angvar=0.1, step=40, lights=(hi, 0.35))
    # sun with glow
    arr = np.asarray(img).astype(np.float32)
    yy, xx = np.mgrid[0:H, 0:W]
    sx, sy = int(W * 0.85), int(H * 0.345)
    r = np.sqrt((xx - sx) ** 2 + ((yy - sy) * 1.3) ** 2)
    glow = np.exp(-r / 260.0)[..., None] * np.array([90, 60, 20, 0], np.float32)
    arr = np.clip(arr + glow, 0, 255)
    img = Image.fromarray(arr.astype(np.uint8), 'RGBA')
    paint_poly(img, [(sx + 58 * math.cos(a), sy + 58 * math.sin(a)) for a in np.linspace(0, 6.2, 24)],
               (255, 238, 196), 999, amp=3, density=0.3, slen=(6, 20), sw=(3, 6), var=6)
    return img


def build_hills():
    L = Layer(-2200, -1000, 3200, 500, 0.7)
    L.paint(rect(-2200, -330, 3200, 500), (48, 122, 136), 1, density=0.4, slen=(30, 120), sw=(3, 8),
            var=14, angvar=0.05, lights=((236, 170, 120), 0.12))
    far = [(x, -520 - 70 * math.sin(x / 610) - 45 * math.sin(x / 210 + 2)) for x in range(-2200, 3201, 80)]
    L.paint([(-2200, -320)] + far + [(3200, -320)], (178, 138, 160), 2, density=0.5, slen=(20, 70),
            sw=(4, 10), var=12, angle=-0.3, angvar=0.4, lights=((236, 176, 160), 0.25))
    near = [(x, -430 - 60 * math.sin(x / 480 + 1) - 35 * math.sin(x / 170)) for x in range(-2200, 3201, 70)]
    L.paint([(-2200, -320)] + near + [(3200, -320)], (128, 100, 126), 3, density=0.5, slen=(20, 70),
            sw=(4, 10), var=12, angle=0.3, angvar=0.4, lights=((200, 136, 120), 0.2))
    return L


def build_town():
    L = Layer(-1700, -1060, 8800, 650, 0.8)
    rng = random.Random(5)
    L.paint(rect(-1700, -300, 8800, 650), (32, 116, 126), 1, density=0.35, slen=(40, 140), sw=(3, 8),
            var=14, angvar=0.04, lights=((240, 176, 120), 0.16))

    def ridge(x):
        return -600 - 120 * math.sin(x / 900) - 70 * math.sin(x / 333 + 1)
    pts = [(-1700, -290)] + [(x, ridge(x)) for x in range(-1700, 8801, 80)] + [(8800, -290)]
    L.paint(pts, (96, 100, 70), 2, density=0.6, slen=(14, 50), sw=(4, 10), var=14, angle=-0.6,
            angvar=0.6, lights=((198, 150, 84), 0.22))
    L.paint(rect(-1700, -318, 8800, -292), (196, 164, 122), 3, density=0.5, slen=(10, 40), sw=(3, 6), var=14)
    house_cols = [(234, 210, 168), (226, 170, 110), (214, 136, 98), (240, 224, 196), (220, 190, 140)]
    x = -1680.0
    i = 0
    while x < 8780:
        w = rng.uniform(44, 110)
        top_lim = ridge(x) + 70
        rows = 1 + int(rng.random() * 3)
        for r in range(rows):
            yb = rng.uniform(top_lim + 30, -300) if r else rng.uniform(-420, -300)
            h = rng.uniform(36, 78)
            col = rng.choice(house_cols)
            L.paint(rect(x, yb - h, x + w, yb), col, 100 + i, amp=2, density=0.6, slen=(4, 14),
                    sw=(2, 4), var=12, angle=1.5, angvar=0.3)
            L.paint(rect(x + w * 0.72, yb - h, x + w, yb), sc(col, 1.08), 3000 + i, amp=1.5, density=0)
            L.paint([(x - 4, yb - h), (x + w + 4, yb - h), (x + w - 8, yb - h - 18), (x + 8, yb - h - 18)],
                    (186, 88, 60), 6000 + i, amp=1.5, density=0.5, slen=(4, 12), sw=(2, 3), var=14)
            for k in range(int(w // 34)):
                wx = x + 10 + k * 32
                L.paint(rect(wx, yb - h + 14, wx + 11, yb - h + 30), (66, 52, 62), 9000 + i * 7 + k,
                        amp=1, density=0)
            i += 1
        if rng.random() < 0.35:
            tx = x + w + 6
            ty = rng.uniform(top_lim + 40, -300)
            L.paint([(tx - 9, ty), (tx, ty - rng.uniform(70, 130)), (tx + 9, ty)], (44, 62, 44), 20000 + i,
                    amp=2, density=0.4, slen=(4, 12), sw=(2, 4), var=10, angle=-1.5, angvar=0.3)
        x += w + rng.uniform(4, 30)
    # bell tower and dome
    for bx in (1300, 4600):
        L.paint(rect(bx, -560, bx + 44, -330), (234, 214, 176), 30000 + bx, amp=2, density=0.5, slen=(4, 14), sw=(2, 4))
        L.paint([(bx - 6, -560), (bx + 22, -640), (bx + 50, -560)], (184, 90, 62), 31000 + bx, amp=2, density=0.3)
        L.paint(rect(bx + 14, -540, bx + 30, -510), (60, 46, 56), 32000 + bx, amp=1, density=0)
    return L


def building(L, x0, x1, top, col, seed, rng, door=True):
    base = -58
    L.paint(rect(x0, top, x1, base), col, seed, amp=3, density=0.45, slen=(10, 36), sw=(3, 7), var=16,
            angle=1.57, angvar=0.5, lights=(sc(col, 1.12), 0.15))
    L.paint(rect(x0, top, x0 + (x1 - x0) * rng.uniform(0.08, 0.22), base), sc(col, 0.76), seed + 1, amp=3,
            density=0.3, slen=(10, 36), sw=(3, 7), var=10, angle=1.57, angvar=0.4)
    L.paint(rect(x0, top, x1, top + 26), sc(col, 0.7), seed + 2, amp=2, density=0.2, slen=(10, 30), sw=(2, 5))
    L.paint([(x0 - 16, top + 4), (x1 + 16, top + 4), (x1 - 14, top - 64), (x0 + 14, top - 64)],
            (178, 84, 60), seed + 3, amp=3, density=0.7, slen=(10, 30), sw=(3, 6), var=16, angle=0.0,
            angvar=0.1, lights=((232, 140, 96), 0.25))
    shutter = rng.choice([(56, 122, 122), (64, 96, 70), (52, 86, 132)])
    yy = top + 70
    while yy < base - 230:
        xx = x0 + 40
        while xx < x1 - 70:
            lit = rng.random() < 0.18
            L.paint(rect(xx, yy, xx + 40, yy + 62), (255, 200, 120) if lit else (64, 50, 60),
                    seed + int(xx + yy * 7), amp=2, density=0)
            L.paint(rect(xx - 12, yy, xx, yy + 62), shutter, seed + int(xx + yy * 11), amp=1.5, density=0)
            L.paint(rect(xx - 4, yy + 62, xx + 44, yy + 68), (240, 222, 188), seed + int(xx + yy * 13), amp=1, density=0)
            xx += rng.uniform(90, 130)
        yy += 110
    if door:
        dx = x0 + (x1 - x0) * rng.uniform(0.3, 0.6)
        L.paint([(dx, base), (dx, base - 150), (dx + 20, base - 180), (dx + 100, base - 180),
                 (dx + 120, base - 150), (dx + 120, base)], (92, 60, 44), seed + 7, amp=2, density=0.5,
                slen=(10, 40), sw=(2, 4), var=12, angle=1.57, angvar=0.1)


def build_world():
    x0w, x1w = -900, QX + 420
    L = Layer(x0w, -1000, x1w, 430, 1.4)
    rng = random.Random(11)
    # harbor office with striped awning
    building(L, -180, 520, -470, (230, 208, 170), 40, rng, door=False)
    L.paint(rect(300, -260, 390, -58), (54, 88, 142), 41, amp=2, density=0.3, slen=(10, 40), sw=(2, 4), angle=1.57)
    L.paint(rect(40, -250, 240, -110), (70, 56, 62), 42, amp=2, density=0.2)
    L.paint(rect(52, -240, 228, -120), (236, 186, 120), 43, amp=2, density=0.6, slen=(6, 20), sw=(3, 6), var=20)
    L.paint(rect(-60, -330, 470, -300), (60, 46, 52), 44, amp=2, density=0)
    sx = -60
    k = 0
    while sx < 470:
        col = (242, 238, 228) if k % 2 == 0 else (46, 84, 152)
        L.paint([(sx, -400), (sx + 40, -400), (sx + 40, -330), (sx + 20, -318), (sx, -330)], col, 45 + k,
                amp=1.5, density=0.3, slen=(6, 18), sw=(2, 4), var=8, angle=1.57)
        sx += 40
        k += 1
    L.paint(rect(-66, -408, 476, -396), (40, 62, 112), 70, amp=1.5, density=0)
    cols = [(214, 152, 74), (198, 100, 70), (228, 198, 150), (212, 142, 118), (204, 168, 96)]
    # older houses west of the office, so the quay never ends on screen
    building(L, -920, -560, -520, cols[3], 90, rng)
    building(L, -560, -180, -560, cols[0], 95, rng)
    # warehouses along the back of the quay
    x = 520.0
    i = 0
    while x < QX - 260:
        w = rng.uniform(360, 620)
        top = rng.uniform(-580, -450)
        building(L, x, min(x + w, QX - 220), top, cols[i % len(cols)], 100 + i * 17, rng)
        x += w
        i += 1
    # lamp posts and bollards along the back edge
    for lx in np.arange(560, QX - 200, 900):
        L.line([(lx, -58), (lx, -440)], (44, 40, 46), 7)
        L.paint(rect(lx - 16, -476, lx + 16, -440), (255, 206, 130), int(lx), amp=2, density=0)
        L.paint([(lx - 22, -476), (lx + 22, -476), (lx, -496)], (44, 40, 46), int(lx) + 1, amp=1, density=0)
    # crane
    cx = CR_X
    for lx in (cx - 300, cx - 236):
        L.line([(lx, -58), (lx, -720)], (60, 72, 94), 10)
    for yy in range(-100, -720, -64):
        L.line([(cx - 300, yy), (cx - 236, yy - 64)], (74, 86, 108), 5)
        L.line([(cx - 236, yy), (cx - 300, yy - 64)], (74, 86, 108), 5)
    L.paint(rect(cx - 330, -780, cx - 200, -712), (236, 170, 60), 500, amp=2, density=0.4, slen=(6, 20), sw=(2, 4))
    L.paint(rect(cx - 316, -768, cx - 268, -736), (60, 74, 96), 501, amp=1, density=0)
    L.line([(cx - 268, -760), (cx + 30, -856)], (60, 72, 94), 9)
    L.line([(cx - 268, -730), (cx + 30, -846)], (60, 72, 94), 6)
    for k in range(8):
        a = (cx - 268 + k * 37, -760 - k * 12)
        b = (cx - 268 + (k + 1) * 37, -730 - (k + 1) * 14.5)
        L.line([a, b], (80, 92, 112), 3)
    L.line([(cx - 268, -760), (cx - 470, -720)], (60, 72, 94), 8)
    L.paint(rect(cx - 490, -730, cx - 430, -680), (70, 70, 76), 502, amp=2, density=0)
    L.line([(cx - 268, -790), (cx - 268, -856)], (60, 72, 94), 6)
    L.line([(cx - 268, -856), (cx + 30, -856)], (54, 60, 74), 2)
    L.line([(cx - 268, -856), (cx - 470, -720)], (54, 60, 74), 2)
    # lane surface
    L.paint(rect(x0w, -62, QX, 22), (198, 158, 114), 600, amp=2, density=0.9, slen=(6, 18), sw=(4, 8),
            var=22, angle=0.0, angvar=0.5, lights=((246, 204, 146), 0.18))
    L.paint(rect(x0w, 10, QX, 24), (244, 206, 150), 601, amp=2, density=0.6, slen=(10, 40), sw=(2, 4), var=10)
    for bx in np.arange(120, QX - 100, 290):
        if STEP_X0 - 60 < bx < STEP_X1 + 400:
            continue
        L.paint([(bx - 14, -22), (bx - 10, -50), (bx - 18, -60), (bx + 18, -60), (bx + 10, -50), (bx + 14, -22)],
                (52, 44, 48), int(bx) + 700, amp=1.5, density=0.2, slen=(4, 10), sw=(2, 3),
                lights=((170, 90, 50), 0.4))
    # rope coils and pots near the office
    for k, (rx, ry) in enumerate([(-80, -40), (600, -40)]):
        L.paint([(rx + 34 * math.cos(a), ry + 14 * math.sin(a)) for a in np.linspace(0, 6.2, 16)],
                (210, 186, 140), 720 + k, amp=2, density=0.8, slen=(6, 14), sw=(2, 4), angle=0.4, angvar=0.8)
    # front wall
    L.paint(rect(x0w, 22, QX, 210), (140, 112, 90), 800, amp=2, density=0.3, slen=(10, 30), sw=(3, 6), var=12)
    yy = 24
    row = 0
    while yy < 200:
        xx = x0w + (row % 2) * 40
        while xx < QX:
            w = rng.uniform(60, 120)
            L.paint(rect(xx + 3, yy + 3, min(xx + w - 3, QX), yy + 33), (166 + rng.randint(-14, 14),
                    132 + rng.randint(-12, 12), 102 + rng.randint(-10, 10)), int(xx * 3 + yy), amp=2,
                    density=0.2, slen=(6, 16), sw=(2, 4), var=10)
            xx += w
        yy += 36
        row += 1
    L.paint(rect(x0w, 172, QX, 212), (62, 84, 64), 900, amp=3, density=0.6, slen=(4, 14), sw=(2, 4), var=12,
            angle=1.57, angvar=0.5)
    # harbor steps down to the walkway
    for k in range(NSTEP):
        sx0 = STEP_X0 + k * STEP_RUN
        ty = (k + 1) * STEP_DROP
        L.paint(rect(sx0, ty - 4, STEP_X1 + 30, 212), (172, 142, 108), 1000 + k, amp=1.5, density=0.3,
                slen=(6, 16), sw=(2, 4), var=12)
        L.paint(rect(sx0 - 2, ty - 6, STEP_X1 + 30, ty + 4), (244, 200, 146), 1010 + k, amp=1, density=0)
        L.paint(rect(sx0 - 2, ty + 4, sx0 + 10, 212), (120, 94, 76), 1020 + k, amp=1, density=0)
    # walkway ledge
    L.paint(rect(STEP_X1 + 20, WALK_Y - 6, SLIP_X0 + 20, WALK_Y + 10), (236, 196, 140), 1100, amp=1.5,
            density=0.5, slen=(10, 30), sw=(2, 4), var=12)
    L.paint(rect(STEP_X1 + 20, WALK_Y + 10, SLIP_X0 + 20, 214), (126, 100, 82), 1101, amp=1.5, density=0.3,
            slen=(10, 30), sw=(2, 4), var=12)
    for mx in np.arange(STEP_X1 + 200, SLIP_X0, 420):
        L.paint([(mx + 10 * math.cos(a), WALK_Y + 40 + 10 * math.sin(a)) for a in np.linspace(0, 6.2, 10)],
                (60, 52, 50), int(mx), amp=1, density=0)
    # slipway back up to the quay
    L.paint([(SLIP_X0, WALK_Y + 2), (SLIP_X1, 2), (SLIP_X1 + 30, 2), (SLIP_X1 + 30, 214), (SLIP_X0, 214)],
            (176, 146, 110), 1200, amp=2, density=0.4, slen=(10, 30), sw=(3, 5), var=14, angle=-0.29, angvar=0.1)
    L.line([(SLIP_X0, WALK_Y - 2), (SLIP_X1, -2)], (246, 204, 150), 5)
    # quay end
    L.paint(rect(QX - 36, -62, QX, 214), (150, 120, 96), 1300, amp=2, density=0.3, slen=(10, 30), sw=(2, 4))
    L.paint(rect(QX - 10, -62, QX, 214), (236, 190, 140), 1301, amp=1, density=0)
    return L


def draw_water(p, cam, t):
    left = cam.x - W / 2 / cam.z - 50
    right = cam.x + W / 2 / cam.z + 50
    bottom = cam.y + H / 2 / cam.z + 60
    p.poly(rect(left, WATER_Y, right, bottom), (34, 126, 138), 5000, amp=2)
    p.poly(rect(left, WATER_Y, right, WATER_Y + 18), (58, 152, 156), 5001, amp=2)
    cell = 130
    b = p.boil
    for ci in range(int(left // cell), int(right // cell) + 1):
        for j in range(5):
            rng = random.Random(ci * 131 + j * 17 + b * 7)
            x = ci * cell + rng.uniform(0, cell) + 12 * math.sin(t * 1.3 + ci + j)
            y = WATER_Y + 8 + abs(rng.gauss(0, 1)) * (bottom - WATER_Y) * 0.35
            if y > bottom:
                continue
            L = rng.uniform(18, 70)
            r = rng.random()
            col = (248, 186, 120, 220) if r < 0.3 else (20, 88, 104, 200) if r < 0.5 else (110, 200, 200, 210)
            p.line([(x, y), (x + L, y)], col, rng.uniform(2.5, 6))


def draw_posts(p, cam):
    par = 1.35
    left = cam.x * par - W / 2 / cam.z ** par - 300
    right = cam.x * par + W / 2 / cam.z ** par + 300
    for k in range(int(left // 1100), int(right // 1100) + 1):
        x = k * 1100 + 300
        p.poly(rect(x, 120, x + 48, 1400), (70, 50, 42), 7000 + k, amp=2, par=par)
        p.poly(rect(x + 30, 120, x + 48, 1400), (196, 124, 74), 7100 + k, amp=1.5, par=par)
        p.poly(rect(x - 4, 112, x + 52, 128), (110, 80, 60), 7200 + k, amp=1.5, par=par)
        p.line([(x, 220), (x - 60, 300), (x - 140, 330)], (190, 170, 130), 5, par=par)


def draw_gulls(p, t):
    for i in range(6):
        sx = (i * 397 + t * (30 + 12 * (i % 3))) % (W + 380) - 200
        sy = 110 + (i * 131) % 280 + 14 * math.sin(t * 0.9 + i)
        sz = 10 + (i % 3) * 5
        fl = math.sin(t * 7 + i * 1.7)
        lw = [(sx - sz, sy - sz * 0.5 * fl), (sx - sz * 0.4, sy - sz * 0.15), (sx, sy)]
        rw = [(sx, sy), (sx + sz * 0.4, sy - sz * 0.15), (sx + sz, sy - sz * 0.5 * fl)]
        p.d.line(lw, fill=(246, 240, 232, 240), width=3, joint='curve')
        p.d.line(rw, fill=(246, 240, 232, 240), width=3, joint='curve')


def draw_splash(p, tt):
    if SPLASH_T and SPLASH_T <= tt < SPLASH_T + 1.4:
        s = tt - SPLASH_T
        x, _, _ = crate_at(TOPPLE, tt)
        rng = random.Random(42)
        for j in range(14):
            vx, vy = rng.uniform(-260, 260), rng.uniform(-620, -240)
            px, py = x + vx * s, WATER_Y + vy * s + 0.5 * 1500 * s * s
            if py > WATER_Y + 10:
                continue
            r = rng.uniform(8, 20) * (1 + s)
            p.circle((px, py), r, (244, 248, 246, int(230 * (1 - s / 1.4))), 8000 + j, amp=2)
        p.poly([(x - 60 - 200 * s, WATER_Y + 4), (x + 60 + 200 * s, WATER_Y + 4),
                (x + 40 + 180 * s, WATER_Y + 18), (x - 40 - 180 * s, WATER_Y + 18)],
               (230, 244, 240, int(200 * (1 - s / 1.4))), 8100, amp=3)


def draw_dust(p, tt, rs):
    # skid dust while braking, impact dust where the crates land
    if 10.75 <= tt < 11.9:
        s = tt - 10.75
        for j in range(6):
            k = s - j * 0.12
            if k <= 0 or k > 0.7:
                continue
            c = (Xat(10.75 + j * 0.12) - 98 - 40 * k, -10 - 50 * k)
            p.circle(c, 14 + 50 * k, (226, 196, 152, int(170 * (1 - k / 0.7))), 8200 + j, amp=3)
    if CRATE_HIT_T <= tt < CRATE_HIT_T + 1.2:
        s = tt - CRATE_HIT_T
        for j in range(8):
            c = (CR_X - 200 + j * 60 + 30 * s * (j - 4), -20 - 60 * s)
            p.circle(c, 24 + 70 * s, (226, 196, 152, int(160 * (1 - s / 1.2))), 8300 + j, amp=4)


# ---------------------------------------------------------------- compositing
_LAY = {}


def init_layers():
    if _LAY:
        return
    print('building layers ...', flush=True)
    _LAY['sky'] = build_sky()
    _LAY['hills'] = build_hills()
    _LAY['town'] = build_town()
    _LAY['world'] = build_world()
    texs = []
    yy, xx = np.mgrid[0:H, 0:W]
    r2 = ((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2
    vign = (1 - 0.2 * np.clip(r2 - 0.25, 0, 2)).astype(np.float32)
    for sd in range(3):
        rng = random.Random(500 + sd)
        im = Image.new('L', (W, H), 128)
        d = ImageDraw.Draw(im)
        for _ in range(16000):
            x, y = rng.uniform(0, W), rng.uniform(0, H)
            Ls, a = rng.uniform(8, 42), rng.gauss(0.15, 0.6)
            d.line([(x, y), (x + Ls * math.cos(a), y + Ls * math.sin(a))],
                   fill=int(clamp(rng.gauss(128, 26), 40, 215)), width=rng.randint(2, 6))
        im = im.filter(ImageFilter.GaussianBlur(0.7))
        a = np.asarray(im, np.float32)
        texs.append((1 + (a - 128) / 128 * 0.17) * vign)
    _LAY['tex'] = texs
    print('layers ready', flush=True)


def render_frame(fi):
    t = fi / FPS
    tt = tau(t)
    cam, flags = camera(t)
    frame = _LAY['sky'].copy()
    _LAY['hills'].blit(frame, cam, 0.15)
    _LAY['town'].blit(frame, cam, 0.6)
    _LAY['world'].blit(frame, cam, 1.0)
    p = Painter(frame, cam, fi)
    draw_gulls(p, t)
    draw_crates(p, tt)
    draw_dust(p, tt, None)
    draw_ferry(p, tt, 'back', t)

    # deckhand on the aft deck
    dpose, du = deckhand_pose(t, tt)
    droot = (hinge_x(tt) + du, DECK_Y)
    DX = mkxf(droot, 0.0, -1, 1.06)
    for part in ('far', 'body', 'near'):
        draw_char(p, DX, 1.06, DECKHAND, dpose, part, 900, f=-1)

    # courier and bicycle
    rs = rider_state(tt)
    on_bike_t = 4.9
    pose = rider_pose(t, tt, rs)
    BX = mkxf((rs['x'], rs['y']), rs['pitch'], 1, 1.0)
    bst = dict(crank=rs['crank'], dist=rs['dist'], spd=rs['spd'] if t > 5.3 else 0.0,
               strap=strap_end(t), stand=t < 5.2, parcel_in_basket=parcel_mode(t) == 'basket',
               pitch=rs['pitch'])
    if t < on_bike_t:
        draw_bike(p, BX, bst)
        draw_char(p, BX, 1.0, COURIER, pose, 'far', 100)
        draw_char(p, BX, 1.0, COURIER, pose, 'body', 100)
        draw_char(p, BX, 1.0, COURIER, pose, 'nearleg', 100)
        if parcel_mode(t) == 'hands':
            c = lerp2(pose['handN'], pose['handF'], 0.5)
            draw_parcel(p, BX((c[0] + 8, c[1] - 6)), 0.0, 1.0, 120)
        draw_char(p, BX, 1.0, COURIER, pose, 'neararm', 100)
    else:
        draw_char(p, BX, 1.0, COURIER, pose, 'far', 100)
        draw_bike(p, BX, bst, front=False)
        draw_char(p, BX, 1.0, COURIER, pose, 'body', 100)
        draw_char(p, BX, 1.0, COURIER, pose, 'nearleg', 100)
        draw_bike(p, BX, bst, back=False)
        mode = parcel_mode(t)
        if mode == 'hands':
            c = lerp2(pose['handN'], pose['handF'], 0.5)
            draw_parcel(p, BX((c[0], c[1] - 4)), 0.0, 1.0, 120)
        elif mode == 'deckhand':
            c = lerp2(dpose['handN'], dpose['handF'], 0.5)
            draw_parcel(p, DX((c[0], c[1] - 4)), 0.0, 1.0, 120)
        draw_char(p, BX, 1.0, COURIER, pose, 'neararm', 100)
    draw_ferry(p, tt, 'front', t)
    draw_water(p, cam, t)
    draw_splash(p, tt)
    if flags.get('posts'):
        draw_posts(p, cam)

    arr = np.asarray(frame.convert('RGB'), np.float32)
    tex = _LAY['tex'][(fi // 3) % 3]
    arr = arr * tex[..., None] * np.array([1.03, 1.0, 0.96], np.float32)
    # fade in from black and out at the very end
    fade = min(1.0, t / 0.5) * min(1.0, (DUR - t) / 0.6)
    arr *= fade
    return np.clip(arr, 0, 255).astype(np.uint8)


def _worker(fi):
    return fi, render_frame(fi).tobytes()


def render_video(out):
    import multiprocessing as mp
    init_layers()
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}',
           '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16',
           '-pix_fmt', 'yuv420p', out]
    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    ctx = mp.get_context('fork')
    with ctx.Pool(os.cpu_count()) as pool:
        for fi, buf in pool.imap(_worker, range(NF), chunksize=4):
            ff.stdin.write(buf)
            if fi % 60 == 0:
                print(f'frame {fi}/{NF}', flush=True)
    ff.stdin.close()
    ff.wait()


def summary():
    print(f'QX={QX:.0f} STEP_X0={STEP_X0:.0f} SLIP={SLIP_X0:.0f}-{SLIP_X1:.0f} CR_X={CR_X:.0f}')
    print(f'land tau={LAND_T:.3f} real={real(LAND_T):.3f} x={LAND_X:.0f} u_L={U_L:.0f} vrel={VREL:.0f}')
    print(f'stop tau={STOP_T:.3f} real={real(STOP_T):.3f} hand-off starts {HAND_T:.2f}')
    print(f'crate hit {CRATE_HIT_T:.2f}, splash tau {SPLASH_T}')
    hx = hinge_x(LAUNCH_T + 0.2)
    print(f'lip at launch+0.2: x={hx - RAMP_L * math.cos(ramp_phi(LAUNCH_T + .2)) - QX:.0f} past quay edge')


if __name__ == '__main__':
    if len(sys.argv) >= 2 and sys.argv[1] == '--summary':
        summary()
    elif len(sys.argv) >= 3 and sys.argv[1] == '--still':
        init_layers()
        ts = [float(v) for v in sys.argv[2].split(',')]
        outdir = sys.argv[3] if len(sys.argv) > 3 else '.'
        os.makedirs(outdir, exist_ok=True)
        for tv in ts:
            img = Image.fromarray(render_frame(int(round(tv * FPS))))
            path = os.path.join(outdir, f'still_{tv:05.2f}.png')
            img.save(path)
            print(path)
    elif len(sys.argv) >= 3 and sys.argv[1] == '--render':
        render_video(sys.argv[2])
    else:
        print(__doc__)

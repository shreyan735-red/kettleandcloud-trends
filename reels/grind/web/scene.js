// "Discipline" climb: a 10 s stick-figure reel on a dark stage staircase.
// Every frame is a pure function of time: renderFrame(f) draws frame f (30 fps).
const W = 1080, H = 1920, FPS = 30, DUR = 20;
window.TOTAL_FRAMES = DUR * FPS;
const cv = document.getElementById('c'), ctx = cv.getContext('2d');

// ---------- math ----------
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = {
  lin: t => t,
  in: t => t * t,
  out: t => 1 - (1 - t) * (1 - t),
  io: t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
  back: t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
};
// keyframes: [[t, v, easeName?], ...] ; ease applies to the segment ending at that key
function kf(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, v0] = keys[i - 1], [t1, v1, e] = keys[i];
      return lerp(v0, v1, (ease[e || 'io'])((t - t0) / (t1 - t0)));
    }
  }
  return keys[keys.length - 1][1];
}
const win = (t, a, b) => clamp((t - a) / (b - a));      // 0..1 ramp
const pulse = (t, a, b, c, d) => win(t, a, b) * (1 - win(t, c, d));
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const P = (x, y) => ({ x, y });
const add = (a, b) => P(a.x + b.x, a.y + b.y);
const rot = (p, c, a) => { const s = Math.sin(a), co = Math.cos(a), dx = p.x - c.x, dy = p.y - c.y; return P(c.x + dx * co - dy * s, c.y + dx * s + dy * co); };

// ---------- world: the staircase ----------
const R = 74, RISE = 56, NT = 30;          // tread run, riser height, top landing tread
const V = P(-58, -34);                       // depth vector (into the screen, up-right)
const ZF = P(V.x * .5, V.y * .5);           // characters walk mid-depth
const treadY = n => -Math.min(n, NT) * RISE;
const slopeY = s => -Math.min(s, NT) * RISE; // smooth ground line under the hip
const treadCX = n => n * R + R / 2;

// ---------- timeline ----------
// discipline progress (in treads). Stops at k+.5 so both feet are planted.
const S_KEYS = [[0, 0], [1.2, 3, 'lin'], [2.1, 4.5, 'out'], [2.95, 4.5], [4.3, 7.5], [5.05, 7.5], [6.2, 10.5], [7.55, 10.5], [8.6, 13.5], [9.6, 13.5], [10.3, 15.5, 'in'], [15.4, 29.5, 'lin'], [16.6, 31.5, 'out'], [20, 31.5]];
const sD = t => kf(t, S_KEYS);
const CAST1 = .7, OBJ1 = 6, HIT1 = 2.55;      // rain cloud
const CAST2 = 3.1, OBJ2 = 10.5, HIT2 = 4.55;  // brick wall
const CAST3 = 5.4, OBJ3 = 14.2, HIT3 = 7.3;    // cozy bed + snooze alarm
const LEAP = 8.6, BARGE = 9.05;
const KICK = HIT1 - .05, PUNCH = HIT2 - .02, RELEASE = BARGE;
const WIN = 17.0;   // victory at the top

// ---------- figure rig ----------
const RIG = { thigh: 86, shin: 86, torso: 122, neck: 12, head: 31, upper: 64, fore: 60, hipH: 136, foot: 20 };

function ik(h, f, l1, l2, d) {               // knee/elbow for a 2-bone chain, bending toward facing d
  let dx = f.x - h.x, dy = f.y - h.y, dist = Math.hypot(dx, dy);
  const max = l1 + l2 - .5;
  if (dist > max) { f = P(h.x + dx / dist * max, h.y + dy / dist * max); dx = f.x - h.x; dy = f.y - h.y; dist = max; }
  const a = Math.acos(clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1));
  const base = Math.atan2(dy, dx), ang = base - a * d * Math.sign(1);
  // pick the solution whose knee points along facing d
  const k1 = P(h.x + Math.cos(base - a) * l1, h.y + Math.sin(base - a) * l1);
  const k2 = P(h.x + Math.cos(base + a) * l1, h.y + Math.sin(base + a) * l1);
  return { knee: (k1.x - k2.x) * d > 0 ? k1 : k2, foot: f };
}
const fromDown = (o, a, L, d) => P(o.x + d * Math.sin(a) * L, o.y + Math.cos(a) * L);

// walking pose at progress s, facing d, with arm style
function walkPose(s, d, armMode, tt, hipH = RIG.hipH) {
  const r = RIG;
  const bob = -Math.abs(Math.sin(Math.PI * s)) * 7;
  const hip = P(s * R + R / 2 + ZF.x, slopeY(s) - hipH + bob + ZF.y);
  const lean = .12;
  const neck = P(hip.x + d * Math.sin(lean) * r.torso, hip.y - Math.cos(lean) * r.torso);
  const head = P(neck.x + d * Math.sin(lean) * (r.neck + r.head), neck.y - Math.cos(lean) * (r.neck + r.head));
  const feet = [];
  for (let j = 0; j < 2; j++) {
    const q = (s - j + .5) / 2, b = Math.floor(q), f = q - b, T = 2 * b + j;
    let fp;
    if (f < .5) fp = P(treadCX(T) + ZF.x, treadY(T) + ZF.y);
    else {
      const w = (f - .5) * 2;
      const a = P(treadCX(T) + ZF.x, treadY(T) + ZF.y), bb = P(treadCX(T + 2) + ZF.x, treadY(T + 2) + ZF.y);
      fp = P(lerp(a.x, bb.x, ease.io(w)), lerp(a.y, bb.y, ease.out(w)) - Math.sin(Math.PI * w) * 46);
    }
    // feet sit a touch behind centre so the toe points forward
    fp = P(fp.x - d * 6, fp.y);
    const leg = ik(hip, fp, r.thigh, r.shin, d);
    feet.push(leg);
  }
  const sh = P(neck.x, neck.y + 10);
  const ph = Math.PI * s;
  const arms = [];
  for (let j = 0; j < 2; j++) {
    let a, e;
    if (armMode === 'reach') { a = 1.15 + Math.sin(tt * 3 + j) * .12 + (j ? -.15 : 0); e = .25; }
    else { a = (j ? 1 : -1) * Math.sin(ph) * .55 + .08; e = .45 + Math.max(0, (j ? 1 : -1) * Math.sin(ph)) * .4; }
    const el = fromDown(sh, a, r.upper, d), hd = fromDown(el, a + e, r.fore, d);
    arms.push({ el, hd });
  }
  return { hip, neck, head, sh, legs: feet, arms, d };
}

// FK pose from angles; o = {torso, t0,k0,t1,k1, a0,e0,a1,e1, drop}
function fkPose(hip, d, o) {
  const r = RIG;
  hip = P(hip.x, hip.y + (o.drop || 0));
  const neck = P(hip.x + d * Math.sin(o.torso) * r.torso, hip.y - Math.cos(o.torso) * r.torso);
  const head = P(neck.x + d * Math.sin(o.torso) * (r.neck + r.head), neck.y - Math.cos(o.torso) * (r.neck + r.head));
  const legs = [[o.t0, o.k0], [o.t1, o.k1]].map(([t, k]) => {
    const knee = fromDown(hip, t, r.thigh, d); return { knee, foot: fromDown(knee, t - k, r.shin, d) };
  });
  const sh = P(neck.x, neck.y + 10);
  const arms = [[o.a0, o.e0], [o.a1, o.e1]].map(([a, e]) => {
    const el = fromDown(sh, a, r.upper, d); return { el, hd: fromDown(el, a + e, r.fore, d) };
  });
  return { hip, neck, head, sh, legs, arms, d };
}
function mixPose(A, B, w) {
  if (w <= 0) return A; if (w >= 1) return B;
  const m = (a, b) => P(lerp(a.x, b.x, w), lerp(a.y, b.y, w));
  return {
    hip: m(A.hip, B.hip), neck: m(A.neck, B.neck), head: m(A.head, B.head), sh: m(A.sh, B.sh), d: A.d,
    legs: A.legs.map((l, i) => ({ knee: m(l.knee, B.legs[i].knee), foot: m(l.foot, B.legs[i].foot) })),
    arms: A.arms.map((a, i) => ({ el: m(a.el, B.arms[i].el), hd: m(a.hd, B.arms[i].hd) })),
  };
}
function mixAngles(A, B, w) { const o = {}; for (const k in A) o[k] = lerp(A[k], B[k] ?? A[k], w); return o; }
function rotPose(p, c, a) {
  const r = q => rot(q, c, a);
  return { hip: r(p.hip), neck: r(p.neck), head: r(p.head), sh: r(p.sh), d: p.d,
    legs: p.legs.map(l => ({ knee: r(l.knee), foot: r(l.foot) })), arms: p.arms.map(a => ({ el: r(a.el), hd: r(a.hd) })) };
}

// poses (facing right; thigh/arm angles measured from straight down, + = forward)
const POSE = {
  ready: { torso: .06, t0: .35, k0: .45, t1: -.3, k1: .25, a0: .35, e0: 1.2, a1: .1, e1: 1.3, drop: 10 },
  kickUp: { torso: -.28, t0: 1.35, k0: 2.0, t1: -.12, k1: .25, a0: -.5, e0: .9, a1: .9, e1: 1.4, drop: 4 },
  kickOut: { torso: -.5, t0: 1.85, k0: .05, t1: -.22, k1: .1, a0: -1.0, e0: .4, a1: .7, e1: 1.6, drop: 0 },
  punchUp: { torso: -.12, t0: .5, k0: .6, t1: -.45, k1: .2, a0: -.5, e0: 2.1, a1: .8, e1: 1.5, drop: 18 },
  punchOut: { torso: .32, t0: .55, k0: .5, t1: -.55, k1: .1, a0: 1.6, e0: .02, a1: -.5, e1: 1.6, drop: 14 },
  grab: { torso: .15, t0: .45, k0: .55, t1: -.45, k1: .2, a0: 1.45, e0: .35, a1: 1.3, e1: .4, drop: 16 },
  throwOver: { torso: -.45, t0: .3, k0: .3, t1: -.55, k1: .15, a0: 3.0, e0: .3, a1: 2.8, e1: .4, drop: 8 },
  stand: { torso: .02, t0: .12, k0: .08, t1: -.1, k1: .05, a0: .12, e0: .15, a1: -.08, e1: .2, drop: 0 },
  cast: { torso: -.1, t0: .2, k0: .3, t1: -.25, k1: .2, a0: 2.7, e0: .25, a1: 1.0, e1: .3, drop: 0 },
  flail: { torso: .3, t0: 1.2, k0: 1.0, t1: -.6, k1: 1.2, a0: 2.4, e0: .8, a1: -1.4, e1: 1.0, drop: 0 },
};

function drawLimb(c, pts, w, col, out, ow) {
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (out) { c.strokeStyle = out; c.lineWidth = w + ow * 2; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke(); }
  c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();
}
function footTip(leg, d) { return P(leg.foot.x + d * RIG.foot, leg.foot.y + 2); }
function drawFigure(c, p, st) {
  const d = p.d, back = 1, front = 0;
  const lw = st.lw;
  // far limbs
  drawLimb(c, [p.sh, p.arms[back].el, p.arms[back].hd], lw, st.far, st.outline, st.ow);
  drawLimb(c, [p.hip, p.legs[back].knee, p.legs[back].foot, footTip(p.legs[back], d)], lw, st.far, st.outline, st.ow);
  // torso + head outline pass, then fill pass (keeps joints clean)
  drawLimb(c, [p.hip, p.neck], lw + 1, st.body, st.outline, st.ow);
  drawLimb(c, [p.hip, p.legs[front].knee, p.legs[front].foot, footTip(p.legs[front], d)], lw, st.body, st.outline, st.ow);
  c.beginPath(); c.arc(p.head.x, p.head.y, RIG.head + st.ow, 0, 7); c.fillStyle = st.outline || st.body; c.fill();
  c.beginPath(); c.arc(p.head.x, p.head.y, RIG.head, 0, 7); c.fillStyle = st.body; c.fill();
  if (st.headShade) { const g = c.createRadialGradient(p.head.x - d * 8, p.head.y - 10, 4, p.head.x, p.head.y, RIG.head); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, st.headShade); c.fillStyle = g; c.fill(); }
  drawLimb(c, [p.sh, p.arms[front].el, p.arms[front].hd], lw, st.body, st.outline, st.ow);
}
const ST_DISC = { body: '#ffffff', far: '#a9a8b4', outline: '#15141b', ow: 3.5, lw: 13, headShade: 'rgba(150,150,170,.35)' };
const ST_DIST = { body: '#9a8592', far: '#6c5a66', outline: '#3a2c35', ow: 2.5, lw: 14, headShade: 'rgba(30,25,45,.45)' };

function label(c, txt, x, y, a = 1, z = 1) {
  c.save(); c.globalAlpha = a; c.font = `700 ${Math.round(30 / z)}px Poppins`; c.letterSpacing = `${(2.5 / z).toFixed(1)}px`;
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  c.shadowColor = 'rgba(0,0,0,.85)'; c.shadowBlur = 10 / z; c.fillStyle = '#fff'; c.fillText(txt, x, y); c.restore();
}

// ---------- background ----------
const curtain = document.createElement('canvas'); curtain.width = 1600; curtain.height = H;
(function buildCurtain() {
  const c = curtain.getContext('2d'), r = rng(7);
  c.fillStyle = '#090b12'; c.fillRect(0, 0, 1600, H);
  let x = 0;
  while (x < 1600) {
    const w = 60 + r() * 70;
    const g = c.createLinearGradient(x, 0, x + w, 0);
    const hi = 22 + r() * 14;
    g.addColorStop(0, '#07080e'); g.addColorStop(.45, `rgb(${hi * .62 | 0},${hi * .7 | 0},${hi | 0})`); g.addColorStop(.6, `rgb(${hi * .55 | 0},${hi * .62 | 0},${hi * .92 | 0})`); g.addColorStop(1, '#06070c');
    c.fillStyle = g; c.fillRect(x, 0, w + 1, H); x += w;
  }
  const v = c.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(0,0,0,.55)'); v.addColorStop(.5, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.4)');
  c.fillStyle = v; c.fillRect(0, 0, 1600, H);
})();
const grains = [0, 1, 2, 3].map(i => {
  const g = document.createElement('canvas'); g.width = 540; g.height = 960; const c = g.getContext('2d'), id = c.createImageData(540, 960), r = rng(100 + i);
  for (let k = 0; k < id.data.length; k += 4) { const v = r() * 255; id.data[k] = id.data[k + 1] = id.data[k + 2] = v; id.data[k + 3] = 255; }
  c.putImageData(id, 0, 0); return g;
});
const DUST = (() => { const r = rng(3); return Array.from({ length: 70 }, () => ({ x: r() * W, y: r() * H, s: .6 + r() * 1.8, v: 6 + r() * 14, ph: r() * 6 })); })();

// ---------- stairs ----------
function drawStairs(c, n0, n1, glowX) {
  // risers + treads
  for (let n = Math.min(n1, NT); n >= n0; n--) {
    const x = n * R, yt = treadY(n), yb = treadY(n - 1);
    if (n <= NT) {
      // riser face (lit, light grey)
      const g = c.createLinearGradient(0, yt, 0, yb);
      g.addColorStop(0, '#dcd9e4'); g.addColorStop(1, '#8e8b99');
      c.fillStyle = g; c.beginPath(); c.moveTo(x, yb); c.lineTo(x, yt); c.lineTo(x + V.x, yt + V.y); c.lineTo(x + V.x, yb + V.y); c.closePath(); c.fill();
    }
    // tread top
    const len = n >= NT ? R * 40 : R;
    const tg = c.createLinearGradient(0, yt + V.y, 0, yt);
    tg.addColorStop(0, '#4a4955'); tg.addColorStop(1, '#6e6c79');
    c.fillStyle = tg; c.beginPath(); c.moveTo(x, yt); c.lineTo(x + len, yt); c.lineTo(x + len + V.x, yt + V.y); c.lineTo(x + V.x, yt + V.y); c.closePath(); c.fill();
    // bright nosing on the front edge of the tread
    c.strokeStyle = 'rgba(245,242,255,.85)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x + 2, yt - 1); c.lineTo(x + V.x + 1, yt + V.y - 1); c.stroke();
  }
  // side wall (the zig-zag face nearest the camera) with brickwork
  c.save();
  c.beginPath(); c.moveTo(n0 * R, 4000);
  for (let n = n0; n <= Math.min(n1, NT); n++) { c.lineTo(n * R, treadY(n - 1)); c.lineTo(n * R, treadY(n)); c.lineTo((n + 1) * R, treadY(n)); }
  const xe = (Math.max(n1, NT) + 40) * R; c.lineTo(xe, treadY(NT)); c.lineTo(xe, 4000); c.closePath();
  const wg = c.createLinearGradient(0, treadY(n0) , 0, treadY(n0) + 900);
  wg.addColorStop(0, '#24252e'); wg.addColorStop(1, '#0d0e13');
  c.fillStyle = wg; c.fill(); c.clip();
  c.strokeStyle = 'rgba(255,255,255,.045)'; c.lineWidth = 2;
  const yTop = treadY(n1) - 100, yBot = treadY(n0) + 1400;
  for (let y = Math.floor(yTop / 90) * 90, row = 0; y < yBot; y += 90, row++) {
    c.beginPath(); c.moveTo(n0 * R - 100, y); c.lineTo(xe, y); c.stroke();
    const off = (Math.floor(y / 90) & 1) * 110;
    for (let x = Math.floor((n0 * R - 300) / 220) * 220 + off; x < xe; x += 220) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 90); c.stroke(); }
  }
  // soft shading from the stair edge downward
  c.restore();
  // edge highlight along the zig-zag
  c.strokeStyle = 'rgba(210,205,225,.55)'; c.lineWidth = 2; c.beginPath();
  for (let n = n0; n <= Math.min(n1, NT); n++) { c.moveTo(n * R, treadY(n - 1)); c.lineTo(n * R, treadY(n)); c.lineTo((n + 1) * R, treadY(n)); }
  c.stroke();
}

// ---------- effects ----------
function glow(c, x, y, r, col, a) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
}
// purple cast from hand h to target p, starting at tc
function drawCast(c, t, tc, h, p, seed) {
  const lt = t - tc; if (lt < 0 || lt > 1.6) return;
  c.save(); c.globalCompositeOperation = 'lighter';
  const r = rng(seed);
  // charging orb
  const orbA = pulse(lt, 0, .35, .5, .75);
  if (orbA > 0) {
    const rad = 26 + 34 * ease.out(win(lt, 0, .45)) + Math.sin(lt * 40) * 3;
    glow(c, h.x, h.y, rad * 2.6, 'rgba(255,110,180,A)', .45 * orbA);
    glow(c, h.x, h.y, rad, 'rgba(255,190,225,A)', .95 * orbA);
    for (let i = 0; i < 14; i++) {
      const a = r() * 6.28 + lt * (3 + r() * 4), d = rad * (.9 + r() * 1.3) * (1 - .3 * Math.sin(lt * 9 + i));
      glow(c, h.x + Math.cos(a) * d, h.y + Math.sin(a) * d, 7, 'rgba(255,215,240,A)', .9 * orbA);
    }
  }
  // stream of sparkles to the target
  for (let i = 0; i < 26; i++) {
    const st = .42 + i * .011, u = (lt - st) / .26;
    if (u < 0 || u > 1.15) continue;
    const k = clamp(u), arc = Math.sin(Math.PI * k) * -70;
    const x = lerp(h.x, p.x, ease.in(k)) + (r() - .5) * 26, y = lerp(h.y, p.y, ease.in(k)) + arc + (r() - .5) * 26;
    const a = u > 1 ? 1 - (u - 1) / .15 : 1;
    glow(c, x, y, 18, 'rgba(255,130,195,A)', .7 * a); glow(c, x, y, 6, 'rgba(255,240,250,A)', a);
  }
  // smoke puff at target
  const pl = lt - .68;
  if (pl > 0 && pl < .9) {
    const a = 1 - pl / .9;
    for (let i = 0; i < 12; i++) {
      const an = r() * 6.28, sp = 60 + r() * 120, rr = 40 + r() * 50;
      const x = p.x + Math.cos(an) * sp * ease.out(clamp(pl / .6)), y = p.y - 60 + Math.sin(an) * sp * .7 * ease.out(clamp(pl / .6)) - pl * 40;
      glow(c, x, y, rr * (1 + pl), 'rgba(225,110,170,A)', .38 * a);
    }
    for (let i = 0; i < 22; i++) {
      const an = r() * 6.28, sp = 120 + r() * 260;
      glow(c, p.x + Math.cos(an) * sp * pl, p.y - 60 + Math.sin(an) * sp * pl, 5, 'rgba(255,225,240,A)', a);
    }
  }
  c.restore();
}
function drawImpact(c, t, ti, p, seed) {
  const lt = t - ti; if (lt < 0 || lt > .7) return;
  const r = rng(seed);
  c.save(); c.globalCompositeOperation = 'lighter';
  const a = 1 - clamp(lt / .3);
  glow(c, p.x, p.y, 70 + lt * 500, 'rgba(255,255,255,A)', .95 * a);
  glow(c, p.x, p.y, 40 + lt * 200, 'rgba(255,255,255,A)', a);
  // star burst rays
  c.strokeStyle = '#fff'; c.lineCap = 'round';
  const ra = 1 - clamp(lt / .22);
  for (let i = 0; i < 16; i++) {
    const an = i / 16 * 6.28 + r() * .3, L = 90 + r() * 190, s0 = 30 + lt * 300;
    c.globalAlpha = ra; c.lineWidth = 3 + r() * 6;
    c.beginPath(); c.moveTo(p.x + Math.cos(an) * s0, p.y + Math.sin(an) * s0); c.lineTo(p.x + Math.cos(an) * (s0 + L * ra), p.y + Math.sin(an) * (s0 + L * ra)); c.stroke();
  }
  // shockwave ring
  c.globalAlpha = (1 - clamp(lt / .5)) * .8; c.lineWidth = 6 * (1 - clamp(lt / .5)) + 1;
  c.beginPath(); c.arc(p.x, p.y, 40 + ease.out(clamp(lt / .5)) * 320, 0, 7); c.stroke();
  // sparks
  for (let i = 0; i < 24; i++) {
    const an = r() * 6.28, sp = 500 + r() * 900, x = p.x + Math.cos(an) * sp * lt, y = p.y + Math.sin(an) * sp * lt + 1400 * lt * lt;
    c.globalAlpha = 1 - clamp(lt / .6); glow(c, x, y, 6, 'rgba(255,250,235,A)', 1);
  }
  c.restore();
}
function shards(c, t, ti, p, seed, cols, n = 18) {
  const lt = t - ti; if (lt < 0 || lt > 1.6) return;
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const an = -Math.PI * (.05 + r() * .9), sp = 300 + r() * 700;
    const x = p.x + Math.cos(an) * sp * lt, y = p.y + Math.sin(an) * sp * lt + 1700 * lt * lt;
    const s = 6 + r() * 14, rr = r() * 6 + lt * (r() * 20 - 10);
    c.save(); c.translate(x, y); c.rotate(rr); c.globalAlpha = 1 - clamp((lt - 1) / .6);
    c.fillStyle = cols[i % cols.length]; c.beginPath(); c.moveTo(-s, -s * .4); c.lineTo(s, -s * .7); c.lineTo(s * .3, s * .8); c.closePath(); c.fill(); c.restore();
  }
}

// ---------- props ----------
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
// ---------- props: rain cloud, brick wall, summit flag ----------
const CLOUD = () => P(treadCX(OBJ1) + ZF.x - 15, treadY(OBJ1) + ZF.y - 392);
const groundAt = x => treadY(Math.floor((x - ZF.x) / R)) + ZF.y;
function cloudShape(c, x, y, s, col) {
  const puffs = [[-95, 10, 52], [-45, -25, 62], [15, -38, 70], [75, -15, 58], [110, 15, 44], [-10, 20, 60], [55, 22, 52]];
  c.fillStyle = col;
  for (const [dx, dy, r] of puffs) { c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, 7); c.fill(); }
}
function bolt(c, a, b, seed, w) {
  const r = rng(seed); c.beginPath(); c.moveTo(a.x, a.y);
  for (let i = 1; i < 9; i++) { const u = i / 9; c.lineTo(lerp(a.x, b.x, u) + (r() - .5) * 70, lerp(a.y, b.y, u)); }
  c.lineTo(b.x, b.y); c.lineWidth = w; c.stroke();
}
function donutShape(c, s, t) {
  // a giant donut seen a little from above: dough ring, a wavy pink icing, sprinkles
  c.save(); c.scale(s, s);
  c.fillStyle = '#8a4f22'; c.beginPath(); c.ellipse(0, 16, 130, 82, 0, 0, 7); c.fill();          // side / shadow
  c.fillStyle = '#e2a35c'; c.beginPath(); c.ellipse(0, 0, 130, 80, 0, 0, 7); c.fill();
  c.fillStyle = '#ff8cc6'; c.beginPath();
  for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, w = 1 + .06 * Math.sin(a * 7 + 1) + .04 * Math.sin(a * 13); const x = Math.cos(a) * 112 * w, y = Math.sin(a) * 68 * w; i ? c.lineTo(x, y) : c.moveTo(x, y); }
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(-40, -30, 40, 12, -.3, 0, 7); c.fill();
  c.fillStyle = '#b26a2e'; c.beginPath(); c.ellipse(0, 4, 40, 23, 0, 0, 7); c.fill();               // hole: dough inside
  c.fillStyle = '#0b0d16'; c.beginPath(); c.ellipse(0, 0, 36, 20, 0, 0, 7); c.fill();
  const r = rng(71), cols = ['#ffffff', '#ffe066', '#6fd3ff', '#7cf08a', '#c48cff', '#ff5b5b'];
  for (let i = 0; i < 46; i++) {
    const a = r() * 6.28, d = .45 + r() * .5, x = Math.cos(a) * 112 * d, y = Math.sin(a) * 68 * d;
    if (Math.hypot(x / 44, y / 26) < 1.1) continue;
    c.save(); c.translate(x, y); c.rotate(r() * 3); c.fillStyle = cols[i % cols.length]; rr(c, -9, -3, 18, 6, 3); c.fill(); c.restore();
  }
  c.restore();
}
function drawCloud(c, t) {   // temptation 1: the giant floating donut
  const sc = kf(t, [[CAST1 + .72, 0], [CAST1 + .95, 1.12, 'out'], [CAST1 + 1.1, 1]]);
  if (sc <= 0) return;
  const C = CLOUD(); const x = C.x + Math.sin(t * 1.7) * 8, y = C.y + 40 + Math.sin(t * 2.3) * 10;
  const lt = t - HIT1;
  if (lt > 1.4) return;
  c.save(); c.translate(x, y);
  if (lt < 0) {
    c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 0, 0, 280, 'rgba(255,120,190,A)', .26 + .06 * Math.sin(t * 6)); c.restore();
    c.rotate(Math.sin(t * 1.3) * .08); donutShape(c, sc, t);
    // a sweet smell: little pink hearts float off it
    for (let i = 0; i < 3; i++) { const u = ((t * .6 + i / 3) % 1); c.globalAlpha = Math.sin(Math.PI * u) * .9; c.fillStyle = '#ff9bd0';
      const hx = -60 + i * 60 + Math.sin(u * 6 + i) * 10, hy = -90 - u * 120; c.beginPath(); c.moveTo(hx, hy + 9); c.bezierCurveTo(hx - 14, hy - 2, hx - 7, hy - 13, hx, hy - 5); c.bezierCurveTo(hx + 7, hy - 13, hx + 14, hy - 2, hx, hy + 9); c.fill(); }
  } else {
    // smashed: the donut splits into chunks that spin away, crumbs fall
    const r2 = rng(72);
    for (let i = 0; i < 7; i++) {
      const an = -Math.PI * (.1 + r2() * .8), sp = 400 + r2() * 600, x2 = Math.cos(an) * sp * lt, y2 = Math.sin(an) * sp * lt + 1900 * lt * lt;
      c.save(); c.translate(x2, y2); c.rotate(r2() * 6 + lt * (r2() * 14 - 7)); c.globalAlpha = 1 - clamp((lt - 1) / .4);
      c.fillStyle = '#e2a35c'; c.beginPath(); c.arc(0, 0, 26 + r2() * 20, 0, Math.PI * (1 + r2() * .6)); c.closePath(); c.fill();
      c.fillStyle = '#ff8cc6'; c.beginPath(); c.arc(0, -4, 22, Math.PI * 1.05, Math.PI * 1.9); c.closePath(); c.fill(); c.restore();
    }
  }
  c.restore();
}
function fortPieces() {
  // pillows stacked on the steps + a blanket roof
  const WX = treadCX(OBJ2) + ZF.x, base = groundAt(WX);
  return [
    { x: WX - 70, y: base - 46, w: 120, h: 70, col: '#9ec9ff', i: 0 }, { x: WX + 55, y: base - 46, w: 120, h: 70, col: '#ffd59e', i: 0 },
    { x: WX - 10, y: base - 108, w: 130, h: 72, col: '#c9a6ff', i: 1, text: true }, { x: WX - 85, y: base - 112, w: 90, h: 60, col: '#ffb3d6', i: 1 },
    { x: WX + 80, y: base - 110, w: 90, h: 60, col: '#a8f0c6', i: 1 },
  ];
}
function drawWall(c, t) {   // temptation 2: the pillow-and-blanket fort
  const grow = clamp((t - (CAST2 + .72)) / .45);
  if (grow <= 0) return;
  const lt = t - HIT2, r = rng(51), WX = treadCX(OBJ2) + ZF.x, base = groundAt(WX);
  // blanket tent behind the pillows
  const bk = clamp(grow * 2 - 1);
  if (bk > 0 && lt < 1.3) {
    let bx = 0, by = 0, ba = 0; if (lt > 0) { bx = 900 * lt; by = -900 * lt + 2200 * lt * lt; ba = 3 * lt; }
    c.save(); c.translate(WX + bx, base - 120 + by); c.rotate(ba); c.scale(1, ease.back(bk));
    c.fillStyle = '#e0607a'; c.beginPath(); c.moveTo(-170, 80); c.quadraticCurveTo(-120, -150, 0, -170); c.quadraticCurveTo(120, -150, 170, 80); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 6;
    for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(k * 55, -150 + Math.abs(k) * 25); c.lineTo(k * 75, 80); c.stroke(); }
    c.restore();
  }
  for (const pc of fortPieces()) {
    const k = clamp(grow * 3 - pc.i * .9); if (k <= 0) continue;
    const vx = 300 + r() * 1100, vy = -400 - r() * 900, sp = (r() - .5) * 16;
    let x = pc.x, y = pc.y + (1 - ease.back(k)) * 40, a = 0;
    if (lt > 0) { x += vx * lt; y += vy * lt + 2400 * lt * lt; a = sp * lt; if (lt > 1.3) continue; }
    c.save(); c.translate(x, y); c.rotate(a); c.scale(ease.back(k), ease.back(k));
    rr(c, -pc.w / 2, -pc.h / 2, pc.w, pc.h, 26); c.fillStyle = pc.col; c.fill(); c.lineWidth = 4; c.strokeStyle = 'rgba(40,30,50,.45)'; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.35)'; rr(c, -pc.w / 2 + 12, -pc.h / 2 + 8, pc.w * .45, 12, 6); c.fill();
    c.strokeStyle = 'rgba(40,30,50,.25)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-pc.w / 2 + 6, 0); c.quadraticCurveTo(0, 8, pc.w / 2 - 6, 0); c.stroke();
    if (pc.text && lt < 0) { c.font = '700 22px Poppins'; c.textAlign = 'center'; c.fillStyle = '#3b2a55'; c.fillText('5 MORE MIN', 0, 8); }
    c.restore();
  }
  // poof when it appears; feathers when it bursts
  c.save(); c.globalCompositeOperation = 'lighter';
  { const u = t - (CAST2 + .9); if (u > 0 && u < .8) { const r3 = rng(63); for (let i = 0; i < 10; i++) glow(c, WX + (r3() - .5) * 300, base - 80 - r3() * 80 - 100 * u, 60 + 90 * u, 'rgba(255,190,225,A)', .25 * (1 - u / .8)); } }
  c.restore();
  const fu = t - HIT2;
  if (fu > 0 && fu < 2.2) {
    const r4 = rng(64);
    for (let i = 0; i < 26; i++) {
      const vx = (r4() - .3) * 700, vy = -300 - r4() * 600, fx = WX + vx * Math.min(fu, .35) + Math.sin(fu * 5 + i) * 30 * fu, fy = base - 100 + vy * Math.min(fu, .35) + 160 * Math.max(0, fu - .35);
      c.save(); c.translate(fx, fy); c.rotate(Math.sin(fu * 4 + i) * .8); c.globalAlpha = 1 - clamp((fu - 1.5) / .7);
      c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, 0, 14, 5, 0, 0, 7); c.fill(); c.restore();
    }
  }
}
// the finisher: Comfort throws a blanket over Grind; he bursts out and it flies off with Comfort
function drawBlanket(c, t, disc, spot) {
  const t0 = LEAP + .28; if (t < t0) return;
  const lt = t - BARGE;
  let cx = disc.head.x + 10, cy = (disc.head.y + disc.hip.y) / 2 - 10, a = Math.sin(t * 18) * .04, sc = ease.out(clamp((t - t0) / .12));
  if (lt > 0) { if (lt > 1.2) return; cx = spot.x + 750 * lt; cy = spot.y - 120 - 850 * lt + 2500 * lt * lt; a = -lt * 7; sc = 1; }
  c.save(); c.translate(cx, cy); c.rotate(a); c.scale(sc, sc);
  c.fillStyle = '#e0607a'; c.beginPath(); c.moveTo(-120, -170); c.quadraticCurveTo(0, -230, 120, -170); c.quadraticCurveTo(150, 60, 130, 170);
  for (let k = 0; k <= 6; k++) c.lineTo(130 - k * 43, 170 + (k % 2 ? 18 : 0));
  c.quadraticCurveTo(-150, 60, -120, -170); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 7;
  for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(k * 45, -190); c.lineTo(k * 52, 170); c.stroke(); c.beginPath(); c.moveTo(-130, k * 60); c.lineTo(130, k * 60); c.stroke(); }
  c.restore();
}
function drawBed(c, t) {   // temptation 3: a cozy bed with a ringing SNOOZE alarm
  const grow = clamp((t - (CAST3 + .72)) / .4);
  if (grow <= 0) return;
  const lt = t - HIT3; if (lt > 1.5) return;
  const BX = treadCX(OBJ3) + ZF.x, baseL = groundAt(BX - 140), baseR = groundAt(BX + 140), top = Math.min(baseL, baseR) - 120;
  const k = ease.back(grow), r = rng(81);
  const pivY = Math.max(baseL, baseR); c.save(); c.translate(BX, pivY); c.scale(.8, .8); c.translate(-BX, -pivY);
  const piece = (dx, dy, draw, seed) => {
    const rr2 = rng(seed); let x = BX + dx, y = top + dy, a = 0;
    if (lt > 0) { x += (350 + rr2() * 900) * lt; y += (-450 - rr2() * 800) * lt + 2400 * lt * lt; a = (rr2() - .5) * 14 * lt; }
    c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); draw(); c.restore();
  };
  // legs reach down to the stepped stairs
  if (lt < 0) { c.fillStyle = '#6b3f1f'; for (const dx of [-130, 120]) { const gy = groundAt(BX + dx); c.fillRect(BX + dx - 9, top + 40, 18, (gy - (top + 40)) * k); } }
  piece(150, -40, () => { rr(c, -22, -120, 44, 200, 18); c.fillStyle = '#8a5530'; c.fill(); c.strokeStyle = '#4a2a14'; c.lineWidth = 4; c.stroke(); }, 82);   // headboard
  piece(0, 20, () => { rr(c, -150, -24, 300, 56, 14); c.fillStyle = '#9b6335'; c.fill(); c.strokeStyle = '#4a2a14'; c.lineWidth = 4; c.stroke(); }, 83);    // frame
  piece(0, -14, () => { rr(c, -145, -26, 290, 40, 16); c.fillStyle = '#f2f2f7'; c.fill(); }, 84);                                                         // mattress
  piece(-25, -40, () => { c.fillStyle = '#7fb2ff'; c.beginPath(); c.moveTo(-125, 30); c.quadraticCurveTo(-130, -40, -60, -38); c.quadraticCurveTo(40, -55, 110, -30); c.lineTo(115, 30); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 5; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 45, -45); c.lineTo(i * 45 + 5, 28); c.stroke(); } }, 85);           // blanket
  piece(100, -62, () => { rr(c, -45, -24, 90, 48, 20); c.fillStyle = '#ffffff'; c.fill(); c.strokeStyle = 'rgba(60,60,90,.3)'; c.lineWidth = 3; c.stroke(); }, 86);  // pillow
  // the alarm clock on the pillow, ringing (shakes), with a SNOOZE button
  piece(95, -128 + (lt < 0 ? Math.abs(Math.sin(t * 30)) * -6 : 0), () => {
    c.rotate(lt < 0 ? Math.sin(t * 40) * .08 : 0);
    c.fillStyle = '#e04a4a'; c.beginPath(); c.arc(0, 0, 40, 0, 7); c.fill(); c.strokeStyle = '#7a1f1f'; c.lineWidth = 4; c.stroke();
    for (const s2 of [-1, 1]) { c.fillStyle = '#f0c040'; c.beginPath(); c.arc(s2 * 30, -36, 14, 0, 7); c.fill(); }
    c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 30, 0, 7); c.fill();
    c.strokeStyle = '#222'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -20); c.moveTo(0, 0); c.lineTo(14, 6); c.stroke();
    c.font = '700 15px Poppins'; c.textAlign = 'center'; c.fillStyle = '#7a1f1f'; c.fillText('SNOOZE', 0, 62);
  }, 87);
  if (lt < 0 && grow >= 1) {
    // ringing marks + floating Zzz
    c.save(); c.strokeStyle = 'rgba(255,220,120,.9)'; c.lineWidth = 4; c.lineCap = 'round';
    const ax = BX + 95, ay = top - 128;
    if (Math.floor(t * 8) % 2 === 0) for (const s2 of [-1, 1]) { c.beginPath(); c.arc(ax, ay, 60, s2 > 0 ? -.6 : Math.PI - .6 + 1.2 - 1.2, s2 > 0 ? .6 : Math.PI + .6); c.stroke(); }
    c.font = '700 34px Poppins'; c.fillStyle = 'rgba(255,255,255,.85)'; c.textAlign = 'center';
    for (let i = 0; i < 3; i++) { const u = (t * .5 + i / 3) % 1; c.globalAlpha = Math.sin(Math.PI * u); c.fillText('Z', BX - 40 + i * 18 + Math.sin(u * 6) * 14, top - 90 - u * 150); }
    c.restore();
  }
  // poof when it appears
  c.save(); c.globalCompositeOperation = 'lighter';
  { const u = t - (CAST3 + .9); if (u > 0 && u < .8) { const r3 = rng(65); for (let i = 0; i < 10; i++) glow(c, BX + (r3() - .5) * 320, top - r3() * 80 - 100 * u, 60 + 90 * u, 'rgba(255,190,225,A)', .25 * (1 - u / .8)); } }
  c.restore();
  c.restore();
}
function drawFlag(c, t) {
  const fx = NT * R + 340 + ZF.x, fy = treadY(NT) + ZF.y;
  c.lineCap = 'round';
  c.strokeStyle = '#15141b'; c.lineWidth = 12; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx, fy - 340); c.stroke();
  c.strokeStyle = '#c9c6d4'; c.lineWidth = 7; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx, fy - 340); c.stroke();
  c.fillStyle = '#f2c94c'; c.beginPath(); c.arc(fx, fy - 346, 10, 0, 7); c.fill();
  const wv = (u, v) => P(fx + u * 160, fy - 330 + v * 100 + Math.sin(u * 5 - t * 7) * 12 * u);
  c.beginPath(); const top = [], bot = [];
  for (let k = 0; k <= 12; k++) { top.push(wv(k / 12, 0)); bot.push(wv(k / 12, 1)); }
  c.moveTo(top[0].x, top[0].y); top.forEach(p => c.lineTo(p.x, p.y)); bot.reverse().forEach(p => c.lineTo(p.x, p.y)); c.closePath();
  c.fillStyle = '#ffffff'; c.fill(); c.strokeStyle = '#15141b'; c.lineWidth = 3.5; c.stroke();
  // a simple check mark on the flag
  const a = wv(.3, .5), b = wv(.45, .72), d = wv(.75, .25);
  c.strokeStyle = '#15141b'; c.lineWidth = 9; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(d.x, d.y); c.stroke();
}

// ---------- characters over time ----------
const POSE2 = {
  crouch: { torso: .25, t0: .65, k0: 1.05, t1: -.3, k1: .65, a0: -.25, e0: 2.2, a1: .7, e1: 1.5, drop: 34 },
  upper: { torso: .02, t0: .5, k0: .25, t1: -.35, k1: .05, a0: 2.65, e0: .2, a1: -.45, e1: 1.6, drop: -46 },
  bargeLoad: { torso: -.12, t0: .5, k0: .75, t1: -.4, k1: .35, a0: .15, e0: 1.9, a1: -.3, e1: 1.6, drop: 28 },
  barge: { torso: .75, t0: .95, k0: .7, t1: -.75, k1: .1, a0: .45, e0: 1.9, a1: -.7, e1: 1.3, drop: 34 },
  victory: { torso: -.08, t0: .2, k0: .1, t1: -.18, k1: .08, a0: 2.95, e0: .15, a1: 2.75, e1: .25, drop: 0 },
  block: { torso: -.12, t0: .45, k0: .45, t1: -.4, k1: .3, a0: 1.65, e0: .1, a1: 1.35, e1: .15, drop: 6 },
};
function strike(p, t, s, win4, ph, poses, shift = 0) {
  const w = pulse(t, ...win4); if (w <= 0) return p;
  const [A, B, Cc, D] = poses;
  const o = t < ph[1] ? mixAngles(A, B, ease.io(win(t, ph[0], ph[1])))
    : t < ph[4] ? mixAngles(B, Cc, ease.out(win(t, ph[2], ph[3])))
    : mixAngles(Cc, D, ease.io(win(t, ph[4], ph[5])));
  const sh = shift * pulse(t, ph[2], ph[3], ph[4], ph[5]);
  return mixPose(p, fkPose(P(p.hip.x + sh, slopeY(s) - RIG.hipH + ZF.y), 1, o), ease.io(w));
}
function disciplinePose(t) {
  const s = sD(t);
  let p = walkPose(s, 1, 'swing', t);
  p = strike(p, t, s, [2.0, 2.15, 2.85, 3.05], [2.12, 2.42, 2.44, 2.55, 2.66, 2.9], [POSE.ready, POSE2.crouch, POSE2.upper, POSE.ready]);
  p = strike(p, t, s, [4.0, 4.15, 4.85, 5.08], [4.15, 4.42, 4.44, 4.55, 4.66, 4.95], [POSE.ready, POSE.kickUp, POSE.kickOut, POSE.ready]);
  p = strike(p, t, s, [6.75, 6.9, 7.6, 7.8], [6.9, 7.17, 7.2, 7.3, 7.42, 7.7], [POSE.ready, POSE.punchUp, POSE.punchOut, POSE.ready], 20);
  p = strike(p, t, s, [8.5, 8.65, 9.45, 9.65], [8.65, 8.91, 8.93, 9.05, 9.2, 9.5], [POSE.ready, POSE2.bargeLoad, POSE2.barge, POSE.ready], 46);
  const w = win(t, 16.55, 16.9);
  if (w > 0) p = mixPose(p, fkPose(P(p.hip.x, slopeY(s) - RIG.hipH + ZF.y), 1, POSE.stand), ease.io(w));
  const v = win(t, WIN, WIN + .3);
  if (v > 0) { const hop = -Math.sin(clamp((t - WIN) / .45) * Math.PI) * 60; p = mixPose(p, fkPose(P(p.hip.x, slopeY(s) - RIG.hipH + ZF.y + hop), 1, POSE2.victory), ease.out(v)); }
  return p;
}
function distractionState(t) {
  const sd = sD(Math.max(0, t - .3)) + 5.6;
  let p = walkPose(sd, -1, 'reach', t, 156);
  const hip0 = p.hip;
  for (const tc of [CAST1, CAST2, CAST3]) {
    const w = pulse(t, tc - .15, tc + .05, tc + .62, tc + .85);
    if (w > 0) p = mixPose(p, fkPose(P(hip0.x, hip0.y), -1, POSE.cast), ease.io(w));
  }
  let alpha = 1;
  if (t >= LEAP) {
    const dS = sD(t), spot = P((dS + 2.1) * R + R / 2 + ZF.x, slopeY(dS + 2.1) - 150 + ZF.y);
    if (t < BARGE) {
      const u = ease.io(win(t, LEAP, LEAP + .32));
      const hip = P(lerp(hip0.x, spot.x, u), lerp(hip0.y, spot.y, u) - Math.sin(Math.PI * u) * 150);
      p = fkPose(hip, -1, u < 1 ? mixAngles(POSE.cast, POSE2.block, u) : POSE2.block);
      if (u >= 1) p = fkPose(P(hip.x, hip.y + Math.sin(t * 20) * 2), -1, POSE2.block);
    } else {
      const lt = t - BARGE;
      const hip = P(spot.x + 750 * lt, spot.y - 850 * lt + 2500 * lt * lt);
      p = fkPose(hip, -1, mixAngles(POSE.flail, { torso: -.4, t0: -.8, k0: .4, t1: 1.4, k1: .3, a0: -2, e0: .6, a1: 2.2, e1: .3 }, .5 + .5 * Math.sin(lt * 14)));
      p = rotPose(p, p.hip, -lt * 9);
      alpha = 1 - win(lt, .8, 1.15);
    }
  }
  return { p, alpha };
}

// ---------- frame ----------
function camera(t) {
  const s = sD(t);
  const hip = P(s * R + R / 2 + ZF.x, slopeY(s) - RIG.hipH + ZF.y);
  const z = kf(t, [[0, 1.02], [2.4, 1.06], [2.55, 1.14, 'out'], [3.1, 1.04], [4.45, 1.06], [4.58, 1.15, 'out'], [5.2, 1.04], [7.15, 1.06], [7.32, 1.16, 'out'], [7.9, 1.04], [8.9, 1.1], [9.5, 1.0], [10.4, .94], [15.2, .96], [17.2, .86], [20, .8]]);
  const ax = kf(t, [[0, 400], [10.2, 400], [11.2, 460], [15.2, 460], [17.2, 330]]), ay = kf(t, [[0, 1170], [15.2, 1170], [17.2, 1290]]);
  // shake from impacts
  let sx = 0, sy = 0;
  for (const [ti, amp] of [[KICK + .05, 26], [PUNCH + .02, 30], [HIT3 + .02, 30], [RELEASE, 18], [WIN + .4, 10]]) {
    const lt = t - ti; if (lt > 0 && lt < .45) { const k = amp * Math.exp(-lt * 9); sx += Math.sin(lt * 90) * k; sy += Math.cos(lt * 77) * k; }
  }
  // handheld drift
  sx += Math.sin(t * 1.3) * 3; sy += Math.cos(t * 1.1) * 3;
  return { hip, z, ax: ax + sx, ay: ay + sy };
}

window.renderFrame = function (f) {
  const t = f / FPS;
  const cam = camera(t);
  const c = ctx;
  c.setTransform(1, 0, 0, 1, 0, 0);
  // curtain (parallax)
  const off = ((cam.hip.x * .12) % 500 + 500) % 500;
  c.drawImage(curtain, -off, (cam.hip.y * .04) % 40 - 40, 1600, H + 80);
  // dust
  c.save(); c.globalCompositeOperation = 'lighter';
  for (const d of DUST) { const y = (d.y - t * d.v + H) % H, x = (d.x + Math.sin(t * .7 + d.ph) * 10 - off * .3 + W) % W; c.fillStyle = `rgba(190,190,230,${.12 + .1 * Math.sin(t * 2 + d.ph)})`; c.beginPath(); c.arc(x, y, d.s, 0, 7); c.fill(); }
  c.restore();
  // god rays at the top (ending)
  const rays = win(t, 14.4, 16.4);
  // world
  c.setTransform(cam.z, 0, 0, cam.z, cam.ax - cam.hip.x * cam.z, cam.ay - cam.hip.y * cam.z);
  const s = sD(t);
  if (rays > 0) {
    c.save(); c.globalCompositeOperation = 'lighter';
    const lx = NT * R + 260, ly = treadY(NT);
    for (let i = 0; i < 6; i++) {
      const wob = Math.sin(t * 1.5 + i * 1.7) * 20, w0 = 30 + i * 22, w1 = 120 + i * 60;
      const g = c.createLinearGradient(0, ly - 1600, 0, ly);
      g.addColorStop(0, `rgba(255,240,215,0)`); g.addColorStop(.75, `rgba(255,240,215,${.05 * rays})`); g.addColorStop(1, `rgba(255,245,225,${.11 * rays})`);
      c.fillStyle = g; c.beginPath(); c.moveTo(lx + wob - w0 + i * 8, ly - 1700); c.lineTo(lx + wob + w0 + i * 8, ly - 1700); c.lineTo(lx + w1, ly + V.y); c.lineTo(lx - w1, ly + V.y); c.closePath(); c.fill();
    }
    c.restore();
  }
  drawStairs(c, Math.floor(s) - 16, Math.ceil(s) + 16);
  if (rays > 0) {      // lit landing
    c.save(); c.globalCompositeOperation = 'lighter';
    const lx = NT * R + 260, ly = treadY(NT) + V.y * .5;
    c.translate(lx, ly); c.scale(1, .28); glow(c, 0, 0, 420, 'rgba(255,240,220,A)', .55 * rays); c.restore();
  }
  // props behind characters
  drawFlag(c, t); drawWall(c, t); drawBed(c, t);
  // characters
  const dist = distractionState(t);
  const disc = disciplinePose(t);
  // contact shadow
  for (const [p, a] of [[disc, .5], [dist.p, .35 * dist.alpha]]) {
    if (t > LEAP && p === dist.p) continue;
    const gx = (p.legs[0].foot.x + p.legs[1].foot.x) / 2, gy = Math.max(p.legs[0].foot.y, p.legs[1].foot.y);
    c.save(); c.translate(gx, gy + 4); c.scale(1, .3); glow(c, 0, 0, 90, 'rgba(0,0,0,A)', a); c.restore();
  }
  c.save(); c.globalAlpha = dist.alpha; drawFigure(c, dist.p, ST_DIST); c.restore();
  drawFigure(c, disc, ST_DISC);
  { const dS = sD(BARGE); drawBlanket(c, t, disc, P((dS + 2.1) * R + R / 2 + ZF.x, slopeY(dS + 2.1) - 150 + ZF.y)); }
  // magic + impacts
  const dHand = t => distractionState(t).p.arms[0].hd;
  drawCloud(c, t);
  drawCast(c, t, CAST1, dHand(Math.min(t, CAST1 + .5)), P(CLOUD().x, CLOUD().y + 60), 11);
  drawCast(c, t, CAST2, dHand(Math.min(t, CAST2 + .5)), P(treadCX(OBJ2) + ZF.x, treadY(OBJ2) + ZF.y - 100), 12);
  drawCast(c, t, CAST3, dHand(Math.min(t, CAST3 + .5)), P(treadCX(OBJ3) + ZF.x, treadY(OBJ3) + ZF.y - 120), 13);
  const bedHit = P(treadCX(OBJ3) + ZF.x - 125, groundAt(treadCX(OBJ3) + ZF.x - 125) - 175);
  shards(c, t, HIT3, bedHit, 23, ['#ffffff', '#9ec9ff', '#c98a4a', '#ffd59e'], 20); drawImpact(c, t, HIT3, bedHit, 34);
  const cloudHit = P(CLOUD().x - 40, CLOUD().y + 100);
  const wallHit = P(treadCX(OBJ2) + ZF.x - 110, groundAt(treadCX(OBJ2) + ZF.x) - 80);
  shards(c, t, HIT1, cloudHit, 21, ['#ffffff', '#ffe066', '#6fd3ff', '#7cf08a', '#c48cff', '#ff5b5b', '#e2a35c'], 34);
  shards(c, t, HIT2, wallHit, 22, ['#ffffff', '#ffd6ea', '#e0607a'], 16);
  drawImpact(c, t, HIT1, cloudHit, 31);
  drawImpact(c, t, HIT2, wallHit, 32);
  drawImpact(c, t, BARGE, P(disc.hip.x + 165, disc.hip.y - 90), 33);
  if (t > WIN + .1) { const lt = t - WIN - .1, r = rng(90); c.save();
    for (let i = 0; i < 60; i++) { const an = -Math.PI * (.15 + r() * .7), sp = 500 + r() * 700, x = disc.head.x + Math.cos(an) * sp * Math.min(lt, .5) + Math.sin(lt * 3 + i) * 30 * lt, y = disc.head.y - 40 + Math.sin(an) * sp * Math.min(lt, .5) + 140 * Math.max(0, lt - .5);
      c.save(); c.translate(x, y); c.rotate(lt * (r() * 10 - 5)); c.globalAlpha = 1 - clamp((lt - 2) / .6); c.fillStyle = ['#ffd23f', '#fff1b0', '#ffb347', '#ffffff'][i % 4]; c.fillRect(-7, -3, 14, 6); c.restore(); }
    c.restore(); }
  // labels
  const lz = cam.z;
  label(c, 'GRIND', disc.head.x, disc.head.y - RIG.head - 26, 1, 1);
  if (dist.alpha > 0) { const hp = dist.p.head; const la = t > BARGE ? dist.alpha * (1 - win(t, BARGE + .2, BARGE + .6)) : 1; label(c, 'COMFORT', hp.x, Math.min(hp.y, dist.p.hip.y) - RIG.head - 26, la, 1); }
  // screen space: flashes, vignette, grain, fade
  c.setTransform(1, 0, 0, 1, 0, 0);
  for (const ti of [HIT1, HIT2, HIT3, BARGE]) { const lt = t - ti; if (lt > 0 && lt < .15) { c.fillStyle = `rgba(255,255,255,${.16 * (1 - lt / .15)})`; c.fillRect(0, 0, W, H); } }
  const vg = c.createRadialGradient(W / 2, H * .48, H * .25, W / 2, H * .5, H * .75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.7)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
  c.save(); c.globalAlpha = .06; c.globalCompositeOperation = 'overlay'; c.drawImage(grains[f % 4], 0, 0, W, H); c.restore();
  const fi = 0, fo = win(t, 19.55, 20);
  if (fi + fo > 0) { c.fillStyle = `rgba(0,0,0,${Math.max(fi, fo)})`; c.fillRect(0, 0, W, H); }
};
window.grab = q => cv.toDataURL('image/jpeg', q);

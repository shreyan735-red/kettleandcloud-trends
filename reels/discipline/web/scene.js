// "Discipline" climb: a 10 s stick-figure reel on a dark stage staircase.
// Every frame is a pure function of time: renderFrame(f) draws frame f (30 fps).
const W = 1080, H = 1920, FPS = 30, DUR = 10;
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
const R = 74, RISE = 56, NT = 17;          // tread run, riser height, top landing tread
const V = P(-58, -34);                       // depth vector (into the screen, up-right)
const ZF = P(V.x * .5, V.y * .5);           // characters walk mid-depth
const treadY = n => -Math.min(n, NT) * RISE;
const slopeY = s => -Math.min(s, NT) * RISE; // smooth ground line under the hip
const treadCX = n => n * R + R / 2;

// ---------- timeline ----------
// discipline progress (in treads). Stops at k+.5 so both feet are planted.
const S_KEYS = [[0, 0], [1.2, 3, 'lin'], [2.1, 4.5, 'out'], [2.95, 4.5], [4.3, 7.5], [5.05, 7.5], [6.1, 10.5], [7.05, 10.5], [9.35, 16.5], [10, 16.5]];
const sD = t => kf(t, S_KEYS);
const CAST1 = .7, OBJ1 = 7, KICK = 2.5;     // phone
const CAST2 = 3.1, OBJ2 = 11, PUNCH = 4.55;  // tv
const LEAP = 6.1, THROW0 = 6.45, RELEASE = 6.85;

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
const ST_DIST = { body: '#6f6787', far: '#4c4662', outline: '#2c2839', ow: 2.5, lw: 14, headShade: 'rgba(30,25,45,.45)' };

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
    glow(c, h.x, h.y, rad * 2.6, 'rgba(160,80,255,A)', .45 * orbA);
    glow(c, h.x, h.y, rad, 'rgba(225,170,255,A)', .95 * orbA);
    for (let i = 0; i < 14; i++) {
      const a = r() * 6.28 + lt * (3 + r() * 4), d = rad * (.9 + r() * 1.3) * (1 - .3 * Math.sin(lt * 9 + i));
      glow(c, h.x + Math.cos(a) * d, h.y + Math.sin(a) * d, 7, 'rgba(240,200,255,A)', .9 * orbA);
    }
  }
  // stream of sparkles to the target
  for (let i = 0; i < 26; i++) {
    const st = .42 + i * .011, u = (lt - st) / .26;
    if (u < 0 || u > 1.15) continue;
    const k = clamp(u), arc = Math.sin(Math.PI * k) * -70;
    const x = lerp(h.x, p.x, ease.in(k)) + (r() - .5) * 26, y = lerp(h.y, p.y, ease.in(k)) + arc + (r() - .5) * 26;
    const a = u > 1 ? 1 - (u - 1) / .15 : 1;
    glow(c, x, y, 18, 'rgba(190,110,255,A)', .7 * a); glow(c, x, y, 6, 'rgba(255,235,255,A)', a);
  }
  // smoke puff at target
  const pl = lt - .68;
  if (pl > 0 && pl < .9) {
    const a = 1 - pl / .9;
    for (let i = 0; i < 12; i++) {
      const an = r() * 6.28, sp = 60 + r() * 120, rr = 40 + r() * 50;
      const x = p.x + Math.cos(an) * sp * ease.out(clamp(pl / .6)), y = p.y - 60 + Math.sin(an) * sp * .7 * ease.out(clamp(pl / .6)) - pl * 40;
      glow(c, x, y, rr * (1 + pl), 'rgba(200,90,230,A)', .38 * a);
    }
    for (let i = 0; i < 22; i++) {
      const an = r() * 6.28, sp = 120 + r() * 260;
      glow(c, p.x + Math.cos(an) * sp * pl, p.y - 60 + Math.sin(an) * sp * pl, 5, 'rgba(255,220,255,A)', a);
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
function drawPhone(c, t) {
  const sc = kf(t, [[CAST1 + .72, 0], [CAST1 + .95, 1.12, 'out'], [CAST1 + 1.1, 1]]);
  if (sc <= 0) return;
  const base = P(treadCX(OBJ1) + ZF.x, treadY(OBJ1) + ZF.y);
  let x = base.x, y = base.y - 150, a = -.12 + Math.sin(t * 3) * .04;
  y += Math.sin(t * 2.6) * 10;
  const lt = t - (KICK + .1);
  if (lt > 0) { x += 1150 * lt; y += -1000 * lt + 2600 * lt * lt; a += 13 * lt; }
  if (lt > 1.2) return;
  c.save(); c.translate(x, y); c.rotate(a); c.scale(sc, sc);
  // glow
  c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 0, 0, 230, 'rgba(255,80,190,A)', .32 + .08 * Math.sin(t * 8)); c.restore();
  rr(c, -70, -130, 140, 260, 26); c.fillStyle = '#121219'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#3a3a48'; c.stroke();
  const g = c.createLinearGradient(-60, -118, 60, 118); g.addColorStop(0, '#ff4fa8'); g.addColorStop(.5, '#8a5cff'); g.addColorStop(1, '#2fd3ff');
  rr(c, -60, -118, 120, 236, 18); c.fillStyle = g; c.fill();
  // app icons
  const cols = ['#ffd84f', '#ffffff', '#ff6b6b', '#6bffb0', '#ffffff', '#ffb36b'];
  for (let i = 0; i < 9; i++) { const cx = -36 + (i % 3) * 36, cy = -78 + Math.floor(i / 3) * 40; rr(c, cx - 13, cy - 13, 26, 26, 8); c.fillStyle = cols[i % cols.length]; c.globalAlpha = .85; c.fill(); }
  c.globalAlpha = 1;
  // reels-like progress bar
  rr(c, -44, 72, 88, 8, 4); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill(); rr(c, -44, 72, 88 * ((t * .7) % 1), 8, 4); c.fillStyle = '#fff'; c.fill();
  c.restore();
  // notification hearts rising (only while intact)
  if (lt < 0) for (let i = 0; i < 4; i++) {
    const u = ((t - CAST1 - 1 + i * .35) % 1.4) / 1.4; if (t - CAST1 - 1 + i * .35 < 0) continue;
    const hx = x + 60 + i * 14 - u * 20, hy = y - 140 - u * 160;
    c.save(); c.globalAlpha = Math.sin(Math.PI * u) * sc; c.translate(hx, hy); c.scale(.9 + .3 * Math.sin(Math.PI * u), .9 + .3 * Math.sin(Math.PI * u));
    rr(c, -24, -24, 48, 48, 24); c.fillStyle = '#ff3b5c'; c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, 11); c.bezierCurveTo(-18, -2, -10, -16, 0, -6); c.bezierCurveTo(10, -16, 18, -2, 0, 11); c.fill();
    c.restore();
  }
}
function drawTV(c, t) {
  const sc = kf(t, [[CAST2 + .72, 0], [CAST2 + .95, 1.12, 'out'], [CAST2 + 1.1, 1]]);
  if (sc <= 0) return;
  const base = P(treadCX(OBJ2) + ZF.x - 10, treadY(OBJ2) + ZF.y);
  const lt = t - (PUNCH + .08);
  // cabinet
  c.save();
  let cx = base.x, cy = base.y, ca = 0;
  if (lt > 0) { cx += -420 * lt; cy += -500 * lt + 2400 * lt * lt; ca = -6 * lt; }
  if (lt < 1.3) {
    c.translate(cx, cy); c.rotate(ca); c.scale(sc, sc);
    rr(c, -110, -80, 220, 80, 6); c.fillStyle = '#4a2f22'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#1e130d'; c.stroke();
    c.fillStyle = '#5d3c2b'; rr(c, -100, -70, 96, 60, 4); c.fill(); rr(c, 4, -70, 96, 60, 4); c.fill();
    c.fillStyle = '#c9a56b'; c.fillRect(-14, -44, 6, 10); c.fillRect(10, -44, 6, 10);
  }
  c.restore();
  // monitor
  let x = base.x, y = base.y - 80 - 110, a = 0;
  if (lt > 0) { x += 900 * lt; y += -1100 * lt + 2600 * lt * lt; a = 9 * lt; }
  if (lt > 1.2) return;
  c.save(); c.translate(x, y); c.rotate(a); c.scale(sc * .9, sc * .9);
  c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 0, 0, 260, 'rgba(70,110,255,A)', .3 + .06 * Math.sin(t * 7)); c.restore();
  c.fillStyle = '#16161e'; c.fillRect(-12, 80, 24, 30); c.fillRect(-50, 104, 100, 8);
  rr(c, -150, -95, 300, 180, 10); c.fillStyle = '#0d0d13'; c.fill(); c.strokeStyle = '#3a3a4c'; c.lineWidth = 4; c.stroke();
  const g = c.createLinearGradient(0, -84, 0, 74); g.addColorStop(0, '#2a2f8f'); g.addColorStop(1, '#141640');
  c.fillStyle = g; c.fillRect(-138, -84, 276, 158);
  c.fillStyle = '#fff'; c.font = '700 22px Poppins'; c.letterSpacing = '2px'; c.textAlign = 'center'; c.fillText('NEXT EPISODE', 0, -40);
  c.beginPath(); c.arc(0, 0, 22, 0, 7); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke();
  c.beginPath(); c.moveTo(-6, -10); c.lineTo(11, 0); c.lineTo(-6, 10); c.closePath(); c.fill();
  // countdown bar
  c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(-100, 40, 200, 6); c.fillStyle = '#ff3b5c'; c.fillRect(-100, 40, 200 * clamp((t - CAST2 - .8) / 1.4), 6);
  // crack after the hit
  if (lt > 0) { c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); const r = rng(9); for (let i = 0; i < 7; i++) { const an = r() * 6.28; c.moveTo(-30, -10); c.lineTo(-30 + Math.cos(an) * 130, -10 + Math.sin(an) * 80); } c.stroke(); }
  c.restore();
}

// ---------- characters over time ----------
function disciplinePose(t) {
  const s = sD(t);
  let p = walkPose(s, 1, 'swing', t);
  const hip = p.hip;
  const blend = (A, B, w) => fkPose(P(hip.x, slopeY(s) - RIG.hipH + ZF.y), 1, mixAngles(A, B, w));
  // kick on the phone
  let w = pulse(t, 2.0, 2.15, 2.85, 3.05);
  if (w > 0) {
    let o = t < 2.3 ? mixAngles(POSE.ready, POSE.kickUp, ease.io(win(t, 2.12, 2.38)))
      : t < 2.62 ? mixAngles(POSE.kickUp, POSE.kickOut, ease.out(win(t, 2.4, 2.52)))
      : mixAngles(POSE.kickOut, POSE.ready, ease.io(win(t, 2.62, 2.88)));
    p = mixPose(p, fkPose(P(hip.x, slopeY(s) - RIG.hipH + ZF.y), 1, o), ease.io(w));
  }
  // punch through the TV
  w = pulse(t, 4.15, 4.3, 4.85, 5.08);
  if (w > 0) {
    let o = t < 4.47 ? mixAngles(POSE.ready, POSE.punchUp, ease.io(win(t, 4.25, 4.45)))
      : t < 4.7 ? mixAngles(POSE.punchUp, POSE.punchOut, ease.out(win(t, 4.47, 4.56)))
      : mixAngles(POSE.punchOut, POSE.ready, ease.io(win(t, 4.7, 4.95)));
    p = mixPose(p, fkPose(P(hip.x, slopeY(s) - RIG.hipH + ZF.y), 1, o), ease.io(w));
  }
  // catch and throw distraction
  w = pulse(t, 6.0, 6.2, 6.95, 7.15);
  if (w > 0) {
    let o = t < 6.45 ? mixAngles(POSE.ready, POSE.grab, ease.io(win(t, 6.1, 6.4)))
      : t < 6.9 ? mixAngles(POSE.grab, POSE.throwOver, ease.io(win(t, 6.45, 6.82)))
      : mixAngles(POSE.throwOver, POSE.ready, ease.io(win(t, 6.88, 7.1)));
    p = mixPose(p, fkPose(P(hip.x, slopeY(s) - RIG.hipH + ZF.y), 1, o), ease.io(w));
  }
  // settle into a stand on the landing
  w = win(t, 9.2, 9.55);
  if (w > 0) p = mixPose(p, fkPose(P(hip.x, slopeY(s) - RIG.hipH + ZF.y), 1, POSE.stand), ease.io(w));
  return p;
}
function distractionState(t) {
  // walks backward ~5 treads ahead of discipline, a little lagged
  const sd = sD(Math.max(0, t - .3)) + 5.6;
  let p = walkPose(sd, -1, 'reach', t, 156);
  const hip0 = p.hip;
  // casting arm raised
  for (const tc of [CAST1, CAST2]) {
    const w = pulse(t, tc - .15, tc + .05, tc + .62, tc + .85);
    if (w > 0) p = mixPose(p, fkPose(P(hip0.x, hip0.y), -1, POSE.cast), ease.io(w));
  }
  let rotA = 0, alpha = 1;
  if (t >= LEAP) {
    const disc = disciplinePose(t);
    const dHip = disc.hip;
    if (t < THROW0) {
      // leap down at discipline
      const u = ease.in(win(t, LEAP, THROW0));
      const start = hip0, end = P(dHip.x + 125, dHip.y - 20);
      const hip = P(lerp(start.x, end.x, u), lerp(start.y, end.y, u) - Math.sin(Math.PI * u) * 160);
      p = fkPose(hip, -1, mixAngles(POSE.cast, { torso: .7, t0: 1.6, k0: 1.6, t1: .6, k1: 1.5, a0: 1.7, e0: .2, a1: 1.5, e1: .2, drop: 0 }, u));
      rotA = -.4 * u;
    } else if (t < RELEASE) {
      // swung over discipline's head
      const u = ease.io(win(t, THROW0, RELEASE));
      const pivot = P(dHip.x, dHip.y - 150);
      const ang = lerp(-.15, -Math.PI + .25, u);            // from in front to behind
      const rad = 210;
      const hip = P(pivot.x + Math.cos(ang) * rad, pivot.y + Math.sin(ang) * rad);
      p = fkPose(hip, -1, POSE.flail);
      rotA = -.4 - u * 3.6;
    } else {
      // tumble down the stairs and off screen
      const lt = t - RELEASE;
      const sStart = sD(RELEASE) - 2.2;
      const sd2 = sStart - lt * 5.5;
      const bounce = Math.abs(Math.sin(lt * 9)) * 120 * Math.exp(-lt * .6);
      const hip = P(sd2 * R + R / 2 + ZF.x, slopeY(Math.max(sd2, 0)) - 80 - bounce + ZF.y + (sd2 < 0 ? -sd2 * RISE : 0));
      p = fkPose(hip, -1, mixAngles(POSE.flail, { torso: -.4, t0: -.8, k0: .4, t1: 1.4, k1: .3, a0: -2, e0: .6, a1: 2.2, e1: .3 }, .5 + .5 * Math.sin(lt * 14)));
      rotA = -4 - lt * 16;
      alpha = 1 - win(lt, 1.1, 1.4);
    }
    p = rotPose(p, p.hip, rotA);
  }
  return { p, alpha };
}

// ---------- frame ----------
function camera(t) {
  const s = sD(t);
  const hip = P(s * R + R / 2 + ZF.x, slopeY(s) - RIG.hipH + ZF.y);
  const z = kf(t, [[0, 1.02], [2.4, 1.06], [2.55, 1.14, 'out'], [3.1, 1.04], [4.45, 1.06], [4.58, 1.15, 'out'], [5.2, 1.04], [6.4, 1.1], [7.0, 1.0], [9.6, .86], [10, .84]]);
  const ax = kf(t, [[0, 400], [7.2, 400], [9.6, 330]]), ay = kf(t, [[0, 1170], [7.2, 1170], [9.6, 1290]]);
  // shake from impacts
  let sx = 0, sy = 0;
  for (const [ti, amp] of [[KICK + .05, 26], [PUNCH + .02, 30], [RELEASE, 18]]) {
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
  const rays = win(t, 7.4, 9.0);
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
  drawPhone(c, t); drawTV(c, t);
  // characters
  const dist = distractionState(t);
  const disc = disciplinePose(t);
  // contact shadow
  for (const [p, a] of [[disc, .5], [dist.p, .35 * dist.alpha]]) {
    if (t > RELEASE && p === dist.p) continue;
    const gx = (p.legs[0].foot.x + p.legs[1].foot.x) / 2, gy = Math.max(p.legs[0].foot.y, p.legs[1].foot.y);
    c.save(); c.translate(gx, gy + 4); c.scale(1, .3); glow(c, 0, 0, 90, 'rgba(0,0,0,A)', a); c.restore();
  }
  c.save(); c.globalAlpha = dist.alpha; drawFigure(c, dist.p, ST_DIST); c.restore();
  drawFigure(c, disc, ST_DISC);
  // magic + impacts
  const dHand = t => distractionState(t).p.arms[0].hd;
  drawCast(c, t, CAST1, dHand(Math.min(t, CAST1 + .5)), P(treadCX(OBJ1) + ZF.x, treadY(OBJ1) + ZF.y - 120), 11);
  drawCast(c, t, CAST2, dHand(Math.min(t, CAST2 + .5)), P(treadCX(OBJ2) + ZF.x, treadY(OBJ2) + ZF.y - 140), 12);
  const phoneHit = P(treadCX(OBJ1) + ZF.x - 55, treadY(OBJ1) + ZF.y - 175);
  const tvHit = P(treadCX(OBJ2) + ZF.x - 120, treadY(OBJ2) + ZF.y - 200);
  shards(c, t, KICK + .1, phoneHit, 21, ['#ff4fa8', '#8a5cff', '#2fd3ff', '#ffffff']);
  shards(c, t, PUNCH + .08, tvHit, 22, ['#2a2f8f', '#9fb4ff', '#ffffff', '#141640'], 24);
  drawImpact(c, t, KICK + .08, phoneHit, 31);
  drawImpact(c, t, PUNCH + .06, tvHit, 32);
  drawImpact(c, t, RELEASE - .02, P(disc.hip.x - 120, disc.hip.y - 260), 33);
  // labels
  const lz = cam.z;
  label(c, 'DISCIPLINE', disc.head.x, disc.head.y - RIG.head - 26, 1, 1);
  if (dist.alpha > 0) { const hp = dist.p.head; const la = t > THROW0 ? dist.alpha * (1 - win(t, RELEASE, RELEASE + .4)) : 1; label(c, 'DISTRACTION', hp.x, Math.min(hp.y, dist.p.hip.y) - RIG.head - 26, la, 1); }
  // screen space: flashes, vignette, grain, fade
  c.setTransform(1, 0, 0, 1, 0, 0);
  for (const ti of [KICK + .08, PUNCH + .06]) { const lt = t - ti; if (lt > 0 && lt < .15) { c.fillStyle = `rgba(255,255,255,${.16 * (1 - lt / .15)})`; c.fillRect(0, 0, W, H); } }
  const vg = c.createRadialGradient(W / 2, H * .48, H * .25, W / 2, H * .5, H * .75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.7)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
  c.save(); c.globalAlpha = .06; c.globalCompositeOperation = 'overlay'; c.drawImage(grains[f % 4], 0, 0, W, H); c.restore();
  const fi = 0, fo = win(t, 9.65, 10);
  if (fi + fo > 0) { c.fillStyle = `rgba(0,0,0,${Math.max(fi, fo)})`; c.fillRect(0, 0, W, H); }
};
window.grab = q => cv.toDataURL('image/jpeg', q);

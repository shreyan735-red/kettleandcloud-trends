// "The bell rang twice": blocky 3D story reel, styled after the "town wakes up every 100 years" reference:
// rounded voxel people, striped lime lawns, flower fields, white path stones, pastel sky, soft light.
// Every frame is a pure function of time; renderFrame(f) draws frame f at 30 fps.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './addons/RoundedBoxGeometry.js';
import { EffectComposer } from './addons/postprocessing/EffectComposer.js';
import { RenderPass } from './addons/postprocessing/RenderPass.js';
import { N8AOPass } from './addons/N8AO.js';
import { UnrealBloomPass } from './addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './addons/postprocessing/OutputPass.js';

const W = 1080, H = 1920, FPS = 30, DUR = 58.0;
window.TOTAL_FRAMES = Math.round(DUR * FPS);

// ---------- helpers ----------
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const io = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const outC = t => 1 - Math.pow(1 - t, 3);
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
const RW = 720, RH = 1280;
renderer.setPixelRatio(1); renderer.setSize(RW, RH);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const out = document.createElement('canvas'); out.width = W; out.height = H; document.body.appendChild(out);
const octx = out.getContext('2d');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, W / H, .3, 420);
const LENS_K = Math.tan(20 * Math.PI / 180) / Math.tan(25 * Math.PI / 180); // keep framing when widening the lens
const composer = new EffectComposer(renderer); composer.setPixelRatio(1); composer.setSize(RW, RH);
composer.addPass(new RenderPass(scene, camera));
const ao = new N8AOPass(scene, camera, RW, RH);
Object.assign(ao.configuration, { aoRadius: 1.6, distanceFalloff: .6, intensity: 2.2, aoSamples: 16, denoiseSamples: 8, denoiseRadius: 10, halfRes: false, gammaCorrection: false, screenSpaceRadius: false });
ao.configuration.color = new THREE.Color('#1c1a2a');

composer.addPass(ao);
const bloom = new UnrealBloomPass(new THREE.Vector2(RW / 2, RH / 2), .15, .45, .9); composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---------- textures ----------
function canvasTex(w, h, draw, rep, nearest) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (rep) t.repeat.set(rep[0], rep[1]); if (nearest) t.magFilter = THREE.NearestFilter; return t;
}
// mown lawn: two soft bands + a little speckle
const grassTex = canvasTex(64, 64, (x, w, h) => {
  x.fillStyle = '#84d24c'; x.fillRect(0, 0, w, h); x.fillStyle = '#78c645'; x.fillRect(0, 0, w, h / 2);
  const r = rng(3); for (let i = 0; i < 260; i++) { x.fillStyle = r() > .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,60,0,.05)'; x.fillRect(r() * w, r() * h, 2, 2); }
}, [60, 60]);
const pathTex = canvasTex(64, 64, (x, w, h) => {
  x.fillStyle = '#d3cec5'; x.fillRect(0, 0, w, h); const r = rng(4);
  for (let i = 0; i < 40; i++) { x.fillStyle = r() > .5 ? 'rgba(255,255,255,.12)' : 'rgba(80,70,60,.08)'; x.fillRect(r() * w, r() * h, 6 + r() * 10, 4 + r() * 6); }
}, [1, 24]);
const woodTex = canvasTex(64, 64, (x, w, h) => {
  for (let i = 0; i < 8; i++) { x.fillStyle = ['#b98552', '#ad7a49', '#c08d5a'][i % 3]; x.fillRect(0, i * 8, w, 8); x.fillStyle = 'rgba(60,35,15,.35)'; x.fillRect(0, i * 8 + 7, w, 1); }
}, [4, 3]);
const hexRGB = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const shade = (rgb, k) => `rgb(${rgb.map(v => Math.max(0, Math.min(255, Math.round(v * k)))).join(',')})`;
// mottled pixel block (leaves, grass): every pixel a slightly different shade of the base, a few light specks
function pixTex(base, n = 16, spread = .1, specks = 0, speckCols = ['#ffffff'], seed = 1, rep) {
  const rgb = hexRGB(base);
  const t = canvasTex(n, n, (x) => { const r = rng(seed); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { x.fillStyle = shade(rgb, 1 + (r() - .5) * 2 * spread); x.fillRect(i, j, 1, 1); }
    for (let k = 0; k < specks; k++) { x.fillStyle = speckCols[Math.floor(r() * speckCols.length)]; x.fillRect(Math.floor(r() * n), Math.floor(r() * n), 1, 1); } }, rep, true);
  t.minFilter = THREE.NearestMipmapLinearFilter; return t;
}
// clapboard siding: horizontal planks with a thin shadow line under each
function sidingTex(base, rows = 11, seed = 2) {
  const rgb = hexRGB(base);
  return canvasTex(128, 128, (x, w, h) => { const r = rng(seed); const rh = h / rows;
    for (let i = 0; i < rows; i++) { x.fillStyle = shade(rgb, 1 + (r() - .5) * .04); x.fillRect(0, i * rh, w, rh); x.fillStyle = shade(rgb, .82); x.fillRect(0, i * rh + rh - 2, w, 2); x.fillStyle = shade(rgb, 1.04); x.fillRect(0, i * rh, w, 1); } });
}
function roofTexF(base, seed = 3) {
  const rgb = hexRGB(base);
  return canvasTex(128, 128, (x, w, h) => { const r = rng(seed); const rows = 9, rh = h / rows;
    for (let i = 0; i < rows; i++) for (let c = 0; c < 6; c++) { const cw = w / 6, ox = (i % 2) * cw / 2; x.fillStyle = shade(rgb, 1 + (r() - .5) * .12); x.fillRect(c * cw - ox, i * rh, cw, rh); x.fillStyle = shade(rgb, .78); x.fillRect(c * cw - ox, i * rh, 2, rh); }
    for (let i = 0; i < rows; i++) { x.fillStyle = shade(rgb, .72); x.fillRect(0, i * rh + rh - 3, w, 3); } });
}
function grainTex(base, seed = 4, vertical = false) {
  const rgb = hexRGB(base);
  return canvasTex(64, 64, (x, w, h) => { const r = rng(seed); x.fillStyle = base; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { x.fillStyle = shade(rgb, .84 + r() * .1); const a = r() * w, b = r() * h; vertical ? x.fillRect(a, 0, 1 + r() * 2, h) : x.fillRect(0, b, w, 1 + r() * 2); }
    for (let i = 0; i < 4; i++) { x.fillStyle = shade(rgb, .7); x.beginPath(); x.ellipse(r() * w, r() * h, vertical ? 1.5 : 4, vertical ? 4 : 1.5, 0, 0, 7); x.fill(); } });
}
// meadow: mottled grass with tiny white / yellow flower dots (ground outside the lawns)
const meadowTex = pixTex('#5fbd38', 64, .09, 90, ['#ffffff', '#fff3a0', '#ffe066', '#f7f7f7'], 11, [110, 110]);
const lawnTex = canvasTex(64, 64, (x, w, h) => {
  const r = rng(12), a = hexRGB('#62d046'), b = hexRGB('#55c13a');
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) { x.fillStyle = shade(j < h / 2 ? b : a, 1 + (r() - .5) * .07); x.fillRect(i, j, 1, 1); }
}, [16, 20], true);
const leafTexs = ['#7fcf3c', '#5fbb2f', '#4aa52a', '#93db4a'].map((c, i) => pixTex(c, 16, .13, 5, ['#b8e87e', '#4f9a2c'], 20 + i));
const leafGray = pixTex('#d9d9d9', 16, .15, 6, ['#ffffff', '#a8a8a8'], 30);
function skyTex(stops, stars) {
  return canvasTex(256, 1024, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); stops.forEach(([p, c]) => g.addColorStop(p, c)); x.fillStyle = g; x.fillRect(0, 0, w, h);
    if (stars) { const r = rng(9); for (let i = 0; i < 160; i++) { const sy = r() * h * .55; x.fillStyle = `rgba(255,255,255,${.4 + r() * .6})`; x.fillRect(r() * w, sy, r() > .9 ? 2 : 1, r() > .9 ? 2 : 1); }
      x.fillStyle = '#f4f1e2'; x.beginPath(); x.arc(190, 140, 14, 0, 7); x.fill(); }
  });
}
const SKY = {
  dusk: skyTex([[0, '#5f93e6'], [.5, '#8fb5ef'], [.82, '#c9c3e6'], [1, '#f4c6a6']]),
  night: skyTex([[0, '#02050d'], [.55, '#08121e'], [1, '#10222a']], true),
  day: skyTex([[0, '#4f8de6'], [.55, '#86b4ef'], [1, '#cfe2f7']]),
};

// ---------- materials ----------
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .85, metalness: 0, ...o });
const mat = {
  grass: M('#ffffff', { map: meadowTex }), lawn: M('#ffffff', { map: lawnTex }), path: M('#ffffff', { map: pathTex }), stone: M('#ffffff', { map: sidingTex('#ecebe7', 14, 5) }), pebble: M('#f4f3ef'),
  wallA: M('#ffffff', { map: sidingTex('#e6ebf0', 11, 6) }), wallB: M('#ffffff', { map: sidingTex('#ebe6dc', 11, 7) }), wallC: M('#ffffff', { map: sidingTex('#f1efe9', 11, 8) }), roof: M('#ffffff', { map: roofTexF('#5f86cc', 9) }), roof2: M('#ffffff', { map: roofTexF('#5277bd', 10) }),
  door: M('#ffffff', { map: grainTex('#8a5c3b', 13, true) }), frame: M('#fbfbf8'), trunk: M('#ffffff', { map: grainTex('#7b5635', 14, true) }), fence: M('#ffffff', { map: grainTex('#d8bb8e', 15, true) }),
  win: M('#a9c6e6', { emissive: new THREE.Color('#ffb24a'), emissiveIntensity: 0 }),
  bell: new THREE.MeshStandardMaterial({ color: '#f4b93e', roughness: .42, metalness: .15, emissive: new THREE.Color('#5a3a08'), emissiveIntensity: .35 }), beam: M('#ffffff', { map: grainTex('#8f6842', 16) }),
  lampGlass: M('#fff1c8', { emissive: new THREE.Color('#ffcf7a'), emissiveIntensity: 0 }), dark: M('#30303a'),
  floor: M('#ffffff', { map: woodTex }), roomWall: M('#f1e7d6'), shelf: M('#ffffff', { map: grainTex('#a0734a', 17) }),
  jar: new THREE.MeshStandardMaterial({ color: '#cfe9ff', roughness: .1, metalness: 0, transparent: true, opacity: .45 }),
};
const leafMats = leafTexs.map(t => M('#ffffff', { map: t }));

// ---------- builders ----------
const add = (o, parent = scene, cast = true) => { o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
const box = (w, h, d, m, x, y, z, parent) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return add(o, parent); };
const rbox = (w, h, d, r, m, x, y, z, parent) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m); o.position.set(x, y, z); return add(o, parent); };

const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), mat.grass); ground.rotation.x = -Math.PI / 2; add(ground, scene, false);
const lawn = new THREE.Mesh(new THREE.PlaneGeometry(64, 80), mat.lawn); lawn.rotation.x = -Math.PI / 2; lawn.position.set(0, .04, -8); add(lawn, scene, false);
const path = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 80), mat.path); path.rotation.x = -Math.PI / 2; path.position.set(0, .09, -6); add(path, scene, false);
// white stones lining the path (a signature of the reference)
for (let z = 18; z > -29; z -= 1.7) for (const x of [-2.5, 2.5]) rbox(.75, .42, .6, .16, mat.pebble, x, .2, z);

const windows = [], doors = [];
function gableRoof(w, d, h, m, parent, y) {
  const g = new THREE.Group(); g.position.y = y; parent.add(g);
  const r = (w + .9) / Math.sqrt(3);
  const prism = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d + .8, 3), m); prism.rotation.x = -Math.PI / 2; prism.position.y = r / 2;
  g.scale.y = h / (1.5 * r); add(prism, g); return g;
}
function house(x, z, face, wm, seed, withDoor = false) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = face; scene.add(g);
  rbox(6, 4, 6, .08, wm, 0, 2, 0, g);
  gableRoof(6, 6, 2.6, seed % 2 ? mat.roof : mat.roof2, g, 4);
  box(.55, 1.4, .55, mat.stone, 1.7, 5.6, -1, g);
  for (const wx of [-1.9, 1.9]) { box(1.35, 1.35, .14, mat.frame, wx, 2.55, 3.03, g); windows.push(box(1.05, 1.05, .2, mat.win, wx, 2.55, 3.05, g)); box(1.05, .08, .22, mat.frame, wx, 2.55, 3.07, g);
    box(1.4, .32, .4, mat.door, wx, 1.72, 3.25, g); for (let k = 0; k < 5; k++) { box(.06, .3, .06, M('#4f9a2c'), wx - .5 + k * .25, 2.0, 3.27, g); box(.18, .16, .18, M(['#ff8fd0', '#ffe066', '#6fa8ff', '#ff6b6b', '#b98cff'][(k + seed) % 5]), wx - .5 + k * .25, 2.2, 3.27, g); } }
  box(1.85, 3.05, .12, mat.frame, 0, 1.52, 3.02, g);
  const dw = box(1.6, 2.9, .06, M('#22160f', { emissive: new THREE.Color('#ffb25c'), emissiveIntensity: 0 }), 0, 1.45, 3.07, g);   // dark doorway
  const pivot = new THREE.Group(); pivot.position.set(-.8, 0, 3.12); g.add(pivot);
  box(1.6, 2.9, .14, mat.door, .8, 1.45, 0, pivot); box(.12, .12, .1, M('#d9b45a'), 1.35, 1.4, .1, pivot);
  box(1.8, .25, .8, mat.stone, 0, .12, 3.4, g);       // doorstep
  g.updateMatrixWorld(true);
  const info = { g, pivot, dw, door: g.localToWorld(V3(0, 0, 3.7)), inside: g.localToWorld(V3(0, 0, 1.0)), step: g.localToWorld(V3(0, 0, 3.45)) };
  if (withDoor) doors.push(info);
  return info;
}
const H1 = house(-7.6, 8, Math.PI / 2, mat.wallA, 0, true), H2 = house(7.6, 8, -Math.PI / 2, mat.wallB, 1, true), H3 = house(-7.6, -2, Math.PI / 2, mat.wallC, 2, true);
[[7.6, -2], [-7.6, -12], [7.6, -12], [-7.6, -22], [7.6, -22], [-16, 3], [16, 4], [-16, -16], [16, -17], [-24, -6], [24, -8]].forEach(([x, z], i) =>
  house(x, z, x < 0 ? Math.PI / 2 : -Math.PI / 2, [mat.wallA, mat.wallB, mat.wallC][i % 3], i + 3));
function tree(x, z, s = 1) {
  rbox(.55 * s, 2.6 * s, .55 * s, .08, mat.trunk, x, 1.3 * s, z);
  const r = rng(Math.floor(x * 31 + z * 17));
  rbox(2.8 * s, 1.5 * s, 2.8 * s, .12, leafMats[Math.floor(r() * 4)], x, 3.1 * s, z);
  rbox(2.0 * s, 1.2 * s, 2.0 * s, .12, leafMats[Math.floor(r() * 4)], x + (r() - .5) * .4, 4.2 * s, z + (r() - .5) * .4);
}
[[-12, 14], [12, 15], [-5, 19], [5.5, 21], [-20, -11], [20, -26], [-12, -30], [12, -32], [-27, 8], [27, 11], [-31, -24], [29, -14], [-12, 1.5], [12.5, -7]].forEach(([x, z], i) => tree(x, z, i % 3 ? 1 : 1.25));
// picket fences in front of the yards
function fence(x, z0, z1, gap) {
  const gaps = [8, -2, -12, -22];
  for (let z = z0; z > z1; z -= .55) { if (gaps.some(g => Math.abs(z - g) < 1.1)) continue; box(.16, 1.05, .12, mat.fence, x, .52, z); }
  for (const y of [.35, .8]) for (let z = z0; z > z1; z -= 2.2) { if (gaps.some(g => Math.abs(z - 1.1 - g) < 1.6)) continue; box(.08, .1, 2.2, mat.fence, x, y, z - 1.1); }
}
fence(-3.6, 16, -26, 8); fence(3.6, 16, -26, 8);
// forest-covered green hills on the horizon
const hillM = [M('#7fc24a'), M('#6cb33e')];
const hills = [[-110, -170, 75], [10, -200, 95], [120, -165, 70], [-190, -70, 70], [190, -40, 70]];
hills.forEach(([x, z, s], i) => { const h = new THREE.Mesh(new THREE.SphereGeometry(s, 16, 8), hillM[i % 2]); h.scale.y = .42; h.position.set(x, -4, z); scene.add(h); });
{
  const n = 900, im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M('#ffffff', { map: leafGray }), n), r = rng(21), m4 = new THREE.Matrix4(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const [hx, hz, s] = hills[i % hills.length], a = r() * 6.28, d = Math.sqrt(r()) * s * .9;
    const x = hx + Math.cos(a) * d, z = hz + Math.sin(a) * d, y = -4 + .42 * Math.sqrt(Math.max(0, s * s - d * d));
    const k = 3 + r() * 3; m4.compose(V3(x, y + k * .4, z), new THREE.Quaternion(), V3(k, k * .8, k)); im.setMatrixAt(i, m4);
    im.setColorAt(i, c.set(['#4f9a30', '#5aa836', '#3f8a2b', '#67b43e'][Math.floor(r() * 4)]));
  }
  scene.add(im);
}
// tall grass + flowers in the yards and fields
{
  const r = rng(77), blades = [], heads = [];
  const clear = (x, z) => Math.abs(x) < 3.0 || [[-7.6, 8], [7.6, 8], [-7.6, -2], [7.6, -2], [-7.6, -12], [7.6, -12], [-7.6, -22], [7.6, -22], [-16, 3], [16, 4], [-16, -16], [16, -17], [-24, -6], [24, -8]].some(([hx, hz]) => Math.abs(x - hx) < 4.2 && Math.abs(z - hz) < 4.2);
  for (let i = 0; i < 16000; i++) {
    const x = (r() - .5) * 70, z = -40 + r() * 64; if (clear(x, z)) continue;
    const patch = Math.sin(x * .35) * Math.cos(z * .3) > -.1 || Math.abs(x) < 6.5; if (!patch) continue;
    const h = .6 + r() * 1.0; blades.push([x, z, h]);
    if (r() < .28) heads.push([x, z, h]);
  }
  const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(.07, 1, .07), M('#ffffff'), blades.length), m4 = new THREE.Matrix4(), c = new THREE.Color(), q = new THREE.Quaternion();
  blades.forEach(([x, z, h], i) => { m4.compose(V3(x, h / 2, z), q.setFromAxisAngle(V3(0, 1, 0), r() * 3), V3(1, h, 1)); bm.setMatrixAt(i, m4); bm.setColorAt(i, c.set(['#5cba33', '#4ea82b', '#6cc93e', '#7fd64c'][Math.floor(r() * 4)])); });
  bm.receiveShadow = true; scene.add(bm);
  const hm = new THREE.InstancedMesh(new THREE.BoxGeometry(.3, .12, .3), M('#ffffff'), heads.length);
  heads.forEach(([x, z, h], i) => { m4.compose(V3(x, h + .05, z), q.identity(), V3(1, 1, 1)); hm.setMatrixAt(i, m4); hm.setColorAt(i, c.set(['#ffffff', '#ffe066', '#ff8fd0', '#b98cff', '#6fa8ff', '#ffb36b'][Math.floor(r() * 6)])); });
  scene.add(hm);
}

// bell tower
const TOWER = V3(0, 0, -32);
rbox(4.2, 12, 4.2, .1, mat.stone, TOWER.x, 6, TOWER.z);
box(4.8, .5, 4.8, mat.frame, TOWER.x, 12.25, TOWER.z);
for (const [dx, dz] of [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]]) box(.5, 3.6, .5, mat.frame, TOWER.x + dx, 14.3, TOWER.z + dz);
box(4.4, .5, 4.4, mat.frame, TOWER.x, 16.3, TOWER.z);
for (const [dx, dz, w, d] of [[0, 2.1, 4.2, .12], [0, -2.1, 4.2, .12], [2.1, 0, .12, 4.2], [-2.1, 0, .12, 4.2]]) { box(w, .12, d, mat.beam, TOWER.x + dx, 13.2, TOWER.z + dz); for (let k = -1.6; k <= 1.6; k += .53) box(.08, .7, .08, mat.beam, TOWER.x + dx + (w > 1 ? k : 0), 12.85, TOWER.z + dz + (d > 1 ? k : 0)); }
const troof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 3.0, 4), mat.roof); troof.rotation.y = Math.PI / 4; troof.position.set(TOWER.x, 18.05, TOWER.z); add(troof);
box(3.2, .35, .35, mat.beam, TOWER.x, 15.6, TOWER.z);
const bellPivot = new THREE.Group(); bellPivot.position.set(TOWER.x, 15.5, TOWER.z); scene.add(bellPivot);
const bellPts = [[0, 0], [.35, 0], [.55, -.25], [.65, -.8], [.8, -1.35], [1.05, -1.65], [1.08, -1.75], [0, -1.75]].map(([x, y]) => new THREE.Vector2(x, y));
add(new THREE.Mesh(new THREE.LatheGeometry(bellPts, 24), mat.bell), bellPivot);
box(.22, .5, .22, mat.dark, 0, -1.85, 0, bellPivot);
const clockTex = canvasTex(128, 128, (x) => { x.fillStyle = '#fbf7ec'; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); x.lineWidth = 7; x.strokeStyle = '#3a2a1e'; x.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.fillStyle = '#3a2a1e'; x.fillRect(64 + Math.sin(a) * 46 - 4, 64 - Math.cos(a) * 46 - 4, 8, 8); } x.lineCap = 'round'; x.lineWidth = 8; x.beginPath(); x.moveTo(64, 64); x.lineTo(34, 64); x.stroke(); x.lineWidth = 6; x.beginPath(); x.moveTo(64, 64); x.lineTo(64, 18); x.stroke(); });
const clock = new THREE.Mesh(new THREE.CircleGeometry(1.3, 32), M('#ffffff', { map: clockTex })); clock.position.set(TOWER.x, 10, TOWER.z + 2.13); scene.add(clock);

// street lamp
const LAMP = V3(2.9, 0, -6);
rbox(.26, 4.4, .26, .05, mat.dark, LAMP.x, 2.2, LAMP.z); box(1.1, .18, .18, mat.dark, LAMP.x - .5, 4.35, LAMP.z);
box(.6, .45, .6, mat.lampGlass, LAMP.x - 1.0, 4.1, LAMP.z);
const lampLight = new THREE.SpotLight('#ffc477', 0, 18, .8, .6, 1.2); lampLight.position.set(LAMP.x - 1.0, 4.0, LAMP.z); lampLight.target.position.set(LAMP.x - 1.7, 0, LAMP.z); lampLight.castShadow = true; lampLight.shadow.mapSize.set(1024, 1024); scene.add(lampLight, lampLight.target);

// ---------- characters: rounded voxel people ----------
function faceTex(kind, skin) {
  return canvasTex(256, 256, (x) => {
    x.fillStyle = skin; x.fillRect(0, 0, 256, 256); x.fillStyle = '#1d1713'; x.strokeStyle = '#1d1713'; x.lineCap = 'round';
    const eye = (cx, rx, ry) => { x.beginPath(); x.ellipse(cx, 132, rx, ry, 0, 0, 7); x.fill(); };
    if (kind === 'pale') { x.fillStyle = '#f7f5f1'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#1d1713'; kind = 'shock'; }
    if (kind === 'glow') { x.fillStyle = '#07070b'; x.fillRect(0, 0, 256, 256); for (const cx of [92, 164]) { x.fillStyle = '#dff4ff'; x.beginPath(); x.ellipse(cx, 126, 15, 10, 0, 0, 7); x.fill(); } return; }
    if (kind === 'blink') { x.lineWidth = 8; x.beginPath(); x.moveTo(82, 134); x.lineTo(110, 134); x.moveTo(146, 134); x.lineTo(174, 134); x.stroke(); x.beginPath(); x.moveTo(114, 186); x.lineTo(142, 186); x.stroke(); return; }
    if (kind === 'cry') {
      x.beginPath(); x.ellipse(96, 132, 12, 17, 0, 0, 7); x.ellipse(160, 132, 12, 17, 0, 0, 7); x.fill();
      x.lineWidth = 7; x.beginPath(); x.moveTo(78, 100); x.lineTo(108, 92); x.moveTo(178, 100); x.lineTo(148, 92); x.stroke();
      x.beginPath(); x.arc(128, 204, 16, Math.PI + .2, -.2); x.stroke();
      x.fillStyle = '#6fb6ff'; x.fillRect(86, 150, 12, 46); x.fillRect(150, 150, 12, 40); x.fillRect(84, 196, 16, 10); return;
    }
    if (kind === 'talk') {
      x.beginPath(); x.ellipse(96, 132, 12, 19, 0, 0, 7); x.ellipse(160, 132, 12, 19, 0, 0, 7); x.fill();
      x.lineWidth = 7; x.beginPath(); x.moveTo(78, 98); x.lineTo(108, 88); x.moveTo(178, 98); x.lineTo(148, 88); x.stroke();
      x.beginPath(); x.ellipse(128, 194, 13, 11, 0, 0, 7); x.fill(); return;
    }
    if (kind === 'shout') {
      x.lineWidth = 8; x.beginPath(); x.moveTo(78, 118); x.lineTo(112, 134); x.lineTo(78, 146); x.moveTo(178, 118); x.lineTo(144, 134); x.lineTo(178, 146); x.stroke();
      x.beginPath(); x.ellipse(128, 196, 30, 34, 0, 0, 7); x.fill(); x.fillStyle = '#c24b4b'; x.beginPath(); x.ellipse(128, 212, 18, 12, 0, 0, 7); x.fill();
    } else if (kind === 'shock') {
      for (const cx of [94, 162]) { x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, 128, 24, 0, 7); x.fill(); x.lineWidth = 6; x.stroke(); x.fillStyle = '#1d1713'; x.beginPath(); x.ellipse(cx, 130, 10, 13, 0, 0, 7); x.fill(); }
      x.beginPath(); x.ellipse(128, 196, 15, 19, 0, 0, 7); x.fill();
    } else {
      eye(96, 12, 19); eye(160, 12, 19);
      x.lineWidth = 7;
      if (kind === 'smile') { x.beginPath(); x.arc(128, 166, 22, .25, Math.PI - .25); x.stroke(); }
      if (kind === 'neutral') { x.beginPath(); x.moveTo(114, 184); x.lineTo(142, 184); x.stroke(); }
      if (kind === 'worried') {
        x.lineWidth = 8; x.beginPath(); x.moveTo(106, 192); x.quadraticCurveTo(117, 178, 128, 190); x.quadraticCurveTo(139, 202, 150, 188); x.stroke();
        x.lineWidth = 7; x.beginPath(); x.moveTo(78, 98); x.lineTo(108, 88); x.moveTo(178, 98); x.lineTo(148, 88); x.stroke();
      }
      if (kind === 'scared') { x.beginPath(); x.arc(128, 192, 14, Math.PI + .3, -.3); x.stroke(); x.lineWidth = 6; x.beginPath(); x.moveTo(76, 100); x.lineTo(106, 94); x.moveTo(180, 100); x.lineTo(150, 94); x.stroke(); }
    }
  });
}
function makeChar({ shirt, pants, skin = '#efdcc2', hair, faces = ['neutral'], tuft = true, longHair = false }) {
  const g = new THREE.Group(); scene.add(g);
  const sm = M(shirt), pm = M(pants), km = M(skin), hm = M(hair, { roughness: .7 });
  const limb = (w, h, d, m, px, py) => { const p = new THREE.Group(); p.position.set(px, py, 0); g.add(p); rbox(w, h, d, .1, m, 0, -h / 2, 0, p); return p; };
  const legL = limb(.5, .95, .5, pm, -.27, .95), legR = limb(.5, .95, .5, pm, .27, .95);
  rbox(1.08, 1.08, .62, .14, sm, 0, 1.48, 0, g);
  const armL = limb(.44, 1.0, .44, sm, -.77, 1.98), armR = limb(.44, 1.0, .44, sm, .77, 1.98);
  rbox(.4, .28, .42, .1, km, 0, -1.08, 0, armL); rbox(.4, .28, .42, .1, km, 0, -1.08, 0, armR);
  const headG = new THREE.Group(); headG.position.set(0, 2.06, 0); g.add(headG);
  const texs = Object.fromEntries([...faces, 'blink'].map(f => [f, faceTex(f, skin)]));
  const faceMat = M('#ffffff', { map: texs[faces[0]] });
  const head = new THREE.Mesh(new RoundedBoxGeometry(1.08, 1.0, 1.0, 4, .16), [km, km, km, km, faceMat, km]); head.position.y = .52; add(head, headG);
  rbox(1.22, .5, 1.16, .1, hm, 0, 1.08, -.03, headG);           // one big flat block of hair
  rbox(1.22, .75, .3, .1, hm, 0, .78, -.45, headG);              // back
  rbox(.62, .34, .3, .08, hm, -.26, .86, .46, headG);            // chunky fringe, off to one side
  rbox(.3, .22, .26, .07, hm, .3, .92, .47, headG);
  if (tuft) rbox(.34, .3, .3, .08, hm, -.08, 1.42, .02, headG);
  if (longHair) { rbox(1.26, 1.25, .34, .1, hm, 0, .42, -.47, headG); rbox(.22, 1.0, .9, .08, hm, -.6, .45, -.05, headG); rbox(.22, 1.0, .9, .08, hm, .6, .45, -.05, headG); }
  g.rotation.order = 'YXZ';
  const c = { g, legL, legR, armL, armR, headG, km, skin, faceMat, texs, face: faces[0], seed: Math.random() * 10, setFace: f => { if (!texs[f]) return; c.face = f; if (faceMat.map !== texs[f]) { faceMat.map = texs[f]; faceMat.needsUpdate = true; } }, showFace: f => { if (faceMat.map !== texs[f]) { faceMat.map = texs[f]; faceMat.needsUpdate = true; } } };
  return c;
}
function pose(ch, ph, amp) { ch.legL.rotation.x = Math.sin(ph) * amp; ch.legR.rotation.x = -Math.sin(ph) * amp; ch.armL.rotation.x = -Math.sin(ph) * amp * .9; ch.armR.rotation.x = Math.sin(ph) * amp * .9; }

// interior set: a small room with a window, shelves of flower jars, warm lamp
const WS = V3(0, 0, 130);
{
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), mat.floor); fl.rotation.x = -Math.PI / 2; fl.position.set(WS.x, .03, WS.z - 1.6); add(fl, scene, false);
  box(8, 7, .3, mat.roomWall, WS.x, 3.5, WS.z - 4.6);                                 // back wall
  box(.3, 7, 6.2, mat.roomWall, WS.x - 4, 3.5, WS.z - 1.5);                            // left wall
  // front wall with a window hole (looks out to +z)
  box(2.6, 7, .3, mat.roomWall, WS.x - 2.7, 3.5, WS.z + 1.4); box(2.6, 7, .3, mat.roomWall, WS.x + 2.7, 3.5, WS.z + 1.4);
  box(2.8, 1.8, .3, mat.roomWall, WS.x, .9, WS.z + 1.4); box(2.8, 2.2, .3, mat.roomWall, WS.x, 5.9, WS.z + 1.4);
  box(3.0, .18, .6, mat.frame, WS.x, 1.82, WS.z + 1.35); box(3.0, .18, .45, mat.frame, WS.x, 4.8, WS.z + 1.4);
  box(.18, 3.0, .45, mat.frame, WS.x - 1.42, 3.3, WS.z + 1.4); box(.18, 3.0, .45, mat.frame, WS.x + 1.42, 3.3, WS.z + 1.4);
  // shelves with jars of flowers on the back and left walls
  const jr = rng(5);
  for (const sy of [2.6, 3.7]) {
    box(4.6, .14, .5, mat.shelf, WS.x - .4, sy, WS.z - 4.3);
    for (let k = 0; k < 5; k++) {
      const jx = WS.x - 2.3 + k * .9, jar = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .5, 14), mat.jar); jar.position.set(jx, sy + .32, WS.z - 4.25); scene.add(jar);
      if (jr() > .3) { box(.05, .55, .05, M('#5fae35'), jx, sy + .45, WS.z - 4.25); rbox(.22, .2, .22, .06, M(['#6fa8ff', '#ff8fd0', '#ffe066', '#b98cff'][k % 4]), jx, sy + .78, WS.z - 4.25); }
    }
  }
  rbox(1.8, .2, 1.1, .05, mat.shelf, WS.x - 2.6, 1.6, WS.z - 2.6); for (const [dx, dz] of [[-.75, -.4], [.75, -.4], [-.75, .4], [.75, .4]]) box(.14, 1.5, .14, mat.shelf, WS.x - 2.6 + dx, .78, WS.z - 2.6 + dz);
  rbox(.3, .5, .3, .08, M('#f4e2b8', { emissive: new THREE.Color('#ffbb66'), emissiveIntensity: 1.2 }), WS.x - 2.6, 2.0, WS.z - 2.6);
  // night view through the window: a couple of houses with lit windows
  house(WS.x - 5, WS.z + 22, Math.PI, mat.wallA, 1); house(WS.x + 7, WS.z + 28, Math.PI, mat.wallB, 0); tree(WS.x + 1, WS.z + 16, 1.2);
}


// ---------- life in the town: windmill, flower hill, well, yard props, smoke, birds, fireflies ----------
const windmill = new THREE.Group(); windmill.position.set(-17, 0, -37); scene.add(windmill);
{
  const hill = new THREE.Mesh(new THREE.SphereGeometry(9, 20, 10), mat.grass); hill.scale.y = .3; hill.position.y = -1.5; add(hill, windmill, false);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 10, 8), mat.wallA); body.position.y = 7.5; add(body, windmill);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(3.0, 3.2, 8), mat.roof); cap.position.y = 14.1; add(cap, windmill);
  box(1.4, 2.4, .2, mat.door, 0, 3.6, 3.0, windmill);
}
const blades = new THREE.Group(); blades.position.set(-17, 12.4, -33.6); scene.add(blades);
for (let k = 0; k < 4; k++) { const arm = new THREE.Group(); arm.rotation.z = k * Math.PI / 2; blades.add(arm); box(.35, 7.5, .2, mat.beam, 0, 3.8, 0, arm); box(1.5, 5.6, .08, M('#f3efe4'), .9, 4.4, 0, arm); }
box(.8, .8, .8, mat.beam, 0, 0, 0, blades);
// a hill covered in blue flowers
{
  const fh = new THREE.Mesh(new THREE.SphereGeometry(22, 24, 12), M('#5aa836')); fh.scale.y = .35; fh.position.set(30, -2, -50); scene.add(fh);
  const n = 1800, im = new THREE.InstancedMesh(new THREE.BoxGeometry(.5, .35, .5), M('#ffffff'), n), r = rng(88), m4 = new THREE.Matrix4(), cl = new THREE.Color();
  for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 21, x = 30 + Math.cos(a) * d, z = -50 + Math.sin(a) * d, y = -2 + .35 * Math.sqrt(Math.max(0, 484 - d * d)) + .2;
    m4.compose(V3(x, y, z), new THREE.Quaternion(), V3(1, 1, 1)); im.setMatrixAt(i, m4); im.setColorAt(i, cl.set(r() < .8 ? ['#3f7fe0', '#5b93ff', '#2f63c8'][Math.floor(r() * 3)] : '#ffe066')); }
  scene.add(im);
}
// town square around the tower: paving ring + a stone well
{
  const sq = new THREE.Mesh(new THREE.CircleGeometry(9, 32), mat.path); sq.rotation.x = -Math.PI / 2; sq.position.set(0, .08, -30); add(sq, scene, false);
  const W0 = V3(-5.5, 0, -26);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 1.1, 12, 1, true), mat.stone); ring.position.set(W0.x, .55, W0.z); add(ring);
  const water = new THREE.Mesh(new THREE.CircleGeometry(1.3, 16), M('#2a4a7a')); water.rotation.x = -Math.PI / 2; water.position.set(W0.x, .9, W0.z); scene.add(water);
  for (const dx of [-1.3, 1.3]) box(.2, 2.4, .2, mat.beam, W0.x + dx, 1.9, W0.z);
  const wr = new THREE.Mesh(new THREE.ConeGeometry(2.0, 1.1, 4), mat.roof2); wr.rotation.y = Math.PI / 4; wr.position.set(W0.x, 3.5, W0.z); add(wr);
  box(.12, .7, .12, mat.dark, W0.x, 2.3, W0.z); rbox(.4, .4, .4, .05, mat.beam, W0.x, 1.8, W0.z);
}
// yard props: barrels, crates, benches, mailboxes, extra (unlit) lamp posts
const barrelM = M('#8a5a32'), hoopM = M('#3a3a42');
function barrel(x, z) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .95, 12), barrelM); b.position.set(x, .48, z); add(b); for (const y of [.2, .76]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(.44, .44, .07, 12), hoopM); h.position.set(x, y, z); scene.add(h); } }
for (const [x, z] of [[-4.2, 4.6], [4.2, 11.2], [-4.2, -14.5], [4.3, -5.2], [-4.2, -24]]) barrel(x, z);
for (const [x, z, r] of [[4.2, 5.0, .3], [-4.25, -8.6, -.2], [4.2, -15.2, .1]]) { rbox(.8, .8, .8, .04, mat.shelf, x, .4, z).rotation.y = r; rbox(.6, .6, .6, .04, mat.shelf, x + .1, 1.1, z + .1).rotation.y = r + .4; }
function bench(x, z, ry) { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); box(1.8, .12, .5, mat.fence, 0, .55, 0, g); box(1.8, .5, .1, mat.fence, 0, .9, -.22, g); for (const dx of [-.75, .75]) box(.12, .55, .45, mat.dark, dx, .27, 0, g); }
bench(-3.0, 13.5, Math.PI / 2); bench(3.0, -11.5, -Math.PI / 2); bench(-3.0, -18.5, Math.PI / 2);
for (const [x, z] of [[-4.0, 9.6], [4.0, 9.6], [-4.0, -.4]]) { box(.12, 1.2, .12, mat.beam, x, .6, z); rbox(.5, .42, .7, .08, M('#c84a4a'), x, 1.35, z); }
for (const z of [12, -16]) { rbox(.2, 4.2, .2, .05, mat.dark, 2.9, 2.1, z); box(.5, .4, .5, M('#e8e2c8'), 2.9, 4.3, z); }
// chimney smoke (day and dusk)
const SMOKE = [];
for (const h of [H1, H2, H3]) { const p = h.g.localToWorld(V3(1.7, 6.5, -1)); for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(new RoundedBoxGeometry(.6, .6, .6, 2, .2), new THREE.MeshStandardMaterial({ color: '#f2f2f2', transparent: true, opacity: .7, roughness: 1 })); scene.add(m); SMOKE.push({ m, p, k }); } }
// birds circling over the town
const BIRDS = [];
for (let i = 0; i < 7; i++) { const g = new THREE.Group(); scene.add(g); const wm = M('#2a2a33'); const wl = new THREE.Group(), wr2 = new THREE.Group(); g.add(wl, wr2); box(.9, .08, .35, wm, -.45, 0, 0, wl); box(.9, .08, .35, wm, .45, 0, 0, wr2); box(.3, .25, .6, wm, 0, 0, 0, g); BIRDS.push({ g, wl, wr: wr2, i }); }
// fireflies at night
const FIRE = new THREE.InstancedMesh(new THREE.BoxGeometry(.12, .12, .12), new THREE.MeshStandardMaterial({ color: '#fff3a0', emissive: new THREE.Color('#ffe066'), emissiveIntensity: 3 }), 70); scene.add(FIRE);
const FIRE_P = (() => { const r = rng(55); return Array.from({ length: 70 }, () => [(r() - .5) * 14, .4 + r() * 2.2, -14 + r() * 26, r() * 6]); })();
function animateWorld(t, tod) {
  blades.rotation.z = -t * .9;
  const day = tod !== 'night', m4 = new THREE.Matrix4();
  for (const { m, p, k } of SMOKE) { const u = ((t * .35 + k / 6) % 1); m.visible = day; m.position.set(p.x + u * 1.6 + Math.sin(t + k) * .2, p.y + u * 5, p.z + u * .6); m.scale.setScalar(.6 + u * 1.6); m.material.opacity = .55 * (1 - u); }
  for (const b of BIRDS) { b.g.visible = day; const a = t * .35 + b.i * .9, r = 18 + (b.i % 3) * 5; b.g.position.set(Math.cos(a) * r, 24 + (b.i % 4) * 2 + Math.sin(t * 2 + b.i), -14 + Math.sin(a) * r); b.g.rotation.y = -a; const f = Math.sin(t * 12 + b.i) * .6; b.wl.rotation.z = f; b.wr.rotation.z = -f; }
  FIRE.visible = !day;
  if (!day) FIRE_P.forEach(([x, y, z, ph], i) => { m4.makeTranslation(x + Math.sin(t * .7 + ph) * .8, y + Math.sin(t * 1.3 + ph) * .3, z + Math.cos(t * .6 + ph) * .8); const s = .6 + .4 * Math.sin(t * 5 + ph); m4.scale(V3(s, s, s)); FIRE.setMatrixAt(i, m4); });
  FIRE.instanceMatrix.needsUpdate = true;
}

// ---------- cast ----------
const kid = makeChar({ shirt: '#2fb3a6', pants: '#3d4566', hair: '#7a4a24', faces: ['worried', 'shock', 'shout', 'neutral', 'smile'] });
const brother = makeChar({ shirt: '#f08a24', pants: '#2f4f8f', hair: '#c47a2c', faces: ['neutral', 'scared', 'shock', 'cry'] });
brother.g.scale.setScalar(.72);
const mom = makeChar({ shirt: '#c25a8e', pants: '#5a3d6b', hair: '#5a341c', faces: ['worried', 'pale', 'shock', 'talk'], tuft: false, longHair: true });
mom.g.scale.setScalar(1.12);
const villagers = [
  { c: makeChar({ shirt: '#e9bb34', pants: '#6b4a2d', hair: '#3a2618', faces: ['scared', 'neutral'] }), from: V3(-.8, 0, 12.5), house: H1, start: 3.12, dur: 1.35, stand: V3(-1.4, 0, -6) },
  { c: makeChar({ shirt: '#8f72c9', pants: '#3b3f5c', hair: '#e0c587', faces: ['scared', 'neutral'] }), from: V3(1.1, 0, 11.6), house: H2, start: 3.2, dur: 1.25, stand: V3(1.3, 0, -8) },
  { c: makeChar({ shirt: '#5b93db', pants: '#4a4a52', hair: '#8a8a8a', faces: ['scared', 'neutral'], tuft: false }), from: V3(.3, 0, 5.5), house: H3, start: 3.12, dur: 1.3, stand: V3(.1, 0, -10.5) },
];
const CAST = [kid, brother, mom, ...villagers.map(v => v.c)];

// lantern: a little iron frame with a glowing core and its own warm light
const lantern = new THREE.Group(); scene.add(lantern);
{
  const iron = M('#2b2a30'); box(.42, .08, .42, iron, 0, .3, 0, lantern); box(.42, .08, .42, iron, 0, -.3, 0, lantern);
  for (const [dx, dz] of [[-.18, -.18], [.18, -.18], [-.18, .18], [.18, .18]]) box(.05, .6, .05, iron, dx, 0, dz, lantern);
  box(.06, .3, .06, iron, 0, .5, 0, lantern);
  box(.28, .44, .28, M('#ffe2a0', { emissive: new THREE.Color('#ffb347'), emissiveIntensity: 2.6 }), 0, 0, 0, lantern);
}
const lanternLight = new THREE.PointLight('#ffb862', 0, 9, 1.6); lantern.add(lanternLight); lanternLight.position.y = .1;

// home: house H2 is where mom waits in the glowing doorway
const HOME = H2;
// interior additions: a door with a bolt on the left wall of the room
const roomDoorZ = WS.z - .6;
box(.12, 3.0, 1.7, mat.frame, WS.x - 3.82, 1.5, roomDoorZ);
box(.12, 2.8, 1.5, mat.door, WS.x - 3.76, 1.45, roomDoorZ);
const boltPlate = box(.1, .26, .5, M('#8b8f98', { metalness: .6, roughness: .4 }), WS.x - 3.68, 1.75, roomDoorZ + .45);
const bolt = box(.12, .12, .5, M('#c9ccd4', { metalness: .7, roughness: .3 }), WS.x - 3.64, 1.75, roomDoorZ + .55);
box(.1, .26, .22, M('#8b8f98', { metalness: .6, roughness: .4 }), WS.x - 3.68, 1.75, roomDoorZ + 1.0);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#e4e8ff', '#7fae58', 1.8); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffe2c4', 1.9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 160 }); sun.shadow.bias = -.0004; scene.add(sun, sun.target);

{
  const bx = WS.x + 2.9, bz = WS.z - 3.7;
  rbox(2.3, .5, 1.5, .08, mat.shelf, bx, .35, bz); rbox(2.1, .25, 1.35, .1, M('#f4f1ea'), bx, .7, bz); rbox(1.5, .22, 1.38, .1, M('#5b93db'), bx + .3, .86, bz);
  rbox(.5, .22, .9, .1, M('#ffffff'), bx - .75, .9, bz); rbox(.16, 1.3, 1.5, .05, mat.shelf, bx - 1.12, .9, bz);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.4), M('#ffffff', { map: canvasTex(64, 48, (x, w, h) => { x.fillStyle = '#c25a5a'; x.fillRect(0, 0, w, h); x.fillStyle = '#f0d9a0'; x.fillRect(4, 4, w - 8, h - 8); x.fillStyle = '#c25a5a'; x.fillRect(9, 9, w - 18, h - 18); x.fillStyle = '#5b93db'; for (let i = 0; i < 4; i++) x.fillRect(16 + i * 9, 18, 5, 12); }) }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(WS.x + .3, .05, WS.z - 1.7); add(rug, scene, false);
  rbox(.5, 3.1, 1.7, .04, mat.shelf, WS.x - 3.6, 1.55, WS.z - 3.5);
  const br = rng(19); for (const sy of [.6, 1.4, 2.2]) { box(.45, .08, 1.6, mat.beam, WS.x - 3.5, sy - .25, WS.z - 3.5); for (let k = 0; k < 7; k++) { const hgt = .45 + br() * .2; box(.32, hgt, .18, M(['#c84a4a', '#3a7bd5', '#e9bb34', '#4fae5a', '#8f72c9'][k % 5]), WS.x - 3.45, sy - .2 + hgt / 2, WS.z - 4.15 + k * .21); } }
  const clk = new THREE.Mesh(new THREE.CircleGeometry(.5, 24), M('#ffffff', { map: clockTex })); clk.position.set(WS.x + .9, 5.0, WS.z - 4.43); scene.add(clk);
  const drawing = canvasTex(128, 96, (x, w, h) => { x.fillStyle = '#fffdf4'; x.fillRect(0, 0, w, h); x.lineWidth = 3; x.lineCap = 'round';
    const fig = (cx, s, col) => { x.strokeStyle = col; x.beginPath(); x.arc(cx, 40 - 12 * s, 6 * s, 0, 7); x.moveTo(cx, 46 - 12 * s); x.lineTo(cx, 66); x.moveTo(cx - 8 * s, 52); x.lineTo(cx + 8 * s, 52); x.moveTo(cx, 66); x.lineTo(cx - 6 * s, 80); x.moveTo(cx, 66); x.lineTo(cx + 6 * s, 80); x.stroke(); };
    fig(30, 1.2, '#c25a8e'); fig(58, 1, '#2fb3a6'); fig(80, .8, '#f08a24'); x.strokeStyle = '#3a7bd5'; x.strokeRect(96, 44, 24, 36); x.beginPath(); x.moveTo(93, 44); x.lineTo(108, 28); x.lineTo(123, 44); x.stroke(); x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(112, 14, 8, 0, 7); x.fill(); });
  box(1.5, 1.1, .04, mat.frame, WS.x + 2.9, 3.4, WS.z - 4.42); const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.36, .98), M('#ffffff', { map: drawing })); pic.position.set(WS.x + 2.9, 3.4, WS.z - 4.39); scene.add(pic);
  for (const sx of [-1, 1]) rbox(.55, 3.4, .14, .06, M('#d2524f'), WS.x + sx * 1.75, 3.3, WS.z + 1.18);
  box(.8, .12, .14, mat.beam, WS.x, 4.95, WS.z + 1.2); box(3.9, .1, .1, mat.dark, WS.x, 4.95, WS.z + 1.12);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(.32, .25, .55, 10), M('#c26b3a')); pot.position.set(WS.x - 2.2, .28, WS.z + .5); add(pot);
  for (let k = 0; k < 6; k++) { const lf = rbox(.16, .9, .3, .06, leafMats[k % 4], WS.x - 2.2, .9, WS.z + .5); lf.rotation.set((k % 2 ? .4 : -.4), k * 1.05, 0); }
}
const roomLight = new THREE.PointLight('#ffb862', 0, 12, 1.5); roomLight.position.set(WS.x - 2.6, 2.6, WS.z - 2.2); scene.add(roomLight);
const moonFill = new THREE.SpotLight('#cfd8e6', 0, 30, .55, .7, 1); moonFill.position.set(WS.x + 1.5, 5.5, WS.z + 9); moonFill.target.position.set(WS.x, 2.5, WS.z); scene.add(moonFill, moonFill.target);
const bellLight = new THREE.SpotLight('#c4d2ff', 0, 30, .35, .5, 1); bellLight.position.set(-3, 13.2, -22); bellLight.target.position.set(0, 14.2, -32); scene.add(bellLight, bellLight.target);
const key = new THREE.SpotLight('#ffd9b0', 0, 16, .5, .8, 1.2); scene.add(key, key.target);
function keyOn(from, to, i = 18, col = '#ffd9b0') { key.position.copy(from); key.target.position.copy(to); key.intensity = i; key.color.set(col); }
const STOOL = V3(WS.x + 1.7, 0, WS.z - 2.1);
rbox(.9, .16, .9, .04, mat.shelf, STOOL.x, 1.15, STOOL.z); for (const [dx, dz] of [[-.32, -.32], [.32, -.32], [-.32, .32], [.32, .32]]) box(.1, 1.1, .1, mat.shelf, STOOL.x + dx, .55, STOOL.z + dz);
const doorGlow = new THREE.SpotLight('#ffb25c', 0, 14, .7, .6, 1.2); scene.add(doorGlow, doorGlow.target);
doorGlow.position.copy(HOME.inside).setY(2.6); doorGlow.target.position.copy(HOME.door).add(V3(-3, 0, 0));
function setTime(tod, focus) {
  const night = tod === 'night', day = tod === 'day';
  scene.background = SKY[tod];
  scene.fog = new THREE.Fog(night ? '#0a1515' : '#b6cdf0', night ? 50 : 150, night ? 240 : 560);
  hemi.color.set(night ? '#4d6f80' : '#ffffff'); hemi.groundColor.set(night ? '#0b160f' : '#7cb552'); hemi.intensity = night ? .55 : (day ? 1.55 : 1.45);
  sun.color.set(night ? '#a8c6d8' : (day ? '#fffaf0' : '#fff4e2')); sun.intensity = night ? .55 : 2.5;
  sun.position.set(focus.x + (night ? -18 : 28), night ? 42 : (day ? 34 : 26), focus.z + 24); sun.target.position.copy(focus);
  for (const w of windows) { w.material.emissiveIntensity = 0; w.material.color.set(night ? '#1c2430' : '#a9c6e6'); }   // every window is dark
  mat.lampGlass.emissiveIntensity = night ? 2.4 : 0; lampLight.intensity = night ? 75 : 0;
  roomLight.intensity = night ? 16 : 0; moonFill.intensity = night ? 24 : 0;
  bellLight.intensity = night ? 85 : 20; bellLight.color.set(night ? '#c4d2ff' : '#ffd9a8');
}

// ---------- timeline (seconds of the voiceover) ----------
// bell: damped swings that strike; plus a slow eerie swing while "nobody is in the tower"
// ======================= PART 2 =======================
// shadow figure: tall, pitch black, glowing eyes
const shadow = makeChar({ shirt: '#08080c', pants: '#08080c', skin: '#08080c', hair: '#08080c', faces: ['glow'], tuft: false });
shadow.g.scale.set(1.12, 1.3, 1.12); shadow.faceMat.emissive = new THREE.Color('#bfe6ff'); shadow.faceMat.emissiveMap = shadow.texs.glow; shadow.faceMat.emissiveIntensity = 0;
CAST.push(shadow);

// the tower's own door at its base
const towerDoor = new THREE.Group(); towerDoor.position.set(TOWER.x - .75, 0, TOWER.z + 2.16); scene.add(towerDoor);
box(1.5, 2.6, .14, mat.door, .75, 1.3, 0, towerDoor); box(.12, .12, .12, M('#d9b45a'), 1.3, 1.3, .1, towerDoor);
box(1.7, 2.8, .06, M('#120d0a'), TOWER.x, 1.4, TOWER.z + 2.12); box(1.9, .18, .3, mat.frame, TOWER.x, 2.85, TOWER.z + 2.15);

// inside the tower: a tall stone shaft with stairs spiralling up the walls
const TS = V3(-120, 0, 60);
{
  const wallM = M('#ffffff', { map: sidingTex('#cfcac0', 40, 31) });
  box(9, 30, .5, wallM, TS.x, 15, TS.z - 4.5); box(.5, 30, 9, wallM, TS.x - 4.5, 15, TS.z); box(.5, 30, 9, wallM, TS.x + 4.5, 15, TS.z);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), mat.floor); fl.rotation.x = -Math.PI / 2; fl.position.set(TS.x, .05, TS.z); add(fl, scene, false);
  const stepM = mat.beam;
  for (let i = 0; i < 64; i++) {   // up the back, left and right walls, round and round
    const k = i % 24, y = .35 + i * .42, side = Math.floor(k / 8), f = (k % 8) / 8;
    const [x, z, w, d] = side === 0 ? [TS.x - 3.2 + f * 6.4, TS.z - 3.6, .9, 1.6] : side === 1 ? [TS.x + 3.6, TS.z - 3.2 + f * 6.4, 1.6, .9] : [TS.x - 3.6, TS.z + 3.2 - f * 6.4, 1.6, .9];
    box(w, .22, d, stepM, x, y, z);
  }
  for (let y = 4; y < 28; y += 6) box(.6, 1.6, .1, M('#fff3d0', { emissive: new THREE.Color('#ffe7b0'), emissiveIntensity: 2 }), TS.x + (y % 12 ? 1.5 : -1.5), y, TS.z - 4.2);
  const sky = box(8.8, .1, 8.8, M('#ffffff', { emissive: new THREE.Color('#fff6dc'), emissiveIntensity: 1.6 }), TS.x, 30, TS.z);
}
const shaftLight = new THREE.PointLight('#ffe9c0', 0, 40, 1.2); shaftLight.position.set(TS.x, 26, TS.z); scene.add(shaftLight);
function stairPos(i) { const k = ((i % 24) + 24) % 24, y = .35 + i * .42, side = Math.floor(k / 8), f = (k % 8) / 8;
  return side === 0 ? V3(TS.x - 3.2 + f * 6.4, y + .1, TS.z - 3.6) : side === 1 ? V3(TS.x + 3.6, y + .1, TS.z - 3.2 + f * 6.4) : V3(TS.x - 3.6, y + .1, TS.z + 3.2 - f * 6.4); }

// the belfry at the top, full size, high above the town
const BS = V3(150, 60, 60);
{
  box(10, .6, 10, mat.floor, BS.x, BS.y - .3, BS.z);
  for (const [dx, dz] of [[-4.4, -4.4], [4.4, -4.4], [-4.4, 4.4], [4.4, 4.4]]) box(.9, 10, .9, mat.frame, BS.x + dx, BS.y + 5, BS.z + dz);
  box(10.4, .8, 10.4, mat.frame, BS.x, BS.y + 10.2, BS.z);
  const r2 = new THREE.Mesh(new THREE.ConeGeometry(8.5, 6, 4), mat.roof); r2.rotation.y = Math.PI / 4; r2.position.set(BS.x, BS.y + 13.6, BS.z); add(r2);
  for (const [dx, dz, w, d] of [[0, 4.4, 9, .2], [-4.4, 0, .2, 9], [4.4, 0, .2, 9]]) { box(w, .2, d, mat.beam, BS.x + dx, BS.y + 1.5, BS.z + dz); for (let k = -4; k <= 4; k += 1) box(.14, 1.4, .14, mat.beam, BS.x + dx + (w > 1 ? k : 0), BS.y + .75, BS.z + dz + (d > 1 ? k : 0)); }
  box(9, .7, .7, mat.beam, BS.x, BS.y + 8.6, BS.z);
  const hatch = box(1.8, .04, 1.8, M('#0a0807'), BS.x + 3.0, BS.y + .02, BS.z + 3.0);
}
const bell2 = new THREE.Group(); bell2.position.set(BS.x, BS.y + 8.6, BS.z); scene.add(bell2);
{ const b = new THREE.Mesh(new THREE.LatheGeometry(bellPts, 32), mat.bell); b.scale.set(1.5, 1.5, 1.5); add(b, bell2); box(.35, .8, .35, mat.dark, 0, -2.85, 0, bell2); box(1.2, .8, .9, mat.beam, 0, .2, 0, bell2); }
const rope = box(.14, 5.2, .14, M('#c9a56b'), 0, 0, 0); rope.visible = false;
// the beam of names, carved; the last one is fresh pale wood
const namesTex = canvasTex(512, 512, (x, w, h) => {
  x.fillStyle = '#8a5f3a'; x.fillRect(0, 0, w, h); const r = rng(7);
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(60,35,15,${.1 + r() * .15})`; x.fillRect(0, r() * h, w, 1 + r() * 3); }
  const rows = [['ELIAS', '1726'], ['MAREN', '1826'], ['OSKAR', '1926'], ['ARLO', '2026']];
  rows.forEach(([n, y], i) => { const yy = 105 + i * 112, fresh = i === 3;
    if (fresh) { x.fillStyle = '#e9c99a'; x.fillRect(36, yy - 60, 440, 84); }
    x.font = '900 60px Nunito'; x.textAlign = 'left'; x.fillStyle = fresh ? '#5a3214' : '#3a2412'; x.fillText(n, 50, yy); x.textAlign = 'right'; x.fillText(y, 462, yy);
    x.textAlign = 'left'; x.fillStyle = 'rgba(255,230,190,.25)'; x.fillText(n, 52, yy + 2); });
});
const nameBoard = new THREE.Mesh(new RoundedBoxGeometry(4.2, 4.2, .4, 2, .08), [mat.beam, mat.beam, mat.beam, mat.beam, M('#ffffff', { map: namesTex }), mat.beam]);
nameBoard.position.set(BS.x - 4.15, BS.y + 4.2, BS.z - .6); nameBoard.rotation.y = Math.PI / 2; add(nameBoard);
const SHAV = []; for (let i = 0; i < 8; i++) { const m = box(.16, .04, .1, M('#e9c99a'), 0, 0, 0); m.visible = false; SHAV.push(m); }

// ---------- timeline ----------
const SWINGS = [2.55, 5.15, 5.75, 8.0, 8.55, 9.1];
function bellAngle(t) { let a = 0; for (const s of SWINGS) { const u = t - s; if (u > 0 && u < 2.4) a += Math.sin(u * 5.2) * .45 * Math.exp(-u * 1.5) * clamp(u / .15); } return a; }
const bell2Angle = t => Math.sin((t - 20) * 2.1) * .32 * (t < 42.4 ? 1 : Math.exp(-(t - 42.4) * .8));
const V = (x, y, z) => V3(x, y, z);
const hide = () => { for (const c of CAST) { c.g.visible = false; c.g.scale.setScalar(c === brother ? .72 : c === mom ? 1.12 : 1); } shadow.g.scale.set(1.12, 1.3, 1.12); lantern.visible = false; lanternLight.intensity = 0; key.intensity = 0; rope.visible = false; SHAV.forEach(m => m.visible = false); };
function place(c, p, ry = 0) { c.g.visible = true; c._run = false; c._still = false; c.g.position.copy(p); c.g.rotation.set(0, ry, 0); pose(c, 0, 0); c.headG.rotation.set(0, 0, 0); c.armL.rotation.set(0, 0, 0); c.armR.rotation.set(0, 0, 0); }
function run(c, ph, amp = .85) { pose(c, ph, amp); c.g.position.y += Math.abs(Math.sin(ph)) * .12; c.g.rotation.x = .2; c.headG.rotation.x = -.15; c._run = true; }
function walk(c, ph) { pose(c, ph, .5); c.g.position.y += Math.abs(Math.sin(ph)) * .05; c._run = true; }
let LIGHTS_T = -1;   // when >= 0, every window and lamp is lit and goes out one by one after this time
const kidB = V(BS.x - 1.4, BS.y, BS.z + .2), theoB = V(BS.x - .6, BS.y, BS.z + 1.4);
function kidsInBelfry(t, faceKid = 'worried', ry = -Math.PI / 2) { place(kid, kidB, ry); kid.setFace(faceKid); place(brother, theoB, ry + .1); brother.setFace('scared'); brother.armL.rotation.set(-.6, 0, .4); }

const SH = [
  // ---- recap (faded film look) ----
  [1.52, 'dusk', [V(4, 72, 44), V(0, 0, -12)], [V(3, 62, 35), V(0, 2, -14)], () => {}],
  [4.72, 'dusk', [V(1.6, 13.0, -22.5), V(0, 14.3, -32)], [V(.9, 13.4, -25.2), V(0, 14.3, -32)], () => {}],
  [6.80, 'night', [V(-1.8, 13.1, -23.6), V(0, 14.6, -32)], [V(-1.1, 13.5, -25.8), V(0, 14.6, -32)], () => {}],
  [8.16, 'day', [V(WS.x - .2, 2.9, WS.z + 6.4), V(WS.x, 2.5, WS.z - 1.0)], [V(WS.x - .1, 2.85, WS.z + 5.4), V(WS.x, 2.5, WS.z - 1.0)], t => {
    place(kid, V(WS.x - .75, 0, WS.z - .9), 0); kid.setFace('shock'); place(brother, V(WS.x + .55, 0, WS.z - .6), 0); brother.setFace('shock');
    place(mom, V(WS.x + .1, 0, WS.z - 1.9), 0); mom.setFace('shock'); mom.km.color.set(mom.skin); for (const c of [kid, brother]) { c.armL.rotation.x = -1.25; c.armR.rotation.x = -1.25; } }],
  [10.0, 'day', [V(1.6, 13.0, -22.5), V(0, 14.3, -32)], [V(.9, 13.4, -25.2), V(0, 14.3, -32)], () => {}],
  // ---- part 2 ----
  [12.48, 'day', [V(.3, 1.2, 16), V(0, 3.2, -20)], [V(.3, 1.4, 12), V(0, 3.6, -20)], () => {}],                                        // nobody came out
  [14.56, 'day', [V(-2.4, 2.5, -7.6), V(-3.7, 1.8, -1.8)], [V(-2.6, 2.4, -6.8), V(-3.7, 1.8, -1.8)], t => {                                    // not one door opened
    place(kid, V(-2.9, 0, -1.6), -Math.PI / 2 - .2); kid.setFace('worried'); const knock = [12.9, 13.2, 13.5].some(k => t > k && t < k + .12); kid.armL.rotation.x = knock ? -1.75 : -1.45;
    place(brother, V(-2.2, 0, -.5), -Math.PI / 2 - .5); brother.setFace('scared'); H3.pivot.rotation.y = 0; }],
  [17.52, 'day', [V(.6, 4.4, 10), V(0, 2.2, -24)], [V(.5, 4.2, 7.5), V(0, 2.4, -24)], (t, u) => {                                        // we went to the tower
    const z = -1 - u * 6; place(kid, V(-.5, 0, z), Math.PI); walk(kid, t * 8); place(brother, V(.5, 0, z + .3), Math.PI); walk(brother, t * 8 + 1);
    kid.armR.rotation.set(-.2, 0, -.45); brother.armL.rotation.set(-.2, 0, .45); }],
  [20.16, 'day', [V(-8.0, 3.2, -23.8), V(TOWER.x - .3, 1.6, TOWER.z + 2.8)], [V(-7.2, 3.0, -24.6), V(TOWER.x - .3, 1.6, TOWER.z + 2.8)], t => {   // the door was unlocked
    place(kid, V(TOWER.x - .1, 0, TOWER.z + 3.2), Math.PI); kid.setFace('worried'); kid.armR.rotation.x = -1.45 * clamp((t - 18.3) / .3);
    place(brother, V(TOWER.x + 1.2, 0, TOWER.z + 4.1), Math.PI - .3); brother.setFace('scared'); towerDoor.rotation.y = -1.5 * io(clamp((t - 18.6) / 1.4)); }],
  [22.24, 'day', [V(TS.x - 1.6, 1.0, TS.z + 2.8), V(TS.x + 2.6, 5.5, TS.z - 1)], [V(TS.x - 1.6, 1.3, TS.z + 2.4), V(TS.x + 2.6, 8.5, TS.z - 1)], t => {   // up, and up
    const i0 = 6 + (t - 20.16) * 3.2; const a = stairPos(i0), b = stairPos(i0 - 2.4);
    place(kid, a, 0); walk(kid, t * 9); place(brother, b, 0); walk(brother, t * 9 + 1);
    const face = (p, q) => Math.atan2(q.x - p.x, q.z - p.z); kid.g.rotation.y = face(a, stairPos(i0 + 1)); brother.g.rotation.y = face(b, stairPos(i0 - 1.4)); }],
  [24.88, 'day', [V(BS.x + 7.0, BS.y + 3.0, BS.z + 11.5), V(BS.x - .6, BS.y + 4.4, BS.z)], [V(BS.x + 6.3, BS.y + 3.0, BS.z + 10.4), V(BS.x - .6, BS.y + 4.8, BS.z)], t => {   // the bell still swinging
    kidsInBelfry(t); kid.headG.rotation.x = -.45; brother.headG.rotation.x = -.45; }],
  [26.88, 'day', [V(BS.x + 4.4, BS.y + 6.4, BS.z + 6.8), V(BS.x, BS.y + 8.0, BS.z)], [V(BS.x + 3.6, BS.y + 6.9, BS.z + 5.6), V(BS.x, BS.y + 8.3, BS.z)], t => { kidsInBelfry(t); kid.headG.rotation.x = -.5; brother.headG.rotation.x = -.5; }],   // no rope
  [29.68, 'day', [V(BS.x + 2.6, BS.y + 4.2, BS.z + 2.6), V(BS.x - 4.1, BS.y + 4.1, BS.z - .6)], [V(BS.x + 1.8, BS.y + 4.2, BS.z + 2.0), V(BS.x - 4.1, BS.y + 4.1, BS.z - .6)], t => {   // carved names
    kidsInBelfry(t); kid.armL.rotation.set(-1.5, 0, 0); }],
  [32.16, 'day', [V(BS.x + 5.6, BS.y + 5.2, BS.z - .6), V(BS.x - 4.1, BS.y + 5.1, BS.z - .6)], [V(BS.x + 5.6, BS.y + 3.4, BS.z - .6), V(BS.x - 4.1, BS.y + 3.3, BS.z - .6)], () => {}],   // one every hundred years
  [34.64, 'day', [V(BS.x + 4.2, BS.y + 2.65, BS.z - .6), V(BS.x - 4.1, BS.y + 2.6, BS.z - .6)], [V(BS.x + 3.3, BS.y + 2.62, BS.z - .6), V(BS.x - 4.1, BS.y + 2.6, BS.z - .6)], t => {   // still fresh
    const r = rng(3); SHAV.forEach((m, i) => { m.visible = true; m.position.set(BS.x - 1.4 + r() * 3, BS.y + 3.3 - ((t * .2 + i / 8) % 1) * 3.3, BS.z - 3.95); m.rotation.set(r() * 3, r() * 3, t * 2 + i); }); }],
  [36.72, 'day', [V(BS.x - 3.7, BS.y + 2.6, kidB.z - .4), V(kidB.x, BS.y + 2.55, kidB.z)], [V(BS.x - 3.3, BS.y + 2.6, kidB.z - .2), V(kidB.x, BS.y + 2.55, kidB.z)], t => {   // it was mine
    kidsInBelfry(t, 'shock'); const j = clamp((t - 34.7) / .25); kid.g.position.y += Math.sin(j * Math.PI) * .15; kid.armL.rotation.set(-1.9 * j, 0, -.3); kid.armR.rotation.set(-1.9 * j, 0, .3); brother.g.visible = false; }],
  [39.28, 'day', [V(BS.x - 3.7, BS.y + 2.3, BS.z + .9), V(BS.x + 3.0, BS.y + 3.0, BS.z + 1.0)], [V(BS.x - 3.4, BS.y + 2.4, BS.z + .9), V(BS.x + 3.0, BS.y + 3.1, BS.z + 1.0)], t => {   // a voice behind us
    kidsInBelfry(t, 'shock'); const turn = io(clamp((t - 37.4) / .5)); kid.g.rotation.y = -Math.PI / 2 + turn * Math.PI * .9; brother.g.rotation.y = -Math.PI / 2 + turn * Math.PI * .85;
    place(shadow, V(BS.x + 3.0, BS.y, BS.z + 1.0), -Math.PI / 2); shadow.setFace('glow'); shadow._still = true; shadow.faceMat.emissiveIntensity = 1.6 * clamp((t - 37.9) / .4); }],
  [41.28, 'day', [V(BS.x - .6, BS.y + 3.4, BS.z + 1.0), V(BS.x + 3.0, BS.y + 3.35, BS.z + 1.0)], [V(BS.x + .2, BS.y + 3.4, BS.z + 1.0), V(BS.x + 3.0, BS.y + 3.35, BS.z + 1.0)], t => {   // "you heard it three times"
    place(shadow, V(BS.x + 3.0, BS.y, BS.z + 1.0), -Math.PI / 2); shadow.setFace('glow'); shadow._still = true; shadow.faceMat.emissiveIntensity = 1.4 + .5 * Math.sin(t * 9); }],
  [43.84, 'day', [V(BS.x + 1.8, BS.y + 3.4, BS.z + 6.2), V(BS.x - .7, BS.y + 3.6, BS.z + .6)], [V(BS.x + 1.4, BS.y + 3.4, BS.z + 5.4), V(BS.x - .7, BS.y + 3.8, BS.z + .6)], t => {   // your turn to ring it: the rope drops
    kidsInBelfry(t, 'shock', Math.PI / 2 + .3); kid.headG.rotation.x = -.3;
    const d = clamp((t - 42.4) / .35), bounce = t > 42.75 ? Math.sin((t - 42.75) * 14) * .25 * Math.exp(-(t - 42.75) * 4) : 0;
    rope.visible = t > 42.3; rope.position.set(BS.x, BS.y + 5.9 + (1 - outC(d)) * 6 + bounce, BS.z); }],
  [46.48, 'day', [V(2.6, 2.4, -21.5), V(TOWER.x, 1.6, TOWER.z + 2)], [V(2.2, 2.2, -22.4), V(TOWER.x, 1.6, TOWER.z + 2)], t => {   // the door slams
    towerDoor.rotation.y = t < 44.8 ? -1.5 : Math.sin(clamp((t - 44.95) / .22) * Math.PI) * -.08; }],
  [48.16, 'dusk', [V(1.2, 14.4, -29.2), V(0, 0, 4)], [V(1.1, 14.6, -29.8), V(0, 0, 6)], () => {}],                                     // and down below
  [51.6, 'night', [V(6, 70, 46), V(0, 0, -12)], [V(4, 62, 38), V(0, 2, -14)], () => { LIGHTS_T = 48.9; }],                             // every light went out
  [55.6, 'night', [V(BS.x + 1.8, BS.y + 3.4, BS.z + 7.2), V(BS.x + 1.8, BS.y + 3.1, BS.z + .9)], [V(BS.x + 1.5, BS.y + 3.3, BS.z + 6.4), V(BS.x + 1.8, BS.y + 3.1, BS.z + .9)], t => {   // only the eyes
    keyOn(V(BS.x + 2, BS.y + 9, BS.z + 8), V(BS.x, BS.y + 2, BS.z), 30, '#9fb4ff'); kidsInBelfry(t, 'shock', Math.PI / 2 + .3); place(shadow, V(BS.x + 3.0, BS.y, BS.z + 1.0), -.5); shadow.setFace('glow'); shadow._still = true;
    shadow.faceMat.emissiveIntensity = 2.0 * (1 - clamp((t - 54.6) / .25)); rope.visible = true; rope.position.set(BS.x, BS.y + 5.9, BS.z); }],
  [58.0, 'night', [V(0, 0, 0), V(0, 0, -1)], [V(0, 0, 0), V(0, 0, -1)], () => {}],
];
let _t0 = 0; const SHOTS = SH.map(([t1, tod, from, to, act]) => { const s = { t0: _t0, t1, tod, from, to, act }; _t0 = t1; return s; });

const P = '#ff52d9', Y = '#ffd23f', RD = '#ff3d3d', G = '#4fe36b', PU = '#b98cff';
const CAPS = [
  [0.2, '', 'PREVIOUSLY...', PU], [1.52, 'in our town'], [2.24, 'the bell rings', 'ONCE', Y], [3.36, 'every night', 'AT NINE', P], [4.72, 'last night'], [5.36, 'it rang', 'TWICE', RD],
  [6.80, 'and this morning'], [7.60, 'it rang', 'THREE TIMES', RD], [10.0, 'nobody came out'], [11.2, 'of their houses'], [12.48, 'not one door', 'OPENED', RD],
  [14.56, 'so theo and i'], [15.68, 'went to the tower'], [17.52, 'the door at the bottom'], [18.72, 'was', 'UNLOCKED', G], [20.16, 'the stairs went'], [21.12, 'up, and up...'],
  [22.24, 'and at the top'], [23.04, 'the bell was', 'STILL SWINGING', Y], [24.88, 'but there was', 'NO ROPE', RD], [26.88, 'carved into the beam'], [28.16, 'was a', 'LIST OF NAMES', P],
  [29.68, 'one for every'], [30.48, 'hundred years'], [32.16, 'the last name'], [33.04, 'was still', 'FRESH', G], [34.64, 'it was', 'MINE', RD], [36.72, 'then a voice'], [37.52, 'behind us', 'WHISPERED', PU],
  [39.28, 'you heard it', 'THREE TIMES', RD], [41.28, "now it's your turn"], [42.08, 'to', 'RING IT', Y], [43.84, 'the tower door'], [44.8, '', 'SLAMMED SHUT', RD],
  [46.48, 'and down below...'], [48.16, 'every light in town'], [49.36, '', 'WENT OUT', PU], [51.0, null], [55.7, '', 'TO BE CONTINUED...', '#ffffff'],
];
function caption(t) {
  let cur = null; for (const c of CAPS) if (t >= c[0]) cur = c;
  if (!cur || cur[1] === null) return;
  const pop = 1 + .12 * (1 - outC(clamp((t - cur[0]) / .1)));
  octx.save(); octx.translate(W / 2, 1320); octx.scale(pop, pop); octx.textAlign = 'center'; octx.lineJoin = 'round';
  const draw = (txt, y, size, col) => { if (!txt) return; octx.font = `900 ${size}px Nunito`; octx.shadowColor = 'rgba(0,0,0,.45)'; octx.shadowBlur = 10; octx.shadowOffsetY = 4;
    octx.lineWidth = size * .17; octx.strokeStyle = '#1e1a26'; octx.strokeText(txt, 0, y); octx.shadowColor = 'transparent'; octx.fillStyle = col; octx.fillText(txt, 0, y); };
  draw(cur[1], 0, 68, '#ffffff'); if (cur[2]) draw(cur[2], cur[1] ? 82 : 20, cur[1] ? 76 : 88, cur[3]);
  octx.restore();
}
function lightsAt(t) {   // every window and lamp is lit, then goes out one by one
  const on = LIGHTS_T >= 0, r = rng(12);
  windows.forEach((w, i) => { const off = LIGHTS_T + r() * 1.6; const lit = on && t < off; w.material.emissiveIntensity = lit ? 1.9 : 0; w.material.color.set(lit ? '#ffd890' : '#1c2430'); });
  if (on) { const lampOff = t > LIGHTS_T + 1.75; mat.lampGlass.emissiveIntensity = lampOff ? 0 : 2.4; lampLight.intensity = lampOff ? 0 : 75; }
}

window.renderFrame = function (f) {
  const t = f / FPS;
  const sh = SHOTS.find(s => t < s.t1) || SHOTS[SHOTS.length - 1];
  const u = io(clamp((t - sh.t0) / (sh.t1 - sh.t0)));
  const pos = sh.from[0].clone().lerp(sh.to[0], u), look = sh.from[1].clone().lerp(sh.to[1], u);
  let jx = Math.sin(t * 1.7) * .03, jy = Math.cos(t * 1.3) * .03;
  const jolt = (at, amp, len = .28) => { const d = t - at; if (d > 0 && d < len) { jx += Math.sin(d * 85) * amp * (1 - d / len); jy += Math.cos(d * 72) * amp * .8 * (1 - d / len); } };
  for (const s of SWINGS) jolt(s + .3, .1, .3);
  jolt(44.95, .12, .4); jolt(37.9, .04, .5); jolt(42.75, .05);
  pos.sub(look).multiplyScalar(LENS_K).add(look);
  camera.position.set(pos.x + jx, pos.y + jy, pos.z); camera.lookAt(look);
  const inside = look.x < -100 ? TS.clone() : look.x > 100 ? BS.clone() : (look.z > 100 ? WS.clone() : look);
  setTime(sh.tod, inside);
  LIGHTS_T = -1; hide(); animateWorld(t, sh.tod); bellPivot.rotation.z = bellAngle(t); bell2.rotation.z = bell2Angle(t);
  towerDoor.rotation.y = t > 18.6 && t < 44.8 ? -1.5 : 0; HOME.pivot.rotation.y = 0; for (const v of villagers) v.house.pivot.rotation.y = 0;
  shaftLight.intensity = look.x < -100 ? 60 : 0; shadow.faceMat.emissiveIntensity = 0;
  sh.act(t, u, sh.t0);
  lightsAt(t);
  for (const c of CAST) {
    if (!c.g.visible) continue;
    if (!c._run && !c._still) {
      const s = c.seed;
      c.g.position.y += Math.sin(t * 2.4 + s) * .02; c.g.rotation.z = Math.sin(t * .9 + s) * .025;
      c.headG.rotation.z += Math.sin(t * 1.1 + s) * .04; c.headG.rotation.y += Math.sin(t * .7 + s * 2) * .06;
      c.armL.rotation.z += Math.sin(t * 2.4 + s) * .03; c.armR.rotation.z -= Math.sin(t * 2.4 + s) * .03;
    }
    const blinkable = !['shout', 'shock', 'pale', 'cry', 'talk', 'glow'].includes(c.face);
    c.showFace(blinkable && !c._still && ((t * .8 + c.seed) % 2.7) < .11 ? 'blink' : c.face);
  }
  bloom.strength = sh.tod === 'night' ? .25 : 0;
  composer.render();
  const recap = t < 10.0;
  octx.filter = recap ? 'saturate(.45) sepia(.35) contrast(1.1) brightness(.95)' : 'none';
  octx.imageSmoothingQuality = 'high'; octx.drawImage(renderer.domElement, 0, 0, W, H); octx.filter = 'none';
  const vg = octx.createRadialGradient(W / 2, H * .45, H * .32, W / 2, H * .5, H * .8);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${recap ? .65 : .32})`); octx.fillStyle = vg; octx.fillRect(0, 0, W, H);
  if (recap) { const r = rng(f); octx.fillStyle = 'rgba(30,20,10,.3)'; for (let i = 0; i < 40; i++) octx.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); octx.fillRect(r() * W, 0, 2, H);
    octx.fillStyle = `rgba(0,0,0,${.06 + .05 * Math.sin(f * 1.7)})`; octx.fillRect(0, 0, W, H); }
  if (t > 9.85 && t < 10.15) { octx.fillStyle = `rgba(255,255,255,${1 - Math.abs(t - 10) / .15})`; octx.fillRect(0, 0, W, H); }   // flash out of the recap
  // after the lights go out the town sinks into black
  const blk = t >= 51.6 && t < 55.6 ? .3 : t >= 55.6 ? 1 : clamp((t - 50.4) / 1.0) * .9;
  if (t > 50.4) { octx.fillStyle = `rgba(0,0,0,${blk})`; octx.fillRect(0, 0, W, H); }
  caption(t);
};
window.grab = q => out.toDataURL('image/jpeg', q);

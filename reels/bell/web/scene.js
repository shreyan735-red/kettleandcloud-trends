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

const W = 1080, H = 1920, FPS = 30, DUR = 11.0;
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
  for (const wx of [-1.9, 1.9]) { box(1.35, 1.35, .14, mat.frame, wx, 2.55, 3.03, g); windows.push(box(1.05, 1.05, .2, mat.win, wx, 2.55, 3.05, g)); box(1.05, .08, .22, mat.frame, wx, 2.55, 3.07, g); }
  box(1.85, 3.05, .12, mat.frame, 0, 1.52, 3.02, g);
  box(1.6, 2.9, .06, M('#22160f'), 0, 1.45, 3.07, g);   // dark doorway
  const pivot = new THREE.Group(); pivot.position.set(-.8, 0, 3.12); g.add(pivot);
  box(1.6, 2.9, .14, mat.door, .8, 1.45, 0, pivot); box(.12, .12, .1, M('#d9b45a'), 1.35, 1.4, .1, pivot);
  box(1.8, .25, .8, mat.stone, 0, .12, 3.4, g);       // doorstep
  g.updateMatrixWorld(true);
  const info = { g, pivot, door: g.localToWorld(V3(0, 0, 3.7)), inside: g.localToWorld(V3(0, 0, 1.0)) };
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
  for (let z = z0; z > z1; z -= .55) { if (gap && Math.abs(z - gap) < 1.1) continue; box(.16, 1.05, .12, mat.fence, x, .52, z); }
  for (const y of [.35, .8]) for (let z = z0; z > z1; z -= 2.2) { if (gap && Math.abs(z - 1.1 - gap) < 1.6) continue; box(.08, .1, 2.2, mat.fence, x, y, z - 1.1); }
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
    if (kind === 'shock') {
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
function makeChar({ shirt, pants, skin = '#efdcc2', hair, faces = ['neutral'], tuft = true }) {
  const g = new THREE.Group(); scene.add(g);
  const sm = M(shirt), pm = M(pants), km = M(skin), hm = M(hair, { roughness: .7 });
  const limb = (w, h, d, m, px, py) => { const p = new THREE.Group(); p.position.set(px, py, 0); g.add(p); rbox(w, h, d, .1, m, 0, -h / 2, 0, p); return p; };
  const legL = limb(.5, .95, .5, pm, -.27, .95), legR = limb(.5, .95, .5, pm, .27, .95);
  rbox(1.08, 1.08, .62, .14, sm, 0, 1.48, 0, g);
  const armL = limb(.44, 1.0, .44, sm, -.77, 1.98), armR = limb(.44, 1.0, .44, sm, .77, 1.98);
  rbox(.4, .28, .42, .1, km, 0, -1.08, 0, armL); rbox(.4, .28, .42, .1, km, 0, -1.08, 0, armR);
  const headG = new THREE.Group(); headG.position.set(0, 2.06, 0); g.add(headG);
  const texs = Object.fromEntries(faces.map(f => [f, faceTex(f, skin)]));
  const faceMat = M('#ffffff', { map: texs[faces[0]] });
  const head = new THREE.Mesh(new RoundedBoxGeometry(1.08, 1.0, 1.0, 4, .16), [km, km, km, km, faceMat, km]); head.position.y = .52; add(head, headG);
  rbox(1.22, .5, 1.16, .1, hm, 0, 1.08, -.03, headG);           // one big flat block of hair
  rbox(1.22, .75, .3, .1, hm, 0, .78, -.45, headG);              // back
  rbox(.62, .34, .3, .08, hm, -.26, .86, .46, headG);            // chunky fringe, off to one side
  rbox(.3, .22, .26, .07, hm, .3, .92, .47, headG);
  if (tuft) rbox(.34, .3, .3, .08, hm, -.08, 1.42, .02, headG);
  return { g, legL, legR, armL, armR, headG, setFace: f => { if (faceMat.map !== texs[f]) { faceMat.map = texs[f]; faceMat.needsUpdate = true; } } };
}
function pose(ch, ph, amp) { ch.legL.rotation.x = Math.sin(ph) * amp; ch.legR.rotation.x = -Math.sin(ph) * amp; ch.armL.rotation.x = -Math.sin(ph) * amp * .9; ch.armR.rotation.x = Math.sin(ph) * amp * .9; }

const kid = makeChar({ shirt: '#2fb3a6', pants: '#3d4566', hair: '#7a4a24', faces: ['worried', 'shock'] });
const brother = makeChar({ shirt: '#f08a24', pants: '#2f4f8f', hair: '#c47a2c', faces: ['neutral', 'scared'] });
brother.g.scale.setScalar(.72);
const villagers = [
  { c: makeChar({ shirt: '#e9bb34', pants: '#6b4a2d', hair: '#3a2618', faces: ['scared'] }), from: V3(-.8, 0, 12.5), house: H1, start: 3.62, dur: 1.35 },
  { c: makeChar({ shirt: '#8f72c9', pants: '#3b3f5c', hair: '#e0c587', faces: ['scared'] }), from: V3(1.1, 0, 11.6), house: H2, start: 3.7, dur: 1.25 },
  { c: makeChar({ shirt: '#5b93db', pants: '#4a4a52', hair: '#8a8a8a', faces: ['scared'], tuft: false }), from: V3(.3, 0, 5.5), house: H3, start: 3.62, dur: 1.3 },
];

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
const roomLight = new THREE.PointLight('#ffb862', 0, 12, 1.5); roomLight.position.set(WS.x - 2.6, 2.6, WS.z - 2.2); scene.add(roomLight);
kid.g.position.set(WS.x, 0, WS.z - .9);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#e4e8ff', '#7fae58', 1.8); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffe2c4', 1.9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 160 }); sun.shadow.bias = -.0004; sun.shadow.radius = 4; scene.add(sun, sun.target);
const moonFill = new THREE.SpotLight('#cfd8e6', 0, 30, .55, .7, 1); moonFill.position.set(WS.x + 1.5, 5.5, WS.z + 9); moonFill.target.position.set(WS.x, 2.5, WS.z); scene.add(moonFill, moonFill.target);
const bellLight = new THREE.SpotLight('#c4d2ff', 0, 30, .35, .5, 1); bellLight.position.set(-3, 13.2, -22); bellLight.target.position.set(0, 14.2, -32); scene.add(bellLight, bellLight.target);
function setTime(tod, focus) {
  const night = tod === 'night';
  scene.background = SKY[tod];
  scene.fog = new THREE.Fog(night ? '#0a1515' : '#b6cdf0', night ? 50 : 150, night ? 240 : 560);
  hemi.color.set(night ? '#4d6f80' : '#ffffff'); hemi.groundColor.set(night ? '#0b160f' : '#7cb552'); hemi.intensity = night ? .55 : 1.45;
  sun.color.set(night ? '#a8c6d8' : '#fff4e2'); sun.intensity = night ? .55 : 2.5;
  sun.position.set(focus.x + (night ? -18 : 28), night ? 42 : 26, focus.z + 24); sun.target.position.copy(focus);
  for (const w of windows) { w.material.emissiveIntensity = night ? 1.8 : 0; w.material.color.set(night ? '#ffd890' : '#a9c6e6'); }
  mat.lampGlass.emissiveIntensity = night ? 2.4 : 0; lampLight.intensity = night ? 75 : 0;
  roomLight.intensity = night ? 16 : 0; moonFill.intensity = night ? 24 : 0; bellLight.intensity = night ? 85 : 20; bellLight.color.set(night ? '#c4d2ff' : '#ffd9a8');
}

// ---------- shots: a hard cut on each phrase, every shot slowly pushes in ----------
const SHOTS = [
  { t0: 0, t1: 1.45, tod: 'dusk', from: [V3(4, 72, 44), V3(0, 0, -12)], to: [V3(3, 60, 33), V3(0, 2, -14)] },                    // aerial over the town
  { t0: 1.45, t1: 3.68, tod: 'dusk', from: [V3(1.6, 13.0, -22.5), V3(0, 14.3, -32)], to: [V3(.9, 13.4, -25.2), V3(0, 14.3, -32)] },  // the bell, through the arches
  { t0: 3.68, t1: 4.55, tod: 'dusk', from: [V3(.6, 5.4, 25), V3(0, 1.3, 6)], to: [V3(.4, 4.7, 22), V3(0, 1.3, 5)] },                  // street: everyone runs
  { t0: 4.55, t1: 5.57, tod: 'dusk', from: [V3(2.2, 2.9, 14.6), V3(-4.5, 1.6, 8.4)], to: [V3(1.5, 2.6, 13.4), V3(-4.5, 1.6, 8.4)] },   // a door slams
  { t0: 5.57, t1: 6.72, tod: 'night', from: [V3(WS.x + 5.6, 3.4, WS.z + .4), V3(WS.x - .9, 2.3, WS.z - 2.8)], to: [V3(WS.x + 4.9, 3.2, WS.z + .2), V3(WS.x - .9, 2.4, WS.z - 2.8)] }, // inside: kid at the window
  { t0: 6.72, t1: 8.38, tod: 'night', from: [V3(-1.8, 13.1, -23.6), V3(0, 14.6, -32)], to: [V3(-1.1, 13.5, -25.8), V3(0, 14.6, -32)] }, // the bell at night
  { t0: 8.38, t1: 9.20, tod: 'night', from: [V3(WS.x - .35, 2.75, WS.z + 3.9), V3(WS.x, 2.62, WS.z - .7)], to: [V3(WS.x - .2, 2.72, WS.z + 3.0), V3(WS.x, 2.62, WS.z - .7)] }, // shocked face through the window
  { t0: 9.20, t1: 11.0, tod: 'night', from: [V3(.4, 3.6, 13), V3(.3, 1.3, -6)], to: [V3(.3, 2.8, 7), V3(.3, 1.2, -6)] },              // empty street, brother
];
const CAPS = [
  [.08, 'every night'], [.72, 'at', 'NINE', '#ff52d9'], [1.52, "our town's bell"], [2.40, 'rings', 'ONCE', '#ffd23f'],
  [3.68, 'everyone'], [4.20, 'runs inside'], [5.57, 'but tonight'], [6.72, 'it rang', 'TWICE', '#ff3d3d'],
  [8.38, 'and my'], [8.64, 'little brother'], [9.20, 'was still', 'OUTSIDE', '#ff3d3d'],
];
const SWINGS = [2.45, 7.0, 7.62];
function bellAngle(t) { let a = 0; for (const s of SWINGS) { const u = t - s; if (u > 0 && u < 2.2) a += Math.sin(u * 5.2) * .45 * Math.exp(-u * 1.5) * clamp(u / .15); } return a; }

function caption(t) {
  let cur = null; for (const c of CAPS) if (t >= c[0]) cur = c;
  if (!cur || t > 10.75) return;
  const pop = 1 + .12 * (1 - outC(clamp((t - cur[0]) / .1)));
  octx.save(); octx.translate(W / 2, 1320); octx.scale(pop, pop); octx.textAlign = 'center'; octx.lineJoin = 'round';
  const draw = (txt, y, size, col) => {
    octx.font = `900 ${size}px Nunito`;
    octx.shadowColor = 'rgba(0,0,0,.45)'; octx.shadowBlur = 10; octx.shadowOffsetY = 4;
    octx.lineWidth = size * .17; octx.strokeStyle = '#1e1a26'; octx.strokeText(txt, 0, y);
    octx.shadowColor = 'transparent'; octx.fillStyle = col; octx.fillText(txt, 0, y);
  };
  draw(cur[1], 0, 68, '#ffffff');
  if (cur[2]) draw(cur[2], 82, 76, cur[3]);
  octx.restore();
}

window.renderFrame = function (f) {
  const t = f / FPS;
  const sh = SHOTS.find(s => t < s.t1) || SHOTS[SHOTS.length - 1];
  const u = io(clamp((t - sh.t0) / (sh.t1 - sh.t0)));
  const pos = sh.from[0].clone().lerp(sh.to[0], u), look = sh.from[1].clone().lerp(sh.to[1], u);
  let jx = Math.sin(t * 1.7) * .03, jy = Math.cos(t * 1.3) * .03;
  { const d = t - (villagers[0].start + villagers[0].dur + .2); if (d > 0 && d < .25) { jx += Math.sin(d * 90) * .06 * (1 - d / .25); jy += Math.cos(d * 75) * .05 * (1 - d / .25); } }
  for (const s of SWINGS.slice(1)) { const d = t - s - .3; if (d > 0 && d < .3) { jx += Math.sin(d * 80) * .12 * (1 - d / .3); jy += Math.cos(d * 70) * .1 * (1 - d / .3); } }
  pos.sub(look).multiplyScalar(LENS_K).add(look);
  camera.position.set(pos.x + jx, pos.y + jy, pos.z); camera.lookAt(look);
  setTime(sh.tod, look.z > 100 ? WS.clone() : (sh.t0 >= 3.6 && sh.t0 < 5 ? V3(0, 0, 6) : look));

  bellPivot.rotation.z = bellAngle(t);
  // villagers run to their door and step inside; the doors swing shut behind them
  for (const v of villagers) {
    v.c.g.scale.setScalar(.78);
    const k = clamp((t - v.start) / v.dur), d = v.house.door, inn = v.house.inside;
    const p = k < .82 ? v.from.clone().lerp(d, io(k / .82) * .9 + k / .82 * .1) : d.clone().lerp(inn, (k - .82) / .18);
    v.c.g.position.copy(p); v.c.g.visible = t >= 3.0 && t < 5.57 && k < 1;
    const dir = (k < .82 ? d.clone().sub(v.from) : inn.clone().sub(d)); v.c.g.rotation.y = Math.atan2(dir.x, dir.z);
    pose(v.c, t * 15, .85); v.c.g.position.y = Math.abs(Math.sin(t * 15)) * .1;
    v.c.headG.rotation.y = k < .5 ? Math.sin(t * 6) * .25 : 0;     // glance back over the shoulder
  }
  villagers.forEach(v => {
    // open (swung inward) while they run up; slams shut just after they are inside, with a little bounce
    const tc = v.start + v.dur + .04, u = clamp((t - tc) / .16);
    const ang = u < 1 ? (1 - u * u) * 1.45 : Math.sin(clamp((t - tc - .16) / .22) * Math.PI) * .1 * Math.exp(-(t - tc - .16) * 6);
    v.house.pivot.rotation.y = ang;
  });

  // kid at the window: worried, then shocked (a little jump back)
  kid.setFace(t >= 8.38 ? 'shock' : 'worried');
  pose(kid, 0, 0); kid.armL.rotation.x = -.55; kid.armR.rotation.x = -.55;
  kid.g.rotation.y = t < 8.38 ? .95 : 0;
  kid.headG.rotation.y = t < 8.38 ? -.15 + Math.sin(t * 1.2) * .05 : 0;
  const jump = t >= 8.38 ? Math.sin(clamp((t - 8.38) / .3) * Math.PI) * .18 : 0;
  kid.g.position.set(WS.x - (t < 8.38 ? .3 : 0), jump, WS.z + (t < 8.38 ? -2.4 : -.9)); kid.headG.rotation.x = t >= 8.38 ? -.08 * Math.exp(-(t - 8.38) * 4) : 0;
  if (t >= 8.38) { kid.armL.rotation.x = -.5 - 1.4 * outC(clamp((t - 8.38) / .2)); kid.armR.rotation.x = kid.armL.rotation.x; kid.armL.rotation.z = -.3; kid.armR.rotation.z = .3; } else { kid.armL.rotation.z = 0; kid.armR.rotation.z = 0; }

  // brother alone under the lamp, back to the camera; turns his head at the very end
  brother.g.position.set(LAMP.x - 1.8, 0, LAMP.z + .3); brother.g.visible = t >= 9.20;
  brother.g.rotation.y = Math.PI; pose(brother, 0, 0);
  const turn = io(clamp((t - 10.1) / .45)); brother.headG.rotation.y = turn * 1.25; brother.setFace(turn > .5 ? 'scared' : 'neutral');

  bloom.strength = sh.tod === 'night' ? .2 : 0;
  composer.render();
  octx.imageSmoothingQuality = 'high'; octx.drawImage(renderer.domElement, 0, 0, W, H);
  const vg = octx.createRadialGradient(W / 2, H * .45, H * .32, W / 2, H * .5, H * .8);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.3)'); octx.fillStyle = vg; octx.fillRect(0, 0, W, H);
  caption(t);
  if (t > 10.6) { octx.fillStyle = `rgba(0,0,0,${clamp((t - 10.6) / .4)})`; octx.fillRect(0, 0, W, H); }
};
window.grab = q => out.toDataURL('image/jpeg', q);

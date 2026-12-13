// "The bell rang twice": a blocky 3D story reel (voxel town, sunset to night).
// Every frame is a pure function of time; renderFrame(f) draws frame f at 30 fps.
import * as THREE from 'three';

const W = 1080, H = 1920, FPS = 30, DUR = 11.0;
window.TOTAL_FRAMES = Math.round(DUR * FPS);

// ---------- helpers ----------
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const io = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const outC = t => 1 - Math.pow(1 - t, 3);
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const out = document.createElement('canvas'); out.width = W; out.height = H; document.body.appendChild(out);
const octx = out.getContext('2d');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, W / H, .1, 600);

// ---------- textures ----------
function pixelTex(w, h, fn, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const r = rng(w * 7 + h);
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) { x.fillStyle = fn(r, i, j); x.fillRect(i, j, 1, 1); }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const grassCols = ['#79c043', '#6db83c', '#86c94c', '#64ad37', '#8fd255', '#72bb40'];
const grassTex = pixelTex(32, 32, r => grassCols[Math.floor(r() * grassCols.length)], [90, 90]);
const pathTex = pixelTex(16, 16, r => ['#a89a86', '#9b8d79', '#b3a690', '#8f826f'][Math.floor(r() * 4)], [2, 40]);
const stoneTex = pixelTex(16, 16, r => ['#b9b6ae', '#aaa79f', '#c4c1b8', '#9e9b93'][Math.floor(r() * 4)], [2, 6]);
function skyTex(top, mid, bot) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 512; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, top); g.addColorStop(.62, mid); g.addColorStop(1, bot);
  x.fillStyle = g; x.fillRect(0, 0, 4, 512); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const SKY = { dusk: skyTex('#6f78b4', '#d99a9a', '#f6b98a'), night: skyTex('#070b1e', '#152045', '#2b3866') };

// ---------- materials ----------
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .9, metalness: 0, ...o });
const mat = {
  grass: M('#ffffff', { map: grassTex }), path: M('#ffffff', { map: pathTex }), stone: M('#ffffff', { map: stoneTex }),
  wallA: M('#ece6d8'), wallB: M('#e2dccd'), wallC: M('#efe9dd'), roof: M('#59709f'), roof2: M('#4f6390'),
  door: M('#5b3a26'), frame: M('#f4f1ea'), trunk: M('#6b4a2d'), leaf: M('#5fae3a'), leaf2: M('#4f9a31'),
  win: M('#ffcf7a', { emissive: new THREE.Color('#ffb44f'), emissiveIntensity: 0 }), glassDay: M('#9fb7c9'),
  bell: new THREE.MeshStandardMaterial({ color: '#d9a33a', roughness: .35, metalness: .85 }), wood: M('#8a6440'),
  lampGlass: M('#fff1c8', { emissive: new THREE.Color('#ffcf7a'), emissiveIntensity: 0 }), dark: M('#2b2b33'),
  hill: M('#7cb04a'), hill2: M('#6a9c3e'),
};

// ---------- world ----------
const box = (w, h, d, m, x, y, z, parent = scene) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), mat.grass); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const path = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 90), mat.path); path.rotation.x = -Math.PI / 2; path.position.set(0, .02, -10); path.receiveShadow = true; scene.add(path);

const windows = [];
function house(x, z, face, wm, seed) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = face; scene.add(g);
  box(6, 4, 6, wm, 0, 2, 0, g);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.9, 2.8, 4), seed % 2 ? mat.roof : mat.roof2); roof.rotation.y = Math.PI / 4; roof.position.set(0, 5.4, 0); roof.castShadow = true; g.add(roof);
  box(1.3, 2.4, .2, mat.door, 0, 1.2, 3.02, g);
  for (const wx of [-1.9, 1.9]) { box(1.3, 1.2, .16, mat.frame, wx, 2.5, 3.03, g); const w = box(1.0, .9, .2, mat.win, wx, 2.5, 3.05, g); windows.push(w); }
  box(.5, 1.6, .5, mat.stone, 1.6, 6.2, -.8, g);    // chimney
  return g;
}
const houses = [];
[[-7.5, 8], [-7.5, -2], [-7.5, -12], [-7.5, -22], [7.5, 8], [7.5, -2], [7.5, -12], [7.5, -22], [-15, 3], [15, 3], [-15, -17], [15, -17], [-22, -6], [22, -6]].forEach(([x, z], i) =>
  houses.push(house(x, z, x < 0 ? Math.PI / 2 : -Math.PI / 2, [mat.wallA, mat.wallB, mat.wallC][i % 3], i)));
// doors that close (front row, facing the street)
const doorPivots = [];
for (const [x, z] of [[-7.5, 8], [7.5, 8], [-7.5, -2]]) {
  const p = new THREE.Group(); const side = x < 0 ? 1 : -1;
  p.position.set(x + side * 3.08, 0, z - .65 * side); p.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(p);
  const d = box(1.3, 2.4, .14, M('#7a4c2e'), .65, 1.2, 0, p); d.castShadow = true; doorPivots.push(p);
}
function tree(x, z, s = 1) {
  box(.7 * s, 2.4 * s, .7 * s, mat.trunk, x, 1.2 * s, z);
  const r = rng(Math.floor(x * 13 + z * 7));
  for (let i = 0; i < 5; i++) box(1.9 * s, 1.9 * s, 1.9 * s, r() > .5 ? mat.leaf : mat.leaf2, x + (r() - .5) * 1.8 * s, (2.8 + r() * 1.6) * s, z + (r() - .5) * 1.8 * s);
}
[[-12, 14], [12, 15], [-4.5, 18], [-19, -12], [19, -26], [-12, -30], [11, -32], [-26, 6], [26, 10], [-30, -24], [28, -14], [4.8, 20]].forEach(([x, z], i) => tree(x, z, i % 3 ? 1 : 1.3));
// distant voxel hills
for (const [x, z, s, m] of [[-90, -160, 60, mat.hill], [20, -190, 80, mat.hill2], [110, -150, 55, mat.hill], [-160, -90, 50, mat.hill2], [170, -60, 60, mat.hill]]) {
  const h = new THREE.Mesh(new THREE.SphereGeometry(s, 10, 6), m); h.scale.y = .45; h.position.set(x, 0, z); scene.add(h);
}
// fence along the street
for (let z = 14; z > -28; z -= 2) for (const x of [-3.4, 3.4]) { if (Math.abs(z - 8) < 2 || Math.abs(z + 2) < 2) continue; box(.18, 1, .18, mat.wood, x, .5, z); box(.12, .14, 2, mat.wood, x, .75, z - 1); }

// bell tower
const TOWER = V3(0, 0, -32);
box(4.2, 12, 4.2, mat.stone, TOWER.x, 6, TOWER.z);
box(4.8, .5, 4.8, mat.stone, TOWER.x, 12.25, TOWER.z);
for (const [dx, dz] of [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]]) box(.5, 3.6, .5, mat.stone, TOWER.x + dx, 14.3, TOWER.z + dz);
box(4.8, .5, 4.8, mat.stone, TOWER.x, 16.3, TOWER.z);
const troof = new THREE.Mesh(new THREE.ConeGeometry(3.7, 3.2, 4), mat.roof); troof.rotation.y = Math.PI / 4; troof.position.set(TOWER.x, 18.15, TOWER.z); troof.castShadow = true; scene.add(troof);
box(3.2, .35, .35, mat.wood, TOWER.x, 15.6, TOWER.z);  // beam
const bellPivot = new THREE.Group(); bellPivot.position.set(TOWER.x, 15.5, TOWER.z); scene.add(bellPivot);
const bellPts = [[0, 0], [.35, 0], [.55, -.25], [.65, -.8], [.8, -1.35], [1.05, -1.65], [1.08, -1.75], [0, -1.75]].map(([x, y]) => new THREE.Vector2(x, y));
const bell = new THREE.Mesh(new THREE.LatheGeometry(bellPts, 20), mat.bell); bell.castShadow = true; bellPivot.add(bell);
box(.2, .5, .2, mat.dark, 0, -1.85, 0, bellPivot); // clapper
// clock face on the tower
const clockC = document.createElement('canvas'); clockC.width = clockC.height = 128; { const x = clockC.getContext('2d'); x.fillStyle = '#f4efe2'; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); x.lineWidth = 8; x.strokeStyle = '#3a2a1e'; x.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.fillStyle = '#3a2a1e'; x.fillRect(64 + Math.sin(a) * 46 - 4, 64 - Math.cos(a) * 46 - 4, 8, 8); } x.lineCap = 'round'; x.lineWidth = 8; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 - 30, 64); x.stroke(); x.lineWidth = 6; x.beginPath(); x.moveTo(64, 64); x.lineTo(64, 18); x.stroke(); }
const clockTex = new THREE.CanvasTexture(clockC); clockTex.colorSpace = THREE.SRGBColorSpace;
const clock = new THREE.Mesh(new THREE.CircleGeometry(1.3, 24), M('#ffffff', { map: clockTex })); clock.position.set(TOWER.x, 10, TOWER.z + 2.12); scene.add(clock);

// street lamp (night shot)
const LAMP = V3(2.6, 0, -6);
box(.25, 4.4, .25, mat.dark, LAMP.x, 2.2, LAMP.z); box(1.1, .2, .2, mat.dark, LAMP.x - .5, 4.35, LAMP.z);
const lampHead = box(.6, .45, .6, mat.lampGlass, LAMP.x - 1.0, 4.1, LAMP.z);
const lampLight = new THREE.SpotLight('#ffc477', 0, 18, .75, .55, 1.2); lampLight.position.set(LAMP.x - 1.0, 4.0, LAMP.z); lampLight.target.position.set(LAMP.x - 1.6, 0, LAMP.z); lampLight.castShadow = true; lampLight.shadow.mapSize.set(1024, 1024); scene.add(lampLight, lampLight.target);

// ---------- characters ----------
function faceTex(kind, skin) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = skin; x.fillRect(0, 0, 128, 128); x.fillStyle = '#1b1612'; x.strokeStyle = '#1b1612'; x.lineCap = 'round'; x.lineWidth = 5;
  const eye = (cx, r) => { x.beginPath(); x.arc(cx, 66, r, 0, 7); x.fill(); };
  if (kind === 'shock') { x.fillStyle = '#fff'; for (const cx of [44, 84]) { x.beginPath(); x.arc(cx, 62, 11, 0, 7); x.fill(); x.stroke(); } x.fillStyle = '#1b1612'; eye(44, 5); eye(84, 5); x.beginPath(); x.ellipse(64, 96, 8, 11, 0, 0, 7); x.fill(); }
  else {
    eye(44, 6.5); eye(84, 6.5);
    if (kind === 'smile') { x.beginPath(); x.arc(64, 84, 14, .2, Math.PI - .2); x.stroke(); }
    if (kind === 'neutral') { x.beginPath(); x.moveTo(56, 94); x.lineTo(72, 94); x.stroke(); }
    if (kind === 'worried') { x.beginPath(); x.moveTo(50, 96); x.quadraticCurveTo(56, 89, 62, 95); x.quadraticCurveTo(68, 101, 76, 93); x.stroke(); x.lineWidth = 4; x.beginPath(); x.moveTo(34, 48); x.lineTo(50, 44); x.moveTo(94, 48); x.lineTo(78, 44); x.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makeChar({ shirt, pants, skin = '#f0c9a0', hair, faces = ['neutral'] }) {
  const g = new THREE.Group(); scene.add(g);
  const sm = M(shirt), pm = M(pants), km = M(skin), hm = M(hair);
  const limb = (w, h, d, m, px, py) => { const p = new THREE.Group(); p.position.set(px, py, 0); g.add(p); box(w, h, d, m, 0, -h / 2, 0, p); return p; };
  const legL = limb(.46, .95, .46, pm, -.25, .95), legR = limb(.46, .95, .46, pm, .25, .95);
  box(1.0, 1.0, .55, sm, 0, 1.45, 0, g);
  const armL = limb(.38, .95, .4, sm, -.7, 1.9), armR = limb(.38, .95, .4, sm, .7, 1.9);
  box(.36, .25, .38, km, 0, -1.02, 0, armL); box(.36, .25, .38, km, 0, -1.02, 0, armR);
  const headG = new THREE.Group(); headG.position.set(0, 2.0, 0); g.add(headG);
  const texs = Object.fromEntries(faces.map(f => [f, faceTex(f, skin)]));
  const faceMat = M('#ffffff', { map: texs[faces[0]] });
  const head = new THREE.Mesh(new THREE.BoxGeometry(.92, .92, .92), [km, km, km, km, faceMat, km]); head.position.y = .46; head.castShadow = true; headG.add(head);
  box(1.0, .3, 1.0, hm, 0, 1.0, 0, headG); box(1.0, .35, .25, hm, 0, .82, -.4, headG); box(.5, .18, .2, hm, -.2, .8, .44, headG);
  return { g, legL, legR, armL, armR, headG, setFace: f => { faceMat.map = texs[f]; faceMat.needsUpdate = true; } };
}
function pose(ch, ph, amp) { ch.legL.rotation.x = Math.sin(ph) * amp; ch.legR.rotation.x = -Math.sin(ph) * amp; ch.armL.rotation.x = -Math.sin(ph) * amp * .9; ch.armR.rotation.x = Math.sin(ph) * amp * .9; }

const kid = makeChar({ shirt: '#3aa6a0', pants: '#3b3f5c', hair: '#4a2f1f', faces: ['worried', 'shock'] });
const brother = makeChar({ shirt: '#d63c2e', pants: '#2d5fa8', hair: '#c9772f', faces: ['neutral'] });
brother.g.scale.setScalar(.78);
const villagers = [
  { c: makeChar({ shirt: '#e0b132', pants: '#6b4a2d', hair: '#3a2618' }), from: V3(-.8, 0, 12), door: V3(-4.3, 0, 8), start: 3.62 },
  { c: makeChar({ shirt: '#8a6fc0', pants: '#3b3f5c', hair: '#d8c08a', skin: '#e8b98f' }), from: V3(1.0, 0, 11.2), door: V3(4.3, 0, 8), start: 3.72 },
  { c: makeChar({ shirt: '#5b8fd6', pants: '#4a4a4a', hair: '#7a7a7a', skin: '#c98e62' }), from: V3(.3, 0, 5), door: V3(-4.3, 0, -2), start: 3.62 },
];

// window set (interior close-ups), built away from the town
const WS = V3(120, 0, 0);
const roomLight = new THREE.PointLight('#ffb25c', 0, 14, 1.4); roomLight.position.set(WS.x - 1.6, 3.4, WS.z - 2.4); scene.add(roomLight);
box(3.2, 9, .4, M('#e9e2d2'), WS.x - 2.9, 4.5, WS.z + 1.4); box(3.2, 9, .4, M('#e9e2d2'), WS.x + 2.9, 4.5, WS.z + 1.4);
box(2.6, 1.6, .4, M('#e9e2d2'), WS.x, .8, WS.z + 1.4); box(2.6, 4.6, .4, M('#e9e2d2'), WS.x, 6.8, WS.z + 1.4);
box(2.9, .22, .7, mat.frame, WS.x, 1.6, WS.z + 1.5); box(2.9, .22, .5, mat.frame, WS.x, 4.5, WS.z + 1.5);
box(.22, 3.1, .5, mat.frame, WS.x - 1.35, 3.05, WS.z + 1.5); box(.22, 3.1, .5, mat.frame, WS.x + 1.35, 3.05, WS.z + 1.5);
box(9, 9, .4, M('#c9a37a'), WS.x, 4.5, WS.z - 3.2);  // back wall of the room
box(1.4, 1.8, .2, M('#6b4a2d'), WS.x + 1.8, 3, WS.z - 2.95); // a picture frame
box(9, .3, 5, M('#a97c52'), WS.x, -.05, WS.z - 1);    // floor
kid.g.position.set(WS.x, 0, WS.z); // faces +z, out of the window

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#ffd9bf', '#4b6a3c', 1.0); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffb57e', 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 160 }); sun.shadow.bias = -.0004; scene.add(sun, sun.target);
const fill = new THREE.SpotLight('#9fb8ff', 0, 30, .5, .6, 1); fill.position.set(WS.x + 1.5, 5.5, 9); fill.target.position.set(WS.x, 2.4, 0); scene.add(fill, fill.target);
const bellLight = new THREE.SpotLight('#b8c8ff', 0, 30, .35, .5, 1); bellLight.position.set(-3, 16, -22); bellLight.target.position.set(0, 14.5, -32); scene.add(bellLight, bellLight.target);
function setTime(tod, focus) {
  const night = tod === 'night';
  scene.background = SKY[tod];
  scene.fog = new THREE.Fog(night ? '#1a2246' : '#eab08e', night ? 25 : 60, night ? 110 : 260);
  hemi.color.set(night ? '#5a6ab0' : '#ffd9bf'); hemi.groundColor.set(night ? '#0e1426' : '#4b6a3c'); hemi.intensity = night ? .55 : 1.35;
  sun.color.set(night ? '#a9bcff' : '#ffb57e'); sun.intensity = night ? .7 : 2.0;
  sun.position.set(focus.x + (night ? -20 : 32), night ? 40 : 22, focus.z + 26); sun.target.position.copy(focus);
  for (const w of windows) w.material.emissiveIntensity = night ? 1.6 : 0;
  mat.lampGlass.emissiveIntensity = night ? 2.2 : 0; lampLight.intensity = night ? 60 : 0;
  roomLight.intensity = night ? 16 : 0; fill.intensity = night ? 22 : 0; bellLight.intensity = night ? 120 : 0;
}

// ---------- shots (hard cuts on phrases, every shot pushes in) ----------
const SHOTS = [
  { t0: 0, t1: 1.45, tod: 'dusk', from: [V3(26, 30, 34), V3(0, 6, -18)], to: [V3(18, 21, 20), V3(0, 9, -28)] },             // aerial over the town
  { t0: 1.45, t1: 3.62, tod: 'dusk', from: [V3(1.6, 13.0, -22.5), V3(0, 14.3, -32)], to: [V3(.9, 13.4, -25.2), V3(0, 14.3, -32)] }, // bell, low angle
  { t0: 3.62, t1: 5.45, tod: 'dusk', from: [V3(.6, 5.6, 26), V3(0, 1.2, 5)], to: [V3(.4, 4.8, 22.5), V3(0, 1.2, 5)] },        // street, everyone runs in
  { t0: 5.45, t1: 6.75, tod: 'night', from: [V3(WS.x + .6, 2.6, 7.4), V3(WS.x, 2.35, 0)], to: [V3(WS.x + .35, 2.55, 6.0), V3(WS.x, 2.35, 0)] }, // kid at the window
  { t0: 6.75, t1: 8.25, tod: 'night', from: [V3(-1.8, 13.1, -23.6), V3(0, 14.6, -32)], to: [V3(-1.1, 13.5, -25.8), V3(0, 14.6, -32)] }, // bell at night
  { t0: 8.25, t1: 9.35, tod: 'night', from: [V3(WS.x - .4, 2.55, 3.6), V3(WS.x, 2.5, 0)], to: [V3(WS.x - .25, 2.52, 3.1), V3(WS.x, 2.5, 0)] }, // shocked close-up
  { t0: 9.35, t1: 11.0, tod: 'night', from: [V3(0, 4.2, 14), V3(0, 1.4, -6)], to: [V3(0, 3.2, 7.5), V3(0, 1.4, -6)] },        // empty street, brother
];
const CAPS = [
  [.08, 'every night'], [.72, 'at', 'NINE', '#ff5fd2'], [1.52, "our town's bell"], [2.40, 'rings', 'ONCE', '#ffd24a'],
  [3.68, 'everyone'], [4.20, 'runs inside'], [5.57, 'but tonight'], [6.72, 'it rang', 'TWICE', '#ff3d3d'],
  [8.38, 'and my'], [8.64, 'little brother'], [9.20, 'was still', 'OUTSIDE', '#ff3d3d'],
];
// bell swings: [start, strike]
const SWINGS = [2.45, 7.0, 7.62];
function bellAngle(t) {
  let a = 0;
  for (const s of SWINGS) { const u = t - s; if (u > 0 && u < 2.2) a += Math.sin(u * 5.2) * .45 * Math.exp(-u * 1.5) * clamp(u / .15); }
  return a;
}

function caption(t) {
  let cur = null; for (const c of CAPS) if (t >= c[0]) cur = c;
  if (!cur || t > 10.75) return;
  const pop = 1 + .14 * (1 - outC(clamp((t - cur[0]) / .1)));
  octx.save(); octx.translate(W / 2, 1290); octx.scale(pop, pop);
  octx.textAlign = 'center'; octx.lineJoin = 'round';
  const draw = (txt, y, size, col) => { octx.font = `700 ${size}px Poppins`; octx.lineWidth = size * .2; octx.strokeStyle = '#141018'; octx.strokeText(txt, 0, y); octx.fillStyle = col; octx.fillText(txt, 0, y); };
  draw(cur[1], 0, 66, '#ffffff');
  if (cur[2]) draw(cur[2], 86, 84, cur[3]);
  octx.restore();
}

window.renderFrame = function (f) {
  const t = f / FPS;
  const sh = SHOTS.find(s => t < s.t1) || SHOTS[SHOTS.length - 1];
  const u = io(clamp((t - sh.t0) / (sh.t1 - sh.t0)));
  const pos = sh.from[0].clone().lerp(sh.to[0], u), look = sh.from[1].clone().lerp(sh.to[1], u);
  // tiny handheld drift + a jolt on each night bell strike
  let jx = Math.sin(t * 1.7) * .03, jy = Math.cos(t * 1.3) * .03;
  for (const s of SWINGS.slice(1)) { const d = t - s - .3; if (d > 0 && d < .3) { jx += Math.sin(d * 80) * .12 * (1 - d / .3); jy += Math.cos(d * 70) * .1 * (1 - d / .3); } }
  camera.position.set(pos.x + jx, pos.y + jy, pos.z); camera.lookAt(look);
  setTime(sh.tod, sh.t0 >= 3.62 && sh.t0 < 3.7 ? V3(0, 0, 6) : look);

  bellPivot.rotation.z = bellAngle(t);
  // villagers run to their doors and vanish inside; doors swing shut behind them
  for (const v of villagers) {
    const k = clamp((t - v.start) / 1.25), p = v.from.clone().lerp(v.door, k);
    v.c.g.position.copy(p); v.c.g.visible = k < 1 && t >= 3.0 && t < 5.45;
    const dir = v.door.clone().sub(v.from); v.c.g.rotation.y = Math.atan2(dir.x, dir.z);
    pose(v.c, t * 15, .9); v.c.g.position.y = Math.abs(Math.sin(t * 15)) * .12;
  }
  doorPivots.forEach((p, i) => { const tc = [4.95, 5.0, 5.08][i]; p.rotation.y = (p.position.x < 0 ? Math.PI / 2 : -Math.PI / 2) + (1 - io(clamp((t - tc) / .25))) * (p.position.x < 0 ? -1.3 : 1.3); });
  // kid at the window: worried, then shocked
  kid.setFace(t >= 8.25 ? 'shock' : 'worried');
  pose(kid, 0, 0); kid.armL.rotation.x = -.5; kid.armR.rotation.x = -.5;
  kid.headG.rotation.z = t < 8.25 ? Math.sin(t * 1.5) * .04 : 0; kid.headG.position.y = 2.0 + (t >= 8.25 ? .05 * Math.exp(-(t - 8.25) * 8) : 0);
  // brother alone under the lamp, back to camera, turns his head at the end
  brother.g.position.set(LAMP.x - 1.7, 0, LAMP.z + .2); brother.g.visible = t >= 9.35;
  brother.g.rotation.y = Math.PI; pose(brother, 0, 0);
  brother.headG.rotation.y = io(clamp((t - 10.15) / .5)) * 1.1;

  renderer.render(scene, camera);
  octx.drawImage(renderer.domElement, 0, 0);
  // grade: soft vignette
  const vg = octx.createRadialGradient(W / 2, H * .45, H * .3, W / 2, H * .5, H * .78);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.42)'); octx.fillStyle = vg; octx.fillRect(0, 0, W, H);
  caption(t);
  if (t > 10.6) { octx.fillStyle = `rgba(0,0,0,${clamp((t - 10.6) / .4)})`; octx.fillRect(0, 0, W, H); }
};
window.grab = q => out.toDataURL('image/jpeg', q);

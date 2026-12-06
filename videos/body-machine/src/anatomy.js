// Anatomy kit for "Your Body: The Machine You Live In": an x-ray-able cartoon person with organs,
// skeleton, muscles, nerves, vessels and cells, all procedural. Everything is driven by update(t) values.
import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { makeHuman, torsoR, TORSO_SX, TORSO_SZ } from './human.js';
import { materials } from './materials.js';
import { rng } from './textures.js';

export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const fract = x => x - Math.floor(x);

// ---------------- palettes / stage ----------------
export const PAL = {
  blue: { top: 0x2b78d6, mid: 0x5b9fea, horizon: 0x92c3f2, floorC: 0xa9cdf1, ground: [0x1a3a66, 0.32] },
  xray: { top: 0x030a1c, mid: 0x08183a, horizon: 0x15356f, floorC: 0x0a1a3e, ground: [0x000610, 0.5] },
  flesh: { top: 0x24040c, mid: 0x4c0d1a, horizon: 0x7e2232, floorC: 0x3a0812, ground: [0, 0] },
  acid: { top: 0x1a0410, mid: 0x3d0c1c, horizon: 0x6a1e2a, floorC: 0x203a08, ground: [0, 0] },
  space: { top: 0x010207, mid: 0x020612, horizon: 0x061230, floorC: 0x010207, ground: [0, 0] },
};
const _c = new THREE.Color();
export function stage(makeStage, opts = {}, pal = PAL.blue) {
  const scene = makeStage(opts);
  scene.userData.ground = scene.children.find(o => o.material && o.material.isShadowMaterial);
  setSky(scene, pal);
  return scene;
}
export function setSky(scene, a, b = null, k = 0) {
  const u = scene.userData.sky.material.uniforms;
  for (const key of ['top', 'mid', 'horizon', 'floorC']) {
    u[key].value.set(a[key]);
    if (b && k > 0) u[key].value.lerp(_c.set(b[key]), k);
  }
  const g = scene.userData.ground;
  if (g) {
    const gb = b || a, kk = b ? k : 0;
    g.material.color.set(a.ground[0]).lerp(_c.set(gb.ground[0]), kk);
    g.material.opacity = a.ground[1] + (gb.ground[1] - a.ground[1]) * kk;
    g.visible = g.material.opacity > 0.002;
  }
}

// ---------------- small helpers ----------------
function hash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const s = t => t * t * (3 - 2 * t);
  const xf = s(x - xi), yf = s(y - yi), zf = s(z - zi);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), xf), L(c(0, 1, 0), c(1, 1, 0), xf), yf),
    L(L(c(0, 0, 1), c(1, 0, 1), xf), L(c(0, 1, 1), c(1, 1, 1), xf), yf), zf);
}
export function fbm(x, y, z, oct = 4) {
  let a = 0, f = 1, w = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { a += w * noise3(x * f, y * f, z * f); n += w; f *= 2.03; w *= 0.5; }
  return a / n;
}
const ridge = n => 1 - Math.abs(2 * n - 1);

// tube with a radius function r(u, angle). Indices run along the length, so setDrawRange(0, tube.countAt(k)) grows it.
export function varTube(points, radius, { tubular = 96, radial = 16, closed = false } = {}) {
  const curve = points instanceof THREE.Curve ? points : new THREE.CatmullRomCurve3(points, closed, 'centripetal');
  const fr = curve.computeFrenetFrames(tubular, closed);
  const pos = [], nor = [], uv = [], idx = [];
  const P = new THREE.Vector3(), D = new THREE.Vector3();
  for (let i = 0; i <= tubular; i++) {
    const u = i / tubular;
    curve.getPointAt(u, P);
    const N = fr.normals[i], B = fr.binormals[i];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      D.set(0, 0, 0).addScaledVector(N, Math.cos(a)).addScaledVector(B, Math.sin(a)).normalize();
      const r = typeof radius === 'function' ? radius(u, a) : radius;
      pos.push(P.x + D.x * r, P.y + D.y * r, P.z + D.z * r);
      nor.push(D.x, D.y, D.z);
      uv.push(u, j / radial);
    }
  }
  for (let i = 0; i < tubular; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = (i + 1) * (radial + 1) + j;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.userData = { tubular, radial, curve };
  g.countAt = k => Math.round(clamp(k) * tubular) * radial * 6;
  return g;
}

// ---------------- glow points (cells, pulses, gas) ----------------
const GP_VERT = `
  attribute float aSize; attribute vec3 aCol; varying vec3 vCol;
  void main(){
    vec4 mv = modelViewMatrix*vec4(position,1.);
    gl_PointSize = aSize * projectionMatrix[1][1] * 640.0 / max(0.001, -mv.z);
    gl_Position = projectionMatrix*mv; vCol = aCol;
  }`;
export function glowPoints(n, { soft = false, additive = true } = {}) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const frag = additive
    ? `varying vec3 vCol; void main(){ float d = length(gl_PointCoord-0.5)*2.0; float a = exp(-d*d*${soft ? '2.5' : '5.0'}) + ${soft ? '0.0' : 'exp(-d*d*40.0)*0.8'}; if(d>1.0) discard; gl_FragColor = vec4(vCol*a, 1.0); }`
    : `varying vec3 vCol; void main(){ float d = length(gl_PointCoord-0.5)*2.0; if(d>1.0) discard; float a = (1.0-smoothstep(0.35,1.0,d)); gl_FragColor = vec4(vCol, a*0.55); }`;
  const mat = new THREE.ShaderMaterial({
    vertexShader: GP_VERT, fragmentShader: frag, transparent: true, depthWrite: false, toneMapped: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const p = new THREE.Points(geo, mat);
  p.frustumCulled = false; p.renderOrder = 6;
  p.n = n; p.cursor = 0;
  p.begin = () => { p.cursor = 0; };
  p.put = (v, r, g, b, s) => {
    if (p.cursor >= n) return;
    const i = p.cursor++;
    pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
    col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b; size[i] = s;
  };
  p.end = () => {
    for (let i = p.cursor; i < n; i++) size[i] = 0;
    geo.attributes.position.needsUpdate = true; geo.attributes.aCol.needsUpdate = true; geo.attributes.aSize.needsUpdate = true;
  };
  p.end();
  return p;
}

// ---------------- materials ----------------
export function fresnelMat(color = 0x6fd0ff, { power = 2.4, base = 0.035, gain = 1.6 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color).multiplyScalar(gain) }, uOp: { value: 0 }, uPow: { value: power }, uBase: { value: base } },
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = -mv.xyz; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOp,uPow,uBase; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(1.0-abs(dot(normalize(vN), normalize(vV))), uPow); gl_FragColor = vec4(uColor*(f+uBase)*uOp, 1.0); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
}
function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let _tex = null;
function textures() {
  if (_tex) return _tex;
  const r = rng(77);
  _tex = {
    muscle: canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#b8283c'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 140; i++) { const x = r() * w; g.fillStyle = `rgba(${r() < 0.5 ? '255,140,150' : '90,10,25'},${0.15 + r() * 0.3})`; g.fillRect(x, 0, 1 + r() * 3, h); }
    }, [3, 1]),
    organ: canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 500; i++) { const x = r() * w, y = r() * h, rad = 2 + r() * 10; g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '200,120,130'},${0.1 + r() * 0.25})`; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); }
    }, [2, 2]),
  };
  return _tex;
}
function organMat(color, emissive, extra = {}) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.35, sheen: 0.4, sheenColor: new THREE.Color(0xffd0d8), map: textures().organ, emissive, emissiveIntensity: 0, ...extra });
}

// ---------------- the body ----------------
const STAND = {
  lSh: [0.05, 0, 0.13], rSh: [0.05, 0, -0.13], lEl: [-0.2, 0, 0], rEl: [-0.2, 0, 0],
  lHip: [0, 0, 0.06], rHip: [0, 0, -0.06], lAn: [0, 0, -0.06], rAn: [0, 0, 0.06],
};
export { STAND };

export function makeBody({ shirt = 0xf2b134, pants = 0x24304f, xrayColor = 0x7fd8ff, organs = true, skeleton = true, muscles = true, network = true } = {}) {
  const M = materials();
  const human = makeHuman('plain');
  const { root, j } = human;
  human.setPose(STAND);
  root.updateMatrixWorld(true);

  // which joint does each mesh hang from
  const jointOf = o => { for (let p = o.parent; p; p = p.parent) for (const k in j) if (j[k] === p) return k; return 'root'; };
  const skin = [];
  root.traverse(o => { if (o.isMesh) skin.push(o); });
  const face = {};
  for (const m of skin) {
    const orig = m.material, jt = jointOf(m);
    m.userData.joint = jt;
    if (orig === M.mouth && jt === 'head' && Math.abs(m.position.y - 0.026) < 0.002) face.mouth = m;
    if (orig === M.lip) (face.lips = face.lips || []).push(m);
    if (orig === M.teeth) face.teeth = m;
    if (m.geometry.parameters && m.geometry.parameters.radius === 0.0168) (face.lids = face.lids || []).push(m);
    m.userData.cranium = jt === 'head' && (orig === M.hair || (orig === M.skin && m.geometry.parameters?.radius >= 0.09));
    m.material = orig.clone();
    if (orig === M.cloth) m.material.color.set(['lHip', 'rHip', 'lKn', 'rKn', 'lAn', 'rAn', 'pelvis'].includes(jt) || (jt === 'spine' && m.position.y < 0) ? pants : shirt);
    m.material.userData.baseOpacity = m.material.opacity;
  }
  // fresnel shells for the bigger body parts
  const shells = [];
  for (const m of skin) {
    m.geometry.computeBoundingSphere();
    const rad = m.geometry.boundingSphere.radius * Math.max(m.scale.x, m.scale.y, m.scale.z);
    if (rad < 0.035) continue;
    const s = new THREE.Mesh(m.geometry, fresnelMat(xrayColor));
    s.position.copy(m.position); s.rotation.copy(m.rotation); s.scale.copy(m.scale);
    s.renderOrder = 4; s.visible = false; s.userData.of = m;
    m.parent.add(s); shells.push(s);
    m.userData.shell = s;
  }
  function setXray(k, filter = null) {
    for (const m of skin) {
      if (filter && !filter(m)) continue;
      const mt = m.material;
      mt.transparent = k > 0.001; mt.opacity = 1 - k; mt.depthWrite = k < 0.5;
      m.visible = k < 0.995;
      m.castShadow = k < 0.5;
      const s = m.userData.shell;
      if (s) { s.material.uniforms.uOp.value = k; s.visible = k > 0.001; }
    }
  }
  function blink(v) { for (const l of face.lids || []) l.rotation.x = 0.25 + clamp(v) * 1.3; }
  // grin
  const grin = new THREE.Group(); grin.position.set(0, 0.04, 0.104); j.head.add(grin);
  const gMouth = new THREE.Mesh(new THREE.CircleGeometry(0.026, 32, Math.PI, Math.PI), new THREE.MeshStandardMaterial({ color: 0x3a0c0c, roughness: 0.8 }));
  const gTeeth = new THREE.Mesh(new THREE.PlaneGeometry(0.046, 0.008), new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.4 }));
  gTeeth.position.set(0, -0.004, 0.0008);
  const gLip = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0028, 6, 32, Math.PI), M.lip.clone());
  gLip.rotation.z = Math.PI;
  grin.add(gMouth, gTeeth, gLip); grin.visible = false;
  function smile(v) {
    v = clamp(v);
    grin.visible = v > 0.02;
    grin.scale.set(0.8 + 0.3 * v, 0.25 + 0.75 * v, 1);
    if (face.mouth) face.mouth.visible = v < 0.02;
    for (const l of face.lips || []) l.visible = v < 0.02;
    if (face.teeth) face.teeth.visible = false;
  }

  const sys = {};
  const spine = j.spine, chest = j.chest, head = j.head;

  // ---------- organs ----------
  if (organs) {
    // brain: two wrinkled hemispheres + cerebellum + stem
    const brainMat = organMat(0xffffff, 0xff4f9a, { vertexColors: true, sheen: 0.25, clearcoat: 0.35 });
    const brain = new THREE.Group(); brain.position.set(0, 0.112, -0.008); head.add(brain);
    for (const s of [-1, 1]) {
      const g = new THREE.SphereGeometry(1, 180, 130);
      const p = g.attributes.position, cols = [];
      for (let i = 0; i < p.count; i++) {
        let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        // meandering grooves where the noise crosses 0.5: the folds
        const n = 0.62 * noise3(x * 4.6 + s * 9, y * 4.6, z * 4.6) + 0.38 * noise3(x * 9.5, y * 9.5 + 3, z * 9.5);
        const gr = Math.min(1, Math.abs(n - 0.5) / 0.05);
        const groove = 1 - gr * gr * (3 - 2 * gr);
        const r = 1 - 0.085 * groove + 0.02 * (noise3(x * 14, y * 14, z * 14) - 0.5);
        x *= r; y *= r; z *= r;
        if (s * x < -0.78) x = -s * 0.78 + (x + s * 0.78) * 0.15;   // flat medial wall
        if (y < -0.55) y = -0.55 + (y + 0.55) * 0.3;                  // flat base
        p.setXYZ(i, x, y, z);
        const k = 1 - 0.55 * groove;
        cols.push(0.93 * k, 0.55 * k + 0.02, 0.62 * k + 0.03);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      g.scale(0.037, 0.056, 0.08); g.computeVertexNormals();
      const h = new THREE.Mesh(g, brainMat); h.position.x = s * 0.031; brain.add(h);
    }
    const cb = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), organMat(0xe38c9e, 0xff4f9a));
    cb.scale.set(0.045, 0.022, 0.028); cb.position.set(0, -0.035, -0.052); brain.add(cb);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.009, 0.06, 16), cb.material); stem.position.set(0, -0.055, -0.03); stem.rotation.x = 0.25; brain.add(stem);
    sys.brain = { group: brain, mats: [brainMat, cb.material], hemis: brain.children.slice(0, 2) };

    // heart (spine-local), apex down to the person's left (+x)
    const heartMat = organMat(0xc81d34, 0xff2238, { color: 0xc81d34 });
    const heart = new THREE.Group(); heart.position.set(0.022, 0.355, 0.045); heart.rotation.set(0.1, 0, -0.45); spine.add(heart);
    const hg = new THREE.SphereGeometry(1, 64, 48);
    { const p = hg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = y < 0 ? 1 + y * 0.62 : 1; p.setX(i, p.getX(i) * k * (1 + 0.05 * Math.sin(p.getZ(i) * 9))); p.setZ(i, p.getZ(i) * k); } }
    hg.scale(0.036, 0.046, 0.031); hg.computeVertexNormals();
    const hBody = new THREE.Mesh(hg, heartMat); heart.add(hBody);
    const atr = new THREE.Mesh(new THREE.SphereGeometry(0.022, 32, 24), heartMat); atr.position.set(-0.022, 0.03, 0.004); heart.add(atr);
    const atr2 = new THREE.Mesh(new THREE.SphereGeometry(0.018, 32, 24), heartMat); atr2.position.set(0.02, 0.034, -0.006); heart.add(atr2);
    const artMat = organMat(0xd42a3c, 0xff2238), veinMat = organMat(0x3d5fc8, 0x3a7bff);
    const aorta = new THREE.Mesh(varTube([V3(-0.004, 0.035, 0), V3(-0.006, 0.075, 0.004), V3(0.012, 0.1, -0.008), V3(0.035, 0.085, -0.03), V3(0.04, 0.04, -0.04)], 0.0105, { tubular: 40, radial: 14 }), artMat);
    const pulm = new THREE.Mesh(varTube([V3(0.008, 0.03, 0.02), V3(0.004, 0.065, 0.026), V3(-0.018, 0.08, 0.012)], 0.009, { tubular: 24, radial: 12 }), veinMat);
    const vc = new THREE.Mesh(varTube([V3(-0.03, 0.03, -0.005), V3(-0.034, 0.08, -0.01), V3(-0.03, 0.12, -0.02)], 0.009, { tubular: 24, radial: 12 }), veinMat);
    heart.add(aorta, pulm, vc);
    sys.heart = { group: heart, mats: [heartMat, artMat, veinMat] };

    // lungs + airway
    const lungMat = organMat(0xf2a2ae, 0x7fc8ff, { sheen: 0.8 });
    const lungs = new THREE.Group(); spine.add(lungs);
    for (const s of [-1, 1]) {
      const g = new THREE.SphereGeometry(1, 64, 48);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        if (-s * x > 0.45) x = -s * (0.45 + (-s * x - 0.45) * 0.25);          // flat medial side
        if (y < -0.5) y = -0.5 + (y + 0.5) * 0.35 + 0.18 * (1 - x * x);        // domed base sitting on the diaphragm
        const lobe = 1 + 0.03 * Math.sin(y * 7 + x * 3);
        if (y > 0.2) { x *= 1 - (y - 0.2) * 0.35; z *= 1 - (y - 0.2) * 0.3; }  // narrower apex
        p.setXYZ(i, x * lobe, y, z * lobe);
      }
      const L = s > 0 ? 0.062 : 0.072;
      g.scale(L, 0.125, 0.078); g.computeVertexNormals();
      const m = new THREE.Mesh(g, lungMat); m.position.set(s * (s > 0 ? 0.1 : 0.088), 0.405, -0.012);
      lungs.add(m);
    }
    const airMat = organMat(0xe9c7c9, 0x7fc8ff);
    const trachea = new THREE.Mesh(varTube([V3(0, 0.66, 0.02), V3(0, 0.58, 0.005), V3(0, 0.5, -0.005)], u => 0.011 * (1 + 0.12 * Math.sin(u * 60)), { tubular: 48, radial: 12 }), airMat);
    const bronL = new THREE.Mesh(varTube([V3(0, 0.505, -0.005), V3(0.03, 0.48, -0.008), V3(0.075, 0.44, -0.012)], 0.0075, { tubular: 20, radial: 10 }), airMat);
    const bronR = new THREE.Mesh(varTube([V3(0, 0.505, -0.005), V3(-0.03, 0.48, -0.008), V3(-0.07, 0.44, -0.012)], 0.0075, { tubular: 20, radial: 10 }), airMat);
    lungs.add(trachea, bronL, bronR);
    sys.lungs = { group: lungs, mats: [lungMat, airMat], lobes: lungs.children.slice(0, 2) };

    // stomach (J shape) + esophagus + acid
    const stomMat = organMat(0xeb8e8a, 0xff7a60, { transparent: true, opacity: 1 });
    const stomPts = [V3(0.012, 0.27, -0.005), V3(0.05, 0.255, 0.01), V3(0.09, 0.215, 0.03), V3(0.095, 0.16, 0.045), V3(0.07, 0.115, 0.052), V3(0.02, 0.1, 0.05), V3(-0.025, 0.115, 0.045), V3(-0.045, 0.135, 0.04)];
    const stomR = u => 0.012 + 0.036 * Math.sin(clamp(u * 1.08) * Math.PI) ** 0.7 * (u < 0.15 ? u / 0.15 : 1) * (1 - 0.45 * clamp((u - 0.6) / 0.4));
    const stomach = new THREE.Mesh(varTube(stomPts, u => stomR(u) * (1 + 0.04 * Math.sin(u * 50)), { tubular: 80, radial: 24 }), stomMat);
    spine.add(stomach);
    const esoPts = [V3(0, 0.66, -0.02), V3(-0.002, 0.5, -0.035), V3(0.004, 0.36, -0.03), V3(0.01, 0.3, -0.012), V3(0.012, 0.27, -0.005)];
    const eso = new THREE.Mesh(varTube(esoPts, 0.0075, { tubular: 48, radial: 10 }), stomMat); spine.add(eso);
    const acidMat = new THREE.MeshStandardMaterial({ color: 0x7dff4a, emissive: 0x5dff2a, emissiveIntensity: 0, transparent: true, opacity: 0.85, roughness: 0.2 });
    const acidCurve = new THREE.CatmullRomCurve3(stomPts, false, 'centripetal');
    const acidPts = []; for (let i = 0; i <= 12; i++) acidPts.push(acidCurve.getPointAt(0.36 + i / 12 * 0.42));
    const acid = new THREE.Mesh(varTube(acidPts, u => stomR(0.36 + u * 0.42) * 0.8 * Math.min(1, Math.sin(u * Math.PI) * 3), { tubular: 40, radial: 16 }), acidMat);
    acid.visible = false; spine.add(acid);
    sys.stomach = { mesh: stomach, eso, acid, mats: [stomMat], curve: acidCurve, esoCurve: new THREE.CatmullRomCurve3(esoPts, false, 'centripetal') };

    // intestines: serpentine small intestine framed by the colon
    const r = rng(5);
    const sPts = [];
    const rows = 6;
    for (let row = 0; row < rows; row++) {
      const y = 0.055 - row * 0.03, dir = row % 2 ? -1 : 1;
      for (let k = 0; k <= 8; k++) {
        const x = dir * (-0.075 + k * 0.01875);
        sPts.push(V3(x + (r() - 0.5) * 0.012, y + Math.sin(k * 1.7 + row) * 0.008, 0.035 + Math.sin(k * 1.3 + row * 2) * 0.022));
      }
    }
    const smallMat = organMat(0xf09a8a, 0xffd25a);
    const small = new THREE.Mesh(varTube(sPts, u => 0.0115 * (1 + 0.08 * Math.sin(u * 300)), { tubular: 360, radial: 12 }), smallMat);
    const colPts = [V3(-0.03, -0.15, 0.03), V3(-0.1, -0.12, 0.04), V3(-0.115, -0.02, 0.045), V3(-0.11, 0.085, 0.05), V3(-0.05, 0.095, 0.065), V3(0.05, 0.095, 0.065), V3(0.11, 0.085, 0.05), V3(0.118, -0.02, 0.045), V3(0.1, -0.12, 0.04), V3(0.04, -0.14, 0.02), V3(0.0, -0.17, -0.01)];
    const colMat = organMat(0xdc8a72, 0xffd25a);
    const colon = new THREE.Mesh(varTube(colPts, u => 0.019 * (1 + 0.16 * Math.abs(Math.sin(u * 70))), { tubular: 200, radial: 14 }), colMat);
    const intest = new THREE.Group(); intest.add(small, colon); spine.add(intest);
    sys.intestines = { group: intest, mats: [smallMat, colMat] };
  }

  // ---------- skeleton (on the joints, so it walks) ----------
  if (skeleton) {
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xece7da, roughness: 0.55, emissive: 0x9fdcff, emissiveIntensity: 0 });
    const darkMat = new THREE.MeshBasicMaterial({ color: 0x05070c });
    const bones = [];
    const add = (parent, mesh) => { parent.add(mesh); bones.push(mesh); return mesh; };
    const capsule = (r, a, b) => { // capsule between two local points
      const A = V3(...a), B = V3(...b), d = B.clone().sub(A);
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.001, d.length() - 2 * r * 0.4), 4, 10), boneMat);
      m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); return m;
    };
    const ell = (pos, scl, rot = [0, 0, 0], mat = boneMat, seg = 20) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)), mat); m.position.set(...pos); m.scale.set(...scl); m.rotation.set(...rot); return m; };
    // skull
    add(head, ell([0, 0.108, -0.006], [0.08, 0.092, 0.092], [0, 0, 0], boneMat, 32));
    add(head, ell([0, 0.07, 0.035], [0.062, 0.05, 0.06], [0, 0, 0], boneMat, 24));
    for (const s of [-1, 1]) add(head, ell([s * 0.032, 0.105, 0.073], [0.019, 0.017, 0.012], [0, 0, 0], darkMat, 16));
    add(head, ell([0, 0.075, 0.088], [0.008, 0.012, 0.006], [0, 0, 0], darkMat, 12));
    add(head, ell([0, 0.038, 0.07], [0.034, 0.012, 0.02]));
    const mand = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 8, 24, Math.PI), boneMat); mand.rotation.set(Math.PI / 2, 0, Math.PI); mand.position.set(0, -0.02, 0.02); mand.scale.set(1, 1.1, 1); add(human.j.head.children.find(c => c.isGroup) || head, mand);
    // spine column
    for (let i = 0; i < 6; i++) add(spine, ell([0, -0.06 + i * 0.045, -0.058], [0.022, 0.016, 0.018]));
    for (let i = 0; i < 9; i++) add(chest, ell([0, 0.0 + i * 0.038, -0.07], [0.018, 0.014, 0.015]));
    for (let i = 0; i < 4; i++) add(j.neck, ell([0, 0.0 + i * 0.03, -0.02], [0.016, 0.012, 0.014]));
    // ribs
    for (let i = 0; i < 10; i++) {
      const yl = 0.31 - i * 0.027, R = torsoR(yl + 0.2) * 0.86, g = 0.38 + i * 0.03;
      const tg = new THREE.TorusGeometry(R, 0.0055, 6, 40, Math.PI * 2 - 2 * g);
      tg.rotateZ(Math.PI / 2 + g); tg.rotateX(Math.PI / 2); tg.scale(TORSO_SX, 1, TORSO_SZ * 0.98);
      const rb = new THREE.Mesh(tg, boneMat); rb.position.y = yl; rb.rotation.x = 0.22; add(chest, rb);
    }
    add(chest, ell([0, 0.2, torsoR(0.4) * TORSO_SZ * 0.9], [0.016, 0.1, 0.006]));
    for (const s of [-1, 1]) {
      add(chest, capsule(0.008, [s * 0.025, 0.33, 0.085], [s * 0.19, 0.29, 0.0]));
      add(chest, ell([s * 0.1, 0.22, -0.085], [0.055, 0.07, 0.01], [0.1, s * 0.4, 0]));
    }
    // pelvis
    const pv = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 8, 32), boneMat); pv.rotation.x = Math.PI / 2 - 0.3; pv.scale.set(1.25, 0.75, 1); pv.position.set(0, -0.02, 0); add(j.pelvis, pv);
    for (const s of [-1, 1]) add(j.pelvis, ell([s * 0.1, 0.04, -0.01], [0.055, 0.065, 0.016], [0, s * 0.7, s * 0.25]));
    // limbs
    for (const k of ['l', 'r']) {
      const s = k === 'l' ? 1 : -1;
      add(j[k + 'Sh'], ell([0, -0.005, 0], [0.026, 0.026, 0.026]));
      add(j[k + 'Sh'], capsule(0.015, [0, -0.02, 0], [0, -0.285, 0]));
      add(j[k + 'El'], ell([0, 0, 0], [0.02, 0.02, 0.02]));
      add(j[k + 'El'], capsule(0.0095, [s * 0.012, -0.01, 0], [s * 0.014, -0.25, 0.004]));
      add(j[k + 'El'], capsule(0.008, [-s * 0.01, -0.01, 0], [-s * 0.012, -0.25, -0.004]));
      for (let f = 0; f < 4; f++) add(j[k + 'Wr'], capsule(0.0045, [-0.024 + f * 0.016, -0.02, 0.0], [-0.027 + f * 0.018, -0.1, 0.02]));
      add(j[k + 'Wr'], capsule(0.005, [s * -0.02, -0.03, 0.01], [s * -0.035, -0.07, 0.035]));
      add(j[k + 'Hip'], ell([-s * 0.022, 0.0, 0], [0.028, 0.028, 0.028]));
      add(j[k + 'Hip'], capsule(0.019, [-s * 0.012, -0.02, 0], [0, -0.42, 0.005]));
      add(j[k + 'Kn'], ell([0, 0, 0.04], [0.018, 0.02, 0.01]));
      add(j[k + 'Kn'], ell([0, -0.005, 0], [0.028, 0.022, 0.026]));
      add(j[k + 'Kn'], capsule(0.016, [0, -0.02, 0.008], [0, -0.43, 0.004]));
      add(j[k + 'Kn'], capsule(0.007, [s * 0.026, -0.04, -0.004], [s * 0.024, -0.43, -0.004]));
      add(j[k + 'An'], ell([0, -0.035, 0.045], [0.032, 0.014, 0.085]));
      for (let f = 0; f < 4; f++) add(j[k + 'An'], capsule(0.004, [-0.02 + f * 0.013, -0.04, 0.1], [-0.022 + f * 0.015, -0.045, 0.15]));
    }
    sys.skeleton = { bones, mats: [boneMat] };
  }

  // ---------- muscles ----------
  if (muscles) {
    const base = new THREE.MeshPhysicalMaterial({ color: 0xd8475a, map: textures().muscle, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3, emissive: 0xff3048, emissiveIntensity: 0, transparent: true, opacity: 1 });
    const list = [];
    const mus = (parent, pos, scl, rot = [0, 0, 0], order = 0) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), base.clone());
      m.position.set(...pos); m.scale.set(...scl); m.rotation.set(...rot); m.userData.base = scl.slice(); m.userData.order = order;
      parent.add(m); list.push(m); return m;
    };
    const named = {};
    for (const k of ['l', 'r']) {
      const s = k === 'l' ? 1 : -1;
      mus(j[k + 'Hip'], [0, -0.2, 0.022], [0.055, 0.19, 0.048], [0, 0, 0], 0);
      mus(j[k + 'Hip'], [0, -0.2, -0.026], [0.05, 0.18, 0.042], [0, 0, 0], 0);
      mus(j[k + 'Hip'], [-s * 0.025, -0.12, 0], [0.04, 0.12, 0.04], [0, 0, 0], 0);
      mus(j[k + 'Kn'], [0, -0.13, -0.02], [0.042, 0.12, 0.036], [0, 0, 0], 1);
      mus(j[k + 'Kn'], [0, -0.17, 0.022], [0.022, 0.14, 0.02], [0, 0, 0], 1);
      mus(j.pelvis, [s * 0.07, -0.05, -0.07], [0.07, 0.07, 0.048], [0, 0, 0], 1);
      mus(j.spine, [s * 0.12, 0.08, 0.03], [0.04, 0.09, 0.055], [0, 0, s * 0.12], 2);
      mus(j.chest, [s * 0.076, 0.2, 0.094], [0.08, 0.055, 0.026], [0, 0, s * 0.18], 3);
      mus(j.chest, [s * 0.08, 0.32, -0.04], [0.08, 0.035, 0.045], [0, 0, -s * 0.3], 3);
      mus(j.chest, [s * 0.13, 0.12, -0.05], [0.055, 0.13, 0.045], [0, 0, s * 0.1], 3);
      mus(j[k + 'Sh'], [s * 0.006, -0.03, 0], [0.058, 0.074, 0.058], [0, 0, 0], 4);
      named[k + 'Bicep'] = mus(j[k + 'Sh'], [0, -0.155, 0.02], [0.031, 0.1, 0.029], [0, 0, 0], 4);
      mus(j[k + 'Sh'], [0, -0.14, -0.019], [0.032, 0.1, 0.028], [0, 0, 0], 4);
      mus(j[k + 'El'], [0, -0.1, 0.006], [0.035, 0.1, 0.03], [0, 0, 0], 5);
      mus(j[k + 'El'], [0, -0.09, -0.01], [0.032, 0.1, 0.028], [0, 0, 0], 5);
      mus(j.neck, [s * 0.026, 0.045, 0.02], [0.014, 0.06, 0.014], [0.3, 0, s * 0.2], 5);
    }
    for (let row = 0; row < 3; row++) for (const s of [-1, 1]) mus(j.spine, [s * 0.031, 0.06 + row * 0.068, torsoR(0.06 + row * 0.068) * TORSO_SZ - 0.022], [0.027, 0.03, 0.016], [0, 0, 0], 2);
    for (const m of list) m.visible = false;
    sys.muscles = { list, named };
  }

  // ---------- nerves, vessels (root-local, standing pose) ----------
  const net = { nerves: [], arteries: [], veins: [] };
  if (network) {
    root.updateMatrixWorld(true);
    const W = (k, x = 0, y = 0, z = 0) => root.worldToLocal(j[k].localToWorld(V3(x, y, z)));
    const brainPt = W('head', 0, 0.06, -0.03);
    const curve = pts => new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const nerve = (pts) => net.nerves.push({ curve: curve(pts), d0: pts[0].distanceTo(brainPt) * 1.15 });
    nerve([W('head', 0, 0.06, -0.03), W('head', 0, 0.0, -0.035), W('neck', 0, 0.03, -0.03), W('chest', 0, 0.32, -0.065), W('chest', 0, 0.12, -0.075), W('spine', 0, 0.1, -0.07), W('spine', 0, -0.05, -0.065), W('pelvis', 0, -0.03, -0.05)]);
    for (const k of ['l', 'r']) {
      const s = k === 'l' ? 1 : -1;
      nerve([W('chest', 0, 0.3, -0.065), W('chest', s * 0.12, 0.27, -0.03), W(k + 'Sh', 0, -0.02, 0.01), W(k + 'Sh', 0, -0.16, 0.02), W(k + 'El', 0, -0.01, 0.015), W(k + 'El', 0, -0.14, 0.015), W(k + 'Wr', 0, -0.03, 0.01), W(k + 'Wr', 0, -0.1, 0.03)]);
      nerve([W('pelvis', s * 0.02, -0.03, -0.05), W(k + 'Hip', -s * 0.01, -0.04, -0.02), W(k + 'Hip', 0, -0.22, -0.03), W(k + 'Kn', 0, -0.01, -0.03), W(k + 'Kn', 0, -0.22, -0.025), W(k + 'An', 0, -0.02, 0), W(k + 'An', 0, -0.05, 0.11)]);
      for (let i = 0; i < 4; i++) { // rib nerves
        const yl = 0.27 - i * 0.05, R = torsoR(yl + 0.2) * 0.9;
        const pts = [];
        for (let a = 0; a <= 6; a++) pts.push(W('chest', s * Math.sin(a * 0.42) * R * TORSO_SX, yl - a * 0.006, -Math.cos(a * 0.42) * R * TORSO_SZ));
        nerve(pts);
      }
      nerve([W('head', 0, 0.02, -0.02), W('head', s * 0.04, 0.06, 0.05), W('head', s * 0.035, 0.105, 0.07)]);
    }
    const heartPt = W('spine', 0.02, 0.37, 0.04);
    const art = (pts) => net.arteries.push({ curve: curve(pts), d0: pts[0].distanceTo(heartPt) * 1.1 });
    const vein = (pts) => net.veins.push({ curve: curve(pts), d0: pts[0].distanceTo(heartPt) * 1.1 });
    const arch = [W('spine', 0.01, 0.4, 0.04), W('spine', 0.0, 0.46, 0.03), W('spine', 0.03, 0.47, -0.01), W('spine', 0.03, 0.42, -0.04)];
    art([...arch, W('spine', 0.015, 0.25, -0.035), W('spine', 0.01, 0.05, -0.03), W('pelvis', 0, 0.0, -0.02)]);
    for (const k of ['l', 'r']) {
      const s = k === 'l' ? 1 : -1, o = 0.012 * s;
      art([W('spine', 0.0, 0.46, 0.03), W('neck', s * 0.025, 0.02, 0.02), W('neck', s * 0.03, 0.1, 0.02), W('head', s * 0.05, 0.08, 0.02), W('head', s * 0.04, 0.16, 0.02)]);
      vein([W('spine', -0.025, 0.46, 0.02), W('neck', s * 0.04, 0.02, 0.0), W('neck', s * 0.042, 0.1, 0.0), W('head', s * 0.06, 0.08, 0.0), W('head', s * 0.05, 0.16, -0.02)]);
      art([W('spine', 0.02, 0.47, 0.0), W('chest', s * 0.14, 0.27, 0.01), W(k + 'Sh', 0, -0.03, 0.02), W(k + 'Sh', 0.0, -0.18, 0.028), W(k + 'El', 0, -0.02, 0.02), W(k + 'El', 0.0, -0.15, 0.022), W(k + 'Wr', 0, -0.04, 0.02), W(k + 'Wr', 0, -0.09, 0.03)]);
      vein([W('spine', -0.02, 0.46, 0.01), W('chest', s * 0.15, 0.25, -0.01), W(k + 'Sh', o, -0.03, -0.02), W(k + 'Sh', o, -0.18, -0.022), W(k + 'El', o, -0.02, -0.02), W(k + 'El', o, -0.15, -0.02), W(k + 'Wr', o, -0.04, -0.01)]);
      art([W('pelvis', 0, 0.0, -0.02), W('pelvis', s * 0.06, -0.05, 0.02), W(k + 'Hip', 0, -0.05, 0.03), W(k + 'Hip', 0, -0.25, 0.03), W(k + 'Kn', 0, -0.02, -0.02), W(k + 'Kn', 0, -0.25, -0.02), W(k + 'An', 0, -0.03, 0.02), W(k + 'An', 0, -0.05, 0.12)]);
      vein([W('spine', -0.02, 0.0, -0.025), W('pelvis', s * 0.07, -0.05, 0.0), W(k + 'Hip', o, -0.05, 0.01), W(k + 'Hip', o, -0.25, 0.01), W(k + 'Kn', o, -0.02, -0.035), W(k + 'Kn', o, -0.25, -0.035), W(k + 'An', o, -0.03, 0.0)]);
    }
    vein([heartPt, W('spine', -0.02, 0.3, -0.02), W('spine', -0.02, 0.0, -0.025)]);
  }
  const netGroup = new THREE.Group(); root.add(netGroup);
  const tubeOf = (list, r, color) => list.map(n => {
    const g = new THREE.TubeGeometry(n.curve, 64, r, 6, false);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.userData.len = n.curve.getLength(); n.mesh = m; n.len = m.userData.len; m.renderOrder = 5; netGroup.add(m); return m;
  });
  tubeOf(net.nerves, 0.0028, 0xffd35a);
  tubeOf(net.arteries, 0.0042, 0xff3040);
  tubeOf(net.veins, 0.0036, 0x3d7bff);
  // capillary fuzz around the main vessels
  {
    const r = rng(19), segs = [], cols = [];
    for (const [list, col] of [[net.arteries, [1, 0.15, 0.2]], [net.veins, [0.2, 0.4, 1]]]) for (const n of list) {
      for (let i = 0; i < Math.round(n.len * 140); i++) {
        let p = n.curve.getPointAt(r());
        let d = V3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
        for (let s = 0; s < 3; s++) {
          const q = p.clone().addScaledVector(d, 0.012 + r() * 0.02);
          segs.push(p.x, p.y, p.z, q.x, q.y, q.z); cols.push(...col, ...col);
          p = q; d.add(V3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.2)).normalize();
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    net.capMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    net.caps = new THREE.LineSegments(g, net.capMat); net.caps.renderOrder = 5; netGroup.add(net.caps);
  }
  const pulses = glowPoints(900); netGroup.add(pulses);
  // nerves: k = brightness, reach = metres from the brain the signal has spread, sig = signal speed
  function setNetwork({ nerves = 0, arteries = 0, veins = 0, caps = 0, reach = 9, t = 0, nervePulse = 0, bloodPulse = 0, speed = 1.2, bloodSpeed = 0.5 } = {}) {
    pulses.begin();
    for (const n of net.nerves) {
      const vis = clamp((reach - n.d0) / n.len);
      n.mesh.visible = nerves > 0.001 && vis > 0;
      n.mesh.material.color.setRGB(1.0 * nerves, 0.78 * nerves, 0.25 * nerves);
      n.mesh.geometry.setDrawRange(0, Math.round(vis * 64) * 36);
      if (nervePulse > 0) for (let m = 0; m < 12; m++) {
        const d = (t - m * 0.33) * speed - n.d0;
        if (d < 0 || d > n.len * vis) continue;
        const p = n.curve.getPointAt(d / n.len);
        pulses.put(p, 3 * nervePulse, 2.6 * nervePulse, 1.2 * nervePulse, 0.02);
      }
    }
    for (const [list, k, col, dir] of [[net.arteries, arteries, [1, 0.12, 0.16], 1], [net.veins, veins, [0.18, 0.38, 1], -1]]) for (const n of list) {
      const vis = clamp((reach - n.d0) / n.len);
      n.mesh.visible = k > 0.001 && vis > 0;
      n.mesh.material.color.setRGB(col[0] * k * 1.4, col[1] * k * 1.4, col[2] * k * 1.4);
      n.mesh.geometry.setDrawRange(0, Math.round(vis * 64) * 36);
      if (bloodPulse > 0) for (let m = 0; m < 6; m++) {
        let u = fract(t * bloodSpeed / n.len * (n.len > 0.5 ? 1.6 : 1) + m / 6);
        if (dir < 0) u = 1 - u;
        if (u > vis) continue;
        const p = n.curve.getPointAt(u);
        pulses.put(p, col[0] * 3 * bloodPulse, col[1] * 3 * bloodPulse, col[2] * 3 * bloodPulse, 0.016);
      }
    }
    net.capMat.opacity = caps;
    net.caps.visible = caps > 0.001;
    pulses.end();
  }
  setNetwork();

  // ---------- cells: glowing points inside the body, ordered outward from the heart ----------
  let cells = null;
  function makeCells(N = 6000) {
    root.updateMatrixWorld(true);
    const r = rng(33);
    const src = [];
    let total = 0;
    for (const m of skin) {
      if (m.material.color.getHex() === 0xf2eee8) continue;
      m.geometry.computeBoundingSphere();
      if (m.geometry.boundingSphere.radius * Math.max(m.scale.x, m.scale.y, m.scale.z) < 0.03) continue;
      const smp = new MeshSurfaceSampler(new THREE.Mesh(m.geometry)).build();
      const sc = new THREE.Vector3(); m.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), sc);
      const area = smp.distribution[smp.distribution.length - 1] * sc.x * sc.y;
      src.push({ m, smp, area }); total += area;
    }
    const heartW = root.worldToLocal(j.spine.localToWorld(V3(0.02, 0.36, 0.04)));
    const pts = [];
    const P = new THREE.Vector3(), Nn = new THREE.Vector3();
    const nm = new THREE.Matrix3();
    for (let i = 0; i < N; i++) {
      let x = r() * total, s = src[0];
      for (const c of src) { if (x < c.area) { s = c; break; } x -= c.area; }
      s.smp.sample(P, Nn);
      P.applyMatrix4(s.m.matrixWorld); nm.getNormalMatrix(s.m.matrixWorld); Nn.applyMatrix3(nm).normalize();
      P.addScaledVector(Nn, -(0.004 + r() * 0.03));
      const q = root.worldToLocal(P.clone());
      pts.push({ p: q, d: q.distanceTo(heartW) + r() * 0.25, hue: r(), tw: r() * 6.28, sz: 0.6 + r() * 0.8 });
    }
    pts.sort((a, b) => a.d - b.d);
    const gp = glowPoints(N); root.add(gp);
    cells = { pts, gp };
    return cells;
  }
  // grow: 0..1 how many exist (exponential), k brightness
  function setCells(t, grow, k = 1, size = 0.016) {
    if (!cells) makeCells();
    const { pts, gp } = cells;
    gp.begin();
    const N = pts.length;
    const nVis = grow <= 0 ? 0 : Math.min(N, Math.pow(2, grow * Math.log2(N)));
    for (let i = 0; i < nVis; i++) {
      const c = pts[i];
      const age = clamp(nVis - i);  // newest cells fade in
      const tw = 0.75 + 0.25 * Math.sin(t * 3 + c.tw);
      const b = k * age * tw;
      const col = c.hue < 0.55 ? [0.45, 1.0, 1.4] : c.hue < 0.85 ? [1.5, 1.05, 0.4] : [1.5, 0.45, 0.9];
      gp.put(c.p, col[0] * b, col[1] * b, col[2] * b, size * c.sz * (0.6 + 0.4 * age));
    }
    gp.end();
  }

  function glow(name, v) {
    const s = sys[name]; if (!s) return;
    for (const m of s.mats || []) m.emissiveIntensity = v;
  }
  function show(name, v) {
    const s = sys[name]; if (!s) return;
    if (s.group) s.group.visible = v;
    if (s.mesh) { s.mesh.visible = v; s.eso.visible = v; }
    if (s.bones) for (const b of s.bones) b.visible = v;
  }
  // muscles: grow 0..1 (staggered by body region), bulge for the curl
  function setMuscles(grow, k = 1) {
    if (!sys.muscles) return;
    for (const m of sys.muscles.list) {
      const a = clamp(grow * 7 - m.userData.order);
      m.visible = a > 0.01;
      const b = m.userData.base, e = 0.55 + 0.45 * a;
      m.scale.set(b[0] * e, b[1] * e, b[2] * e);
      m.material.opacity = a;
      m.material.emissiveIntensity = 0.15 * k;
    }
  }
  function heartBeat(t, bpm = 75) {
    const ph = fract(t * bpm / 60);
    const lub = Math.exp(-(((ph - 0.05) / 0.05) ** 2)), dub = 0.6 * Math.exp(-(((ph - 0.3) / 0.05) ** 2));
    return lub + dub;
  }
  function setHeart(t, bpm = 75, glowAmt = 0) {
    if (!sys.heart) return 0;
    const b = heartBeat(t, bpm);
    sys.heart.group.scale.setScalar(1 + 0.11 * b);
    for (const m of sys.heart.mats) m.emissiveIntensity = glowAmt * (0.4 + 1.2 * b);
    return b;
  }
  function breathe(v) { // 0 = exhaled, 1 = full
    if (!sys.lungs) return;
    for (const l of sys.lungs.lobes) l.scale.set(1 + 0.12 * v, 1 + 0.09 * v, 1 + 0.12 * v);
  }
  // world position helper for shots
  const W = (k, x = 0, y = 0, z = 0) => { root.updateMatrixWorld(true); return j[k].localToWorld(V3(x, y, z)); };

  // start hidden: shots switch on what they need
  for (const k of ['brain', 'heart', 'lungs', 'stomach', 'intestines', 'skeleton']) show(k, false);
  return { human, root, j, skin, shells, face, sys, net, setXray, blink, smile, setNetwork, setCells, glow, show, setMuscles, setHeart, heartBeat, breathe, W };
}

// walk cycle pose, phase in radians
export function walkPose(ph, amp = 1) {
  const s = Math.sin(ph), c = Math.cos(ph);
  return {
    lHip: [-0.42 * s * amp, 0, 0.05], rHip: [0.42 * s * amp, 0, -0.05],
    lKn: [(0.08 + 0.75 * Math.max(0, c)) * amp, 0, 0], rKn: [(0.08 + 0.75 * Math.max(0, -c)) * amp, 0, 0],
    lAn: [0.12 * s * amp, 0, -0.05], rAn: [-0.12 * s * amp, 0, 0.05],
    lSh: [0.38 * s * amp, 0, 0.12], rSh: [-0.38 * s * amp, 0, -0.12],
    lEl: [-0.3 - 0.15 * Math.max(0, -s) * amp, 0, 0], rEl: [-0.3 - 0.15 * Math.max(0, s) * amp, 0, 0],
    spine: [0.03, 0.06 * s * amp, 0], chest: [0, -0.1 * s * amp, 0], neck: [0, 0.04 * s * amp, 0],
    drop: -0.02 - 0.02 * Math.abs(c) * amp,
  };
}

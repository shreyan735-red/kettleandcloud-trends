// Set pieces for the body short: race car, Earth, alveoli + blood cells, acid + coin, villi, dumbbell, labels.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { materials } from './materials.js';
import { rng } from './textures.js';
import { V3, fbm, noise3, varTube, glowPoints, fresnelMat } from './anatomy.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const fract = x => x - Math.floor(x);
const shadow = o => { o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };

// ---------- text label sprite ----------
export function textSprite(text, { color = '#ffffff', size = 0.3, weight = 900, stroke = '#0b1830' } = {}) {
  const c = document.createElement('canvas'); const g = c.getContext('2d');
  const font = `${weight} 120px "Title", "Montserrat", Arial, sans-serif`;
  g.font = font; const w = Math.ceil(g.measureText(text).width) + 60;
  c.width = w; c.height = 170;
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 16; g.strokeStyle = stroke; g.lineJoin = 'round'; g.strokeText(text, w / 2, 88);
  g.fillStyle = color; g.fillText(text, w / 2, 88);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
  s.scale.set(size * w / 170, size, 1);
  return s;
}

// ---------- race car (drives along +x, origin on the ground) ----------
export function raceCar(color = 0xe0262e) {
  const M = materials();
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, metalness: 0.2 });
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf4f4f4, roughness: 0.3, clearcoat: 1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.5 });
  const tyre = new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.85 });
  const rimM = new THREE.MeshStandardMaterial({ color: 0xc9cbd0, metalness: 0.9, roughness: 0.3 });
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.11, 0.26, 3, 0.04), paint); body.position.set(-0.02, 0.15, 0); g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.5, 4, 1), paint); nose.rotation.z = -Math.PI / 2; nose.rotation.x = Math.PI / 4; nose.scale.set(1, 1, 0.55); nose.position.set(0.68, 0.13, 0); g.add(nose);
  const stripe = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.02, 0.08, 2, 0.008), white); stripe.position.set(0.0, 0.212, 0); g.add(stripe);
  for (const s of [-1, 1]) { const pod = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.1, 0.12, 3, 0.04), paint); pod.position.set(-0.08, 0.13, s * 0.17); g.add(pod); }
  const cock = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), dark); cock.scale.set(1.4, 0.7, 0.8); cock.position.set(-0.05, 0.2, 0); g.add(cock);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.055, 24, 16), new THREE.MeshPhysicalMaterial({ color: 0xffd12a, roughness: 0.2, clearcoat: 1 })); helmet.position.set(-0.07, 0.27, 0); g.add(helmet);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.056, 24, 12, -0.9, 1.8, 1.2, 0.5), dark); visor.position.copy(helmet.position); visor.rotation.y = Math.PI / 2; g.add(visor);
  const fw = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.02, 0.56, 2, 0.008), white); fw.position.set(0.86, 0.07, 0); g.add(fw);
  const rw = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.02, 0.46, 2, 0.008), paint); rw.position.set(-0.55, 0.36, 0); rw.rotation.z = 0.15; g.add(rw);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.012), dark); p.position.set(-0.53, 0.27, s * 0.12); g.add(p); }
  const wheels = [];
  for (const [x, rr] of [[0.5, 0.1], [-0.42, 0.12]]) for (const s of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(x, rr, s * 0.25); g.add(w);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, 0.12, 32), tyre); t.rotation.x = Math.PI / 2; w.add(t);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(rr * 0.55, rr * 0.55, 0.125, 6), rimM); r.rotation.x = Math.PI / 2; w.add(r);
    w.userData.r = rr; wheels.push(w);
  }
  g.roll = d => { for (const w of wheels) w.rotation.z = -d / w.userData.r; };
  return shadow(g);
}
export function roadTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#4a4d53'; g.fillRect(0, 0, 512, 512);
  const r = rng(4);
  for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.12})`; g.fillRect(r() * 512, r() * 512, 2, 2); }
  g.fillStyle = '#f2f2f2'; g.fillRect(0, 250, 300, 12);                      // dashed centre line
  for (let x = 0; x < 512; x += 64) { g.fillStyle = (x / 64) % 2 ? '#e8e8e8' : '#d9262c'; g.fillRect(x, 0, 64, 36); g.fillRect(x, 476, 64, 36); } // kerbs
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ---------- Earth ----------
export function earth() {
  const W = 1024, H = 512;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  const cc = document.createElement('canvas'); cc.width = W; cc.height = H; const gc = cc.getContext('2d');
  const ci = gc.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const lon = (x / W) * Math.PI * 2, lat = (0.5 - y / H) * Math.PI;
    const dx = Math.cos(lat) * Math.cos(lon), dy = Math.sin(lat), dz = Math.cos(lat) * Math.sin(lon);
    const n = fbm(dx * 1.8 + 5, dy * 1.8, dz * 1.8, 5);
    const ice = Math.abs(lat) > 1.25;
    const land = n > 0.53;
    let col;
    if (ice) col = [235, 242, 250];
    else if (land) { const h = (n - 0.53) * 6; col = [70 + h * 90, 140 + h * 40 - (Math.abs(lat) < 0.4 ? 30 : 0), 60 + h * 20]; if (Math.abs(lat) < 0.45 && fbm(dx * 4, dy * 4, dz * 4, 3) > 0.55) col = [200, 170, 100]; }
    else { const d = clamp((0.53 - n) * 5); col = [20 + 30 * (1 - d), 90 + 50 * (1 - d), 170 + 40 * (1 - d)]; }
    const i = (y * W + x) * 4;
    img.data[i] = col[0]; img.data[i + 1] = col[1]; img.data[i + 2] = col[2]; img.data[i + 3] = 255;
    const cl = clamp((fbm(dx * 3 + 11, dy * 3, dz * 3, 4) - 0.52) * 4);
    ci.data[i] = ci.data[i + 1] = ci.data[i + 2] = 255; ci.data[i + 3] = cl * 230;
  }
  g.putImageData(img, 0, 0); gc.putImageData(ci, 0, 0);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const ctex = new THREE.CanvasTexture(cc); ctex.colorSpace = THREE.SRGBColorSpace;
  const grp = new THREE.Group();
  const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, metalness: 0 }));
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.012, 96, 64), new THREE.MeshStandardMaterial({ map: ctex, transparent: true, depthWrite: false, roughness: 1 }));
  const atm = new THREE.Mesh(new THREE.SphereGeometry(1.05, 64, 48), fresnelMat(0x5aa8ff, { power: 3, base: 0.0, gain: 1.4 }));
  atm.material.uniforms.uOp.value = 1;
  grp.add(planet, clouds, atm);
  grp.planet = planet; grp.clouds = clouds;
  return grp;
}
export function stars(n = 1500, R = 60) {
  const gp = glowPoints(n);
  const r = rng(8);
  gp.begin();
  for (let i = 0; i < n; i++) {
    const d = V3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(R);
    const b = 0.3 + r() * r() * 1.6;
    gp.put(d, b, b, b * 1.1, 0.12 + r() * 0.18);
  }
  gp.end();
  return gp;
}

// ---------- red blood cell (biconcave disc, axis +y) ----------
export function rbcGeometry(R = 0.03) {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const x = (i / 24) * R;
    const q = x / R;
    const h = R * (0.08 + 0.42 * q * q - 0.28 * q ** 4) * Math.sqrt(Math.max(0, 1 - q * q)) + R * 0.02;
    pts.push(new THREE.Vector2(x, h));
  }
  const top = pts, bot = pts.slice().reverse().map(p => new THREE.Vector2(p.x, -p.y));
  const g = new THREE.LatheGeometry([...bot, ...top.slice(1)].map(p => new THREE.Vector2(Math.max(p.x, 0.0001), p.y)), 40);
  g.computeVertexNormals();
  return g;
}

// ---------- alveoli + capillary ----------
// mode 'o2': blue oxygen leaves the air sacs and enters the passing red cells (which brighten)
// mode 'co2': grey waste leaves the red cells, enters the sacs and goes up and out
export function alveoliScene() {
  const r = rng(12);
  const grp = new THREE.Group();
  const sacMat = new THREE.MeshPhysicalMaterial({ color: 0xf4a6b4, roughness: 0.35, clearcoat: 0.6, sheen: 1, sheenColor: new THREE.Color(0xffd6de), transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, emissive: 0xff8aa8, emissiveIntensity: 0.12 });
  // bronchiole from the top, branching to sacs
  const bron = new THREE.Mesh(varTube([V3(0, 0.9, -0.1), V3(0.02, 0.55, -0.05), V3(0, 0.3, 0)], u => 0.06 - 0.02 * u, { tubular: 40, radial: 16 }), sacMat);
  grp.add(bron);
  const sacs = [];
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, e = (r() - 0.35) * 1.4;
    const c = V3(Math.cos(a) * Math.cos(e) * 0.2, 0.18 + Math.sin(e) * 0.18, Math.sin(a) * Math.cos(e) * 0.2);
    const rad = 0.075 + r() * 0.03;
    const m = new THREE.Mesh(new THREE.SphereGeometry(rad, 32, 24), sacMat); m.position.copy(c); grp.add(m);
    sacs.push({ c, rad });
  }
  // capillary wrapping round the cluster, in front
  const capPts = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14, a = -1.9 + u * 3.8;
    capPts.push(V3(Math.sin(a) * 0.33, 0.48 - u * 0.5 + Math.sin(u * 9) * 0.03, Math.cos(a) * 0.3 + 0.02));
  }
  const capCurve = new THREE.CatmullRomCurve3(capPts, false, 'centripetal');
  const capMat = new THREE.MeshPhysicalMaterial({ color: 0xd8344a, roughness: 0.3, clearcoat: 0.8, transparent: true, opacity: 0.42, depthWrite: false, emissive: 0xff2040, emissiveIntensity: 0.25, side: THREE.DoubleSide });
  grp.add(new THREE.Mesh(varTube(capCurve, 0.045, { tubular: 160, radial: 20 }), capMat));
  const rbcGeo = rbcGeometry(0.028);
  const cells = [];
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(rbcGeo, new THREE.MeshPhysicalMaterial({ color: 0x6a1020, roughness: 0.35, clearcoat: 0.7, emissive: 0x400008, emissiveIntensity: 0.3 }));
    m.userData = { ph: i / 18, spin: r() * 6, wob: r() * 6 };
    grp.add(m); cells.push(m);
  }
  const gas = glowPoints(260); grp.add(gas);
  const gasR = rng(3);
  const parts = [];
  for (let i = 0; i < 130; i++) parts.push({ s: sacs[Math.floor(gasR() * sacs.length)], off: V3(gasR() - 0.5, gasR() - 0.5, gasR() - 0.5).multiplyScalar(0.08), u: gasR(), ph: gasR(), sp: 0.5 + gasR() * 0.6 });
  const dark = new THREE.Color(0x4a0a1a), bright = new THREE.Color(0xff2a3a), mixc = new THREE.Color();
  grp.update = (t, mode = 'o2') => {
    for (const c of cells) {
      const u = fract(c.userData.ph + t * 0.16);
      const p = capCurve.getPointAt(u);
      c.position.copy(p).add(V3(Math.sin(t * 2 + c.userData.wob) * 0.012, Math.cos(t * 1.7 + c.userData.wob) * 0.012, 0));
      const tan = capCurve.getTangentAt(u);
      c.quaternion.setFromUnitVectors(V3(0, 1, 0), tan);
      c.rotateY(c.userData.spin + t * 1.5); c.rotateX(0.6);
      const k = mode === 'o2' ? clamp((u - 0.15) / 0.6) : 1 - clamp((u - 0.15) / 0.6);
      mixc.copy(dark).lerp(bright, k); c.material.color.copy(mixc);
      c.material.emissive.setRGB(0.5 * k, 0.02, 0.04); c.material.emissiveIntensity = 0.4 + 0.8 * k;
    }
    gas.begin();
    for (const q of parts) {
      const life = fract(q.ph + t * 0.5 * q.sp);
      const inSac = q.s.c.clone().add(q.off);
      const cap = capCurve.getPointAt(clamp(q.u * 0.8 + 0.1));
      let p, b = Math.sin(life * Math.PI);
      if (mode === 'o2') p = inSac.clone().lerp(cap, life * life);
      else { p = life < 0.6 ? cap.clone().lerp(inSac, life / 0.6) : inSac.clone().lerp(V3(0.02, 0.95, -0.05), (life - 0.6) / 0.4); }
      if (mode === 'o2') gas.put(p, 0.4 * b, 1.1 * b, 2.6 * b, 0.022);
      else gas.put(p, 1.0 * b, 1.0 * b, 1.05 * b, 0.026);
    }
    gas.end();
  };
  return grp;
}

// ---------- acid pool + dissolving coin ----------
export function acidPool() {
  const grp = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec3 vW; varying vec3 vN; uniform float uTime;
      void main(){ vec3 p = position; p.z += 0.004*sin(p.x*30.0+uTime*2.0)*cos(p.y*26.0-uTime*1.7);
        vec4 w = modelMatrix*vec4(p,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vW; varying vec3 vN; uniform float uTime;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec2 q = vW.xz*9.0;
        float c = n(q + vec2(uTime*0.6, uTime*0.3)) + n(q*2.1 - vec2(uTime*0.4, -uTime*0.5))*0.5;
        float ca = pow(smoothstep(0.75, 1.3, c), 2.0);
        vec3 V = normalize(cameraPosition - vW);
        float fr = pow(1.0 - max(0.0, dot(V, vec3(0,1,0))), 3.0);
        vec3 col = mix(vec3(0.05,0.32,0.04), vec3(0.35,0.85,0.2), ca) + fr*vec3(0.15,0.4,0.18);
        gl_FragColor = vec4(col, 0.42 + 0.3*fr);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(4, 4, 160, 160), mat); surf.rotation.x = -Math.PI / 2; surf.renderOrder = 3; grp.add(surf);
  const deep = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ color: 0x0f3a0a })); deep.rotation.x = -Math.PI / 2; deep.position.y = -0.35; grp.add(deep);
  // copper-zinc coin with a noise alpha map: raising alphaTest eats it away
  const ac = document.createElement('canvas'); ac.width = ac.height = 256; const ag = ac.getContext('2d'); const im = ag.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const v = fbm(x / 28, y / 28, 3.3, 4); const d = Math.hypot(x - 128, y - 128) / 128; const a = clamp(v * 1.15 - d * 0.35 + 0.15) * 255; const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = a; im.data[i + 3] = 255; }
  ag.putImageData(im, 0, 0);
  const at = new THREE.CanvasTexture(ac);
  const M = materials();
  const coinMat = M.copper.clone(); coinMat.alphaMap = at; coinMat.alphaTest = 0.001; coinMat.side = THREE.DoubleSide;
  coinMat.emissive = new THREE.Color(0x30ff40); coinMat.emissiveIntensity = 0;
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.01, 64), coinMat); coin.castShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.004, 8, 64), coinMat); rim.rotation.x = Math.PI / 2; coin.add(rim);
  grp.add(coin);
  const bub = glowPoints(500); grp.add(bub);
  const r = rng(21); const B = [];
  for (let i = 0; i < 260; i++) B.push({ x: (r() - 0.5) * 1.6, z: (r() - 0.5) * 1.6, ph: r(), sp: 0.4 + r() * 0.8, s: i < 90 ? 0.004 + r() * 0.007 : 0.008 + r() * 0.016, near: i < 90 });
  grp.update = (t, { coinY = 0, dissolve = 0, coinPos = V3(0, 0, 0) } = {}) => {
    mat.uniforms.uTime.value = t;
    coin.position.set(coinPos.x, coinY, coinPos.z); coin.rotation.set(0.35 + Math.sin(t * 0.8) * 0.08, t * 0.3, 0.2);
    coinMat.alphaTest = 0.001 + dissolve * 0.92;
    coinMat.emissiveIntensity = dissolve * 0.6;
    coin.scale.setScalar(1 - dissolve * 0.25);
    bub.begin();
    for (const b of B) {
      const life = fract(b.ph + t * b.sp);
      let x = b.x, z = b.z, y0 = -0.3, y1 = 0.0;
      if (b.near) { const k = coinY < 0 ? 1 : 0; if (!k) continue; x = coinPos.x + b.x * 0.09; z = coinPos.z + b.z * 0.09; y0 = coinY; y1 = 0.0; }
      const y = y0 + (y1 - y0) * life;
      const a = Math.sin(life * Math.PI) * (b.near ? 0.5 + 0.4 * dissolve : 0.35);
      bub.put(V3(x + Math.sin(t * 5 + b.ph * 9) * 0.006, y, z), 0.7 * a, 1.6 * a, 0.7 * a, b.s);
    }
    bub.end();
  };
  return grp;
}

// ---------- villi bed ----------
export function villiBed() {
  const grp = new THREE.Group();
  const r = rng(31);
  const floorMat = new THREE.MeshPhysicalMaterial({ color: 0xd9707e, roughness: 0.45, clearcoat: 0.5, sheen: 0.8, sheenColor: new THREE.Color(0xffc0c8) });
  const fg = new THREE.PlaneGeometry(3, 3, 80, 80);
  { const p = fg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.04 * Math.sin(p.getX(i) * 6) * Math.cos(p.getY(i) * 5)); fg.computeVertexNormals(); }
  const floor = new THREE.Mesh(fg, floorMat); floor.rotation.x = -Math.PI / 2; grp.add(floor);
  const vg = new THREE.CapsuleGeometry(0.03, 0.2, 6, 14); vg.translate(0, 0.13, 0);
  const vm = new THREE.MeshPhysicalMaterial({ color: 0xf29aa6, roughness: 0.35, clearcoat: 0.6, sheen: 1, sheenColor: new THREE.Color(0xffd8dd), emissive: 0xffb030, emissiveIntensity: 1 });
  const N = 170;
  const inst = new THREE.InstancedMesh(vg, vm, N);
  const V = [];
  for (let i = 0; i < N; i++) {
    const x = (r() - 0.5) * 2.2, z = (r() - 0.5) * 2.2;
    const y = 0.04 * Math.sin(x * 6) * Math.cos(-z * 5);
    V.push({ x, y, z, s: 0.8 + r() * 0.45, ph: r() * 6, lean: r() * 6 });
  }
  grp.add(inst);
  const cols = new Float32Array(N * 3); inst.instanceColor = new THREE.InstancedBufferAttribute(cols, 3);
  const nut = glowPoints(300); grp.add(nut);
  const NP = []; for (let i = 0; i < 150; i++) NP.push({ v: Math.floor(r() * N), ph: r(), sp: 0.35 + r() * 0.4, off: V3((r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4) });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), P = new THREE.Vector3();
  const absorbed = new Float32Array(N);
  grp.update = (t, k = 1) => {
    absorbed.fill(0);
    nut.begin();
    for (const n of NP) {
      const life = fract(n.ph + t * n.sp);
      const v = V[n.v];
      const tip = V3(v.x, v.y + 0.26 * v.s, v.z);
      let p, b;
      if (life < 0.6) { p = tip.clone().add(n.off.clone().multiplyScalar(1 - life / 0.6)).add(V3(0, 0.35 * (1 - life / 0.6), 0)); b = Math.min(1, life * 5); }
      else { const d = (life - 0.6) / 0.4; p = V3(v.x, v.y + 0.26 * v.s * (1 - d), v.z); b = 1 - d * 0.6; absorbed[n.v] = Math.max(absorbed[n.v], 1 - d); }
      nut.put(p, 2.2 * b * k, 1.5 * b * k, 0.35 * b * k, 0.03);
    }
    nut.end();
    for (let i = 0; i < N; i++) {
      const v = V[i];
      e.set(Math.sin(t * 1.3 + v.ph) * 0.12 + Math.cos(v.lean) * 0.12, 0, Math.cos(t * 1.1 + v.ph) * 0.12 + Math.sin(v.lean) * 0.12);
      q.setFromEuler(e); sc.set(v.s, v.s, v.s); P.set(v.x, v.y, v.z);
      m4.compose(P, q, sc); inst.setMatrixAt(i, m4);
      const a = absorbed[i] * k;
      cols[i * 3] = 1; cols[i * 3 + 1] = 1 - 0.1 * a; cols[i * 3 + 2] = 1 - 0.4 * a;
    }
    inst.instanceMatrix.needsUpdate = true; inst.instanceColor.needsUpdate = true;
    vm.emissiveIntensity = 0.0;
  };
  return grp;
}

// ---------- food bits, dumbbell ----------
export function foodBits(n = 7) {
  const r = rng(9);
  const cols = [0xd8262e, 0xf4e3b0, 0x6fbf3a, 0xf2c23a, 0x9b5a2a];
  const list = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new RoundedBoxGeometry(0.022 + r() * 0.012, 0.018 + r() * 0.01, 0.02 + r() * 0.01, 2, 0.006), new THREE.MeshPhysicalMaterial({ color: cols[i % cols.length], roughness: 0.4, clearcoat: 0.5, emissive: cols[i % cols.length], emissiveIntensity: 0.25 }));
    m.userData = { delay: i * 0.17 + r() * 0.08, spin: r() * 6, land: V3((r() - 0.5) * 0.05, 0, (r() - 0.5) * 0.02) };
    list.push(m);
  }
  return list;
}
export function dumbbell() {
  const M = materials();
  const g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.26, 16), M.steelBright); bar.rotation.z = Math.PI / 2; g.add(bar);
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.055 - i * 0.008, 0.055 - i * 0.008, 0.025, 6), M.gunDark);
    p.rotation.z = Math.PI / 2; p.position.x = s * (0.09 + i * 0.026); g.add(p);
  }
  return shadow(g);
}

// "Your Body: The Machine You Live In": 23 shots timed to audio/vo.wav (Kokoro am_michael, 1.05x)
import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { lerpPose } from './human.js';
import { glowSprite, streak } from './props.js';
import { rng } from './textures.js';
import { kf, lerp, smooth, easeOut, easeIn, easeInOut, range, clamp, V, cam, place, shake } from './anim.js';
import { makeBody, stage, setSky, PAL, walkPose, STAND, glowPoints, V3, varTube } from './anatomy.js';
import { raceCar, roadTexture, earth, stars, alveoliScene, acidPool, villiBed, foodBits, dumbbell, textSprite } from './extras.js';

export const DURATION = 59.15;

// [start, text, end?]
export const CAPTIONS = [
  [0.00, 'Right now'], [0.80, 'about 37 trillion'], [2.40, 'cells'], [2.80, 'are working'], [3.36, 'for you'],
  [4.08, "and you didn't"], [4.64, 'even ask'], [5.12, 'them to'],
  [5.84, 'It starts'], [6.32, 'with your brain'], [7.36, 'About 86 billion'], [8.72, 'neurons'], [9.52, 'fire'],
  [10.00, 'electrical signals'], [11.28, 'that travel'], [12.00, 'through your nerves'], [13.04, 'faster than'], [13.76, 'a race car'],
  [14.80, 'Every thought'], [15.60, 'blink'], [16.08, 'and heartbeat'], [16.72, 'is managed'], [17.28, 'from here'],
  [17.92, 'Your heart beats'], [18.96, 'around 100,000'], [20.40, 'times a day'],
  [21.28, 'It pushes blood'], [22.16, 'through roughly'], [22.96, '60,000 miles'], [24.32, 'of vessels'],
  [25.36, 'which is enough'], [26.00, 'to circle'], [26.56, 'the Earth twice'],
  [27.68, 'Your lungs'], [28.32, 'pull in oxygen'], [29.52, 'and pass it'], [30.24, 'into that blood'],
  [31.12, 'Then they push out'], [31.84, 'carbon dioxide'], [33.44, 'the waste'], [34.00, 'your cells'], [34.56, 'leave behind'],
  [35.60, 'Food gets'], [36.16, 'broken down'], [36.88, 'by acid'], [37.68, 'strong enough'], [38.24, 'to dissolve'], [39.04, 'some metals'],
  [39.92, 'Your intestines'], [40.88, 'are about'], [41.28, '25 feet long'], [43.04, 'and they absorb'], [43.92, 'the nutrients'],
  [44.64, 'your cells'], [45.20, 'run on'],
  [45.84, 'Your 206 bones'], [47.36, 'hold you up'], [48.08, 'More than 600'], [49.04, 'muscles'], [49.52, 'pull on them'],
  [50.40, 'so you can'], [51.04, 'walk'], [51.68, 'lift'], [52.08, 'and smile'],
  [52.96, 'Every part'], [53.52, 'does its own job'], [54.96, 'but none of them'], [55.68, 'works alone'],
  [56.64, "You're not"], [57.04, 'one thing', 57.62],
];
// [start, end, html, pop]: the on-screen lines from the brief
export const TITLES = [
  [0.80, 5.84, '<b>37 trillion</b> cells'],
  [5.84, 17.92, 'Brain = <b>control center</b>'],
  [17.92, 27.68, '<b>100,000</b> beats a day'],
  [27.68, 35.60, '<b>Oxygen in.</b> Waste out.'],
  [39.92, 45.84, '<b>25 feet</b> of intestines'],
  [45.84, 48.08, '<b>206</b> bones'],
  [48.08, 52.96, '<b>206</b> bones <span class="sep">|</span> <b>600+</b> muscles', false],
  [57.68, 59.15, "You're a <b>team.</b>"],
];
// [fadeInStart, fullStart, fullEnd, fadeOutEnd] to black: one dip into the payoff
export const FADES = [[52.78, 52.9, 52.96, 53.12]];

const tri = (t, a, b, c) => t < a || t > c ? 0 : t < b ? (t - a) / (b - a) : 1 - (t - b) / (c - b);
const fract = x => x - Math.floor(x);
function xray(makeStage, opts = {}) {
  const scene = stage(makeStage, { shadowSize: 2, ...opts }, PAL.xray);
  const b = makeBody(); scene.add(b.root); b.setXray(1);
  return { scene, b };
}
const toW = (b, joint, p) => b.j[joint].localToWorld(p.clone());

// ============ 1  37 trillion cells light up and multiply ============
function sCells({ makeStage }) {
  const { scene, b } = xray(makeStage);
  b.root.rotation.y = -0.22;
  const c = cam(34);
  return {
    scene, camera: c,
    update(t) {
      b.setCells(t, range(t, 0.1, 3.4), 0.9, 0.016);
      for (const s of b.shells) s.material.uniforms.uOp.value = 0.55 + 0.45 * smooth(range(t, 0, 0.6));
      const k = easeInOut(range(t, 0, 4.0));
      const s = shake(t, 0.5);
      place(c, [lerp(0.35, 0.18, k) + s[0], lerp(1.0, 1.18, k) + s[1], lerp(4.4, 3.2, k)], [0, lerp(0.98, 1.16, k), 0]);
      return { bloom: 1.4 };
    },
  };
}

// ============ 2  "and you didn't even ask them to": shrug ============
function sShrug({ makeStage }) {
  const scene = stage(makeStage, { shadowSize: 2 });
  const b = makeBody(); scene.add(b.root); b.root.rotation.y = -0.18;
  const SHRUG = { ...STAND, lSh: [-0.1, 0, 0.38], rSh: [-0.1, 0, -0.38], lEl: [-1.35, 0.7, 0], rEl: [-1.35, -0.7, 0], spine: [-0.03, 0, 0], neck: [0, 0, 0.1], head: [-0.06, 0.05, 0.14], drop: 0.01 };
  const c = cam(34);
  return {
    scene, camera: c,
    update(t) {
      const k = smooth(range(t, 0.35, 0.75));
      b.human.setPose(lerpPose(STAND, SHRUG, k));
      b.human.setMouth(0.12 * k);
      b.blink(tri(t, 1.25, 1.33, 1.42));
      const kk = easeInOut(range(t, 0, 1.84));
      place(c, [lerp(0.5, 0.4, kk), lerp(1.5, 1.52, kk), lerp(2.5, 2.2, kk)], [0, 1.47, 0]);
      return { dof: { focus: 2.3, aperture: 0.003, maxblur: 0.006 } };
    },
  };
}

// ============ 3  "It starts with your brain": push into the head, x-ray on ============
function sHeadZoom({ makeStage }) {
  const scene = stage(makeStage, { shadowSize: 2 });
  const b = makeBody(); scene.add(b.root);
  b.show('brain', true);
  const flash = glowSprite(0xff7ab8, 0.3); flash.position.copy(b.W('head', 0, 0.112, -0.008)); scene.add(flash);
  const c = cam(34);
  return {
    scene, camera: c,
    update(t) {
      const k = smooth(range(t, 0.15, 0.85));
      b.setXray(k); setSky(scene, PAL.blue, PAL.xray, k);
      for (const s of b.shells) s.material.uniforms.uOp.value = k * 0.5;
      const lit = smooth(range(t, 0.75, 1.05));
      b.glow('brain', lit * (0.35 + 0.6 * Math.exp(-(((t - 0.95) / 0.15) ** 2))));
      flash.material.opacity = lit * 0.5 * (0.7 + 0.3 * Math.sin(t * 9)); flash.scale.setScalar(0.18 + 0.1 * lit);
      const kk = easeInOut(range(t, 0, 1.52));
      place(c, [lerp(0.08, 0.3, kk), lerp(1.42, 1.8, kk), lerp(2.0, 0.6, kk)], [0, lerp(1.42, 1.7, kk), 0]);
      return { bloom: 0.5 + 0.4 * lit };
    },
  };
}

// a firing network on the brain surface
function neuronNet(b, n = 90) {
  const brain = b.sys.brain.group, r = rng(61);
  const nodes = [];
  const P = new THREE.Vector3(), N = new THREE.Vector3();
  for (const h of b.sys.brain.hemis) {
    const s = new MeshSurfaceSampler(h).build();
    for (let i = 0; i < n / 2; i++) { s.sample(P, N); nodes.push({ p: P.clone().addScaledVector(N, 0.004).add(h.position), ph: r() * 6.28, f: 1.5 + r() * 3 }); }
  }
  const edges = [];
  for (let i = 0; i < nodes.length; i++) {
    const d = nodes.map((o, k) => [o.p.distanceTo(nodes[i].p), k]).filter(x => x[1] !== i).sort((a, b2) => a[0] - b2[0]);
    for (let e = 0; e < 3; e++) {
      const k = d[e][1]; if (k < i && e > 0) continue;
      const a = nodes[i].p, c2 = nodes[k].p;
      const mid = a.clone().add(c2).multiplyScalar(0.5); mid.multiplyScalar(1.12);
      edges.push({ curve: new THREE.QuadraticBezierCurve3(a, mid, c2), sp: 0.8 + r() * 1.6, ph: r() });
    }
  }
  const seg = [];
  for (const e of edges) { const pts = e.curve.getPoints(10); for (let i = 0; i < 10; i++) seg.push(pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
  const lm = new THREE.LineBasicMaterial({ color: new THREE.Color(0.5, 1.5, 3.0), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const lines = new THREE.LineSegments(lg, lm); lines.renderOrder = 6; brain.add(lines);
  const gp = glowPoints(nodes.length + edges.length); brain.add(gp);
  return (t, k) => {
    lm.opacity = 0.55 * k;
    gp.begin();
    for (const nd of nodes) { const f = Math.pow(Math.max(0, Math.sin(t * nd.f + nd.ph)), 14) * k; gp.put(nd.p, 1.2 * f + 0.15 * k, 2.2 * f + 0.3 * k, 3.2 * f + 0.5 * k, 0.012 + 0.012 * f); }
    for (const e of edges) { const u = fract(t * e.sp + e.ph); const p = e.curve.getPoint(u); const a = Math.sin(u * Math.PI) * k; gp.put(p, 1.6 * a, 2.6 * a, 3.0 * a, 0.007); }
    gp.end();
  };
}

// ============ 4  "About 86 billion neurons fire electrical": orbit the firing brain ============
function sNeurons({ makeStage }) {
  const { scene, b } = xray(makeStage);
  b.show('brain', true);
  const net = neuronNet(b);
  const C = b.W('head', 0, 0.112, -0.008);
  const c = cam(34);
  return {
    scene, camera: c,
    update(t) {
      const k = smooth(range(t, 0.0, 0.5));
      net(t, k);
      for (const s of b.shells) s.material.uniforms.uOp.value = 0.35;
      b.glow('brain', 0.3 + 0.35 * Math.pow(Math.max(0, Math.sin(t * 5.3)), 6));
      const kk = easeInOut(range(t, 0, 3.36));
      const a = lerp(1.25, 0.45, kk), R = lerp(0.62, 0.5, kk);
      place(c, [C.x + Math.sin(a) * R, C.y + lerp(0.2, 0.12, kk), C.z + Math.cos(a) * R], [C.x, C.y - 0.005, C.z]);
      return { dof: { focus: R, aperture: 0.008, maxblur: 0.008 }, bloom: 1.0 };
    },
  };
}

// ============ 5  "that travel through your nerves": signals race down the body ============
function sNerves({ makeStage }) {
  const { scene, b } = xray(makeStage);
  b.show('brain', true); b.glow('brain', 0.6);
  const c = cam(34);
  return {
    scene, camera: c,
    update(t) {
      b.setNetwork({ nerves: 1, reach: 0.2 + t * 1.7, t, nervePulse: 1, speed: 1.7 });
      const kk = easeInOut(range(t, 0, 2.32));
      place(c, [lerp(0.2, 0.42, kk), lerp(1.6, 1.02, kk), lerp(1.25, 3.7, kk)], [0, lerp(1.5, 0.95, kk), 0]);
      return { bloom: 1.3 };
    },
  };
}

// ============ 6  "faster than a race car": the signal overtakes the car ============
function sRace({ makeStage }) {
  const scene = stage(makeStage, { shadowSize: 3, sunDir: [-2, 6, 4] });
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x5fae4c, roughness: 0.95 }));
  grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; scene.add(grass);
  const rt = roadTexture(); rt.repeat.set(200 / 2.6, 1);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(200, 2.6), new THREE.MeshStandardMaterial({ map: rt, roughness: 0.85 }));
  road.rotation.x = -Math.PI / 2; road.position.set(60, 0.002, 0); road.receiveShadow = true; scene.add(road);
  const car = raceCar(); car.position.z = 0.35; scene.add(car);
  const nerveTube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 200, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xffd35a, emissive: 0xffb020, emissiveIntensity: 0.5, transparent: true, opacity: 0.5, roughness: 0.3 }));
  nerveTube.rotation.z = Math.PI / 2; nerveTube.position.set(60, 0.72, -0.5); scene.add(nerveTube);
  for (let i = 0; i < 40; i++) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.72, 8), new THREE.MeshStandardMaterial({ color: 0xdedede })); post.position.set(-10 + i * 2.5, 0.36, -0.5); post.castShadow = true; scene.add(post); }
  const pulse = glowSprite(0xffd84a, 0.7); scene.add(pulse);
  const core = glowSprite(0xffffff, 0.22); scene.add(core);
  const pl = new THREE.PointLight(0xffd060, 0, 3); scene.add(pl);
  const trail = streak(0xffe27a); scene.add(trail);
  const label = textSprite('NERVE SIGNAL', { color: '#ffd23f', size: 0.13 }); label.center.set(1, 0.5); scene.add(label);
  const carLabel = textSprite('RACE CAR', { color: '#ffffff', size: 0.1 }); scene.add(carLabel);
  const lines = []; for (let i = 0; i < 10; i++) { const s = streak(0xffffff); s.userData = { y: 0.3 + (i % 5) * 0.28, z: -1.2 + (i % 3) * 0.5, off: i * 1.7 }; scene.add(s); lines.push(s); }
  const c = cam(42);
  const VC = 16, VP = 19.8;
  return {
    scene, camera: c,
    update(t) {
      const cx = VC * t;
      car.position.x = cx; car.roll(cx);
      car.position.y = 0.004 * Math.sin(t * 40);
      const px = -3.4 + VP * t;
      pulse.position.set(px, 0.72, -0.5); core.position.copy(pulse.position);
      pulse.scale.setScalar(0.75 + 0.08 * Math.sin(t * 30)); pl.position.copy(pulse.position); pl.intensity = 4;
      trail.set(V(px - 2.6, 0.72, -0.5), pulse.position, 0.03, 0.95);
      label.position.set(px - 0.05, 0.98, -0.5); label.center.x = smooth(range(t, 0.3, 1.05));
      carLabel.position.set(cx, 0.6, 0.35); carLabel.material.opacity = 1 - smooth(range(t, 1.0, 1.3));
      for (const s of lines) { const x = cx + 2.2 - fract((t * 1.3 + s.userData.off) * 0.6) * 4.5; s.set(V(x, s.userData.y, s.userData.z), V(x + 0.6, s.userData.y, s.userData.z), 0.004, 0.25); }
      const s = shake(t, 1.5, 4);
      const kk = easeInOut(range(t, 0, 1.76));
      place(c, [cx + lerp(2.6, 2.3, kk) + s[0], lerp(0.95, 0.85, kk) + s[1], lerp(3.0, 2.7, kk)], [cx + lerp(-0.15, 0.25, kk), 0.38, -0.1]);
      return { bloom: 1.2 };
    },
  };
}

// ============ 7  "Every thought, blink and heartbeat is managed from here" ============
function sBlink({ makeStage }) {
  const scene = stage(makeStage, { shadowSize: 1.5 });
  const b = makeBody(); scene.add(b.root); b.root.rotation.y = -0.25;
  b.show('brain', true);
  b.setXray(0.88, m => m.userData.cranium);
  const C = b.W('head', 0, 0.112, -0.008);
  const ring = glowSprite(0xff8ad0, 0.2); ring.position.copy(C); scene.add(ring);
  const c = cam(32);
  return {
    scene, camera: c,
    update(t) {
      b.human.setPose({ ...STAND, neck: [0.02, 0.05, 0], head: [0.0, 0.08, 0] });
      b.human.setMouth(0);
      b.blink(tri(t, 0.78, 0.86, 1.0));
      const f = Math.exp(-(((t - 0.36) / 0.12) ** 2)) + Math.exp(-(((t - 1.5) / 0.12) ** 2)) + 1.4 * smooth(range(t, 1.95, 2.3)) * (0.7 + 0.3 * Math.sin(t * 10));
      b.glow('brain', 0.3 + 0.7 * f);
      ring.material.opacity = Math.min(1, f) * 0.6; ring.scale.setScalar(0.16 + 0.12 * Math.min(1, f));
      const kk = easeInOut(range(t, 0, 3.12));
      place(c, [lerp(0.26, 0.16, kk), lerp(1.76, 1.73, kk), lerp(0.7, 0.54, kk)], [-0.01, 1.68, 0]);
      return { dof: { focus: 0.62, aperture: 0.006, maxblur: 0.008 }, bloom: 0.9 };
    },
  };
}

// ============ 8  "Your heart beats around 100,000 times a day" ============
function sHeart({ makeStage }) {
  const { scene, b } = xray(makeStage);
  b.show('heart', true); b.show('lungs', true); b.glow('lungs', 0.12);
  const H = b.W('spine', 0.022, 0.355, 0.045);
  const halo = glowSprite(0xff3050, 0.25); halo.position.copy(H); scene.add(halo);
  const c = cam(34);
  return {
    scene, camera: c,
    update(t) {
      const beat = b.setHeart(t, 84, 1.0);
      b.setNetwork({ arteries: 0.8, veins: 0.6, reach: 0.45, t, bloodPulse: 1, bloodSpeed: 0.35 });
      halo.material.opacity = 0.15 + 0.5 * beat; halo.scale.setScalar(0.2 + 0.12 * beat);
      const kk = easeInOut(range(t, 0, 3.36));
      const a = lerp(0.55, 0.12, kk), R = lerp(0.66, 0.5, kk);
      const s = shake(t, 0.6 + 1.5 * beat, 2);
      place(c, [H.x + Math.sin(a) * R + s[0], H.y + 0.03 + s[1], H.z + Math.cos(a) * R], [H.x, H.y, H.z]);
      return { dof: { focus: R, aperture: 0.006, maxblur: 0.008 }, bloom: 1.1 };
    },
  };
}

// ============ 9  "It pushes blood through roughly 60,000 miles of vessels" ============
function sVessels({ makeStage }) {
  const { scene, b } = xray(makeStage);
  b.show('heart', true);
  const c = cam(34);
  return {
    scene, camera: c,
    update(t) {
      b.setHeart(t, 84, 1.0);
      b.setNetwork({ arteries: 1, veins: 0.85, caps: 0.55 * smooth(range(t, 1.0, 3.2)), reach: 0.15 + t * 1.15, t, bloodPulse: 1, bloodSpeed: 0.5 });
      const kk = easeInOut(range(t, 0, 4.08));
      place(c, [lerp(0.15, 0.4, kk), lerp(1.36, 1.05, kk), lerp(0.95, 3.75, kk)], [0.01, lerp(1.31, 1.0, kk), 0]);
      return { bloom: 1.2 };
    },
  };
}

// ============ 10  "enough to circle the Earth twice" ============
function sEarth({ makeStage }) {
  const scene = stage(makeStage, { shadowSize: 2, sunDir: [-4, 3, 5], sun: 2.8 }, PAL.space);
  scene.add(stars());
  const e = earth(); e.rotation.z = 0.35; scene.add(e);
  const pts = [];
  for (let i = 0; i <= 260; i++) { const s = i / 260, th = s * Math.PI * 4, lat = 0.5 * Math.sin(th * 0.5 + 0.7); pts.push(V3(Math.cos(lat) * Math.cos(th), Math.sin(lat), Math.cos(lat) * Math.sin(th)).multiplyScalar(1.055)); }
  const geo = varTube(pts, 0.017, { tubular: 520, radial: 8, closed: false });
  const vessel = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.18, 0.22), toneMapped: false }));
  e.add(vessel);
  const tip = glowSprite(0xff5060, 0.22); scene.add(tip);
  const two = textSprite('2×', { color: '#ffd23f', size: 0.55 }); two.position.set(0.55, -1.35, 0.6); scene.add(two);
  const c = cam(36);
  return {
    scene, camera: c,
    update(t) {
      e.rotation.y = 0.6 + t * 0.4;
      e.clouds.rotation.y = t * 0.05;
      const k = easeInOut(range(t, 0.05, 1.85));
      geo.setDrawRange(0, geo.countAt(k));
      scene.updateMatrixWorld(true);
      tip.position.copy(vessel.localToWorld(geo.userData.curve.getPointAt(Math.max(0.001, k))));
      tip.material.opacity = k < 0.999 ? 0.9 : 0.5;
      const p = smooth(range(t, 1.85, 2.1)); two.material.opacity = p; two.scale.set(0.55 * 1.47 * (0.6 + 0.4 * p), 0.55 * (0.6 + 0.4 * p), 1);
      const kk = easeInOut(range(t, 0, 2.32));
      place(c, [lerp(-0.3, 0.2, kk), lerp(0.55, 0.3, kk), lerp(6.9, 6.2, kk)], [0, -0.05, 0]);
      return { bloom: 0.9 };
    },
  };
}

// air path helpers (mouth -> windpipe -> one bronchus -> a point in a lung)
function airPaths(b, n, seed) {
  const r = rng(seed), list = [];
  for (let i = 0; i < n; i++) {
    const s = r() < 0.5 ? -1 : 1;
    const pts = [
      b.W('head', 0, 0.03, 0.25 + r() * 0.1), b.W('head', 0, 0.03, 0.11), b.W('head', 0, -0.01, 0.05),
      b.W('spine', 0, 0.64, 0.015), b.W('spine', 0, 0.5, -0.005), b.W('spine', s * 0.072, 0.44, -0.012),
      b.W('spine', s * 0.095 + (r() - 0.5) * 0.07, 0.4 + (r() - 0.5) * 0.17, -0.012 + (r() - 0.5) * 0.07),
    ];
    list.push({ curve: new THREE.CatmullRomCurve3(pts, false, 'centripetal'), ph: r(), sp: 0.5 + r() * 0.25 });
  }
  return list;
}

// ============ 11  "Your lungs pull in oxygen" ============
function sLungs({ makeStage }) {
  const { scene, b } = xray(makeStage);
  b.show('lungs', true); b.show('heart', true); b.glow('heart', 0.3);
  const paths = airPaths(b, 140, 7);
  const gp = glowPoints(140); scene.add(gp);
  const c = cam(34);
  return {
    scene, camera: c,
    update(t) {
      const inh = smooth(range(t, 0.0, 1.8));
      b.breathe(inh); b.glow('lungs', 0.15 + 0.7 * inh);
      b.setHeart(t, 84, 0.5);
      gp.begin();
      for (const p of paths) {
        const life = fract(p.ph + t * p.sp);
        const a = Math.sin(life * Math.PI) * smooth(range(t, 0, 0.25));
        gp.put(p.curve.getPointAt(life), 0.5 * a, 1.3 * a, 3.0 * a, 0.014);
      }
      gp.end();
      const kk = easeInOut(range(t, 0, 1.84));
      place(c, [lerp(-0.34, -0.22, kk), lerp(1.47, 1.44, kk), lerp(0.86, 0.72, kk)], [0, 1.43, 0.02]);
      return { bloom: 1.2 };
    },
  };
}

// ============ 12 / 14  air sacs: oxygen into the blood, then waste out ============
function sAlveoli(mode, t0, ang) {
  return ({ makeStage }) => {
    const scene = stage(makeStage, { shadowSize: 1.5 }, PAL.flesh);
    const al = alveoliScene(); al.position.y = 1.0; scene.add(al);
    const c = cam(36);
    return {
      scene, camera: c,
      update(t) {
        al.update(t + t0, mode);
        const kk = easeInOut(range(t, 0, 2.2));
        const a = lerp(ang[0], ang[1], kk), R = lerp(1.15, 0.98, kk);
        place(c, [Math.sin(a) * R, 1.3, Math.cos(a) * R], [0, 1.2, 0]);
        return { dof: { focus: R - 0.1, aperture: 0.01, maxblur: 0.01 }, bloom: 1.0 };
      },
    };
  };
}

// ============ 13  "Then they push out carbon dioxide": side view, grey breath out ============
function sExhale({ makeStage }) {
  const { scene, b } = xray(makeStage);
  b.show('lungs', true);
  const paths = airPaths(b, 160, 13);
  const gp = glowPoints(200, { soft: true }); scene.add(gp);
  const r = rng(2); const puff = []; for (let i = 0; i < 40; i++) puff.push({ d: V3((r() - 0.5) * 0.12, (r() - 0.5) * 0.12, 0.1 + r() * 0.35), ph: r() });
  const mouth = b.W('head', 0, 0.03, 0.11);
  const c = cam(34);
  return {
    scene, camera: c,
    update(t) {
      const ex = smooth(range(t, 0.0, 2.0));
      b.breathe(1 - ex); b.glow('lungs', 0.4 * (1 - ex) + 0.1);
      gp.begin();
      for (const p of paths) {
        const life = fract(p.ph + t * p.sp);
        const a = Math.sin(life * Math.PI) * smooth(range(t, 0, 0.25));
        gp.put(p.curve.getPointAt(1 - life), 0.5 * a, 0.5 * a, 0.55 * a, 0.012);
      }
      for (const q of puff) { const l = fract(q.ph + t * 0.6); const a = Math.sin(l * Math.PI) * 0.5 * smooth(range(t, 0.2, 0.6)); gp.put(mouth.clone().addScaledVector(q.d, l * 1.6), 0.6 * a, 0.6 * a, 0.65 * a, 0.05 + l * 0.06); }
      gp.end();
      const kk = easeInOut(range(t, 0, 2.32));
      place(c, [lerp(1.2, 1.1, kk), lerp(1.52, 1.54, kk), lerp(0.75, 0.55, kk)], [0, lerp(1.47, 1.5, kk), 0.15]);
      return { bloom: 1.0 };
    },
  };
}

// ============ 15  "Food gets broken down by acid" ============
function sStomach({ makeStage }) {
  const { scene, b } = xray(makeStage);
  b.show('stomach', true);
  const st = b.sys.stomach;
  for (const m of st.mats) { m.transparent = true; m.opacity = 0.42; m.depthWrite = false; }
  st.acid.visible = true; st.acid.material.emissiveIntensity = 0.55;
  const bits = foodBits(7); for (const f of bits) { f.scale.setScalar(0.7); scene.add(f); }
  const r = rng(4); const B = []; for (let i = 0; i < 90; i++) B.push({ u: 0.4 + r() * 0.34, a: r() * 6.28, rr: r(), ph: r(), sp: 0.6 + r() });
  const bub = glowPoints(90); scene.add(bub);
  const sp = b.j.spine;
  const c = cam(34);
  return {
    scene, camera: c,
    update(t) {
      b.human.root.updateMatrixWorld(true);
      for (const f of bits) {
        const lt = t - f.userData.delay;
        f.visible = lt > 0;
        if (!f.visible) continue;
        let p;
        if (lt < 0.55) p = st.esoCurve.getPointAt(0.45 + 0.55 * easeIn(lt / 0.55));
        else { const land = st.curve.getPointAt(0.56).add(f.userData.land); const end = st.esoCurve.getPointAt(1); const k = easeIn(range(lt, 0.55, 0.85)); p = end.clone().lerp(land, k); p.y += Math.sin(Math.min(1, k) * Math.PI) * 0.01 + (lt > 0.85 ? Math.sin(lt * 6) * 0.003 : 0); }
        f.position.copy(sp.localToWorld(p));
        f.rotation.set(lt * 3 + f.userData.spin, lt * 2, 0);
        f.scale.setScalar(0.7 * (1 - 0.6 * smooth(range(lt, 0.9, 1.9))));
      }
      bub.begin();
      for (const q of B) {
        const l = fract(q.ph + t * q.sp);
        const p = st.curve.getPointAt(q.u).add(V3(Math.cos(q.a) * 0.02 * q.rr, -0.012 + l * 0.028, Math.sin(q.a) * 0.015 * q.rr));
        const a = Math.sin(l * Math.PI) * 1.2;
        bub.put(sp.localToWorld(p), 0.6 * a, 1.8 * a, 0.5 * a, 0.006);
      }
      bub.end();
      const kk = easeInOut(range(t, 0, 2.08));
      place(c, [lerp(0.2, 0.14, kk), lerp(1.22, 1.2, kk), lerp(0.85, 0.72, kk)], [0.035, lerp(1.17, 1.14, kk), 0.04]);
      return { dof: { focus: 0.75, aperture: 0.006, maxblur: 0.008 }, bloom: 1.1 };
    },
  };
}

// ============ 16  "strong enough to dissolve some metals" ============
function sAcid({ makeStage }) {
  const scene = stage(makeStage, { shadowSize: 1, sunDir: [-1, 6, 3] }, PAL.acid);
  const pool = acidPool(); scene.add(pool);
  const splash = glowSprite(0x9dff7a, 0.2); scene.add(splash);
  const c = cam(36);
  return {
    scene, camera: c,
    update(t) {
      const coinY = t < 0.35 ? lerp(0.5, 0, easeIn(t / 0.35)) : -0.05 * easeOut(range(t, 0.35, 1.3));
      pool.update(t, { coinY, dissolve: smooth(range(t, 0.55, 2.1)), coinPos: V3(0, 0, 0) });
      const it = t - 0.35;
      splash.position.set(0, 0.005, 0); splash.material.opacity = it > 0 ? Math.max(0, 0.9 - it * 2) : 0; splash.scale.setScalar(0.1 + Math.max(0, it) * 0.5);
      const kk = easeInOut(range(t, 0, 2.24));
      place(c, [lerp(0.04, 0.06, kk), lerp(0.42, 0.34, kk), lerp(0.46, 0.34, kk)], [0, -0.04, 0]);
      return { dof: { focus: 0.45, aperture: 0.006, maxblur: 0.008 }, bloom: 0.5 };
    },
  };
}

// ============ 17  "Your intestines are about 25 feet long": a tower next to him ============
function sTower({ makeStage }) {
  const scene = stage(makeStage, { shadowSize: 5, sunDir: [-3, 7, 5] });
  const b = makeBody(); scene.add(b.root); b.root.rotation.y = 0.25;
  b.human.setPose({ ...STAND, neck: [-0.3, 0.15, 0], head: [-0.35, 0.1, 0] });
  b.root.updateMatrixWorld(true);
  const FT = 0.3048, TOP = 25 * FT;
  const pts = [b.W('spine', 0.02, 0.03, 0.1), V3(0.25, 0.95, 0.4), V3(0.5, 1.25, 0.38)];
  for (let i = 0; i <= 14; i++) pts.push(V3(0.62 + 0.1 * Math.sin(i * 1.3), 1.55 + i * (TOP - 1.55) / 14, 0.34 + 0.08 * Math.cos(i * 1.7)));
  const geo = varTube(pts, u => 0.045 * (1 + 0.18 * Math.abs(Math.sin(u * 140))), { tubular: 500, radial: 16 });
  const tube = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0xf0948a, roughness: 0.35, clearcoat: 0.7, sheen: 0.6, sheenColor: new THREE.Color(0xffd0d0) }));
  tube.castShadow = true; scene.add(tube);
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.05, TOP, 0.05), new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.5 }));
  pole.position.set(1.15, TOP / 2, 0.35); pole.castShadow = true; scene.add(pole);
  for (let f = 1; f <= 25; f++) {
    const big = f % 5 === 0;
    const tk = new THREE.Mesh(new THREE.BoxGeometry(big ? 0.26 : 0.13, 0.025, 0.055), new THREE.MeshStandardMaterial({ color: 0x1a1d24 }));
    tk.position.set(1.15 - (big ? 0.1 : 0.04), f * FT, 0.36); scene.add(tk);
    if (big) { const l = textSprite(`${f} FT`, { size: f === 25 ? 0.42 : 0.24, color: f === 25 ? '#ffd23f' : '#ffffff' }); l.position.set(1.65 + (f === 25 ? 0.25 : 0), f * FT, 0.36); scene.add(l); }
  }
  const c = cam(38);
  return {
    scene, camera: c,
    update(t) {
      const k = easeInOut(range(t, 0.1, 1.9));
      geo.setDrawRange(0, geo.countAt(k));
      b.human.setPose({ ...STAND, neck: [-0.3 * smooth(range(t, 0.2, 1.0)), 0.15, 0], head: [-0.35 * smooth(range(t, 0.3, 1.2)), 0.1, 0] });
      b.human.setMouth(0.5 * smooth(range(t, 0.8, 1.2)));
      const kk = easeInOut(range(t, 0.2, 3.0));
      const tipY = Math.max(1.3, geo.userData.curve.getPointAt(k).y);
      const look = t < 1.6 ? lerp(1.25, Math.min(tipY, 3.8), smooth(range(t, 0.2, 1.6))) : lerp(3.8, 5.6, smooth(range(t, 1.6, 3.0)));
      const kz = easeInOut(range(t, 0.2, 2.5));
      place(c, [lerp(0.9, 1.7, kz), lerp(1.3, 5.6, kz), lerp(3.0, 16.0, kz)], [lerp(0.3, 0.6, kk) + 0.6 * Math.sin(Math.PI * kk), look, 0.2]);
      return { bloom: 0.4 };
    },
  };
}

// ============ 18  "and they absorb the nutrients your cells run on" ============
function sVilli({ makeStage }) {
  const scene = stage(makeStage, { shadowSize: 1.5, sunDir: [-2, 6, 3] }, PAL.flesh);
  const v = villiBed(); scene.add(v);
  const c = cam(36);
  return {
    scene, camera: c,
    update(t) {
      v.update(t + 1.5, 1);
      const kk = easeInOut(range(t, 0, 2.8));
      place(c, [lerp(-0.1, 0.25, kk), lerp(0.48, 0.38, kk), lerp(1.05, 0.82, kk)], [0, 0.2, 0]);
      return { dof: { focus: 0.85, aperture: 0.012, maxblur: 0.012 }, bloom: 1.0 };
    },
  };
}

// walking x-ray skeleton, continuous across shots 19 and 20 (uses global time)
const W0 = 46.7;
function walkAt(b, tg) {
  const w = smooth(range(tg, W0, W0 + 0.6));
  const ph = (tg - W0) * Math.PI * 2 * 0.85;
  b.human.setPose(lerpPose(STAND, walkPose(ph, 1), w));
  const z = tg < W0 ? 0 : 1.15 * (tg - W0) - 0.35 * (1 - Math.exp(-(tg - W0) * 3));
  b.root.position.z = Math.max(0, z);
  return b.root.position.z;
}
// ============ 19  "Your 206 bones hold you up" ============
function sSkeleton({ makeStage }) {
  const { scene, b } = xray(makeStage, { shadowSize: 4 });
  b.show('skeleton', true);
  b.root.rotation.y = 0.0;
  const c = cam(34);
  return {
    scene, camera: c,
    update(t, tg) {
      b.glow('skeleton', 0.25 + 0.3 * smooth(range(t, 0, 0.5)));
      const z = walkAt(b, tg);
      const kk = easeInOut(range(t, 0, 2.24));
      place(c, [lerp(0.9, 1.2, kk), lerp(1.15, 1.05, kk), z + lerp(3.4, 3.6, kk)], [0, 0.98, z]);
      return { bloom: 0.8 };
    },
  };
}
// ============ 20  "More than 600 muscles pull on them, so you can walk" ============
function sMuscles({ makeStage }) {
  const { scene, b } = xray(makeStage, { shadowSize: 4 });
  b.show('skeleton', true);
  const c = cam(34);
  return {
    scene, camera: c,
    update(t, tg) {
      const g = smooth(range(t, 0.05, 1.8));
      b.setMuscles(g);
      b.glow('skeleton', 0.55 - 0.35 * g);
      const z = walkAt(b, tg);
      const kk = easeInOut(range(t, 0, 2.96));
      place(c, [lerp(1.9, 1.5, kk), lerp(1.2, 1.25, kk), z + lerp(2.0, 1.7, kk)], [0, lerp(1.0, 1.1, kk), z + 0.25]);
      return { bloom: 1.0 };
    },
  };
}
// ============ 21  "lift": dumbbell curl, the biceps bulges ============
function sLift({ makeStage }) {
  const { scene, b } = xray(makeStage);
  b.show('skeleton', true); b.glow('skeleton', 0.35);
  b.setMuscles(1);
  b.root.rotation.y = 0.35;
  const db = dumbbell(); b.j.rWr.add(db); db.position.set(0, -0.06, 0.01);
  const bic = b.sys.muscles.named.rBicep, base = bic.userData.base;
  const c = cam(34);
  return {
    scene, camera: c,
    update(t) {
      const curl = easeInOut(range(t, 0.05, 0.6));
      b.human.setPose({ ...STAND, rSh: [-0.12, 0, -0.16], rEl: [-lerp(0.25, 2.25, curl), 0, 0], chest: [-0.03 * curl, 0, 0] });
      const bulge = 1 + 0.5 * curl;
      bic.scale.set(base[0] * bulge, base[1] * (1 - 0.12 * curl), base[2] * bulge * 1.2);
      bic.material.emissiveIntensity = 0.15 + 0.8 * curl;
      const kk = easeInOut(range(t, 0, 1.04));
      place(c, [lerp(-0.9, -0.8, kk), lerp(1.42, 1.4, kk), lerp(1.35, 1.2, kk)], [-0.2, 1.3, 0.05]);
      return { bloom: 1.0 };
    },
  };
}
// ============ 22  "and smile" ============
function sSmile({ makeStage }) {
  const scene = stage(makeStage, { shadowSize: 1.5 });
  const b = makeBody(); scene.add(b.root); b.root.rotation.y = -0.2;
  const c = cam(32);
  return {
    scene, camera: c,
    update(t) {
      const s = smooth(range(t, 0.05, 0.4));
      b.human.setPose({ ...STAND, neck: [0, 0, -0.04 * s], head: [-0.04 * s, 0.05, -0.06 * s] });
      b.smile(s); b.blink(0.22 * s);
      const kk = easeInOut(range(t, 0, 0.88));
      place(c, [lerp(0.17, 0.14, kk), lerp(1.72, 1.71, kk), lerp(0.62, 0.55, kk)], [0, 1.675, 0]);
      return { dof: { focus: 0.58, aperture: 0.006, maxblur: 0.008 } };
    },
  };
}

// ============ 23  payoff: every system lights up, then together, then he's whole again ============
function sTeam({ makeStage }) {
  const { scene, b } = xray(makeStage, { shadowSize: 3 });
  for (const k of ['brain', 'heart', 'lungs', 'stomach', 'intestines', 'skeleton']) b.show(k, true);
  const order = [['brain', 0.0], ['nerves', 0.28], ['heart', 0.56], ['lungs', 0.84], ['stomach', 1.12], ['intestines', 1.4], ['skeleton', 1.68]];
  const ARMS = { ...STAND, lSh: [-0.15, 0, 2.55], rSh: [-0.15, 0, -2.55], lEl: [-0.35, 0, 0], rEl: [-0.35, 0, 0], neck: [-0.08, 0, 0], head: [-0.1, 0, 0] };
  const c = cam(34);
  return {
    scene, camera: c,
    update(t) {
      const together = smooth(range(t, 2.0, 2.5));
      const lvl = {};
      for (const [k, t0] of order) { const solo = Math.exp(-(((t - t0 - 0.12) / 0.14) ** 2)); const on = smooth(range(t, t0, t0 + 0.15)); lvl[k] = Math.max(on * (0.35 + 0.65 * together), solo * 1.6); }
      b.glow('brain', 0.8 * lvl.brain); b.glow('lungs', 0.7 * lvl.lungs); b.glow('stomach', 0.9 * lvl.stomach);
      b.glow('intestines', 0.9 * lvl.intestines); b.glow('skeleton', 0.5 * lvl.skeleton);
      b.setHeart(t, 84, 1.1 * lvl.heart);
      // back to a whole person
      const solid = smooth(range(t, 4.45, 5.0)), keep = 1 - smooth(range(t, 4.4, 4.85));
      b.setNetwork({ nerves: lvl.nerves * keep, arteries: lvl.heart * keep, veins: lvl.heart * 0.85 * keep, caps: 0.4 * together * keep, reach: 9, t, nervePulse: together * keep, bloodPulse: together * keep, speed: 1.7, bloodSpeed: 0.5 });
      b.setXray(1 - solid); setSky(scene, PAL.xray, PAL.blue, solid);
      const cheer = smooth(range(t, 4.95, 5.45));
      b.human.setPose(lerpPose(STAND, ARMS, cheer));
      b.smile(smooth(range(t, 5.0, 5.35)));
      // camera: close on the chest, slow orbit, then pull back to the whole body
      const a = lerp(0.45, -0.25, easeInOut(range(t, 0, 3.7)));
      const back = easeInOut(range(t, 3.5, 5.2));
      const R = lerp(1.55, 4.6, back);
      place(c, [Math.sin(a) * R, lerp(1.32, 1.12, back), Math.cos(a) * R], [0, lerp(1.22, 1.08, back), 0]);
      return { bloom: lerp(1.3, 0.4, smooth(range(t, 4.3, 4.8))) };
    },
  };
}

export const SHOTS = [
  { start: 0.0, end: 4.0, build: sCells },
  { start: 4.0, end: 5.84, build: sShrug },
  { start: 5.84, end: 7.36, build: sHeadZoom },
  { start: 7.36, end: 10.72, build: sNeurons },
  { start: 10.72, end: 13.04, build: sNerves },
  { start: 13.04, end: 14.8, build: sRace },
  { start: 14.8, end: 17.92, build: sBlink },
  { start: 17.92, end: 21.28, build: sHeart },
  { start: 21.28, end: 25.36, build: sVessels },
  { start: 25.36, end: 27.68, build: sEarth },
  { start: 27.68, end: 29.52, build: sLungs },
  { start: 29.52, end: 31.12, build: sAlveoli('o2', 0.5, [0.5, 0.1]) },
  { start: 31.12, end: 33.44, build: sExhale },
  { start: 33.44, end: 35.6, build: sAlveoli('co2', 3.0, [-0.4, -0.1]) },
  { start: 35.6, end: 37.68, build: sStomach },
  { start: 37.68, end: 39.92, build: sAcid },
  { start: 39.92, end: 43.04, build: sTower },
  { start: 43.04, end: 45.84, build: sVilli },
  { start: 45.84, end: 48.08, build: sSkeleton },
  { start: 48.08, end: 51.04, build: sMuscles },
  { start: 51.04, end: 52.08, build: sLift },
  { start: 52.08, end: 52.96, build: sSmile },
  { start: 52.96, end: DURATION + 1, build: sTeam },
];

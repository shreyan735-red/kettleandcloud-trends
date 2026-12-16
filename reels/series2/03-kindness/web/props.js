// Prop library for the motivation stickman series.
// A prop is a list of parts [dx, dy, draw(c, t)] around an anchor: the centre for a floating prop,
// the base centre for a prop that stands on the stairs (y up is negative). Parts fly apart on the hit.
function _rr(c, x, y, w, h, r, fill, stroke, lw = 4) { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } }
function _circ(c, x, y, r, fill, stroke, lw = 4) { c.beginPath(); c.arc(x, y, r, 0, 7); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } }
function _txt(c, s, x, y, size, col, stroke) { c.font = `700 ${size}px Poppins`; c.textAlign = 'center'; c.textBaseline = 'middle'; if (stroke) { c.lineWidth = size * .22; c.strokeStyle = stroke; c.lineJoin = 'round'; c.strokeText(s, x, y); } c.fillStyle = col; c.fillText(s, x, y); }
function _poly(c, pts, fill, stroke, lw = 4) { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } }
const INK = '#2a2230';

const PROPS = {
  // ---------- 1 FOCUS vs PROCRASTINATION ----------
  balloons: { float: true, hw: 110, h: 220, shards: ['#ff6b6b', '#ffd23f', '#6fd3ff', '#ffffff'], parts: [
    [-60, -20, (c, t) => { c.strokeStyle = '#ddd'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 50); c.quadraticCurveTo(20, 110, 55, 140); c.stroke(); _circ(c, 0, 0, 52, '#ff6b6b', INK); _circ(c, -16, -18, 10, 'rgba(255,255,255,.5)'); }],
    [55, -40, (c, t) => { c.strokeStyle = '#ddd'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 50); c.quadraticCurveTo(-10, 120, -60, 160); c.stroke(); _circ(c, 0, 0, 52, '#ffd23f', INK); _circ(c, -16, -18, 10, 'rgba(255,255,255,.5)'); }],
    [0, 30, (c, t) => { c.strokeStyle = '#ddd'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 50); c.lineTo(0, 90); c.stroke(); _circ(c, 0, 0, 58, '#6fd3ff', INK); _txt(c, 'LATER', 0, 2, 26, '#fff', INK); }],
  ] },
  gameTV: { hw: 105, h: 230, shards: ['#2a2f8f', '#7cf08a', '#ffffff', '#222'], parts: [
    [0, -40, (c, t) => { _rr(c, -18, -10, 36, 50, 6, '#333'); _rr(c, -70, 34, 140, 14, 6, '#333'); }],
    [0, -140, (c, t) => { _rr(c, -105, -70, 210, 135, 10, '#111', '#444'); const g = c.createLinearGradient(0, -60, 0, 55); g.addColorStop(0, '#3a2f9f'); g.addColorStop(1, '#141640'); _rr(c, -95, -60, 190, 115, 6, g);
      _txt(c, 'ONE MORE', 0, -28, 22, '#7cf08a'); _txt(c, 'LEVEL', 0, 2, 30, '#fff'); _rr(c, -60, 30, 120 * ((t * .8) % 1), 10, 4, '#7cf08a'); }],
    [0, -12, (c, t) => { _rr(c, -48, -16, 96, 30, 14, '#5b5f6b', INK); _circ(c, -24, -1, 7, '#ff5b5b'); _circ(c, 24, -1, 7, '#6fd3ff'); }],
  ] },
  hourglass: { hw: 80, h: 250, shards: ['#e8c27a', '#8a5530', '#cfe9ff'], parts: [
    [0, -245, (c) => _rr(c, -80, -10, 160, 22, 8, '#8a5530', INK)],
    [0, -12, (c) => _rr(c, -80, -10, 160, 22, 8, '#8a5530', INK)],
    [0, -128, (c, t) => { _poly(c, [[-62, -105], [62, -105], [8, 0], [62, 105], [-62, 105], [-8, 0]], 'rgba(200,230,255,.35)', '#cfe9ff');
      const k = (t * .15) % 1; _poly(c, [[-50 + 42 * k, -95 + 90 * k], [50 - 42 * k, -95 + 90 * k], [4, -4], [-4, -4]], '#e8c27a'); _poly(c, [[-55, 100], [55, 100], [10 + 30 * (1 - k), 100 - 60 * k], [-10 - 30 * (1 - k), 100 - 60 * k]], '#e8c27a');
      c.fillStyle = '#e8c27a'; c.fillRect(-2, -4, 4, 100); _txt(c, 'TOMORROW', 0, 135, 22, '#fff', INK); }],
  ] },
  // ---------- 2 COURAGE vs FEAR ----------
  ghostMask: { float: true, hw: 105, h: 180, shards: ['#d9d3ea', '#7a5cff', '#222'], parts: [
    [0, 0, (c, t) => { c.fillStyle = '#d9d3ea'; c.beginPath(); c.moveTo(-90, 60); c.quadraticCurveTo(-100, -100, 0, -100); c.quadraticCurveTo(100, -100, 90, 60);
      for (let i = 0; i <= 6; i++) c.lineTo(90 - i * 30, 60 + (i % 2 ? 26 : 0) + Math.sin(t * 6 + i) * 6); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
      const e = .7 + .3 * Math.sin(t * 8); _circ(c, -34, -20, 20, '#140f20'); _circ(c, 34, -20, 20, '#140f20'); _circ(c, -34, -20, 8 * e, '#b98cff'); _circ(c, 34, -20, 8 * e, '#b98cff');
      _rr(c, -22, 24, 44, 22, 11, '#140f20'); }],
  ] },
  thorns: { hw: 110, h: 220, shards: ['#3c6b2f', '#6b3f1f', '#a0d070'], parts: [-80, -30, 20, 70].map((x, i) => [x, -110 + (i % 2) * 20, (c, t) => {
    c.strokeStyle = '#3c6b2f'; c.lineWidth = 16; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 110); c.bezierCurveTo(-30, 40, 30, -20, Math.sin(t * 2 + i) * 10, -100); c.stroke();
    for (let k = 0; k < 6; k++) { const y = 90 - k * 34, x = Math.sin(k + i) * 18; _poly(c, [[x, y], [x + (k % 2 ? 26 : -26), y - 10], [x, y - 16]], '#a0d070', INK, 2); } }]) },
  spider: { hw: 115, h: 170, shards: ['#2b2233', '#ff3d3d', '#55485f'], parts: [
    ...[-1, 1].flatMap(sx => [0, 1, 2, 3].map(k => [sx * 40, -70, (c, t) => { c.strokeStyle = '#2b2233'; c.lineWidth = 12; c.lineCap = 'round'; const a = .3 + k * .35 + Math.sin(t * 9 + k) * .08;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(sx * Math.cos(a) * 60, -50 + k * 10); c.lineTo(sx * (60 + k * 12), 68); c.stroke(); }])),
    [0, -80, (c, t) => { _rr(c, -60, -50, 120, 90, 30, '#3a2f44', INK); _rr(c, -42, -88, 84, 56, 24, '#2b2233', INK);
      for (const [x, y] of [[-18, -66], [18, -66], [-30, -52], [30, -52]]) _circ(c, x, y, 7 + Math.sin(t * 7) * 1, '#ff3d3d'); }],
  ] },
  // ---------- 3 GROWTH vs DOUBT ----------
  bubbleCant: { float: true, hw: 120, h: 150, shards: ['#ffffff', '#c9d3e6', '#ff3d3d'], parts: [
    [0, 0, (c, t) => { _rr(c, -120, -62, 240, 110, 40, '#fff', INK); _poly(c, [[-40, 44], [-70, 90], [-10, 46]], '#fff'); c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(-40, 46); c.lineTo(-70, 90); c.lineTo(-10, 46); c.stroke();
      _txt(c, "YOU CAN'T", 0, -8, 34, '#ff3d3d'); }],
  ] },
  mirror: { hw: 90, h: 250, shards: ['#cfe9ff', '#ffffff', '#8a5530'], parts: [
    [0, -125, (c, t) => { _rr(c, -85, -120, 170, 240, 80, '#8a5530', INK); _rr(c, -70, -105, 140, 210, 66, '#a9c8e0'); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(-20, -60); c.lineTo(10, -10); c.lineTo(-10, 30); c.moveTo(10, -10); c.lineTo(40, 10); c.stroke();
      _circ(c, 0, 10, 34, 'rgba(255,255,255,.55)'); _circ(c, -12, 2, 4, INK); _circ(c, 12, 2, 4, INK); c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(0, 30, 12, Math.PI + .3, -.3); c.stroke(); }],
  ] },
  questionBlock: { hw: 95, h: 200, shards: ['#7a8fb5', '#c9d3e6', '#2a3550'], parts: [
    [0, -95, (c, t) => { _rr(c, -95, -95, 190, 190, 14, '#7a8fb5', INK); _rr(c, -80, -80, 160, 160, 8, null, 'rgba(255,255,255,.35)', 3); _txt(c, '?', 0, 6 + Math.sin(t * 3) * 4, 130, '#fff', INK); }],
  ] },
  // ---------- 4 HEALTH vs JUNK FOOD ----------
  pizza: { float: true, hw: 115, h: 190, shards: ['#ffd23f', '#e04a4a', '#e2a35c'], parts: [
    [0, 0, (c, t) => { _poly(c, [[-110, -80], [110, -80], [0, 110]], '#ffd23f', INK); _rr(c, -118, -100, 236, 32, 16, '#d08a3a', INK);
      for (const [x, y] of [[-40, -40], [30, -30], [0, 20], [-15, -55], [45, -60]]) _circ(c, x, y, 14, '#e04a4a', '#8a1f1f', 2);
      c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(20, 40); c.quadraticCurveTo(26, 70 + Math.sin(t * 3) * 6, 18, 90); c.lineTo(30, 40); c.fill(); }],
  ] },
  fries: { hw: 80, h: 240, shards: ['#ffd23f', '#e04a4a', '#ffffff'], parts: [
    ...[-50, -25, 0, 25, 50].map((x, i) => [x, -150 - (i % 2) * 25, (c) => _rr(c, -10, -60, 20, 120, 5, '#ffd23f', '#c99a1f', 3)]),
    [0, -70, (c) => { _poly(c, [[-80, -80], [80, -80], [62, 70], [-62, 70]], '#e04a4a', INK); _txt(c, 'FRIES', 0, 0, 28, '#fff'); }],
  ] },
  candyBar: { hw: 110, h: 150, shards: ['#6b3f1f', '#ff5bb0', '#ffffff'], parts: [
    [0, -70, (c, t) => { _poly(c, [[-110, -50], [-90, -60], [-90, 60], [-110, 50]], '#ff5bb0', INK); _poly(c, [[110, -50], [90, -60], [90, 60], [110, 50]], '#ff5bb0', INK);
      _rr(c, -90, -60, 180, 120, 8, '#ff5bb0', INK); _txt(c, 'SUGAR', 0, 0, 40, '#fff', INK); }],
    [40, -150, (c) => { for (let k = 0; k < 3; k++) _rr(c, -28 + k * 22, -16, 20, 32, 4, '#6b3f1f', '#3b2010', 2); }],
  ] },
  // ---------- 5 PATIENCE vs SHORTCUTS ----------
  skipButton: { float: true, hw: 115, h: 120, shards: ['#ffffff', '#ffd23f', '#222'], parts: [
    [0, 0, (c, t) => { _rr(c, -115, -55, 230, 110, 55, 'rgba(20,20,30,.85)', '#fff', 5); _txt(c, 'SKIP', -22, 2, 40, '#fff');
      _poly(c, [[50, -24], [74, 0], [50, 24]], '#fff'); _poly(c, [[72, -24], [96, 0], [72, 24]], '#fff'); c.fillStyle = '#fff'; c.fillRect(96, -24, 6, 48); }],
  ] },
  lottery: { hw: 100, h: 200, shards: ['#ffd23f', '#7cf08a', '#ffffff'], parts: [-1, 0, 1].map((k) => [k * 40, -100 - Math.abs(k) * 10, (c, t) => {
    c.rotate(k * .25); _rr(c, -60, -90, 120, 180, 8, k ? '#fff3b0' : '#ffd23f', INK); _txt(c, '$$$', 0, -45, 30, '#1f8a3a'); _txt(c, 'GET RICH', 0, 5, 20, INK); _txt(c, 'QUICK', 0, 32, 24, '#e04a4a');
    for (let i = 0; i < 3; i++) _circ(c, -34 + i * 34, 66, 12, '#c9c9c9', INK, 2); }]) },
  elevator: { hw: 95, h: 260, shards: ['#b8bec9', '#ffd23f', '#555'], parts: [
    [0, -130, (c, t) => { _rr(c, -95, -130, 190, 260, 8, '#6b717c', INK); _rr(c, -80, -95, 78, 210, 2, '#b8bec9', '#888', 2); _rr(c, 2, -95, 78, 210, 2, '#b8bec9', '#888', 2);
      _rr(c, -40, -124, 80, 24, 6, '#111'); _txt(c, 'EASY WAY', 0, -112, 15, '#ffd23f'); _poly(c, [[110, -10], [126, 10], [94, 10]], Math.floor(t * 4) % 2 ? '#ffd23f' : '#887a30'); }],
  ] },
  // ---------- 6 GRATITUDE vs ENVY ----------
  carThought: { float: true, hw: 120, h: 170, shards: ['#ffffff', '#e04a4a', '#a8f0c6'], parts: [
    [0, 0, (c, t) => { c.fillStyle = '#fff'; for (const [x, y, r] of [[-70, 0, 48], [-20, -30, 58], [40, -20, 54], [80, 10, 40], [0, 24, 50]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
      _circ(c, -80, 80, 14, '#fff'); _circ(c, -100, 110, 8, '#fff');
      _rr(c, -60, -20, 120, 34, 12, '#e04a4a', INK, 3); _poly(c, [[-30, -20], [-15, -42], [25, -42], [40, -20]], '#ff8a8a', INK, 3); _circ(c, -32, 16, 12, '#222'); _circ(c, 32, 16, 12, '#222'); }],
  ] },
  coins: { hw: 110, h: 160, shards: ['#ffd23f', '#e8a82a', '#fff3b0'], parts: [
    [0, -55, (c, t) => { for (let r = 0; r < 4; r++) for (let k = 0; k < 5 - r; k++) { const x = -88 + r * 22 + k * 44, y = 40 - r * 32; c.fillStyle = '#e8a82a'; c.beginPath(); c.ellipse(x, y + 6, 24, 10, 0, 0, 7); c.fill(); c.fillStyle = '#ffd23f'; c.beginPath(); c.ellipse(x, y, 24, 10, 0, 0, 7); c.fill(); c.strokeStyle = '#a8761a'; c.lineWidth = 2; c.stroke(); } }],
    [0, -150, (c, t) => _txt(c, 'MORE', 0, Math.sin(t * 4) * 4, 34, '#ffd23f', INK)],
  ] },
  greenerGrass: { hw: 110, h: 180, shards: ['#5fd35a', '#3c8a2f', '#e8d6b0'], parts: [
    [0, -40, (c, t) => { _rr(c, -110, -40, 220, 80, 8, '#6b3f1f', INK); c.fillStyle = '#5fd35a'; for (let i = 0; i < 22; i++) { const x = -105 + i * 10; c.beginPath(); c.moveTo(x, -38); c.lineTo(x + 5, -70 - (i % 3) * 8 + Math.sin(t * 3 + i) * 3); c.lineTo(x + 10, -38); c.fill(); } }],
    [0, -130, (c) => { _rr(c, -100, -30, 200, 50, 8, '#e8d6b0', INK); _txt(c, 'GREENER GRASS', 0, -5, 19, '#3c8a2f'); }],
  ] },
  // ---------- 7 CALM vs ANGER ----------
  fireball: { float: true, hw: 100, h: 160, shards: ['#ff3d3d', '#ffb347', '#ffd23f'], parts: [
    [0, 0, (c, t) => { for (const [r, col] of [[90, '#ff3d3d'], [66, '#ff7a2f'], [42, '#ffd23f']]) { c.fillStyle = col; c.beginPath();
      for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, w = r * (1 + .18 * Math.sin(a * 5 + t * 14)) * (a > Math.PI ? 1 : 1 + .35 * Math.max(0, Math.sin(a))); i ? c.lineTo(Math.cos(a) * w, -Math.abs(Math.sin(a)) * w * (Math.sin(a) > 0 ? 1.4 : -.8)) : c.moveTo(Math.cos(a) * w, 0); } c.fill(); }
      _txt(c, '>:(', 0, 8, 34, '#7a1010'); }],
  ] },
  bomb: { hw: 90, h: 220, shards: ['#222', '#ffb347', '#ff3d3d'], parts: [
    [0, -80, (c, t) => { _circ(c, 0, 0, 80, '#2a2a33', '#111'); _circ(c, -25, -28, 16, 'rgba(255,255,255,.2)'); _rr(c, -20, -98, 40, 24, 4, '#555', '#111'); _txt(c, 'BOOM', 0, 10, 30, '#ff3d3d'); }],
    [16, -190, (c, t) => { c.strokeStyle = '#c9a56b'; c.lineWidth = 6; c.beginPath(); c.moveTo(-16, 15); c.quadraticCurveTo(10, -10, 20, -30); c.stroke();
      c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) _circ(c, 20 + Math.sin(t * 30 + i) * 10, -30 + Math.cos(t * 26 + i) * 10, 5, '#ffd23f'); c.restore(); }],
  ] },
  rageBlock: { hw: 100, h: 210, shards: ['#d62f2f', '#7a1010', '#ffb347'], parts: [
    [0, -95, (c, t) => { const s = Math.sin(t * 40) * 3; c.translate(s, 0); const pts = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? 70 : 100; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
      _poly(c, pts, '#d62f2f', INK); _txt(c, 'RAGE', 0, 4, 38, '#fff', '#7a1010'); }],
  ] },
  // ---------- 8 SAVING vs SPENDING ----------
  shoppingBags: { float: true, hw: 115, h: 170, shards: ['#ff5bb0', '#6fd3ff', '#ffd23f'], parts: [
    [-55, 10, (c) => { _rr(c, -45, -50, 90, 110, 6, '#ff5bb0', INK); c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.arc(0, -50, 22, Math.PI, 0); c.stroke(); _txt(c, 'SALE', 0, 10, 24, '#fff'); }],
    [50, -10, (c) => { _rr(c, -45, -50, 90, 110, 6, '#6fd3ff', INK); c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.arc(0, -50, 22, Math.PI, 0); c.stroke(); _txt(c, '-70%', 0, 10, 24, '#fff'); }],
  ] },
  creditCard: { hw: 110, h: 170, shards: ['#ffd23f', '#3a3fa8', '#ffffff'], parts: [
    [0, -85, (c, t) => { c.rotate(-.12); _rr(c, -110, -70, 220, 140, 14, '#3a3fa8', INK); _rr(c, -86, -36, 40, 30, 5, '#ffd23f'); _txt(c, '**** 4242', 10, 20, 20, '#fff'); _txt(c, 'SWIPE', 40, -36, 24, '#ffd23f'); }],
  ] },
  cart: { hw: 115, h: 200, shards: ['#b8bec9', '#ff5bb0', '#6fd3ff', '#ffd23f'], parts: [
    [0, -95, (c) => { for (const [x, y, w, h, col] of [[-80, -70, 60, 50, '#ff5bb0'], [-15, -85, 50, 65, '#6fd3ff'], [40, -60, 50, 40, '#ffd23f']]) _rr(c, x, y, w, h, 5, col, INK, 3); }],
    [0, -60, (c) => { _poly(c, [[-100, -45], [100, -45], [80, 30], [-85, 30]], 'rgba(184,190,201,.25)', '#b8bec9', 6); for (let i = -80; i < 90; i += 25) { c.beginPath(); c.moveTo(i, -45); c.lineTo(i * .9, 30); c.stroke(); } c.beginPath(); c.moveTo(100, -45); c.lineTo(125, -70); c.stroke(); }],
    [0, -12, (c) => { _circ(c, -65, 0, 13, '#333'); _circ(c, 60, 0, 13, '#333'); }],
  ] },
  // ---------- 9 LEARNING vs EGO ----------
  crownEgo: { float: true, hw: 110, h: 160, shards: ['#ffd23f', '#e8a82a', '#ff3d3d'], parts: [
    [0, 0, (c, t) => { _poly(c, [[-100, 40], [-100, -40], [-50, 0], [0, -70], [50, 0], [100, -40], [100, 40]], '#ffd23f', INK); for (const x of [-100, 0, 100]) _circ(c, x, x ? -40 : -70, 12, '#ff3d3d', INK, 3);
      _rr(c, -100, 30, 200, 26, 6, '#e8a82a', INK, 3); _txt(c, 'KNOW-IT-ALL', 0, 82, 22, '#fff', INK); }],
  ] },
  fakeTrophy: { hw: 90, h: 240, shards: ['#ffd23f', '#a8a8a8', '#8a5530'], parts: [
    [0, -20, (c) => { _rr(c, -60, -20, 120, 30, 4, '#8a5530', INK); _rr(c, -18, -60, 36, 44, 4, '#ffd23f', INK); }],
    [0, -150, (c, t) => { c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(-70, -70); c.lineTo(70, -70); c.quadraticCurveTo(70, 50, 0, 70); c.quadraticCurveTo(-70, 50, -70, -70); c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
      for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 80, -30, 26, s > 0 ? -1.6 : 1.6, s > 0 ? 1.6 : 4.7); c.stroke(); } _txt(c, '#1', 0, -10, 52, '#fff', INK); _txt(c, '(FAKE)', 0, 40, 16, INK); }],
  ] },
  chainedBook: { hw: 100, h: 180, shards: ['#7a3fa8', '#c9c9c9', '#ffffff'], parts: [
    [0, -80, (c) => { _rr(c, -90, -70, 180, 140, 8, '#7a3fa8', INK); _rr(c, -86, -64, 12, 128, 3, '#5a2a80'); _txt(c, 'NO NEED', 10, -30, 22, '#ffd23f'); }],
    [0, -80, (c, t) => { c.strokeStyle = '#c9c9c9'; c.lineWidth = 7; for (let i = -4; i <= 4; i++) { c.beginPath(); c.ellipse(i * 22, i * 14, 14, 8, -.55, 0, 7); c.stroke(); } _rr(c, -18, 20, 36, 36, 6, '#e8a82a', INK); }],
  ] },
  // ---------- 10 ACTION vs OVERTHINKING ----------
  scribble: { float: true, hw: 115, h: 170, shards: ['#9fe8ff', '#ffffff', '#5bc8c8'], parts: [
    [0, 0, (c, t) => { c.strokeStyle = '#9fe8ff'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); const r = (k) => Math.sin(k * 12.9898) * 43758.5453 % 1;
      for (let i = 0; i < 40; i++) { const a = i * 1.7 + t * 2, rad = 40 + 50 * Math.abs(r(i)); const x = Math.cos(a) * rad * 1.2, y = Math.sin(a * 1.3) * rad * .8; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); _txt(c, '???', 0, 0, 34, '#fff', INK); }],
  ] },
  maze: { hw: 100, h: 220, shards: ['#5bc8c8', '#2a5a5a', '#ffffff'], parts: [
    [0, -100, (c, t) => { _rr(c, -100, -100, 200, 200, 8, '#2a5a5a', INK); c.strokeStyle = '#9fe8ff'; c.lineWidth = 6; c.lineCap = 'square';
      const L = [[-80, -80, 80, -80], [80, -80, 80, 40], [-80, -80, -80, 80], [-80, 80, 40, 80], [-50, -50, 50, -50], [50, -50, 50, 50], [-50, -50, -50, 50], [-50, 50, 20, 50], [-20, -20, 20, -20], [-20, -20, -20, 20]];
      c.beginPath(); for (const [a, b, d, e] of L) { c.moveTo(a, b); c.lineTo(d, e); } c.stroke(); _txt(c, 'WHAT IF?', 0, 132, 26, '#fff', INK); }],
  ] },
  planStack: { hw: 95, h: 210, shards: ['#ffffff', '#d9d9d9', '#5bc8c8'], parts: [
    ...[0, 1, 2, 3, 4].map(k => [((k * 37) % 20) - 10, -18 - k * 26, (c) => _rr(c, -85, -12, 170, 24, 3, k % 2 ? '#f2f2f2' : '#e2e2e2', '#999', 2)]),
    [0, -175, (c) => { c.rotate(-.06); _rr(c, -85, -45, 170, 90, 4, '#fff', '#999', 2); _txt(c, 'PLAN v27', 0, -10, 26, INK); for (let i = 0; i < 3; i++) _rr(c, -60, 14 + i * 9, 120 - i * 30, 4, 2, '#bbb'); }],
  ] },
};

// ---------- finisher covers (thrown over the hero, then flung away with the villain) ----------
function drawCoverShape(c, kind, col, t) {
  const outline = () => { c.beginPath(); c.moveTo(-120, -170); c.quadraticCurveTo(0, -230, 120, -170); c.quadraticCurveTo(150, 60, 130, 170); for (let k = 0; k <= 6; k++) c.lineTo(130 - k * 43, 170 + (k % 2 ? 18 : 0)); c.quadraticCurveTo(-150, 60, -120, -170); };
  if (kind === 'net' || kind === 'web') {
    c.strokeStyle = col; c.lineWidth = kind === 'web' ? 3 : 5; outline(); c.stroke();
    if (kind === 'web') { for (let a = 0; a < 12; a++) { c.beginPath(); c.moveTo(0, -20); c.lineTo(Math.cos(a / 12 * 6.28) * 160, -20 + Math.sin(a / 12 * 6.28) * 190); c.stroke(); } for (let r = 30; r < 190; r += 32) { c.beginPath(); c.ellipse(0, -20, r * .85, r, 0, 0, 7); c.stroke(); } }
    else for (let k = -150; k <= 150; k += 30) { c.beginPath(); c.moveTo(k, -200); c.lineTo(k + 60, 190); c.moveTo(k + 60, -200); c.lineTo(k, 190); c.stroke(); }
    return;
  }
  if (kind === 'fog' || kind === 'smoke') { c.fillStyle = col; for (const [x, y, r] of [[-60, -120, 80], [50, -130, 90], [0, -40, 110], [-80, 40, 90], [80, 50, 95], [0, 120, 90]]) { c.beginPath(); c.arc(x + Math.sin(t * 3 + x) * 8, y, r, 0, 7); c.fill(); } return; }
  if (kind === 'chains' || kind === 'rope') {
    c.strokeStyle = col; c.lineWidth = kind === 'rope' ? 14 : 9;
    for (let y = -150; y <= 150; y += 42) { c.beginPath(); for (let x = -130; x <= 130; x += 26) { kind === 'rope' ? c.lineTo(x, y + Math.sin(x * .05 + y) * 10) : c.ellipse(x, y, 13, 8, 0, 0, 7); } c.stroke(); }
    return;
  }
  c.fillStyle = col; outline(); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 7;
  if (kind === 'paper' || kind === 'receipt') { c.strokeStyle = 'rgba(60,60,60,.35)'; c.lineWidth = 3; for (let y = -160; y < 160; y += 22) { c.beginPath(); c.moveTo(-100, y); c.lineTo(100 - (y % 44 ? 40 : 0), y); c.stroke(); } if (kind === 'receipt') _txt(c, 'TOTAL $$$$', 0, 120, 24, '#e04a4a'); return; }
  if (kind === 'cape') { c.fillStyle = 'rgba(255,215,63,.9)'; _txt(c, 'EGO', 0, 0, 60, '#ffd23f', INK); return; }
  if (kind === 'scribble') { c.strokeStyle = '#9fe8ff'; c.lineWidth = 5; c.beginPath(); for (let i = 0; i < 30; i++) c.lineTo(Math.sin(i * 2.1) * 120, -170 + i * 11); c.stroke(); return; }
  for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(k * 45, -190); c.lineTo(k * 52, 170); c.stroke(); c.beginPath(); c.moveTo(-130, k * 60); c.lineTo(130, k * 60); c.stroke(); }
}

// ---------- rewards at the summit ----------
function drawRewardShape(c, kind, t, k, win) {
  // origin = base of the reward on the landing; k = pop-in 0..1
  c.scale(k, k);
  const lt = Math.max(0, t - win);
  if (kind === 'trophy') { _rr(c, -60, -30, 120, 30, 4, '#8a5530', INK); _rr(c, -16, -80, 32, 50, 4, '#ffd23f', INK); c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(-75, -230); c.lineTo(75, -230); c.quadraticCurveTo(75, -100, 0, -80); c.quadraticCurveTo(-75, -100, -75, -230); c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 85, -190, 28, s > 0 ? -1.6 : 1.6, s > 0 ? 1.6 : 4.7); c.stroke(); } _txt(c, '★', 0, -165, 50, '#fff'); return; }
  if (kind === 'sunrise') { const y = -120 - 120 * Math.min(1, lt / 1.5); c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 12; i++) { c.save(); c.translate(0, y); c.rotate(i / 12 * 6.28 + t * .3); c.fillStyle = 'rgba(255,200,90,.25)'; c.fillRect(-8, 0, 16, 260); c.restore(); } c.restore(); _circ(c, 0, y, 110, '#ffcf5a'); _circ(c, 0, y, 80, '#ffe28a'); return; }
  if (kind === 'tree') { const g = Math.min(1, lt / 1.4) * .85 + .15; _rr(c, -14, -200 * g, 28, 200 * g, 6, '#7b5635', INK, 3); for (const [x, y, r] of [[0, -230, 70], [-60, -190, 55], [60, -195, 58], [0, -160, 60]]) _circ(c, x * g, y * g, r * g, '#5fbb2f', INK, 3); return; }
  if (kind === 'medal') { _poly(c, [[-40, -260], [-10, -260], [20, -150], [-10, -150]], '#3a7bd5'); _poly(c, [[40, -260], [10, -260], [-20, -150], [10, -150]], '#e04a4a'); _circ(c, 0, -110, 60, '#ffd23f', INK); _circ(c, 0, -110, 44, null, '#e8a82a', 4); _txt(c, '1', 0, -108, 50, '#8a5a10'); return; }
  if (kind === 'key') { c.rotate(Math.sin(t * 2) * .1); _circ(c, 0, -210, 50, null, '#ffd23f', 18); _rr(c, -9, -165, 18, 150, 6, '#ffd23f'); _rr(c, 0, -60, 40, 14, 4, '#ffd23f'); _rr(c, 0, -30, 30, 14, 4, '#ffd23f'); return; }
  if (kind === 'heart') { const s = 1 + .06 * Math.sin(t * 8); c.save(); c.translate(0, -150); c.scale(s, s); c.fillStyle = '#ff4f7b'; c.beginPath(); c.moveTo(0, 80); c.bezierCurveTo(-120, 0, -70, -110, 0, -45); c.bezierCurveTo(70, -110, 120, 0, 0, 80); c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); c.restore(); return; }
  if (kind === 'star') { const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 45 : 110; pts.push([Math.cos(a) * r, -150 + Math.sin(a) * r]); } c.rotate(Math.sin(t * 2) * .05); _poly(c, pts, '#ffd23f', INK); return; }
  if (kind === 'crown') { c.translate(0, Math.sin(t * 3) * 6); _poly(c, [[-100, -60], [-100, -150], [-50, -110], [0, -180], [50, -110], [100, -150], [100, -60]], '#ffd23f', INK); _rr(c, -100, -70, 200, 30, 6, '#e8a82a', INK, 3); for (const x of [-100, 0, 100]) _circ(c, x, x ? -150 : -180, 12, '#6fd3ff', INK, 3); return; }
  if (kind === 'diploma') { c.rotate(-.1); _rr(c, -110, -170, 220, 80, 40, '#fff4d8', INK); _rr(c, -10, -170, 20, 80, 2, '#e04a4a'); _poly(c, [[-10, -90], [10, -90], [20, -50], [0, -62], [-20, -50]], '#e04a4a'); return; }
  if (kind === 'rocket') { const up = Math.max(0, lt - .6); c.translate(0, -up * up * 900); _poly(c, [[0, -260], [40, -180], [40, -60], [-40, -60], [-40, -180]], '#f2f2f7', INK); _circ(c, 0, -160, 18, '#6fd3ff', INK, 3); _poly(c, [[-40, -100], [-75, -40], [-40, -60]], '#e04a4a', INK, 3); _poly(c, [[40, -100], [75, -40], [40, -60]], '#e04a4a', INK, 3);
    if (up > 0) { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 8; i++) _circ(c, Math.sin(t * 40 + i) * 14, -40 + i * 20, 26 - i * 2, i % 2 ? '#ffb347' : '#ffd23f'); c.restore(); } return; }
}

// ======================= SERIES 2 =======================
Object.assign(PROPS, {
  // 1 REST vs DOOMSCROLLING
  phoneFeed: { float: true, hw: 70, h: 200, shards: ['#111', '#6fa8ff', '#ff5b8a'], parts: [
    [0, 0, (c, t) => { _rr(c, -62, -110, 124, 220, 22, '#111', '#444'); _rr(c, -52, -96, 104, 192, 12, '#1d2440');
      for (let i = 0; i < 5; i++) { const y = -90 + ((i * 46 - t * 120) % 230 + 230) % 230; if (y > 80) continue; _rr(c, -44, y, 88, 38, 6, ['#ff5b8a', '#6fa8ff', '#ffd23f', '#7cf08a', '#b98cff'][i]); }
      _txt(c, '∞', 0, 112 + 20, 34, '#6fa8ff', INK); }],
  ] },
  energyDrink: { hw: 55, h: 230, shards: ['#7cf08a', '#222', '#c9c9c9'], parts: [
    [0, -115, (c) => { _rr(c, -52, -110, 104, 220, 14, '#1d1d24', INK); _rr(c, -44, -118, 88, 14, 6, '#c9c9c9', INK, 3); c.fillStyle = '#7cf08a'; _poly(c, [[-10, -60], [20, -60], [0, -10], [22, -10], [-16, 60], [0, 5], [-22, 5]], '#7cf08a'); _txt(c, '3 AM', 0, 85, 26, '#fff'); }],
  ] },
  laptop: { hw: 110, h: 190, shards: ['#b8bec9', '#6fa8ff', '#222'], parts: [
    [0, -14, (c) => { _poly(c, [[-115, 0], [115, 0], [100, -24], [-100, -24]], '#b8bec9', INK); }],
    [0, -100, (c, t) => { _rr(c, -100, -80, 200, 140, 10, '#2a2a33', INK); _rr(c, -88, -68, 176, 112, 4, '#1d2440'); _txt(c, 'AUTOPLAY', 0, -34, 22, '#6fa8ff'); _txt(c, 'NEXT IN ' + (5 - Math.floor(t * 2) % 5), 0, -2, 18, '#fff'); _rr(c, -60, 22, 120 * ((t * .4) % 1), 8, 4, '#ff5b8a'); }],
  ] },
  // 2 HONESTY vs LIES
  smileMask: { float: true, hw: 95, h: 170, shards: ['#f4e8d0', '#ffd23f', '#222'], parts: [
    [0, 0, (c, t) => { c.fillStyle = '#f4e8d0'; c.beginPath(); c.ellipse(0, 0, 90, 105, 0, 0, 7); c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
      for (const s of [-1, 1]) { c.fillStyle = '#2a2230'; c.beginPath(); c.ellipse(s * 34, -20, 22, 12, s * .3, 0, 7); c.fill(); }
      c.lineWidth = 8; c.beginPath(); c.arc(0, 20, 46, .25, Math.PI - .25); c.stroke(); c.fillStyle = '#ff9bb0'; _circ(c, -54, 22, 12, '#ff9bb0'); _circ(c, 54, 22, 12, '#ff9bb0');
      c.strokeStyle = '#ffd23f'; c.lineWidth = 4; c.beginPath(); c.moveTo(-90, -10); c.lineTo(-130, -30 + Math.sin(t * 3) * 6); c.moveTo(90, -10); c.lineTo(130, -30 + Math.sin(t * 3) * 6); c.stroke(); }],
  ] },
  crossedFingers: { hw: 80, h: 240, shards: ['#efdcc2', '#b98cff', '#ffffff'], parts: [
    [0, -60, (c) => { _rr(c, -60, -60, 120, 110, 30, '#efdcc2', INK); }],
    [-18, -170, (c) => { c.rotate(.28); _rr(c, -18, -80, 36, 140, 18, '#efdcc2', INK); }],
    [18, -170, (c) => { c.rotate(-.28); _rr(c, -18, -80, 36, 140, 18, '#efdcc2', INK); }],
    [0, -40, (c) => _txt(c, 'TRUST ME', 0, 0, 20, '#7a3fa8')],
  ] },
  notMeSign: { hw: 100, h: 240, shards: ['#8a5530', '#f4e8d0', '#7a3fa8'], parts: [
    [0, -60, (c) => _rr(c, -10, -60, 20, 120, 4, '#8a5530', INK)],
    [0, -175, (c) => { c.rotate(-.05); _rr(c, -100, -60, 200, 120, 8, '#f4e8d0', INK); _txt(c, "IT WASN'T", 0, -18, 28, '#7a3fa8'); _txt(c, 'ME!', 0, 22, 40, '#e04a4a'); }],
  ] },
  // 3 KINDNESS vs SELFISHNESS
  mineClaw: { float: true, hw: 105, h: 190, shards: ['#b8bec9', '#ffd23f', '#555'], parts: [
    [0, -70, (c) => { _rr(c, -8, -120, 16, 90, 4, '#888'); _rr(c, -40, -40, 80, 30, 8, '#b8bec9', INK); }],
    [0, 20, (c, t) => { const o = .3 + .2 * Math.sin(t * 3); c.strokeStyle = '#b8bec9'; c.lineWidth = 14; c.lineCap = 'round'; for (const s of [-1, 0, 1]) { c.beginPath(); c.moveTo(s * 25, -60); c.lineTo(s * (40 + 40 * o), 10); c.lineTo(s * 20, 50); c.stroke(); } _txt(c, 'MINE!', 0, -10, 30, '#ffd23f', INK); }],
  ] },
  chest: { hw: 105, h: 180, shards: ['#8a5530', '#ffd23f', '#555'], parts: [
    [0, -55, (c) => { _rr(c, -100, -55, 200, 110, 8, '#8a5530', INK); for (const x of [-70, 70]) _rr(c, x - 8, -55, 16, 110, 2, '#ffd23f'); _rr(c, -22, -20, 44, 50, 6, '#c9c9c9', INK); _circ(c, 0, 0, 7, INK); }],
    [0, -135, (c) => { c.beginPath(); c.moveTo(-100, 25); c.quadraticCurveTo(0, -55, 100, 25); c.closePath(); c.fillStyle = '#9b6335'; c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); _txt(c, 'KEEP OUT', 0, 2, 18, '#ffd23f'); }],
  ] },
  notMyProblem: { hw: 110, h: 200, shards: ['#9a8f6a', '#e04a4a', '#fff'], parts: [0, 1, 2].map(r => [0, -30 - r * 62, (c) => { for (let k = 0; k < 4; k++) _rr(c, -110 + k * 55 + (r % 2) * 27, -30, 54, 60, 3, r % 2 ? '#9a8f6a' : '#8a8060', '#3a3626', 3); if (r === 1) _txt(c, 'NOT MY', 0, 0, 26, '#fff', INK); if (r === 0) _txt(c, 'PROBLEM', 0, 0, 26, '#fff', INK); }]) },
  // 4 RESILIENCE vs FAILURE
  reportF: { float: true, hw: 90, h: 190, shards: ['#ffffff', '#e04a4a', '#999'], parts: [
    [0, 0, (c, t) => { c.rotate(.08); _rr(c, -85, -110, 170, 220, 6, '#fff', '#999', 3); for (let i = 0; i < 6; i++) _rr(c, -65, -80 + i * 22, 90, 6, 3, '#ccc'); c.strokeStyle = '#e04a4a'; c.lineWidth = 6; c.beginPath(); c.arc(40, 50, 40, 0, 7); c.stroke(); _txt(c, 'F', 40, 52, 58, '#e04a4a'); }],
  ] },
  rejected: { hw: 100, h: 180, shards: ['#ffffff', '#e04a4a', '#ddd'], parts: [
    [0, -80, (c) => { c.rotate(-.1); _poly(c, [[-90, -70], [80, -80], [95, 60], [-80, 75]], '#f2f2f2', '#999'); for (let i = 0; i < 5; i++) _rr(c, -60, -50 + i * 20, 110, 5, 2, '#ccc');
      c.rotate(-.25); _rr(c, -85, -24, 170, 48, 6, null, '#e04a4a', 6); _txt(c, 'REJECTED', 0, 0, 30, '#e04a4a'); }],
  ] },
  brokenLadder: { hw: 70, h: 260, shards: ['#a8763e', '#6b4520', '#ffd23f'], parts: [
    [-45, -130, (c) => _rr(c, -8, -130, 16, 260, 4, '#a8763e', INK, 3)],
    [45, -110, (c) => { c.rotate(.12); _rr(c, -8, -110, 16, 220, 4, '#a8763e', INK, 3); }],
    ...[0, 1, 2, 3].map(k => [0, -30 - k * 60, (c) => { if (k === 2) { c.rotate(.5); _rr(c, -50, -6, 50, 12, 3, '#8a5a30', INK, 2); } else _rr(c, -45, -6, 90, 12, 3, '#8a5a30', INK, 2); }]),
  ] },
  // 5 CREATIVITY vs COPYING
  ctrlC: { float: true, hw: 115, h: 120, shards: ['#e6e6ee', '#5bc8f0', '#555'], parts: [
    [-58, 0, (c) => { _rr(c, -52, -52, 104, 104, 14, '#e6e6ee', INK); _rr(c, -44, -48, 88, 84, 10, '#f8f8fc'); _txt(c, 'CTRL', 0, -6, 24, '#555'); }],
    [58, 0, (c, t) => { c.translate(0, Math.max(0, Math.sin(t * 6)) * 6); _rr(c, -52, -52, 104, 104, 14, '#e6e6ee', INK); _rr(c, -44, -48, 88, 84, 10, '#f8f8fc'); _txt(c, 'C', 0, -6, 44, '#5bc8f0'); }],
  ] },
  copier: { hw: 105, h: 200, shards: ['#d9d9e0', '#5bc8f0', '#ffffff'], parts: [
    [0, -55, (c) => { _rr(c, -105, -55, 210, 110, 8, '#d9d9e0', INK); _rr(c, -70, -20, 140, 14, 4, '#333'); _rr(c, 50, -45, 40, 16, 4, '#7cf08a'); }],
    [0, -130, (c) => { _rr(c, -110, -20, 220, 30, 6, '#bfbfc8', INK); _rr(c, -60, -30, 120, 12, 2, '#fff'); }],
    [70, -35, (c, t) => { for (let i = 0; i < 3; i++) { c.save(); c.translate(i * 12 + ((t * 60) % 30), -i * 6); _rr(c, 0, -10, 70, 50, 2, '#fff', '#aaa', 2); _txt(c, 'COPY', 35, 15, 14, '#5bc8f0'); c.restore(); } }],
  ] },
  copyStamp: { hw: 80, h: 230, shards: ['#e04a4a', '#8a5530', '#fff'], parts: [
    [0, -170, (c) => { _rr(c, -22, -60, 44, 90, 10, '#8a5530', INK); _circ(c, 0, -70, 34, '#8a5530', INK); }],
    [0, -60, (c) => { _rr(c, -80, -40, 160, 50, 8, '#555', INK); _rr(c, -76, 8, 152, 24, 4, '#e04a4a'); }],
    [0, -10, (c) => { _rr(c, -90, -4, 180, 14, 2, '#fff', '#ccc', 2); _txt(c, 'COPY', 0, -30 + 60, 1, '#fff'); }],
    [0, 30, (c) => _txt(c, 'COPY', 0, 0, 34, '#e04a4a', INK)],
  ] },
  // 6 MINDFULNESS vs STRESS
  notifStorm: { float: true, hw: 120, h: 170, shards: ['#ff3d3d', '#ffffff', '#ffd23f'], parts: [[-70, -40], [10, -70], [75, -20], [-30, 20], [55, 45]].map(([x, y], i) => [x, y, (c, t) => { c.translate(Math.sin(t * 9 + i) * 4, 0); _circ(c, 0, 0, 34, '#ff3d3d', INK); _txt(c, '!', 0, 2, 40, '#fff'); }]) },
  billPile: { hw: 105, h: 190, shards: ['#fff7d8', '#e04a4a', '#ccc'], parts: [0, 1, 2, 3, 4].map(k => [((k * 29) % 40) - 20, -20 - k * 34, (c) => { c.rotate(((k * 37) % 10 - 5) * .03); _rr(c, -95, -24, 190, 48, 3, '#fff7d8', '#b8a878', 2); _txt(c, k === 4 ? 'PAST DUE' : 'BILL $' + (120 + k * 85), 0, 0, k === 4 ? 26 : 20, k === 4 ? '#e04a4a' : INK); }]) },
  bossPhone: { hw: 90, h: 200, shards: ['#333', '#e04a4a', '#ffd23f'], parts: [
    [0, -60, (c) => { _rr(c, -85, -55, 170, 110, 20, '#2a2a33', INK); for (let i = 0; i < 9; i++) _circ(c, -40 + (i % 3) * 40, -25 + Math.floor(i / 3) * 28, 9, '#555'); }],
    [0, -150, (c, t) => { c.rotate(Math.sin(t * 30) * .06); _rr(c, -95, -26, 190, 52, 24, '#e04a4a', INK); _txt(c, 'BOSS', 0, 0, 30, '#fff'); }],
  ] },
  // 7 AMBITION vs SETTLING
  goodEnough: { float: true, hw: 100, h: 200, shards: ['#c9c9c9', '#3a7bd5', '#ffffff'], parts: [
    [-25, 70, (c) => _poly(c, [[-15, 0], [15, 0], [0, 70]], '#3a7bd5')], [25, 70, (c) => _poly(c, [[-15, 0], [15, 0], [0, 70]], '#e04a4a')],
    [0, 0, (c) => { _circ(c, 0, 0, 80, '#c9c9c9', INK); _circ(c, 0, 0, 64, null, '#a0a0a0', 4); _txt(c, 'GOOD', 0, -14, 26, '#555'); _txt(c, 'ENOUGH', 0, 16, 24, '#555'); }],
  ] },
  comfortDome: { hw: 110, h: 180, shards: ['#bfe8ff', '#ffffff', '#7fb2ff'], parts: [
    [0, -10, (c, t) => { c.fillStyle = 'rgba(190,232,255,.35)'; c.beginPath(); c.arc(0, 0, 110, Math.PI, 0); c.fill(); c.strokeStyle = '#bfe8ff'; c.lineWidth = 5; c.stroke(); c.strokeStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(-30, -50, 50, Math.PI * 1.1, Math.PI * 1.5); c.stroke();
      _rr(c, -40, -40, 80, 34, 10, '#ff9bd0', INK, 3); _txt(c, 'COMFORT ZONE', 0, -130, 20, '#bfe8ff', INK); }],
  ] },
  safeCone: { hw: 75, h: 230, shards: ['#ff8a2f', '#ffffff', '#333'], parts: [
    [0, -12, (c) => _rr(c, -75, -12, 150, 24, 4, '#333')],
    [0, -120, (c) => { _poly(c, [[-60, 105], [60, 105], [12, -100], [-12, -100]], '#ff8a2f', INK); _poly(c, [[-38, 40], [38, 40], [30, 10], [-30, 10]], '#fff'); _poly(c, [[-25, -20], [25, -20], [18, -48], [-18, -48]], '#fff'); }],
    [0, -250, (c) => { _rr(c, -85, -22, 170, 44, 8, '#fff', INK, 3); _txt(c, 'PLAY IT SAFE', 0, 0, 20, '#ff8a2f'); }],
  ] },
  // 8 OWNERSHIP vs BLAME
  pointFinger: { float: true, hw: 115, h: 130, shards: ['#efdcc2', '#c0603a', '#ffffff'], parts: [
    [-20, 0, (c, t) => { c.translate(Math.sin(t * 8) * 8, 0); _rr(c, -70, -40, 100, 80, 26, '#efdcc2', INK); _rr(c, 10, -28, 110, 30, 15, '#efdcc2', INK); for (let i = 0; i < 3; i++) _rr(c, -50 + i * 26, 20, 24, 40, 12, '#e2cba8', INK, 3); }],
    [0, -80, (c) => _txt(c, 'YOUR FAULT', 0, 0, 26, '#c0603a', INK)],
  ] },
  megaphone: { hw: 110, h: 190, shards: ['#e04a4a', '#ffffff', '#555'], parts: [
    [-20, -90, (c, t) => { c.rotate(-.2); _poly(c, [[-80, -25], [40, -70], [40, 70], [-80, 25]], '#e04a4a', INK); _rr(c, -100, -28, 30, 56, 6, '#555', INK); _rr(c, -60, 25, 24, 50, 6, '#555', INK); }],
    [70, -110, (c, t) => { c.strokeStyle = '#fff'; c.lineWidth = 4; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0, 0, 20 + i * 18 + ((t * 40) % 18), -.6, .6); c.stroke(); } }],
    [0, -10, (c) => _txt(c, 'NOT ME!', 0, 0, 30, '#fff', INK)],
  ] },
  redTape: { hw: 105, h: 200, shards: ['#d62f2f', '#ff8a8a', '#ffffff'], parts: [0, 1, 2, 3, 4, 5].map(k => [0, -30 - k * 28, (c, t) => { c.rotate((k % 2 ? 1 : -1) * (.25 + k * .03)); _rr(c, -105, -12, 210, 24, 4, '#d62f2f', '#7a1010', 2); if (k === 2) _txt(c, 'RED TAPE', 0, 0, 18, '#fff'); if (k === 4) _txt(c, 'FORM 27B', 0, 0, 16, '#fff'); }]) },
  // 9 INDEPENDENCE vs PEER PRESSURE
  crowdBubbles: { float: true, hw: 120, h: 180, shards: ['#ffffff', '#ff5bd2', '#ddd'], parts: [[-60, -50, 'EVERYONE'], [55, -10, "IS DOING"], [-10, 55, 'IT!']].map(([x, y, s], i) => [x, y, (c, t) => { c.translate(0, Math.sin(t * 4 + i) * 5); _rr(c, -70, -28, 140, 56, 26, '#fff', INK, 3); _txt(c, s, 0, 0, 22, '#c03aa0'); }]) },
  cutoutCrowd: { hw: 115, h: 220, shards: ['#c9a074', '#8a6a4a', '#ffffff'], parts: [-80, -27, 27, 80].map((x, i) => [x, -100 - (i % 2) * 15, (c, t) => { c.rotate(Math.sin(t * 2 + i) * .04); _rr(c, -24, -20, 48, 120, 8, '#c9a074', '#6b4f33', 3); _circ(c, 0, -50, 30, '#c9a074', '#6b4f33', 3); c.strokeStyle = '#6b4f33'; c.lineWidth = 3; c.beginPath(); c.arc(0, -44, 12, .2, Math.PI - .2); c.stroke(); _circ(c, -10, -56, 4, '#6b4f33'); _circ(c, 10, -56, 4, '#6b4f33'); }]) },
  fomoSign: { hw: 95, h: 240, shards: ['#ff5bd2', '#222', '#ffffff'], parts: [
    [0, -60, (c) => _rr(c, -8, -60, 16, 120, 3, '#555')],
    [0, -170, (c, t) => { _rr(c, -95, -55, 190, 110, 14, '#222', '#ff5bd2', 6); c.save(); c.shadowColor = '#ff5bd2'; c.shadowBlur = 20 + Math.sin(t * 10) * 8; _txt(c, 'FOMO', 0, 0, 50, '#ff9be8'); c.restore(); }],
  ] },
  // 10 HOPE vs DESPAIR
  brokenHeart: { float: true, hw: 105, h: 170, shards: ['#4a4f6a', '#7a7f9a', '#222'], parts: [
    [-30, 0, (c) => { c.fillStyle = '#4a4f6a'; c.beginPath(); c.moveTo(30, 90); c.bezierCurveTo(-40, 40, -110, -20, -60, -80); c.bezierCurveTo(-30, -110, 10, -90, 30, -60); c.lineTo(10, -30); c.lineTo(36, 0); c.lineTo(14, 30); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); }],
    [30, 0, (c) => { c.fillStyle = '#4a4f6a'; c.beginPath(); c.moveTo(-30, 90); c.bezierCurveTo(40, 40, 110, -20, 60, -80); c.bezierCurveTo(30, -110, -10, -90, -30, -60); c.lineTo(-10, -30); c.lineTo(-36, 0); c.lineTo(-14, 30); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); }],
  ] },
  noWall: { hw: 110, h: 210, shards: ['#3a3f55', '#2a2e40', '#e04a4a'], parts: [0, 1, 2, 3].map(r => [0, -26 - r * 52, (c) => { for (let k = 0; k < 4; k++) { _rr(c, -110 + k * 55 + (r % 2) * 27, -25, 54, 50, 3, '#3a3f55', '#20232f', 3); _txt(c, 'NO', -83 + k * 55 + (r % 2) * 27, 0, 18, '#e04a4a'); } }]) },
  giveUpPit: { hw: 105, h: 210, shards: ['#111', '#555', '#8a5530'], parts: [
    [0, -14, (c, t) => { c.fillStyle = '#0a0a10'; c.beginPath(); c.ellipse(0, 0, 105, 24, 0, 0, 7); c.fill(); c.strokeStyle = '#333'; c.lineWidth = 4; c.stroke(); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(90,80,140,.2)'; c.beginPath(); c.ellipse(0, -10 - Math.sin(t * 2) * 4, 70, 14, 0, 0, 7); c.fill(); c.restore(); }],
    [50, -110, (c) => { _rr(c, -6, -10, 12, 110, 3, '#6b4520'); c.rotate(.08); _rr(c, -75, -70, 150, 64, 6, '#8a5530', INK); _txt(c, 'GIVE UP', 0, -38, 26, '#fff'); }],
  ] },
});

// new finisher covers and rewards for series 2 (others fall back to the series 1 shapes)
const _coverS1 = drawCoverShape;
drawCoverShape = function (c, kind, col, t) {
  if (kind === 'bubble') { c.fillStyle = 'rgba(220,240,255,.55)'; c.beginPath(); c.roundRect(-130, -200, 260, 380, 30); c.fill(); c.strokeStyle = col; c.lineWidth = 3; c.stroke(); for (let y = -180; y < 170; y += 34) for (let x = -110; x < 120; x += 34) { c.beginPath(); c.arc(x + ((y / 34) % 2) * 17, y, 13, 0, 7); c.stroke(); } return; }
  if (kind === 'tape') { for (let k = -4; k <= 4; k++) { c.save(); c.rotate((k % 2 ? 1 : -1) * .5); _rr(c, -170, k * 40 - 14, 340, 28, 4, col, '#7a1010', 2); c.restore(); } return; }
  if (kind === 'strings') { c.strokeStyle = col; c.lineWidth = 3; _rr(c, -150, -320, 300, 20, 6, '#8a5530', INK); for (const x of [-120, -60, 0, 60, 120]) { c.beginPath(); c.moveTo(x, -300); c.lineTo(x * .6 + Math.sin(t * 6 + x) * 10, 120); c.stroke(); } return; }
  if (kind === 'shroud') { c.fillStyle = col; c.beginPath(); c.moveTo(-130, -200); c.quadraticCurveTo(0, -260, 130, -200); c.lineTo(150, 180); for (let k = 0; k <= 6; k++) c.lineTo(150 - k * 50, 180 + (k % 2 ? 26 : 0)); c.closePath(); c.fill(); c.save(); c.globalCompositeOperation = 'lighter'; _circ(c, -40, -60, 10, 'rgba(120,110,200,.6)'); _circ(c, 40, -60, 10, 'rgba(120,110,200,.6)'); c.restore(); return; }
  _coverS1(c, kind, col, t);
};
const _rewardS1 = drawRewardShape;
drawRewardShape = function (c, kind, t, k, win) {
  const lt = Math.max(0, t - win);
  if (kind === 'moon') { c.scale(k, k); c.save(); c.globalCompositeOperation = 'lighter'; _circ(c, 0, -170, 130, 'rgba(255,245,200,.18)'); c.restore(); c.beginPath(); c.arc(0, -170, 85, 1.2, 5.08, false); c.arc(60, -170, 84.4, 4.36, 1.92, true); c.closePath(); c.fillStyle = '#f7f2c8'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); for (const [x, y] of [[-120, -260], [110, -110], [-90, -60], [90, -280]]) { const s = 1 + .3 * Math.sin(t * 6 + x); _txt(c, '✦', x, y, 30 * s, '#ffe9a0'); } return; }
  if (kind === 'shield') { c.scale(k, k); _poly(c, [[-90, -260], [90, -260], [90, -150], [0, -50], [-90, -150]], '#3a7bd5', INK); _poly(c, [[-60, -235], [60, -235], [60, -155], [0, -85], [-60, -155]], '#6fa8ff'); _txt(c, '✓', 0, -170, 70, '#fff'); return; }
  if (kind === 'flower') { c.scale(k, k); const g = Math.min(1, lt / 1.2) * .8 + .2; _rr(c, -6, -200 * g, 12, 200 * g, 4, '#4fae5a'); for (let i = 0; i < 6; i++) { c.save(); c.translate(0, -210 * g); c.rotate(i / 6 * 6.28 + t * .3); c.fillStyle = '#ff8fd0'; c.beginPath(); c.ellipse(0, -40 * g, 22 * g, 40 * g, 0, 0, 7); c.fill(); c.restore(); } _circ(c, 0, -210 * g, 22 * g, '#ffd23f'); return; }
  if (kind === 'mountain') { c.scale(k, k); _poly(c, [[-150, 0], [0, -230], [150, 0]], '#7d8596', INK); _poly(c, [[-48, -156], [0, -230], [48, -156], [20, -140], [0, -160], [-22, -140]], '#ffffff'); _rr(c, -3, -320, 6, 95, 2, '#333'); _poly(c, [[3, -320], [70, -300 + Math.sin(t * 8) * 6], [3, -280]], '#e04a4a'); return; }
  if (kind === 'lightbulb') { c.scale(k, k); c.save(); c.globalCompositeOperation = 'lighter'; _circ(c, 0, -190, 130, 'rgba(255,230,120,.25)'); c.restore(); _circ(c, 0, -190, 80, '#ffe680', INK); _rr(c, -36, -120, 72, 60, 8, '#b8bec9', INK); c.strokeStyle = '#e8a82a'; c.lineWidth = 5; c.beginPath(); c.moveTo(-20, -150); c.lineTo(-8, -200); c.lineTo(8, -170); c.lineTo(20, -200); c.stroke(); return; }
  if (kind === 'lotus') { c.scale(k, k); for (let i = -3; i <= 3; i++) { c.save(); c.translate(0, -80); c.rotate(i * .32); c.fillStyle = i % 2 ? '#ff9bd0' : '#ffc0e3'; c.beginPath(); c.ellipse(0, -60, 26, 70, 0, 0, 7); c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); c.restore(); } c.fillStyle = '#5fbb2f'; c.beginPath(); c.ellipse(0, -60, 130, 22, 0, 0, Math.PI); c.fill(); return; }
  if (kind === 'torch') { c.scale(k, k); _poly(c, [[-30, -150], [30, -150], [12, 0], [-12, 0]], '#8a5530', INK); _rr(c, -40, -170, 80, 26, 6, '#ffd23f', INK); c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) _circ(c, Math.sin(t * 13 + i) * 18, -200 - i * 16, 40 - i * 4, i % 2 ? '#ff7a2f' : '#ffd23f'); c.restore(); return; }
  if (kind === 'compass') { c.scale(k, k); c.translate(0, -160); _circ(c, 0, 0, 100, '#e8c27a', INK); _circ(c, 0, 0, 82, '#fbf7ec'); c.rotate(Math.sin(t * 2) * .15); _poly(c, [[0, -70], [16, 0], [-16, 0]], '#e04a4a'); _poly(c, [[0, 70], [16, 0], [-16, 0]], '#3a3f55'); _circ(c, 0, 0, 8, INK); return; }
  if (kind === 'wings') { c.scale(k, k); c.translate(0, -170 - Math.sin(t * 3) * 10); for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.rotate(Math.sin(t * 6) * .15); for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#e9eef8'; c.beginPath(); c.ellipse(40 + i * 24, -30 + i * 14, 70 - i * 9, 22, -.5 + i * .12, 0, 7); c.fill(); c.strokeStyle = '#b8c2d8'; c.lineWidth = 2; c.stroke(); } c.restore(); } return; }
  if (kind === 'rainbow') { c.scale(k, k); const g = Math.min(1, lt / 1.2) * .9 + .1; ['#e04a4a', '#ff8a2f', '#ffd23f', '#4fae5a', '#3a7bd5', '#8f72c9'].forEach((col, i) => { c.strokeStyle = col; c.lineWidth = 16; c.beginPath(); c.arc(0, 0, 230 - i * 16, Math.PI, Math.PI + Math.PI * g); c.stroke(); }); return; }
  _rewardS1(c, kind, t, k, win);
};

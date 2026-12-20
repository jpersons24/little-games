/* Diving: swipe up to jump off the diving board.
   A longer swipe = a higher jump with more flips (1 to 3).
   A fairly straight swipe = a clean dive, which scores.
   A crooked swipe = a silly belly flop with a giant splash.
   A tap or tiny swipe = a cannonball.
   Nothing is ever a "fail": every jump ends in a splash. */
{
const cv = document.getElementById('c'), x = cv.getContext('2d');
const scoreEl = document.getElementById('score');
FX.soundButton(document.getElementById('sound'));

const AIM_CLEAN = 0.3;    // inside this: a clean dive
const MIN_POWER = 0.35;   // weaker than this: cannonball

let W, H, m, sea, board, L;
let score = 0, diver, words = [], drops = [], ripples = [], bubbles = [], clouds = [], clock = 0, idle = 0, cheer = 0, boardFlex = 0, boardV = 0;

function layout() {
  const dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
  m = Math.min(W, H);
  sea = H * 0.66;                                         // water surface
  const tx = Math.max(W * 0.06, 20), tw = m * 0.12;       // tower
  board = { tower: tx, towerW: tw, y: H * 0.36, x0: tx + tw, x1: tx + tw + Math.min(m * 0.38, W * 0.35) };
  L = m * 0.16;                                           // diver height
  if (!diver || diver.state === 'ready') newDiver();
  if (!clouds.length) for (let i = 0; i < 3; i++) clouds.push({ x: Math.random() * W, y: H * (0.06 + Math.random() * 0.12), s: 0.6 + Math.random() * 0.5, v: 5 + Math.random() * 8 });
}
function newDiver() { diver = { state: 'ready', x: board.x1 - L * 0.25, y: board.y, rot: 0, pose: 'stand', a: 1, t: 0 }; idle = 0; }

/* ---------- input ---------- */
let down = null;
addEventListener('pointerdown', e => { if (e.target.closest('button')) return; down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
addEventListener('pointerup', e => {
  if (!down || diver.state !== 'ready') { down = null; return; }
  const s = FX.readSwipe(down, { x: e.clientX, y: e.clientY, t: performance.now() }, m); down = null;
  if (!s.tap && s.dy > -20) return;
  jump(s);
});

function jump(s) {
  let kind, flips;
  if (s.power < MIN_POWER) { kind = 'cannon'; flips = 0; }
  else { kind = Math.abs(s.aim) < AIM_CLEAN ? 'clean' : 'flop'; flips = Math.max(1, Math.min(3, Math.round(s.power))); }
  const p = Math.min(2.5, Math.max(0.3, s.power));
  const ex = Math.min(W * 0.9, board.x1 + m * (0.15 + p * 0.12));
  // rotation at the moment it hits the water: head-down for a dive, flat for a flop, upright for a cannonball
  const endRot = kind === 'clean' ? Math.PI + flips * Math.PI * 2 : kind === 'flop' ? Math.PI / 2 + flips * Math.PI * 2 : 0;
  Object.assign(diver, {
    state: 'air', t: 0, dur: 0.9 + p * 0.25, kind, flips,
    x0: diver.x, y0: diver.y, ex, ey: sea, peak: Math.max(H * 0.1 + L * 0.6, board.y - m * (0.08 + p * 0.07)), endRot,
  });
  boardV = m * 1.5; sfx.jump(diver.dur, flips);
}

/* ---------- sound effects (all made with Web Audio, no files) ---------- */
const sfx = {
  jump(dur, flips) {
    FX.tone(170, 0, 0.35, 'sine', 0.25, 520);                       // boi-oing of the board
    FX.tone(240, 0.05, 0.25, 'triangle', 0.08, 600);
    for (let i = 0; i < flips; i++) FX.noise(0.22, 900, 0.18, { type: 'bandpass', to: 2600, delay: dur * (0.25 + i * 0.5 / Math.max(1, flips)) });
  },
  drips(n, from, to, vol = 0.07) {                                   // water raining back down
    for (let i = 0; i < n; i++) { const f = 700 + Math.random() * 900; FX.tone(f, from + Math.random() * (to - from), 0.06, 'sine', vol, f * 1.6); }
  },
  bubbles(n, from) {
    for (let i = 0; i < n; i++) { const f = 350 + Math.random() * 500; FX.tone(f, from + i * 0.07, 0.08, 'sine', 0.07, f * 2); }
  },
  clean() {                                                          // a neat "shhlip" and a few bubbles
    FX.noise(0.3, 3500, 0.3, { type: 'highpass', decay: 3 });
    FX.noise(0.55, 1200, 0.18, { type: 'lowpass', to: 300, decay: 2, delay: 0.04 });
    this.bubbles(6, 0.2);
  },
  flop() {                                                           // a loud SLAP, a messy splash and a silly trombone
    FX.noise(0.1, 1800, 0.9, { type: 'bandpass', q: 0.6, decay: 4 });
    FX.tone(150, 0, 0.12, 'square', 0.15, 70);
    FX.noise(1.0, 1600, 0.35, { type: 'lowpass', to: 250, decay: 1.5, delay: 0.03 });
    this.drips(10, 0.35, 1.1);
    [392, 370, 349].forEach((f, i) => FX.tone(f, 0.55 + i * 0.3, 0.28, 'triangle', 0.13));
    for (let k = 0; k < 6; k++) FX.tone(330 + (k % 2 ? -8 : 8), 1.45 + k * 0.12, 0.14, 'triangle', 0.12);
  },
  cannon() {                                                         // a deep BOOM, a huge splash, lots of drips
    FX.tone(120, 0, 0.6, 'sine', 0.55, 35);
    FX.noise(0.18, 350, 0.6, { type: 'lowpass', decay: 3 });
    FX.noise(1.5, 2200, 0.4, { type: 'lowpass', to: 200, decay: 1.2, delay: 0.05 });
    this.drips(18, 0.4, 1.5, 0.08);
    FX.tone(300, 0.15, 0.2, 'sine', 0.15, 700);
  },
};

/* ---------- comic-book word bursts ---------- */
function shout(text, cx, color) {
  const size = Math.max(26, m * 0.07);
  x.font = `900 italic ${size}px "Arial Black", ui-rounded, system-ui, sans-serif`;
  const w = x.measureText(text).width, half = w * 0.75;
  words.push({ text, x: Math.max(half + 10, Math.min(W - half - 10, cx)), y: Math.max(size * 2.2, sea - L * 1.5), color, size, w, t: 0, rot: (Math.random() - 0.5) * 0.25 });
}
function drawWords() {
  for (const wd of words) {
    const t = wd.t, pop = t < 0.18 ? (t / 0.18) * 1.25 : t < 0.3 ? 1.25 - (t - 0.18) / 0.12 * 0.25 : 1;
    const wob = Math.sin(t * 9) * 0.03, a = t > 1.3 ? Math.max(0, 1 - (t - 1.3) / 0.3) : 1;
    x.save(); x.globalAlpha = a; x.translate(wd.x, wd.y); x.rotate(wd.rot + wob); x.scale(pop, pop);
    // spiky starburst
    const rx = wd.w * 0.72 + wd.size * 0.4, ry = wd.size * 1.25, n = 16;
    x.beginPath();
    for (let i = 0; i < n * 2; i++) { const a2 = i * Math.PI / n, r = i % 2 ? 0.78 : 1.06 + (i % 4 === 0 ? 0.08 : 0); x.lineTo(Math.cos(a2) * rx * r, Math.sin(a2) * ry * r); }
    x.closePath(); x.fillStyle = wd.color; x.fill(); x.lineWidth = Math.max(3, wd.size * 0.09); x.strokeStyle = '#1d1d2b'; x.lineJoin = 'round'; x.stroke();
    // the word
    x.font = `900 italic ${wd.size}px "Arial Black", ui-rounded, system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = wd.size * 0.22; x.strokeStyle = '#1d1d2b'; x.strokeText(wd.text, 0, wd.size * 0.05);
    x.fillStyle = '#ffffff'; x.fillText(wd.text, 0, wd.size * 0.05);
    x.restore();
  }
}


/* ---------- splashes ---------- */
function splash(cx, size) {
  const n = Math.round(18 * size);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6, sp = m * (0.4 + Math.random() * 0.6) * Math.sqrt(size);
    drops.push({ x: cx + (Math.random() - 0.5) * L * 0.3, y: sea, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: m * (0.007 + Math.random() * 0.01) * Math.sqrt(size), life: 1.2 });
  }
  ripples.push({ x: cx, r: L * 0.2, life: 1.4, size });
  for (let i = 0; i < 6 * size; i++) bubbles.push({ x: cx + (Math.random() - 0.5) * L * 0.5, y: sea + Math.random() * L, r: m * (0.006 + Math.random() * 0.01), vy: m * (0.1 + Math.random() * 0.1), life: 1.5 });
}

/* ---------- update ---------- */
function update(dt) {
  clock += dt; idle += dt; cheer = Math.max(0, cheer - dt);
  clouds.forEach(c => { c.x += c.v * dt; if (c.x > W + 150) c.x = -150; });
  boardV += (-boardFlex * 300 - boardV * 7) * dt; boardFlex = Math.max(-m * 0.05, Math.min(m * 0.05, boardFlex + boardV * dt));
  const d = diver;
  if (d.state === 'ready') {
    d.y = board.y - Math.abs(Math.sin(clock * 3)) * m * 0.006; // little bounce
  } else if (d.state === 'air') {
    d.t += dt / d.dur; const t = Math.min(1, d.t);
    d.x = d.x0 + (d.ex - d.x0) * t;
    // parabola through the start, the peak and the water
    const a = d.y0, b = d.peak, c = d.ey, tp = 0.38;
    d.y = t < tp ? a + (b - a) * (1 - Math.pow(1 - t / tp, 2)) : b + (c - b) * Math.pow((t - tp) / (1 - tp), 2);
    const e = t < 0.15 ? 0 : Math.min(1, (t - 0.15) / 0.8);
    d.rot = d.endRot * (d.kind === 'cannon' ? 0 : (e * e * (3 - 2 * e)));
    d.pose = d.kind === 'cannon' ? (t > 0.15 ? 'tuck' : 'up')
      : t < 0.12 ? 'up'
      : t < 0.8 ? (d.flips > 0 ? 'tuck' : 'straight')
      : d.kind === 'flop' ? 'flat' : 'straight';
    if (t >= 1) enter();
  } else if (d.state === 'under') {
    d.t += dt;
    d.y += (d.t < 0.5 ? m * 0.25 : -m * 0.18) * dt;
    d.y = Math.max(sea + L * 0.75, d.y);
    d.rot += (0 - d.rot % (Math.PI * 2)) * dt * 2;
    d.pose = 'swim';
    if (d.t > 1.8) { d.a = Math.max(0, d.a - dt * 2); }
    if (d.a <= 0) newDiver();
  } else if (d.state === 'float') {
    d.t += dt; d.y = sea + Math.sin(d.t * 5) * m * 0.006; d.pose = 'flat'; d.rot = Math.PI / 2;
    if (d.t > 1.4) d.a = Math.max(0, d.a - dt * 2);
    if (d.a <= 0) newDiver();
  }
  drops = drops.filter(p => (p.life -= dt) > 0 && p.y < sea + 5 || p.vy < 0);
  drops.forEach(p => { p.vy += m * 2 * dt; p.x += p.vx * dt; p.y += p.vy * dt; });
  ripples = ripples.filter(r => (r.life -= dt) > 0); ripples.forEach(r => r.r += m * 0.25 * dt);
  bubbles = bubbles.filter(b => (b.life -= dt) > 0 && b.y > sea); bubbles.forEach(b => { b.y -= b.vy * dt; b.x += Math.sin(clock * 6 + b.r) * 0.3; });
  words = words.filter(wd => (wd.t += dt) < 1.6);
  FX.update(dt, m);
}

function enter() {
  const d = diver;
  if (d.kind === 'clean') {
    splash(d.x, 0.7); sfx.clean(); shout(['PERFECT!', 'SPLASH!', 'GREAT DIVE!'][score % 3], d.x, '#ffd23f');
    score++; FX.popScore(scoreEl, score);
    const big = score % 5 === 0; FX.yay(big); cheer = 1.2; FX.burst(d.x, sea - L, m, big);
    Object.assign(d, { state: 'under', t: 0, rot: Math.PI });
  } else if (d.kind === 'flop') {
    splash(d.x, 2.2); sfx.flop(); shout('BELLY FLOP!', d.x, '#ff8c42');
    Object.assign(d, { state: 'float', t: 0 });
  } else {
    splash(d.x, 3); sfx.cannon(); shout('CANNONBALL!', d.x, '#5fd3e8');
    Object.assign(d, { state: 'under', t: 0, rot: 0 });
  }
}

/* ---------- draw ---------- */
function cloud(c) {
  x.fillStyle = '#ffffffee'; const s = c.s * m * 0.08;
  [[0, 0, 1], [0.9, 0.15, 0.8], [-0.9, 0.2, 0.75], [0.4, -0.4, 0.8]].forEach(([dx, dy, r]) => { x.beginPath(); x.arc(c.x + dx * s, c.y + dy * s, r * s, 0, 7); x.fill(); });
}

function scene() {
  const g = x.createLinearGradient(0, 0, 0, sea); g.addColorStop(0, '#4fb3f0'); g.addColorStop(1, '#c8ecfb');
  x.fillStyle = g; x.fillRect(0, 0, W, sea);
  x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(W * 0.86, H * 0.12, m * 0.07, 0, 7); x.fill();
  clouds.forEach(cloud);
  // back wall of the pool area
  x.fillStyle = '#f4f1ea'; x.fillRect(0, sea - m * 0.07, W, m * 0.07);
  x.fillStyle = '#e0dbd0'; for (let i = 0; i < W; i += m * 0.05) x.fillRect(i, sea - m * 0.07, 1.5, m * 0.07);
  // tower
  const b = board;
  x.fillStyle = '#9aa7b4'; x.fillRect(b.tower, b.y, b.towerW, sea - b.y);
  x.fillStyle = '#7d8a98'; x.fillRect(b.tower, b.y, b.towerW, m * 0.02);
  x.strokeStyle = '#c3ccd5'; x.lineWidth = m * 0.008;
  for (let yy = b.y + m * 0.06; yy < sea - m * 0.02; yy += m * 0.05) { x.beginPath(); x.moveTo(b.tower - m * 0.03, yy); x.lineTo(b.tower, yy); x.stroke(); }
  x.beginPath(); x.moveTo(b.tower - m * 0.03, b.y - m * 0.05); x.lineTo(b.tower - m * 0.03, sea); x.stroke();
  // diving board (flexes)
  const flex = boardFlex;
  x.strokeStyle = '#2f6fdb'; x.lineWidth = m * 0.022; x.lineCap = 'round';
  x.beginPath(); x.moveTo(b.x0 - m * 0.02, b.y + m * 0.011); x.quadraticCurveTo((b.x0 + b.x1) / 2, b.y + m * 0.011 + flex * 0.3, b.x1, b.y + m * 0.011 + flex); x.stroke();
}

function water() {
  const g = x.createLinearGradient(0, sea, 0, H); g.addColorStop(0, '#46c3e6cc'); g.addColorStop(1, '#1f7fb8');
  x.fillStyle = g; x.beginPath(); x.moveTo(0, H);
  for (let xx = 0; xx <= W; xx += 20) x.lineTo(xx, sea + Math.sin(xx * 0.03 + clock * 2) * m * 0.006);
  x.lineTo(W, H); x.fill();
  // lane rope
  for (let xx = 0; xx < W; xx += m * 0.04) { x.fillStyle = (Math.floor(xx / (m * 0.04)) % 2) ? '#ff4d6d' : '#ffffff'; x.beginPath(); x.arc(xx, sea + m * 0.01 + Math.sin(xx * 0.03 + clock * 2) * m * 0.006, m * 0.012, 0, 7); x.fill(); }
  // light ripples on the pool floor
  x.strokeStyle = '#ffffff22'; x.lineWidth = 2;
  for (let i = 0; i < 6; i++) { const yy = sea + (H - sea) * (0.3 + i * 0.12); x.beginPath(); for (let xx = 0; xx <= W; xx += 30) x.lineTo(xx, yy + Math.sin(xx * 0.02 + clock * 1.5 + i) * 6); x.stroke(); }
  ripples.forEach(r => { x.strokeStyle = `rgba(255,255,255,${r.life / 1.4})`; x.lineWidth = m * 0.006; x.beginPath(); x.ellipse(r.x, sea, r.r * Math.sqrt(r.size), r.r * 0.2, 0, 0, 7); x.stroke(); });
  bubbles.forEach(b => { x.strokeStyle = '#ffffffcc'; x.lineWidth = 1.5; x.beginPath(); x.arc(b.x, b.y, b.r, 0, 7); x.stroke(); });
}

/* The diver: a kid in a red swim cap and goggles. Drawn around the hips, head up at rot 0. */
function drawDiver(d) {
  const s = L, skin = '#f3c29b', suit = '#ff6f3c', cap = '#e63946';
  x.save(); x.globalAlpha = d.a; x.translate(d.x, d.y); x.rotate(d.rot);
  x.lineCap = 'round'; x.lineJoin = 'round';
  const limb = (pts, w, c) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]); x.stroke(); };
  if (d.pose === 'tuck') {
    // a ball: knees to chest, arms hugging
    x.fillStyle = suit; x.beginPath(); x.arc(0, -s * 0.25, s * 0.22, 0, 7); x.fill();
    limb([s * 0.05, -s * 0.15, s * 0.22, -s * 0.32, s * 0.08, -s * 0.42], s * 0.09, skin);
    limb([-s * 0.05, -s * 0.35, s * 0.18, -s * 0.38], s * 0.07, skin);
    head(0.05 * s, -s * 0.52, s, skin, cap);
  } else {
    const up = d.pose === 'up' || d.pose === 'straight' || d.pose === 'flat' || d.pose === 'swim';
    const stand = d.pose === 'stand';
    // legs
    limb([-s * 0.05, 0, -s * 0.06, s * 0.42], s * 0.09, skin);
    limb([s * 0.05, 0, s * 0.06, s * 0.42], s * 0.09, skin);
    // body
    x.fillStyle = suit; x.beginPath(); x.ellipse(0, -s * 0.18, s * 0.13, s * 0.22, 0, 0, 7); x.fill();
    // arms: up over the head for diving, by the sides when standing
    const sw = d.pose === 'swim' ? Math.sin(clock * 10) * s * 0.12 : 0;
    if (up) { limb([-s * 0.09, -s * 0.32, -s * 0.07 + sw, -s * 0.78], s * 0.07, skin); limb([s * 0.09, -s * 0.32, s * 0.07 - sw, -s * 0.78], s * 0.07, skin); }
    else if (stand) { limb([-s * 0.11, -s * 0.32, -s * 0.2, -s * 0.05], s * 0.07, skin); limb([s * 0.11, -s * 0.32, s * 0.2, -s * 0.05], s * 0.07, skin); }
    head(0, -s * 0.55, s, skin, cap);
  }
  x.restore();
}
function head(hx, hy, s, skin, cap) {
  x.fillStyle = skin; x.beginPath(); x.arc(hx, hy, s * 0.14, 0, 7); x.fill();
  x.fillStyle = cap; x.beginPath(); x.arc(hx, hy, s * 0.145, Math.PI * 1.05, Math.PI * 1.95); x.fill();
  // goggles
  x.fillStyle = '#4dd2ff'; x.strokeStyle = '#1d1d2b'; x.lineWidth = s * 0.02;
  x.beginPath(); x.arc(hx - s * 0.055, hy + s * 0.01, s * 0.045, 0, 7); x.fill(); x.stroke();
  x.beginPath(); x.arc(hx + s * 0.055, hy + s * 0.01, s * 0.045, 0, 7); x.fill(); x.stroke();
  x.strokeStyle = '#1d1d2b'; x.lineWidth = s * 0.02; x.beginPath(); x.arc(hx, hy + s * 0.06, s * 0.04, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke();
}

function drawDrops() { drops.forEach(p => { x.fillStyle = '#e6f8ff'; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); }); }

function hint() {
  if (diver.state !== 'ready' || idle < 2.5) return;
  const t = (idle * 1.4) % 1, cx = diver.x, y = diver.y - L * 1.0 - t * m * 0.18, s = m * 0.045;
  x.save(); x.globalAlpha = Math.sin(t * Math.PI) * 0.9; x.fillStyle = '#fff'; x.strokeStyle = '#1f8fbf'; x.lineWidth = m * 0.008;
  x.beginPath(); x.moveTo(cx, y - s); x.lineTo(cx + s, y); x.lineTo(cx + s * 0.4, y); x.lineTo(cx + s * 0.4, y + s); x.lineTo(cx - s * 0.4, y + s); x.lineTo(cx - s * 0.4, y); x.lineTo(cx - s, y); x.closePath(); x.fill(); x.stroke();
  x.restore();
}

function frame() {
  scene();
  const underwater = diver.state === 'under' || diver.state === 'float';
  // the diver's feet stand on the board: they're drawn from the hips, so lift by the leg length
  const draw = () => { const d = Object.assign({}, diver); if (d.state === 'ready') d.y -= L * 0.42; drawDiver(d); };
  if (underwater) { draw(); water(); if (diver.state === 'float') draw(); }
  else { water(); draw(); }
  drawDrops();
  if (cheer > 0) FX.starRing(x, diver.x, sea - L * 0.8, L * 0.7, m * 0.035, 1 - cheer / 1.2);
  FX.draw(x); drawWords(); hint();
}

let last = performance.now();
function loop(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; update(dt); frame(); requestAnimationFrame(loop); }
addEventListener('resize', layout);
layout(); requestAnimationFrame(loop);
}

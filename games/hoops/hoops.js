/* Basketball: swipe up to shoot.
   A fairly straight swipe goes in. A crooked swipe hits the rim or flies wide, and a tap or tiny swipe falls short.
   Misses are silly, never sad: a "whoops" sound and the next ball rolls right back. */
{
const cv = document.getElementById('c'), x = cv.getContext('2d');
const scoreEl = document.getElementById('score');
FX.soundButton(document.getElementById('sound'));

// How forgiving the aim is (0 = straight up, 1 = 45 degrees off).
const AIM_SWISH = 0.28;   // inside this: a basket
const AIM_RIM = 0.5;      // between the two: rim, then 50/50 in or out
const MIN_POWER = 0.35;   // weaker than this falls short

let W, H, m, hoop, start, R;
let score = 0, ball, clouds = [], net = 0, netV = 0, idle = 0, cheer = 0;

function layout() {
  const dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
  m = Math.min(W, H);
  hoop = { x: W / 2, y: H * 0.34, r: m * 0.12 };
  start = { x: W / 2, y: H * 0.8 }; R = m * 0.1;
  if (!ball || ball.state === 'ready') newBall();
  if (!clouds.length) for (let i = 0; i < 4; i++) clouds.push({ x: Math.random() * W, y: H * (0.06 + Math.random() * 0.2), s: 0.6 + Math.random() * 0.6, v: 6 + Math.random() * 10 });
}
function newBall() { ball = { x: start.x, y: start.y, s: 1, rot: 0, state: 'ready', t: 0, grow: 0, a: 1 }; idle = 0; }

/* ---------- input ---------- */
let down = null;
addEventListener('pointerdown', e => { if (e.target.closest('button')) return; down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
addEventListener('pointerup', e => {
  if (!down || ball.state !== 'ready') { down = null; return; }
  const s = FX.readSwipe(down, { x: e.clientX, y: e.clientY, t: performance.now() }, m); down = null;
  if (!s.tap && s.dy > -20) return; // a sideways or downward swipe does nothing
  shoot(s);
});

function shoot(s) {
  const side = Math.sign(s.aim) || (Math.random() < 0.5 ? -1 : 1), a = Math.abs(s.aim);
  let outcome, end, peakY, endS = 0.42;
  if (s.power < MIN_POWER) outcome = 'short';
  else if (a < AIM_SWISH) outcome = Math.random() < 0.3 ? 'rimin' : 'swish';
  else if (a < AIM_RIM) outcome = Math.random() < 0.5 ? 'rimin' : 'rimout';
  else outcome = 'wide';

  if (outcome === 'swish' || outcome === 'rimin') { end = { x: hoop.x, y: hoop.y - hoop.r * 0.55 }; peakY = hoop.y - m * 0.42; }
  else if (outcome === 'rimout') { end = { x: hoop.x + side * hoop.r * 0.85, y: hoop.y - hoop.r * 0.35 }; peakY = hoop.y - m * 0.4; }
  else if (outcome === 'wide') { end = { x: hoop.x + side * (hoop.r * 2 + a * m * 0.2), y: hoop.y - hoop.r * 0.1 }; peakY = hoop.y - m * 0.38; }
  else { end = { x: start.x + s.aim * m * 0.2, y: H * 0.6 }; peakY = H * 0.5; endS = 0.6; }

  const peak = { x: (ball.x + end.x) / 2 + s.aim * m * 0.08, y: peakY };
  Object.assign(ball, {
    state: 'fly', t: 0, dur: outcome === 'short' ? 0.7 : 0.9, outcome, side, endS,
    p0: { x: ball.x, y: ball.y }, p2: end,
    c: { x: 2 * peak.x - (ball.x + end.x) / 2, y: 2 * peak.y - (ball.y + end.y) / 2 },
    spin: (s.aim || 0.4) * 10,
  });
  FX.whoosh();
}

/* ---------- update ---------- */
function startFall(vx, vy) { Object.assign(ball, { state: 'fall', vx, vy, t: 0 }); }

function update(dt) {
  idle += dt; cheer = Math.max(0, cheer - dt);
  clouds.forEach(c => { c.x += c.v * dt; if (c.x > W + 150) c.x = -150; });
  netV += (-net * 120 - netV * 10) * dt; net += netV * dt;
  const b = ball;
  if (b.state === 'ready') b.grow = Math.min(1, b.grow + dt * 4);
  else if (b.state === 'fly') {
    b.t += dt / b.dur; const t = Math.min(1, b.t), u = 1 - t;
    b.x = u * u * b.p0.x + 2 * u * t * b.c.x + t * t * b.p2.x;
    b.y = u * u * b.p0.y + 2 * u * t * b.c.y + t * t * b.p2.y;
    b.s = 1 + (b.endS - 1) * Math.pow(t, 0.7); b.rot += b.spin * dt;
    if (t >= 1) {
      if (b.outcome === 'swish') { b.state = 'drop'; b.t = 0; }
      else if (b.outcome === 'rimin') { b.state = 'rim'; b.t = 0; FX.boing(); }
      else if (b.outcome === 'rimout') { FX.boing(); startFall(b.side * m * 0.55, -m * 0.7); setTimeout(FX.aww, 350); }
      else if (b.outcome === 'wide') { startFall(b.side * m * 0.3, m * 0.1); setTimeout(FX.aww, 200); }
      else { FX.thud(); startFall(b.side * m * 0.05, -m * 0.35); setTimeout(FX.aww, 250); }
    }
  } else if (b.state === 'rim') {
    b.t += dt / 0.55; const t = Math.min(1, b.t);
    b.x = hoop.x + Math.sin(t * Math.PI * 2) * hoop.r * 0.5 * (1 - t);
    b.y = hoop.y - hoop.r * 0.55 - Math.sin(t * Math.PI) * m * 0.08; b.rot += 6 * dt;
    if (t >= 1) { b.state = 'drop'; b.t = 0; }
  } else if (b.state === 'drop') {
    b.t += dt / 0.35; const t = Math.min(1, b.t);
    b.x = hoop.x; b.y = hoop.y - hoop.r * 0.55 + t * t * hoop.r * 2.4;
    if (t > 0.3 && !b.scored) { b.scored = true; netV = 12; goal(); }
    if (t >= 1) { b.through = true; startFall(0, m * 0.6); }
  } else if (b.state === 'fall') {
    b.t += dt; b.vy += m * 3 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += 4 * dt;
    b.a = Math.max(0, 1 - b.t * 1.4);
    if (b.a <= 0) newBall();
  }
  FX.update(dt, m);
}

function goal() {
  score++; FX.popScore(scoreEl, score);
  const big = score % 5 === 0;
  FX.yay(big); cheer = 1.2; FX.burst(hoop.x, hoop.y, m, big);
}

/* ---------- draw ---------- */
function rr(a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
function cloud(c) {
  x.fillStyle = '#ffffffee'; const s = c.s * m * 0.09;
  [[0, 0, 1], [0.9, 0.15, 0.8], [-0.9, 0.2, 0.75], [0.4, -0.4, 0.8]].forEach(([dx, dy, r]) => { x.beginPath(); x.arc(c.x + dx * s, c.y + dy * s, r * s, 0, 7); x.fill(); });
}

function scene() {
  const g = x.createLinearGradient(0, 0, 0, H * 0.62); g.addColorStop(0, '#4fb3f0'); g.addColorStop(1, '#bfe6fb'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(W * 0.12, H * 0.12, m * 0.08, 0, 7); x.fill();
  clouds.forEach(cloud);
  x.fillStyle = '#6fcf6a'; x.beginPath(); x.moveTo(0, H * 0.62); x.quadraticCurveTo(W * 0.25, H * 0.5, W * 0.55, H * 0.6); x.quadraticCurveTo(W * 0.8, H * 0.52, W, H * 0.6); x.lineTo(W, H); x.lineTo(0, H); x.fill();
  x.fillStyle = '#f08a4b'; x.beginPath(); x.moveTo(W * 0.18, H * 0.6); x.lineTo(W * 0.82, H * 0.6); x.lineTo(W * 1.1, H); x.lineTo(-W * 0.1, H); x.fill();
  x.strokeStyle = '#ffffffcc'; x.lineWidth = m * 0.008;
  x.beginPath(); x.ellipse(W / 2, H * 0.6, W * 0.18, H * 0.09, 0, 0, Math.PI); x.stroke();
  x.beginPath(); x.moveTo(W * 0.18, H * 0.6); x.lineTo(W * 0.82, H * 0.6); x.stroke();
  const h = hoop, bw = h.r * 3.2, bh = h.r * 2.1, by = h.y - bh * 0.85;
  x.fillStyle = '#5a6470'; x.fillRect(h.x - m * 0.015, by + bh, m * 0.03, H * 0.6 - (by + bh));
  x.fillStyle = '#fff'; x.strokeStyle = '#2f3b48'; x.lineWidth = m * 0.012;
  rr(h.x - bw / 2, by, bw, bh, m * 0.02); x.fill(); x.stroke();
  x.strokeStyle = '#e63946'; x.lineWidth = m * 0.01; x.strokeRect(h.x - h.r * 0.75, h.y - h.r * 1.15, h.r * 1.5, h.r * 1.0);
  x.strokeStyle = '#c1121f'; x.lineWidth = m * 0.014; x.beginPath(); x.ellipse(h.x, h.y, h.r, h.r * 0.28, 0, Math.PI, Math.PI * 2); x.stroke();
}

function netAndRim() {
  const h = hoop, len = h.r * 1.5 * (1 + Math.max(-0.2, net * 0.25)), bot = h.r * 0.55, N = 8;
  x.strokeStyle = '#ffffff'; x.lineWidth = m * 0.006;
  for (let i = 0; i <= N; i++) {
    const a = Math.PI * i / N, tx = h.x - Math.cos(a) * h.r, ty = h.y + Math.sin(a) * h.r * 0.28, bx = h.x - Math.cos(a) * bot, byy = h.y + len;
    x.beginPath(); x.moveTo(tx, ty); x.lineTo(bx, byy); x.stroke();
    if (i < N) { const a2 = Math.PI * (i + 1) / N; x.beginPath(); x.moveTo(tx, ty); x.lineTo(h.x - Math.cos(a2) * bot, byy); x.stroke(); }
  }
  for (let k = 1; k <= 3; k++) { const f = k / 3, rw = h.r + (bot - h.r) * f; x.beginPath(); x.ellipse(h.x, h.y + len * f, rw, rw * 0.25, 0, 0, Math.PI); x.stroke(); }
  x.strokeStyle = '#e63946'; x.lineWidth = m * 0.016; x.beginPath(); x.ellipse(h.x, h.y, h.r, h.r * 0.28, 0, 0, Math.PI); x.stroke();
}

const easeBack = t => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);
function drawBall() {
  const b = ball, r = R * b.s * (b.state === 'ready' ? (0.6 + 0.4 * easeBack(b.grow)) : 1);
  x.save(); x.globalAlpha = b.a;
  if (b.state === 'ready') { x.fillStyle = '#00000026'; x.beginPath(); x.ellipse(b.x, b.y + r * 0.95, r * 0.9, r * 0.22, 0, 0, 7); x.fill(); }
  x.translate(b.x, b.y); x.rotate(b.rot);
  const g = x.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r); g.addColorStop(0, '#ffa552'); g.addColorStop(1, '#e8641c');
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill();
  x.strokeStyle = '#5b2a0e'; x.lineWidth = Math.max(1.5, r * 0.07);
  x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke();
  x.beginPath(); x.moveTo(-r, 0); x.lineTo(r, 0); x.stroke();
  x.beginPath(); x.moveTo(0, -r); x.lineTo(0, r); x.stroke();
  x.beginPath(); x.arc(-r * 1.35, 0, r * 0.95, -0.75, 0.75); x.stroke();
  x.beginPath(); x.arc(r * 1.35, 0, r * 0.95, Math.PI - 0.75, Math.PI + 0.75); x.stroke();
  x.restore();
}

function hint() {
  if (ball.state !== 'ready' || idle < 2.5) return;
  const t = (idle * 1.4) % 1, y = start.y - R * 1.3 - t * m * 0.22, s = m * 0.05;
  x.save(); x.globalAlpha = Math.sin(t * Math.PI) * 0.9; x.fillStyle = '#fff'; x.strokeStyle = '#e8641c'; x.lineWidth = m * 0.008;
  x.beginPath(); x.moveTo(start.x, y - s); x.lineTo(start.x + s, y); x.lineTo(start.x + s * 0.4, y); x.lineTo(start.x + s * 0.4, y + s); x.lineTo(start.x - s * 0.4, y + s); x.lineTo(start.x - s * 0.4, y); x.lineTo(start.x - s, y); x.closePath(); x.fill(); x.stroke();
  x.restore();
}

function frame() {
  scene();
  const behind = ball.state === 'drop' || (ball.state === 'fall' && ball.through);
  if (behind) { drawBall(); netAndRim(); } else { netAndRim(); drawBall(); }
  if (cheer > 0) FX.starRing(x, hoop.x, hoop.y - hoop.r * 0.6, hoop.r * 1.4, m * 0.035, 1 - cheer / 1.2);
  FX.draw(x); hint();
}

let last = performance.now();
function loop(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; update(dt); frame(); requestAnimationFrame(loop); }
addEventListener('resize', layout);
layout(); requestAnimationFrame(loop);
}

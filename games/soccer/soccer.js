/* Soccer: swipe up to kick toward the goal. The direction of the swipe picks where it goes.
   Inside the posts it's a goal, unless the friendly goalie happens to be standing right there.
   Near a post it pings off. Too far sideways goes wide. A tap or tiny swipe rolls short. */
{
const cv = document.getElementById('c'), x = cv.getContext('2d');
const scoreEl = document.getElementById('score');
FX.soundButton(document.getElementById('sound'));

const MIN_POWER = 0.35;     // weaker than this rolls short
const AIM_REACH = 0.85;     // aim 1.0 lands this many goal-widths from the middle
const GOALIE_RANGE = 0.3;   // how far the goalie wanders, in goal-widths from the middle
const GOALIE_SPEED = 0.9;   // how fast the goalie wanders
const KICK_TIME = 0.8;      // seconds from kick to the goal line

let W, H, m, goal, start, R;
let score = 0, ball, clock = 0, idle = 0, cheer = 0, bulge = 0, bulgeV = 0;
const keeper = { x: 0, dive: 0, diveDir: 0, hold: 0, happy: 0 };

function layout() {
  const dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
  m = Math.min(W, H);
  const gw = Math.min(W * 0.75, m * 0.65);
  goal = { x: W / 2, y: H * 0.52, w: gw, h: gw * 0.32 }; // y = goal line (bottom of posts)
  start = { x: W / 2, y: H * 0.8 }; R = m * 0.09;
  if (!ball || ball.state === 'ready') newBall();
}
function newBall() { ball = { x: start.x, y: start.y, s: 1, rot: 0, state: 'ready', t: 0, grow: 0, a: 1 }; idle = 0; }

const keeperX = t => goal.x + Math.sin(t * GOALIE_SPEED) * goal.w * GOALIE_RANGE + Math.sin(t * 2.3) * goal.w * 0.04;
const keeperHalf = () => goal.w * 0.1;

/* ---------- input ---------- */
let down = null;
addEventListener('pointerdown', e => { if (e.target.closest('button')) return; down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
addEventListener('pointerup', e => {
  if (!down || ball.state !== 'ready') { down = null; return; }
  const s = FX.readSwipe(down, { x: e.clientX, y: e.clientY, t: performance.now() }, m); down = null;
  if (!s.tap && s.dy > -20) return;
  kick(s);
});

function kick(s) {
  const half = goal.w / 2, endS = 0.38;
  const tx = goal.x + s.aim * goal.w * AIM_REACH;
  const off = Math.abs(tx - goal.x), rb = R * endS;
  const lift = Math.min(1, Math.max(0, (s.power - MIN_POWER) / 1.5));
  const ty = goal.y - rb - lift * (goal.h - rb * 3);
  let outcome;
  if (s.power < MIN_POWER) outcome = 'short';
  else if (off > half + rb) outcome = 'wide';
  else if (off > half - rb * 1.6) outcome = 'post';
  else if (Math.abs(tx - keeperX(clock + KICK_TIME)) < keeperHalf() + rb) outcome = 'save';
  else outcome = 'goal';

  let end = { x: tx, y: outcome === 'post' ? ty : ty };
  if (outcome === 'post') end.x = goal.x + Math.sign(tx - goal.x) * half;
  if (outcome === 'short') end = { x: start.x + s.aim * m * 0.15, y: H * 0.6 };
  const arc = outcome === 'short' ? 0 : m * 0.06 * (0.5 + lift);
  Object.assign(ball, {
    state: 'fly', t: 0, dur: outcome === 'short' ? 1.0 : KICK_TIME, outcome, endS: outcome === 'short' ? 0.65 : endS,
    p0: { x: ball.x, y: ball.y }, p2: end,
    c: { x: (ball.x + end.x) / 2, y: (ball.y + end.y) / 2 - arc },
    side: Math.sign(s.aim) || 1, spin: (s.aim || 0.3) * 12,
  });
  FX.kick();
}

/* ---------- update ---------- */
function startFall(vx, vy, g = 3) { Object.assign(ball, { state: 'fall', vx, vy, g, t: 0 }); }

function update(dt) {
  clock += dt; idle += dt; cheer = Math.max(0, cheer - dt);
  bulgeV += (-bulge * 140 - bulgeV * 9) * dt; bulge += bulgeV * dt;
  keeper.dive = Math.max(0, keeper.dive - dt); keeper.happy = Math.max(0, keeper.happy - dt);
  if (keeper.hold <= 0 && keeper.dive <= 0) keeper.x = keeperX(clock);

  const b = ball;
  if (b.state === 'ready') b.grow = Math.min(1, b.grow + dt * 4);
  else if (b.state === 'fly') {
    b.t += dt / b.dur;
    const t = Math.min(1, b.t), e = b.outcome === 'short' ? 1 - Math.pow(1 - t, 2.2) : t, u = 1 - e;
    b.x = u * u * b.p0.x + 2 * u * e * b.c.x + e * e * b.p2.x;
    b.y = u * u * b.p0.y + 2 * u * e * b.c.y + e * e * b.p2.y;
    b.s = 1 + (b.endS - 1) * Math.pow(e, 0.8); b.rot += b.spin * dt * (1 - e * 0.7);
    // the goalie reaches for a ball that's coming right at them
    if (b.outcome === 'save' && t > 0.6 && keeper.dive <= 0) { keeper.dive = 0.9; keeper.diveDir = Math.sign(b.p2.x - keeper.x) || 0; }
    if (t >= 1) arrive();
  } else if (b.state === 'net') {
    b.t += dt / 0.35; const t = Math.min(1, b.t);
    b.y = b.p2.y - t * goal.h * 0.18; b.s = b.endS * (1 - t * 0.2);
    if (t >= 1) startFall(0, m * 0.1, 1.5);
  } else if (b.state === 'held') {
    b.t += dt; b.x = keeper.x; b.y = goal.y - goal.h * 0.55;
    keeper.hold -= dt;
    if (keeper.hold <= 0) { keeper.happy = 1; startFall(0, -m * 0.25, 2); }
  } else if (b.state === 'fall') {
    b.t += dt; b.vy += m * b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += 3 * dt;
    b.a = Math.max(0, 1 - b.t * 1.3);
    if (b.a <= 0) newBall();
  }
  FX.update(dt, m);
}

function arrive() {
  const b = ball;
  if (b.outcome === 'goal') {
    b.state = 'net'; b.t = 0; b.inNet = true; bulgeV = 10;
    score++; FX.popScore(scoreEl, score);
    const big = score % 5 === 0; FX.yay(big); cheer = 1.2; FX.burst(b.x, b.y, m, big);
  } else if (b.outcome === 'save') {
    b.state = 'held'; b.t = 0; keeper.hold = 0.8; keeper.dive = 0; keeper.x = b.x;
    FX.thud(); setTimeout(FX.aww, 200);
  } else if (b.outcome === 'post') {
    FX.ping(); startFall(-b.side * m * 0.4, m * 0.5, 1.2); setTimeout(FX.aww, 300);
  } else if (b.outcome === 'wide') {
    b.inNet = true; startFall(b.side * m * 0.5, -m * 0.1, 1); setTimeout(FX.aww, 150);
  } else {
    startFall(0, 0, 0); setTimeout(FX.aww, 100);
  }
}

/* ---------- draw ---------- */
function scene() {
  const top = goal.y - goal.h * 1.6;
  const g = x.createLinearGradient(0, 0, 0, top); g.addColorStop(0, '#4fb3f0'); g.addColorStop(1, '#bfe6fb');
  x.fillStyle = g; x.fillRect(0, 0, W, top + 2);
  // distant trees
  x.fillStyle = '#3f9e4a';
  for (let i = -1; i < 14; i++) { const r = m * 0.07 + (i % 3) * m * 0.015; x.beginPath(); x.arc(i * W / 12, top, r, Math.PI, 0); x.fill(); }
  // striped field
  const fieldTop = top, rows = 9;
  for (let i = 0; i < rows; i++) {
    const y0 = fieldTop + (H - fieldTop) * Math.pow(i / rows, 1.4), y1 = fieldTop + (H - fieldTop) * Math.pow((i + 1) / rows, 1.4);
    x.fillStyle = i % 2 ? '#5cbf5a' : '#6fcf6a'; x.fillRect(0, y0, W, y1 - y0 + 1);
  }
  // lines: goal box and penalty spot
  x.strokeStyle = '#ffffffd9'; x.lineWidth = m * 0.007;
  x.beginPath(); x.moveTo(0, goal.y); x.lineTo(W, goal.y); x.stroke();
  const bw = goal.w * 0.85, by = goal.y + (start.y - goal.y) * 0.42;
  x.beginPath(); x.moveTo(goal.x - bw, goal.y); x.lineTo(goal.x - bw * 1.25, by); x.lineTo(goal.x + bw * 1.25, by); x.lineTo(goal.x + bw, goal.y); x.stroke();
  x.fillStyle = '#ffffffd9'; x.beginPath(); x.ellipse(start.x, start.y + R * 0.95, R * 0.25, R * 0.08, 0, 0, 7); x.fill();
}

function goalBack() {
  const { x: gx, y: gy, w, h } = goal, back = { l: gx - w * 0.44, r: gx + w * 0.44, t: gy - h * 1.15, b: gy - h * 0.22 };
  const bl = bulge * goal.w * 0.03;
  x.fillStyle = '#ffffff22'; x.fillRect(back.l, back.t - bl, back.r - back.l, back.b - back.t);
  x.strokeStyle = '#ffffffaa'; x.lineWidth = Math.max(1, m * 0.003);
  for (let i = 0; i <= 16; i++) { const px = back.l + (back.r - back.l) * i / 16; x.beginPath(); x.moveTo(px, back.t - bl); x.lineTo(px, back.b); x.stroke(); }
  for (let i = 0; i <= 6; i++) { const py = back.t - bl + (back.b - back.t + bl) * i / 6; x.beginPath(); x.moveTo(back.l, py); x.lineTo(back.r, py); x.stroke(); }
  // side and roof netting
  const L = gx - w / 2, Rr = gx + w / 2, T = gy - h;
  [[L, T, back.l, back.t], [Rr, T, back.r, back.t], [L, gy, back.l, back.b], [Rr, gy, back.r, back.b]].forEach(([a, b2, c, d]) => { x.beginPath(); x.moveTo(a, b2); x.lineTo(c, d); x.stroke(); });
  for (let i = 1; i < 6; i++) { const f = i / 6;
    x.beginPath(); x.moveTo(L, T + h * f); x.lineTo(back.l, back.t + (back.b - back.t) * f); x.stroke();
    x.beginPath(); x.moveTo(Rr, T + h * f); x.lineTo(back.r, back.t + (back.b - back.t) * f); x.stroke(); }
}
function goalFront() {
  const { x: gx, y: gy, w, h } = goal, p = m * 0.02;
  x.fillStyle = '#ffffff'; x.strokeStyle = '#c9d2dc'; x.lineWidth = 1;
  x.fillRect(gx - w / 2 - p / 2, gy - h - p / 2, p, h + p / 2);
  x.fillRect(gx + w / 2 - p / 2, gy - h - p / 2, p, h + p / 2);
  x.fillRect(gx - w / 2 - p / 2, gy - h - p / 2, w + p, p);
}

function drawKeeper() {
  const s = goal.w * 0.1, kx = keeper.x, base = goal.y;
  const hop = keeper.happy > 0 ? Math.abs(Math.sin(keeper.happy * 10)) * s * 0.4 : Math.abs(Math.sin(clock * 4)) * s * 0.06;
  const lean = keeper.dive > 0 ? keeper.diveDir * Math.sin(Math.min(1, (0.9 - keeper.dive) * 4) * Math.PI / 2) * 0.6 : 0;
  const reach = keeper.hold > 0 || keeper.dive > 0;
  x.save(); x.translate(kx, base - hop); x.rotate(lean);
  // feet
  x.fillStyle = '#2f3b48'; x.beginPath(); x.ellipse(-s * 0.45, 0, s * 0.35, s * 0.18, 0, 0, 7); x.ellipse(s * 0.45, 0, s * 0.35, s * 0.18, 0, 0, 7); x.fill();
  // body
  x.fillStyle = '#7b5cff'; x.beginPath(); x.ellipse(0, -s * 1.15, s * 0.95, s * 1.1, 0, 0, 7); x.fill();
  x.fillStyle = '#a996ff'; x.beginPath(); x.ellipse(0, -s * 0.85, s * 0.55, s * 0.6, 0, 0, 7); x.fill();
  // gloves
  const gy = reach ? -s * 2.1 : -s * 1.4, gx = reach ? s * 0.9 : s * 1.15;
  x.fillStyle = '#ffd23f'; x.strokeStyle = '#e8a000'; x.lineWidth = 2;
  [-1, 1].forEach(d => { x.beginPath(); x.arc(d * gx, gy, s * 0.32, 0, 7); x.fill(); x.stroke(); });
  // eyes look at the ball
  const look = Math.max(-1, Math.min(1, (ball.x - kx) / (goal.w * 0.5))) * s * 0.08;
  [-1, 1].forEach(d => {
    x.fillStyle = '#fff'; x.beginPath(); x.arc(d * s * 0.33, -s * 1.55, s * 0.26, 0, 7); x.fill();
    x.fillStyle = '#1d1d2b'; x.beginPath(); x.arc(d * s * 0.33 + look, -s * 1.52, s * 0.12, 0, 7); x.fill();
  });
  // smile
  x.strokeStyle = '#1d1d2b'; x.lineWidth = Math.max(2, s * 0.07); x.lineCap = 'round';
  x.beginPath(); x.arc(0, -s * 1.25, s * 0.25, 0.2 * Math.PI, 0.8 * Math.PI); x.stroke();
  x.restore();
}

const easeBack = t => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);
function drawBall() {
  const b = ball, r = R * b.s * (b.state === 'ready' ? (0.6 + 0.4 * easeBack(b.grow)) : 1);
  x.save(); x.globalAlpha = b.a;
  if (b.state === 'ready' || (b.state === 'fly' && b.outcome === 'short')) { x.fillStyle = '#00000026'; x.beginPath(); x.ellipse(b.x, b.y + r * 0.95, r * 0.9, r * 0.22, 0, 0, 7); x.fill(); }
  x.translate(b.x, b.y); x.rotate(b.rot);
  x.fillStyle = '#ffffff'; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill();
  x.save(); x.clip();
  x.fillStyle = '#222';
  const pent = (cx, cy, pr, rot) => { x.beginPath(); for (let i = 0; i < 5; i++) { const a = rot + i * Math.PI * 2 / 5 - Math.PI / 2; x.lineTo(cx + Math.cos(a) * pr, cy + Math.sin(a) * pr); } x.closePath(); x.fill(); };
  pent(0, 0, r * 0.34, 0);
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 - Math.PI / 2; pent(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, r * 0.3, Math.PI); }
  x.strokeStyle = '#222'; x.lineWidth = Math.max(1, r * 0.04);
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 - Math.PI / 2; x.beginPath(); x.moveTo(Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34); x.lineTo(Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66); x.stroke(); }
  x.restore();
  x.strokeStyle = '#333'; x.lineWidth = Math.max(1.5, r * 0.05); x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke();
  x.restore();
}

function hint() {
  if (ball.state !== 'ready' || idle < 2.5) return;
  const t = (idle * 1.4) % 1, y = start.y - R * 1.3 - t * m * 0.22, s = m * 0.05;
  x.save(); x.globalAlpha = Math.sin(t * Math.PI) * 0.9; x.fillStyle = '#fff'; x.strokeStyle = '#2a9d4b'; x.lineWidth = m * 0.008;
  x.beginPath(); x.moveTo(start.x, y - s); x.lineTo(start.x + s, y); x.lineTo(start.x + s * 0.4, y); x.lineTo(start.x + s * 0.4, y + s); x.lineTo(start.x - s * 0.4, y + s); x.lineTo(start.x - s * 0.4, y); x.lineTo(start.x - s, y); x.closePath(); x.fill(); x.stroke();
  x.restore();
}

function frame() {
  scene(); goalBack();
  const behind = ball.inNet;
  if (behind) drawBall();
  drawKeeper(); goalFront();
  if (!behind) drawBall();
  if (cheer > 0) FX.starRing(x, goal.x, goal.y - goal.h * 0.5, goal.w * 0.3, m * 0.035, 1 - cheer / 1.2);
  FX.draw(x); hint();
}

let last = performance.now();
function loop(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; update(dt); frame(); requestAnimationFrame(loop); }
addEventListener('resize', layout);
layout(); requestAnimationFrame(loop);
}

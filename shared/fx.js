/* Shared effects for games: sounds, confetti, stars, the sound button and the score pop.
   Load after shared/app.js:  <script src="../../shared/fx.js"></script>
   Then use the global FX object. */
self.FX = (() => {
  let ac = null, on = true;

  /* ---------- sound ---------- */
  function unlock() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
    if (ac && ac.state === 'suspended') ac.resume();
  }
  addEventListener('pointerdown', unlock, true);

  function tone(f, t0, d, type = 'triangle', v = 0.18, slideTo) {
    if (!ac || !on) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + t0;
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + d);
    o.connect(g); g.connect(ac.destination);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.start(t); o.stop(t + d + 0.05);
  }
  function noise(dur, freq, vol) {
    if (!ac || !on) return;
    const n = ac.sampleRate * dur, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'bandpass'; f.frequency.value = freq; s.buffer = b; s.connect(f); f.connect(g); g.connect(ac.destination); g.gain.value = vol; s.start();
  }
  const whoosh = () => noise(0.4, 1800, 0.25);
  const kick = () => { tone(140, 0, 0.12, 'sine', 0.35, 60); noise(0.08, 900, 0.3); };
  const thud = () => tone(110, 0, 0.15, 'sine', 0.3, 50);
  const boing = () => { tone(320, 0, 0.15, 'sine', 0.2); tone(240, 0.05, 0.2, 'sine', 0.15); };
  const ping = () => { tone(1400, 0, 0.3, 'sine', 0.15); tone(2100, 0, 0.2, 'sine', 0.06); };
  // A silly "whoops", never sad.
  const aww = () => { tone(520, 0, 0.18, 'sine', 0.16, 420); tone(420, 0.18, 0.3, 'sine', 0.16, 560); };
  function yay(big) {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.08 + i * 0.09, 0.35));
    if (big) [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.55 + i * 0.1, 0.4, 'square', 0.08));
  }

  function soundButton(btn) {
    btn.addEventListener('click', () => { on = !on; btn.classList.toggle('off', !on); unlock(); });
  }

  /* ---------- confetti ---------- */
  const cols = ['#ff4d6d', '#ffd23f', '#3bceac', '#4d96ff', '#b15eff', '#ff8c42'];
  let parts = [];
  function burst(x, y, m, big) {
    const n = big ? 140 : 60;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = m * (0.3 + Math.random() * (big ? 1.1 : 0.7));
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - m * 0.5, r: Math.random() * 6, vr: (Math.random() - 0.5) * 10,
        life: 1.4 + Math.random(), c: cols[i % cols.length], w: m * (0.012 + Math.random() * 0.01) });
    }
  }
  function update(dt, m) {
    parts = parts.filter(p => (p.life -= dt) > 0);
    parts.forEach(p => { p.vy += m * 1.2 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; });
  }
  function draw(x) {
    parts.forEach(p => {
      x.save(); x.globalAlpha = Math.min(1, p.life); x.translate(p.x, p.y); x.rotate(p.r);
      x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.w * 0.3, p.w, p.w * 0.6); x.restore();
    });
  }

  /* ---------- stars that spin out after a score ---------- */
  function star(x, cx, cy, r, a) {
    x.save(); x.globalAlpha = a; x.fillStyle = '#ffd23f'; x.strokeStyle = '#e8a000'; x.lineWidth = 2; x.beginPath();
    for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.45 : r, an = i * Math.PI / 5 - Math.PI / 2; x.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr); }
    x.closePath(); x.fill(); x.stroke(); x.restore();
  }
  // t goes 0 -> 1 over the celebration
  function starRing(x, cx, cy, radius, size, t) {
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2 + t * 2, d = radius * (1 + t * 1.1);
      star(x, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, size * (1 - t * 0.5), 1 - t);
    }
  }

  function popScore(el, n) {
    el.textContent = n; el.classList.add('pop'); setTimeout(() => el.classList.remove('pop'), 200);
  }

  /* ---------- reading a swipe ----------
     Returns { aim, power, tap }.
     aim: -1 (far left) .. 0 (straight up) .. 1 (far right).
     power: 0 (barely moved) .. 1+ (a good long or fast swipe). */
  function readSwipe(down, up, m) {
    const dx = up.x - down.x, dy = up.y - down.y, dist = Math.hypot(dx, dy), ms = Math.max(1, up.t - down.t);
    const tap = dist < 15;
    const upward = Math.max(1, -dy);
    const aim = Math.max(-1, Math.min(1, dx / upward));
    const speed = dist / ms; // px per ms
    const power = Math.max(-dy / (m * 0.25), speed / 1.2);
    return { aim, power: tap ? 0 : power, tap, dy };
  }

  return { unlock, tone, whoosh, kick, thud, boing, ping, aww, yay, soundButton, burst, update, draw, starRing, popScore, readSwipe };
})();

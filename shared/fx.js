/* Shared effects for games: sounds, confetti, stars, the sound button and the score pop.
   Load after shared/app.js:  <script src="../../shared/fx.js"></script>
   Then use the global FX object. */
self.FX = (() => {
  let ac = null, on = true;

  /* ---------- sound ----------
     iPads only let sound start from a finger lifting (touchend / pointerup / click), not from
     the first touch, and they mute web sound when the ringer switch is on silent.
     So: unlock on every kind of gesture, ask for "playback" audio (plays even in silent mode),
     and keep a silent looping <audio> element going, which also nudges older iOS into playback. */
  let primed = false, keepAlive = null;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}

  function silentWavUrl() {
    const n = 4410, b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
    const w = (o, str) => { for (let i = 0; i < str.length; i++) v.setUint8(o + i, str.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true);
    v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 44100, true); v.setUint32(28, 88200, true);
    v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
  }

  function unlock() {
    try {
      if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state !== 'running') ac.resume().catch(() => {});
      if (!primed) {
        // a one-sample silent sound, played inside the gesture, wakes iOS audio up
        const src = ac.createBufferSource(); src.buffer = ac.createBuffer(1, 1, 22050); src.connect(ac.destination); src.start(0);
        primed = true;
      }
      if (!keepAlive) {
        keepAlive = new Audio(silentWavUrl()); keepAlive.loop = true; keepAlive.setAttribute('playsinline', '');
      }
      if (keepAlive.paused) keepAlive.play().catch(() => {});
    } catch (e) {}
  }
  ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'click', 'keydown'].forEach(t => addEventListener(t, unlock, true));
  // coming back to the app (after switching away) can leave audio paused: wake it on the next touch
  document.addEventListener('visibilitychange', () => { if (document.hidden) { keepAlive?.pause(); } });

  function tone(f, t0, d, type = 'triangle', v = 0.18, slideTo) {
    if (!ac || !on) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + t0;
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + d);
    o.connect(g); g.connect(ac.destination);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.start(t); o.stop(t + d + 0.05);
  }
  function noise(dur, freq, vol, o = {}) {
    if (!ac || !on) return;
    const n = Math.max(1, Math.floor(ac.sampleRate * dur)), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, o.decay || 1);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + (o.delay || 0);
    f.type = o.type || 'bandpass'; f.Q.value = o.q || 1; f.frequency.setValueAtTime(freq, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    s.buffer = b; s.connect(f); f.connect(g); g.connect(ac.destination);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (o.attack || 0.005)); g.gain.setValueAtTime(vol, t + (o.attack || 0.005));
    s.start(t);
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

  return { unlock, noise, tone, whoosh, kick, thud, boing, ping, aww, yay, soundButton, burst, update, draw, starRing, popScore, readSwipe };
})();

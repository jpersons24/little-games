/* Shared by every page.
   - Registers the service worker (offline support), wherever the app is hosted.
   - Blocks pinch-zoom and long-press menus.
   - In a game page, add data-home to the <script> tag to get the hold-to-go-home button. */
{
  const me = document.currentScript;
  const root = new URL('../', me.src); // the app's top folder

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register(new URL('sw.js', root), { scope: root.pathname }).catch(() => {});
  }

  ['gesturestart', 'contextmenu', 'dblclick'].forEach(t => addEventListener(t, e => e.preventDefault()));
  document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

  if (me.hasAttribute('data-home')) {
    addEventListener('DOMContentLoaded', () => {
      // Hold for about a second to leave, so a tap by a little hand doesn't exit the game.
      const HOLD = 900;
      const b = document.createElement('button');
      b.id = 'lg-home';
      b.setAttribute('aria-label', 'Hold to go home');
      b.innerHTML =
        '<svg viewBox="0 0 60 60"><circle class="ring" cx="30" cy="30" r="27"/>' +
        '<path d="M30 17 16 29h4v13h7v-8h6v8h7V29h4z" fill="#e8641c"/></svg>';
      document.body.appendChild(b);
      const ring = b.querySelector('.ring');
      let t0 = 0, raf = 0;
      const tick = now => {
        const p = Math.min(1, (now - t0) / HOLD);
        ring.style.strokeDashoffset = 170 * (1 - p);
        if (p >= 1) { location.href = root.href; return; }
        raf = requestAnimationFrame(tick);
      };
      const stop = () => { cancelAnimationFrame(raf); ring.style.strokeDashoffset = 170; };
      b.addEventListener('pointerdown', e => { e.stopPropagation(); t0 = performance.now(); raf = requestAnimationFrame(tick); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => b.addEventListener(t, e => { e.stopPropagation(); stop(); }));
      b.addEventListener('keydown', e => { if (e.key === 'Enter') location.href = root.href; });
    });
  }
}

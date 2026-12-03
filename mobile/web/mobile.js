/* Kompass for Android — small touch helpers that run after the Kompass runtime has started. */
(function () {
  'use strict';
  // the soft keyboard: keep the focused field visible after the window shrinks (adjustResize)
  addEventListener('resize', () => { const a = document.activeElement; if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) setTimeout(() => { try { a.scrollIntoView({ block: 'nearest' }); } catch (e) {} }, 80); });
  // tapping the address bar selects the whole URL (like phone browsers)
  document.addEventListener('focusin', (e) => { const t = e.target; if (t && t.classList && t.classList.contains('address')) setTimeout(() => { try { t.select(); } catch (x) {} }, 0); });
})();

/* Android Back / iOS edge swipe: close what is open on top first (menu sheet, tab switcher, apps drawer, editor,
 * DevTools). Returns true when something was closed; the native side only goes back in history when this says false. */
window.__kmBack = function () {
  const pops = document.querySelectorAll('.ks-popup, .pwa-tip');
  if (pops.length) { pops.forEach((p) => p.remove()); return true; }
  const side = document.querySelector('.sidebar:not([hidden])');
  if (side) { const s = document.querySelector('.m-scrim'); if (s) s.click(); return true; }
  for (const [root, btn] of [['.dt-root', '.dt-x'], ['.ed-root', '.ed-close']]) {
    const r = document.querySelector(root);
    if (r && !r.hidden && r.getClientRects().length) { const x = r.querySelector(btn); if (x) { x.click(); return true; } }
  }
  return false;
};

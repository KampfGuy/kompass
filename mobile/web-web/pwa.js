/* Kompass Web (PWA): offline app shell + a one-time tip about sites that refuse to open in frames. */
(function () {
  'use strict';
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  document.documentElement.classList.add(standalone ? 'pwa-standalone' : 'pwa-browser');
  const KEY = 'kompass-web:tip1';
  if (!localStorage.getItem(KEY)) setTimeout(() => {
    localStorage.setItem(KEY, '1');
    const d = document.createElement('div'); d.className = 'pwa-tip';
    d.innerHTML = '<b>Kompass Web</b> runs your KampfScript, the Kugel Store, Learn and the editor. Many big sites (Google, YouTube…) refuse to open inside a web app — use <b>⋮ → Open in Safari</b> for those.' +
      (standalone ? '' : '<br><br>Install it: <b>Share ⬆ → Add to Home Screen</b>.') + '<button>OK</button>';
    d.querySelector('button').onclick = () => d.remove();
    document.body.appendChild(d);
  }, 2500);
})();

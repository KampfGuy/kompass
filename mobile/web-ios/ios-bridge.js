/* Kompass for iPhone — window.KompassAndroid on iOS (WKWebView), so mobile's native-shim.js runs unchanged.
 * The shim needs a SYNCHRONOUS call(method, argsJson) -> json. WKWebView's only synchronous JS->native channel is the
 * text-input panel: prompt() is answered by the Swift WKUIDelegate (KompassIOS/Bridge.swift) without showing any UI.
 * Async calls go through webkit.messageHandlers.kompass and come back via window.__kvr.done(id, json). */
(function () {
  'use strict';
  const h = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.kompass;
  if (!h) return;   // not inside the iPhone app (e.g. a desktop preview): the shim uses its web fallback
  const nativePrompt = window.prompt.bind(window);
  window.KompassAndroid = {
    call(method, argsJson) { const r = nativePrompt('kompass-bridge:' + JSON.stringify({ m: method, a: argsJson })); return r == null ? '{"r":null}' : r; },
    callAsync(id, method, argsJson) { h.postMessage({ id, m: method, a: argsJson }); },
  };
  // bundled files (www/...) synchronously: browser.ks, ks/manifest.json, the offline Kugel Store ...
  const base = new URL('./', location.href).href;
  window.__kompassSyncRead = (url) => {
    const u = new URL(String(url), location.href).href;
    if (!u.startsWith(base)) return null;
    return nativePrompt('kompass-read:' + decodeURIComponent(u.slice(base.length).split(/[?#]/)[0]));
  };
  window.KompassIOS = true;
})();

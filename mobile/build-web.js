#!/usr/bin/env node
/* Assemble the Kompass mobile web bundle — the UI that runs inside the Android app (and the iPhone app / web app).
 *   node mobile/build-web.js [outDir] [--platform=android|ios|web]     (default: android -> mobile/android/app/src/main/assets/www)
 *   android: KompassAndroid Java bridge (mobile/android)        ios: the same bridge contract from Swift (mobile/web-ios/ios-bridge.js)
 *   web:     no native bridge (Add to Home Screen web app / PWA): localStorage profile, web pages in iframes
 * Like vr/build-web.js: copies the UNCHANGED shared runtime from src/, the full Kugel Store catalog from resources/store,
 * and builds browser.ks = resources/browser.ks + mobile/browser-mobile-addon.ks.
 * The Android bridge contract (window.native over KompassAndroid) is the VR one: vr/web/native-shim.js is reused and
 * adapted here for phones (normal Kugel Store, Android-APK updates, downloads, no Quest-Browser VR hand-off). */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const PLATFORM = ((args.find(a => a.startsWith('--platform=')) || '--platform=android').split('=')[1]);
if (!['android', 'ios', 'web'].includes(PLATFORM)) throw new Error('unknown platform ' + PLATFORM);
const OUT = path.resolve(args.find(a => !a.startsWith('--')) || path.join(__dirname, 'android/app/src/main/assets/www'));
const APP = { android: 'Kompass for Android', ios: 'Kompass for iPhone', web: 'Kompass Web' }[PLATFORM];
const pkg = require(path.join(ROOT, 'package.json'));
const mob = JSON.parse(fs.readFileSync(path.join(__dirname, 'version.json'), 'utf8'));
const K = require(path.join(ROOT, 'src/lang.js'));

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'ks'), { recursive: true });
const cp = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.cpSync(from, to, { recursive: true }); };

for (const f of ['lang.js', 'render.js', 'host.js', 'editor.js', 'devtools.js', 'style.css', 'compass.svg', 'fonts', 'kompass3d.js', 'kompass3d-model.js', 'host-apps.js', 'vendor']) cp(path.join(ROOT, 'src', f), path.join(OUT, f));
for (const f of fs.readdirSync(path.join(__dirname, 'web'))) cp(path.join(__dirname, 'web', f), path.join(OUT, f));
const extra = path.join(__dirname, 'web-' + PLATFORM);   // per-platform files (ios-bridge.js, PWA manifest + service worker ...)
if (fs.existsSync(extra)) for (const f of fs.readdirSync(extra)) if (!f.endsWith('.ks')) cp(path.join(extra, f), path.join(OUT, f));

// ---- the shim: vr/web/native-shim.js adapted for phones (every replacement must hit, so VR changes can't silently break it)
let shim = fs.readFileSync(path.join(ROOT, 'vr/web/native-shim.js'), 'utf8');
const R = (from, to, all) => {
  if (!(typeof from === 'string' ? shim.includes(from) : from.test(shim))) throw new Error('mobile shim patch did not match: ' + from);
  shim = all ? shim.split(from).join(to) : shim.replace(from, to);
};
R("store().indexVR(storeOpts())", "store().index(storeOpts())");                                 // the full Kugel Store, not the VR-only list
R(/\/\^Kompass-VR-\.\*\\\.apk\$\/i/g, '/^Kompass-Android-.*\\.apk$/i');                          // update check: phone APKs only
R("'user-agent': 'Kompass-VR'", "'user-agent': 'Kompass-Android'");
R("if (ANDROID) window.KompassVRHandoff =", "if (false) window.KompassVRHandoff =");               // no Quest Browser hand-off on phones
R("const LS = 'kompass-vr:';", "const LS = 'kompass-android:';");
R("toast('Kompass VR data: ' + (p ? p.data : '?') + ' (use adb / SideQuest to browse it)')", "toast('Kompass data: ' + (p ? p.data : '?') + ' (app-private storage)')");
R("'Saving files is not available in Kompass VR'", "'Saving files is not available on Android yet'");
R("      open: async () => null,\n    },\n    models", "      open: async (exts) => { if (!ANDROID) return null; const r = await callAsync('openFile', exts || []); return r && r.ok ? r : null; },\n    },\n    models");
R("files: {\n      save: async () => ({ ok: false, error: 'Saving files is not available on Android yet' }),",
  "files: {\n      save: async (n, d) => { if (!ANDROID) return { ok: false, error: 'Saving files needs the Android app' }; const p = await callAsync('saveFile', String(n), String(d || '')); return p && p.ok ? p : { ok: false, error: (p && p.error) || 'could not save' }; },");
R("document.querySelectorAll('.ks-popup, .kvr-overlay')", "document.querySelectorAll('.ks-popup, .kvr-overlay, .sidebar:not([hidden]), .ed-root, .dt-root, .m-cover')");   // phone overlays hide the native page
R("document.documentElement.classList.add('kompass-vr', ANDROID ? 'kvr-android' : 'kvr-preview');", "document.documentElement.classList.add('kompass-mobile', ANDROID ? 'kvr-android' : 'kvr-preview');");
if (PLATFORM === 'ios') {
  R("'https://api.github.com/repos/KampfGuy/kompass/releases?per_page=20'", "'https://api.github.com/repos/KampfGuy/kompass-ios/releases?per_page=20'");
  R(/\/\^Kompass-Android-\.\*\\\.apk\$\/i/g, '/^Kompass-iOS-.*\\.ipa$/i');
  R("kind: 'android-apk'", "kind: 'ios-ipa'");
  // WKWebView + file:// pages: read bundled files through the Swift bridge instead of sync XHR
  R("  function syncText(url) {\n", "  function syncText(url) {\n    if (window.__kompassSyncRead) return window.__kompassSyncRead(url);\n");
}
if (PLATFORM === 'web') {
  // web pages in iframes: allow their own storage/cookies (they are cross-origin to Kompass anyway) and downloads
  R("this.frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-popups')", "this.frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-downloads allow-modals'); this.frame.setAttribute('allow', 'fullscreen; autoplay; encrypted-media; picture-in-picture'); this.frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin')");
}
shim = shim.replace(/Kompass VR/g, APP).replace(/the Quest Browser/g, 'a browser');
shim = shim.replace(/Kompass for Android/g, APP);
fs.writeFileSync(path.join(OUT, 'native-shim.js'), '/* generated by mobile/build-web.js (' + PLATFORM + ') from vr/web/native-shim.js — do not edit */\n' + shim);
// index.html: platform scripts go in front of the shim
let html = fs.readFileSync(path.join(__dirname, 'web/index.html'), 'utf8');
const head = { android: '', ios: '<script src="ios-bridge.js"></script>', web: '<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icons/apple-touch-icon.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="Kompass">' }[PLATFORM];
if (PLATFORM === 'ios') html = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n?/, '');   // file:// pages in WKWebView: 'self' does not match file:, the app only loads its own bundle
if (PLATFORM === 'web') html = html.replace("connect-src 'self'", "connect-src 'self' https://kampfguy.github.io").replace('</body>', '<script src="pwa.js"></script></body>');
html = html.replace('<script src="native-shim.js">', (PLATFORM === 'web' ? '' : head) + '<script src="native-shim.js">').replace('<title>Kompass</title>', (PLATFORM === 'web' ? head : '') + '<title>Kompass</title>');
fs.writeFileSync(path.join(OUT, 'index.html'), html);

// src/store.js is a Node module; give it tiny fs/path/Buffer/process stand-ins (bundled offline copy = sync XHR)
const storeSrc = fs.readFileSync(path.join(ROOT, 'src/store.js'), 'utf8');
fs.writeFileSync(path.join(OUT, 'ks-store.js'), `/* generated by mobile/build-web.js from src/store.js — do not edit */
(function () {
  const module = { exports: {} };
  const syncFs = { readFileSync(p) { if (window.__kompassSyncRead) { const t = window.__kompassSyncRead(p); if (t == null) throw new Error('missing ' + p); return t; } const x = new XMLHttpRequest(); x.open('GET', p, false); x.send(null); if (x.status !== 200 && x.status !== 0 || !x.responseText) throw new Error('missing ' + p); return x.responseText; } };
  const require = (n) => n === 'fs' ? syncFs : n === 'path' ? { join: (...a) => a.join('/').replace(/([^:])\\/\\/+/g, '$1/') } : {};
  const process = { env: {} };
  const Buffer = { byteLength: (s) => new TextEncoder().encode(String(s)).length };
${storeSrc}
  window.KugelStore = module.exports;
})();
`);

// resources -> ks/ (everything, incl. the normal Kugel Store offline catalog); browser.ks gets the phone addon
const files = [];
const RES = path.join(ROOT, 'resources');
(function walk(dir, rel) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) { walk(path.join(dir, e.name), r); continue; }
    if (r === 'browser.ks' || r === 'videos/README.txt') continue;
    if (r.startsWith('store/entries/') && r.endsWith('.ks')) K.parse(fs.readFileSync(path.join(dir, e.name), 'utf8'));
    cp(path.join(dir, e.name), path.join(OUT, 'ks', r)); files.push(r);
  }
})(RES, '');
const platformKs = path.join(extra, 'browser-' + PLATFORM + '-addon.ks');
const browserKs = fs.readFileSync(path.join(RES, 'browser.ks'), 'utf8').replace(/\s*$/, '\n') + fs.readFileSync(path.join(__dirname, 'browser-mobile-addon.ks'), 'utf8')
  + (fs.existsSync(platformKs) ? fs.readFileSync(platformKs, 'utf8') : '');
K.parse(browserKs);   // fail the build on a syntax error
fs.writeFileSync(path.join(OUT, 'ks', 'browser.ks'), browserKs); files.push('browser.ks');
fs.writeFileSync(path.join(OUT, 'ks', 'manifest.json'), JSON.stringify({ app: APP, platform: PLATFORM, version: mob.versionName.replace('-android.', '-' + PLATFORM + '.'), base: pkg.version, files: files.sort() }, null, 1));
console.log(APP + ' web bundle ' + mob.versionName.replace('-android.', '-' + PLATFORM + '.') + ' -> ' + path.relative(ROOT, OUT) + ' (' + files.length + ' resources)');

# Kompass on phones — Android app, iPhone app, web app

Kompass for phones runs the **same KampfScript runtime** as Kompass for Windows: `src/lang.js`, `src/host.js`,
`src/host-apps.js`, `src/render.js`, `src/editor.js`, `src/devtools.js`, `src/kompass3d*.js` and `src/style.css` are
copied in unchanged, and the whole browser UI is still `resources/browser.ks`. `mobile/browser-mobile-addon.ks` is
appended to it at build time and turns the desktop window into a phone browser. The Windows build is not affected.

| | Android (`com.kampfguy.kompass`) | iPhone (`KampfGuy/kompass-ios`) | Web app (PWA) |
|---|---|---|---|
| What | real Android app (APK) | real iOS app (unsigned .ipa, iOS 17+, you sideload it) | Kompass in Safari / Chrome, "Add to Home Screen" |
| Web pages | native Android WebView per tab (Chromium) | native WKWebView per tab (Safari engine) | iframes — many big sites refuse, use "Open in Safari" |
| Bridge | `KompassAndroid` (Java, `android/…/Bridge.java`) | same contract from Swift (`web-ios/ios-bridge.js` + `Bridge.swift`) | none (localStorage profile) |
| Install | download the APK, allow "install unknown apps" | AltStore / SideStore / Sideloadly + free Apple ID (re-sign every 7 days) | open the URL, Share → Add to Home Screen |

## Phone UI (all three)
- Address bar on top (with ☆ and ↻), the page, and a **bottom bar**: ‹ Back, › Forward, ⌂ Home, **tab count** (tab
  switcher sheet with "+ New tab" and ×), **⋮ menu** (the Kompass quick menu as a bottom sheet: Reload, New tab,
  Bookmark, Copy URL, DevTools, Settings, Learn, Passwords, Game Designer, Fullscreen, 3D games, Home, ⚡ Editor,
  Kugel Store, YouTube, **Apps**, Bookmarks, History).
- **Apps** opens the v1.8 sidebar (Kugel Game Designer, Kugel Design, Kugel Work) as a slide-in drawer.
- Settings and Learn stack into one column with a scrollable chip bar; the Kugel Store is one card per row.
- Long-press a link = quick menu with "Open link in new tab" (long-press elsewhere keeps normal text selection).
- Android **Back** closes the open sheet / drawer / editor first, then goes back in the page, then "press again to leave".
- KampfScript: the ⚡ editor, `kompass://page/<name>` pages, DevTools, Kugel Store games (2D + 3D), Learn lessons,
  the Game Designer — everything in browser.ks. Your own `browser.ks` edits are kept across updates (same rule as Windows).

## Android extras
- Can be chosen as the **default browser**; links shared to Kompass open in a new tab (text becomes a Kugel search).
- **Downloads** go to the phone's `Download/` folder (system download manager + notification).
- `<input type=file>` on web pages opens the Android file picker; KampfScript `file_save` / `file_open` use
  `Download/` and the system document picker.
- HTML5 video full screen (YouTube) rotates to landscape and hides the system bars.
- Updates: the app checks this repo's releases for a newer `Kompass-Android-*.apk` (Settings → Updates).
- Not yet: password autofill on web pages (the vault itself works), camera / microphone / location for web pages,
  Kugel Mail (a Windows app).

## iPhone extras / limits
- iOS has no APKs and Apple only allows App Store / TestFlight apps without a computer. Free sideloading with your
  own Apple ID works (AltStore, SideStore, Sideloadly) but **expires after 7 days** (re-sign / refresh) and allows 3 apps.
- TestFlight / App Store need a paid Apple Developer account ($99/year) and Apple's review.
- Edge-swipe = back/forward on web pages. Files saved by KampfScript go to Files › On My iPhone › Kompass › Downloads.
- Not yet: password vault, `file_open`, downloads (they open in Safari).

## Build
```bash
mobile/build-apk.sh release        # signed if KOMPASS_ANDROID_KEYSTORE (+ _PASS, _KEY_ALIAS) points to a keystore OUTSIDE the repo
mobile/build-apk.sh debug          # com.kampfguy.kompass.debug, debug key
node mobile/build-web.js out/www --platform=web   # the PWA (GitHub Pages: KampfGuy/kompass-mobile-web)
node mobile/build-web.js www --platform=ios       # used by the KampfGuy/kompass-ios workflow (macOS runner)
NODE_PATH=<puppeteer-core> node mobile/tests/screenshot.js http://127.0.0.1:PORT/www/index.html out/shots   # phone-size UI test
```
Needs JDK 17, Android SDK (platform 34, build-tools 34), Gradle 8.7, node. Version: `mobile/version.json`.
Updates install over the old version **only when signed with the same key** — keep the keystore safe.

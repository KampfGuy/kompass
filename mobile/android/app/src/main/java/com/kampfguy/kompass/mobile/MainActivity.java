package com.kampfguy.kompass.mobile;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.ConsoleMessage;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONObject;

/**
 * Kompass for Android main window: one full-screen WebView runs the KampfScript runtime (src/lang.js + host.js +
 * browser.ks + mobile/browser-mobile-addon.ks, served from the APK assets at https://appassets.androidplatform.net/assets/www/).
 * Web pages open in separate native WebViews (WebTabs) positioned over the UI's page area. Only the UI WebView gets
 * the KompassAndroid bridge; web content never does.
 */
public class MainActivity extends Activity {
    static final String TAG = "Kompass";
    static final String HOST = "appassets.androidplatform.net";
    static final String START = "https://" + HOST + "/assets/www/index.html";
    static final int REQ_UPLOAD = 41, REQ_OPEN = 42;

    FrameLayout root;
    WebView ui;
    WebTabs tabs;
    Bridge bridge;
    View fullscreenView;
    WebChromeClient.CustomViewCallback fullscreenCb;
    boolean uiReady = false;
    String pendingUrl = null;
    long lastBack = 0;
    ValueCallback<Uri[]> uploadCb;            // <input type=file> on a web page
    Bridge.Result openCb;                     // file_open() from KampfScript

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(23, 18, 12));

        ui = new WebView(this);
        ui.setBackgroundColor(Color.rgb(23, 18, 12));
        WebSettings s = ui.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        ui.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return AssetServer.serve(MainActivity.this, r.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                String sc = u.getScheme();
                if ("http".equals(sc) || "https".equals(sc)) { emit("open-tab", JSONObject.quote(u.toString())); return true; }   // links in KampfScript pages open as Kompass tabs
                openExternal(u.toString());
                return true;
            }
            @Override public void onPageFinished(WebView v, String url) {
                uiReady = true;
                if (pendingUrl != null) { final String p = pendingUrl; pendingUrl = null; ui.postDelayed(() -> emit("open-tab", JSONObject.quote(p)), 600); }
            }
        });
        ui.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) {
                Log.i(TAG, "[ui] " + m.message() + " (" + m.sourceId() + ":" + m.lineNumber() + ")");
                return true;
            }
        });
        tabs = new WebTabs(this);
        bridge = new Bridge(this);
        ui.addJavascriptInterface(bridge, "KompassAndroid");
        root.addView(ui, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        handleIntent(getIntent());
        ui.loadUrl(START);
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); handleIntent(i); }

    void handleIntent(Intent i) {
        if (i == null) return;
        String u = null;
        if (Intent.ACTION_VIEW.equals(i.getAction()) && i.getData() != null) u = i.getData().toString();
        else if (Intent.ACTION_SEND.equals(i.getAction())) {
            String t = i.getStringExtra(Intent.EXTRA_TEXT);
            if (t != null) { java.util.regex.Matcher m = java.util.regex.Pattern.compile("https?://\\S+").matcher(t); u = m.find() ? m.group() : t.trim(); }
        } else if (Intent.ACTION_WEB_SEARCH.equals(i.getAction())) u = i.getStringExtra("query");
        if (u == null || u.isEmpty()) return;
        if (!u.startsWith("http://") && !u.startsWith("https://")) { try { u = "kompass://search?q=" + java.net.URLEncoder.encode(u, "UTF-8"); } catch (Exception e) { return; } }   // shared text / web search -> Kugel search
        if (uiReady) emit("open-tab", JSONObject.quote(u)); else pendingUrl = u;
    }

    /** Send an event to the shim: window.__kvr.emit(name, json). Safe to call from any thread. */
    void emit(String ev, String json) {
        final String js = "window.__kvr&&window.__kvr.emit(" + JSONObject.quote(ev) + "," + JSONObject.quote(json == null ? "null" : json) + ")";
        runOnUiThread(() -> ui.evaluateJavascript(js, null));
    }

    void js(String code) { runOnUiThread(() -> ui.evaluateJavascript(code, null)); }

    void openExternal(String url) {
        try {
            Intent it = url.startsWith("intent:") ? Intent.parseUri(url, Intent.URI_INTENT_SCHEME) : new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            it.addCategory(Intent.CATEGORY_BROWSABLE); it.setComponent(null); it.setSelector(null);
            startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Exception e) {
            Log.w(TAG, "no app for " + url);
            runOnUiThread(() -> Toast.makeText(this, "No app can open this link", Toast.LENGTH_SHORT).show());
        }
    }

    // ---- file pickers: <input type=file> on web pages, and file_open() for KampfScript apps
    boolean pickFile(ValueCallback<Uri[]> cb, String[] mimes, boolean multiple) {
        if (uploadCb != null) uploadCb.onReceiveValue(null);
        uploadCb = cb;
        Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
        if (mimes != null && mimes.length > 0 && !(mimes.length == 1 && mimes[0].isEmpty())) i.putExtra(Intent.EXTRA_MIME_TYPES, mimes);
        if (multiple) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        try { startActivityForResult(Intent.createChooser(i, "Choose a file"), REQ_UPLOAD); return true; }
        catch (Exception e) { uploadCb = null; return false; }
    }
    void openDocument(Bridge.Result cb) {
        runOnUiThread(() -> {
            if (openCb != null) openCb.done(null);
            openCb = cb;
            Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            try { startActivityForResult(i, REQ_OPEN); } catch (Exception e) { openCb = null; cb.done(null); }
        });
    }
    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == REQ_UPLOAD && uploadCb != null) {
            Uri[] r = null;
            if (res == RESULT_OK && data != null) {
                if (data.getClipData() != null) { int n = data.getClipData().getItemCount(); r = new Uri[n]; for (int k = 0; k < n; k++) r[k] = data.getClipData().getItemAt(k).getUri(); }
                else if (data.getData() != null) r = new Uri[] { data.getData() };
            }
            uploadCb.onReceiveValue(r); uploadCb = null; return;
        }
        if (req == REQ_OPEN && openCb != null) {
            Bridge.Result cb = openCb; openCb = null;
            cb.done(res == RESULT_OK && data != null ? data.getData() : null); return;
        }
        super.onActivityResult(req, res, data);
    }

    // ---- game controllers -> gamepad() in KampfScript (the shim turns these into a standard-mapping pad)
    private static int padButton(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_BUTTON_A: return 0; case KeyEvent.KEYCODE_BUTTON_B: return 1;
            case KeyEvent.KEYCODE_BUTTON_X: return 2; case KeyEvent.KEYCODE_BUTTON_Y: return 3;
            case KeyEvent.KEYCODE_BUTTON_L1: return 4; case KeyEvent.KEYCODE_BUTTON_R1: return 5;
            case KeyEvent.KEYCODE_BUTTON_L2: return 6; case KeyEvent.KEYCODE_BUTTON_R2: return 7;
            case KeyEvent.KEYCODE_BUTTON_SELECT: return 8; case KeyEvent.KEYCODE_BUTTON_START: return 9;
            case KeyEvent.KEYCODE_BUTTON_THUMBL: return 10; case KeyEvent.KEYCODE_BUTTON_THUMBR: return 11;
            default: return -1;
        }
    }
    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int src = e.getSource();
        boolean pad = (src & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD || (src & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK;
        int b = padButton(e.getKeyCode());
        if (pad && b >= 0 && e.getRepeatCount() == 0 && (e.getAction() == KeyEvent.ACTION_DOWN || e.getAction() == KeyEvent.ACTION_UP)) {
            emit("pad", "{\"button\":" + b + ",\"down\":" + (e.getAction() == KeyEvent.ACTION_DOWN) + "}");
        }
        return super.dispatchKeyEvent(e);
    }
    @Override
    public boolean onGenericMotionEvent(MotionEvent e) {
        if ((e.getSource() & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK && e.getAction() == MotionEvent.ACTION_MOVE) {
            float lt = Math.max(e.getAxisValue(MotionEvent.AXIS_LTRIGGER), e.getAxisValue(MotionEvent.AXIS_BRAKE));
            float rt = Math.max(e.getAxisValue(MotionEvent.AXIS_RTRIGGER), e.getAxisValue(MotionEvent.AXIS_GAS));
            emit("pad", String.format(java.util.Locale.ROOT, "{\"axes\":[%.3f,%.3f,%.3f,%.3f],\"lt\":%.3f,\"rt\":%.3f}",
                e.getAxisValue(MotionEvent.AXIS_X), e.getAxisValue(MotionEvent.AXIS_Y), e.getAxisValue(MotionEvent.AXIS_Z), e.getAxisValue(MotionEvent.AXIS_RZ), lt, rt));
            return true;
        }
        return super.onGenericMotionEvent(e);
    }

    // ---- full screen: HTML5 video (YouTube etc.) from a web tab, and Kompass's own full screen (games, F11)
    void setFullscreenMode(boolean on) {
        if (android.os.Build.VERSION.SDK_INT >= 30 && getWindow().getInsetsController() != null) {
            android.view.WindowInsetsController c = getWindow().getInsetsController();
            if (on) { c.hide(android.view.WindowInsets.Type.systemBars()); c.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); }
            else c.show(android.view.WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(on ? (View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY) : 0);
        }
    }
    void showFullscreen(View v, WebChromeClient.CustomViewCallback cb) {
        if (fullscreenView != null) { cb.onCustomViewHidden(); return; }
        fullscreenView = v; fullscreenCb = cb;
        v.setBackgroundColor(Color.BLACK);
        root.addView(v, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setFullscreenMode(true);
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
    }
    void hideFullscreen() {
        if (fullscreenView == null) return;
        root.removeView(fullscreenView); fullscreenView = null;
        if (fullscreenCb != null) fullscreenCb.onCustomViewHidden(); fullscreenCb = null;
        setFullscreenMode(false);
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
    }

    /** Back: leave video full screen, else page history (web tab or Kompass page), else "press again to leave". */
    @Override
    public void onBackPressed() {
        if (fullscreenView != null) { hideFullscreen(); return; }
        // first let the UI close a menu / tab switcher / drawer / editor that is open on top
        ui.evaluateJavascript("window.__kmBack ? window.__kmBack() : false", (r) -> { if (!"true".equals(r)) backInHistory(); });
    }
    void backInHistory() {
        if (tabs.backVisible()) { lastBack = 0; return; }
        long now = System.currentTimeMillis();
        if (now - lastBack < 2000) { moveTaskToBack(true); return; }
        lastBack = now;
        emit("key", JSONObject.quote("alt+arrowleft"));   // browser.ks: on_key("alt+arrowleft") = Back (internal kompass:// pages)
        Toast.makeText(this, "Press back again to leave Kompass", Toast.LENGTH_SHORT).show();
    }

    @Override protected void onPause() { super.onPause(); ui.onPause(); tabs.pauseAll(true); android.webkit.CookieManager.getInstance().flush(); }
    @Override protected void onResume() { super.onResume(); ui.onResume(); tabs.pauseAll(false); }
    @Override protected void onDestroy() { tabs.destroyAll(); ui.destroy(); super.onDestroy(); }
}

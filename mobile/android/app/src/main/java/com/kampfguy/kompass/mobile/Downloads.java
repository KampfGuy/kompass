package com.kampfguy.kompass.mobile;

import android.app.DownloadManager;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.CookieManager;
import android.webkit.URLUtil;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/** Web page downloads and KampfScript file_save(): files go to the phone's public Download folder. */
final class Downloads {
    private Downloads() {}

    static void start(MainActivity act, String url, String ua, String cd, String mime) {
        try {
            if (url.startsWith("data:")) { int c = url.indexOf(','); String head = url.substring(5, Math.max(5, c));
                String m = head.split(";")[0]; byte[] b = head.endsWith(";base64") ? Base64.decode(url.substring(c + 1), Base64.DEFAULT) : Uri.decode(url.substring(c + 1)).getBytes("UTF-8");
                String name = URLUtil.guessFileName(null, cd, m.isEmpty() ? mime : m);
                String where = save(act, name, m.isEmpty() ? mime : m, b);
                toast(act, "Downloaded " + where); return; }
            if (!url.startsWith("http://") && !url.startsWith("https://")) { toast(act, "This download type isn't supported yet"); return; }
            String name = URLUtil.guessFileName(url, cd, mime);
            DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
            if (mime != null && !mime.isEmpty()) r.setMimeType(mime);
            String cookies = CookieManager.getInstance().getCookie(url);
            if (cookies != null) r.addRequestHeader("Cookie", cookies);
            if (ua != null) r.addRequestHeader("User-Agent", ua);
            r.setTitle(name);
            r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            if (Build.VERSION.SDK_INT >= 29) r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
            else r.setDestinationInExternalFilesDir(act, Environment.DIRECTORY_DOWNLOADS, name);   // no storage permission needed
            ((DownloadManager) act.getSystemService(Context.DOWNLOAD_SERVICE)).enqueue(r);
            toast(act, "Downloading " + name + "…");
        } catch (Exception e) {
            toast(act, "Download failed: " + e.getMessage());
        }
    }

    /** Write bytes to Download/ (MediaStore on Android 10+, the app's own Download folder before). Returns a readable place. */
    static String save(Context c, String name, String mime, byte[] data) throws Exception {
        if (Build.VERSION.SDK_INT >= 29) {
            ContentResolver cr = c.getContentResolver();
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            v.put(MediaStore.MediaColumns.MIME_TYPE, mime == null || mime.isEmpty() ? "application/octet-stream" : mime);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            Uri u = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (u == null) throw new Exception("could not create the file");
            try (OutputStream o = cr.openOutputStream(u)) { o.write(data); }
            return "Download/" + name;
        }
        File dir = c.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS); if (dir == null) dir = new File(c.getFilesDir(), "Download");
        dir.mkdirs(); File f = new File(dir, name);
        try (OutputStream o = new FileOutputStream(f)) { o.write(data); }
        return f.getPath();
    }

    static void toast(MainActivity act, String t) { act.runOnUiThread(() -> Toast.makeText(act, t, Toast.LENGTH_LONG).show()); }
}

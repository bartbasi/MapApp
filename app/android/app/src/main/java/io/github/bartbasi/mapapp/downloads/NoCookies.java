// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.downloads;

import java.io.IOException;
import java.net.CookieHandler;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * The app's own requests carry no cookies and keep none (D21, D33).
 *
 * Java's HttpURLConnection takes the process-wide default cookie handler
 * (CookieHandler.getDefault()) at the moment a connection is opened, asks it
 * for cookies before the request and gives it every Set-Cookie of the answer.
 * Capacitor installs one as that default each time it builds its bridge, that
 * is in every MainActivity.onCreate (its CapacitorCookies plugin, in
 * load()): it keeps cookies in the WebView's cookie store and prints each
 * request's address to the log. It does not install it again on page load
 * or on resume.
 *
 * So the default is removed after the bridge is built (MainActivity), and
 * again here before every connection the downloader opens, in case the
 * screen was built again while a download was running in the service. The
 * check after opening, under the same lock as every removal, catches a
 * handler installed between the removal and the opening: the connection is
 * dropped and opened again. A connection is never used if it was opened
 * while a default handler was installed.
 */
public final class NoCookies {

    private static final Object LOCK = new Object();

    /** Told when a handler had to be removed. Tests replace it; the app logs a line with no address. */
    interface Report {
        void removed(String where);
    }

    static volatile Report report = where -> android.util.Log.w("MapAppDownloads", "removed a default cookie handler (" + where + ")");

    private NoCookies() {}

    /** Removes the process-wide default cookie handler, if any. */
    public static void remove(String where) {
        synchronized (LOCK) {
            removeLocked(where);
        }
    }

    private static void removeLocked(String where) {
        if (CookieHandler.getDefault() == null) return;
        CookieHandler.setDefault(null);
        Report r = report;
        if (r != null) r.removed(where);
    }

    /** Opens a connection that has no cookie handler. Nothing is sent yet. */
    public static HttpURLConnection open(URL url) throws IOException {
        synchronized (LOCK) {
            for (int tries = 0; ; tries++) {
                removeLocked("before a request");
                HttpURLConnection c = (HttpURLConnection) url.openConnection();
                if (CookieHandler.getDefault() == null) return c;
                // Installed while the connection was being opened: it may have taken it.
                c.disconnect();
                if (tries >= 3) throw new IOException("a cookie handler keeps being installed");
            }
        }
    }
}

// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.weather;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import io.github.bartbasi.mapapp.downloads.NoCookies;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;

/**
 * The wind forecast's request (DECISIONS D13, D21): one GET for JSON from
 * the National Weather Service. It goes through the shell because the
 * service asks every program to name itself, and a web view cannot set that
 * header. Its counterpart is src/platform/android-weather.ts.
 *
 * What the request carries: the address (a place rounded to about 1 km, or
 * a forecast grid cell), the app's name with the link to its source code,
 * and nothing else. No cookie is sent or kept, no redirect is followed, and
 * only the service's own host is ever asked ({@link WeatherAddress}).
 *
 * Nothing here writes an address or an answer to the log.
 */
@CapacitorPlugin(name = "Weather")
public class WeatherPlugin extends Plugin {

    /** The service asks for a name and a way to reach the makers; the source code's home is that. */
    static final String USER_AGENT = "MapApp (open source map app; https://github.com/bartbasi/MapApp)";
    private static final int CONNECT_TIMEOUT_MS = 15_000;
    private static final int READ_TIMEOUT_MS = 20_000;
    /** The largest answer read. A forecast grid is about 100 KB. */
    static final int MAX_BYTES = 4 * 1024 * 1024;

    private final ExecutorService io = Executors.newSingleThreadExecutor();

    @Override
    protected void handleOnDestroy() {
        io.shutdownNow();
    }

    /** { url } -> { status, text }. Rejected with code "bad-address", or "network" when there was no answer. */
    @PluginMethod
    public void get(PluginCall call) {
        String url = call.getString("url");
        if (!WeatherAddress.allowed(url)) {
            call.reject("not a weather service address", "bad-address");
            return;
        }
        try {
            io.execute(() -> {
                HttpURLConnection c = null;
                try {
                    c = NoCookies.open(new URL(url));
                    c.setRequestMethod("GET");
                    c.setInstanceFollowRedirects(false);
                    c.setUseCaches(false);
                    c.setConnectTimeout(CONNECT_TIMEOUT_MS);
                    c.setReadTimeout(READ_TIMEOUT_MS);
                    c.setRequestProperty("User-Agent", USER_AGENT);
                    c.setRequestProperty("Accept", "application/geo+json");
                    int status = c.getResponseCode();
                    String text = "";
                    InputStream in = status >= 400 ? c.getErrorStream() : c.getInputStream();
                    if (in != null) {
                        try (InputStream body = in) {
                            text = read(body);
                        }
                    }
                    JSObject out = new JSObject();
                    out.put("status", status);
                    out.put("text", text);
                    call.resolve(out);
                } catch (IOException | RuntimeException e) {
                    call.reject("no answer from the weather service: " + e.getClass().getSimpleName(), "network");
                } finally {
                    if (c != null) c.disconnect();
                }
            });
        } catch (RejectedExecutionException e) {
            call.reject("the app is closing", "network");
        }
    }

    /** The body as text, or an empty text when it is longer than {@link #MAX_BYTES}. */
    static String read(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[16384];
        int n;
        while ((n = in.read(buffer)) > 0) {
            if (out.size() + n > MAX_BYTES) return "";
            out.write(buffer, 0, n);
        }
        return new String(out.toByteArray(), StandardCharsets.UTF_8);
    }
}

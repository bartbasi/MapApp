// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.downloads;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.io.IOException;
import java.net.CookieHandler;
import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;

/**
 * The downloader's requests carry no cookie and keep none, even when another
 * part of the app (Capacitor) has installed a default cookie handler that
 * stores every cookie and sends it back.
 */
public class NoCookiesTest {

    /** A cookie handler like Capacitor's: keeps every cookie, sends it back, and notes each address it is asked about. */
    static final class RecordingHandler extends CookieManager {
        final List<String> asked = Collections.synchronizedList(new ArrayList<>());

        RecordingHandler() {
            super(null, CookiePolicy.ACCEPT_ALL);
        }

        @Override
        public Map<String, List<String>> get(URI uri, Map<String, List<String>> headers) throws IOException {
            asked.add("get " + uri);
            return super.get(uri, headers);
        }

        @Override
        public void put(URI uri, Map<String, List<String>> headers) throws IOException {
            asked.add("put " + uri);
            super.put(uri, headers);
        }
    }

    private CookieHandler before;
    private NoCookies.Report reportBefore;
    private final List<String> reports = Collections.synchronizedList(new ArrayList<>());
    private final List<String> cookiesSent = Collections.synchronizedList(new ArrayList<>());
    private TinyHttpServer server;

    @Before
    public void setUp() throws IOException {
        before = CookieHandler.getDefault();
        reportBefore = NoCookies.report;
        NoCookies.report = reports::add;
        server = new TinyHttpServer(r -> {
            cookiesSent.add(String.valueOf(r.header("Cookie")));
            byte[] body = "hello".getBytes();
            return new TinyHttpServer.Response().header("Set-Cookie", "session=abc123; Path=/").body(body, 0, body.length);
        });
    }

    @After
    public void tearDown() {
        server.close();
        CookieHandler.setDefault(before);
        NoCookies.report = reportBefore;
    }

    private String url(String path) {
        return "http://127.0.0.1:" + server.port() + path + "?sig=SECRET";
    }

    @Test
    public void theTestCanSeeCookiesWhenAHandlerIsUsed() throws IOException {
        // The same server and handler with a connection opened the ordinary
        // way: the handler is asked, keeps the cookie and sends it back. This
        // shows the other test would see a cookie if one were sent.
        RecordingHandler handler = new RecordingHandler();
        CookieHandler.setDefault(handler);
        for (int i = 0; i < 2; i++) {
            java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(url("/plain")).openConnection();
            assertEquals(200, c.getResponseCode());
            c.getInputStream().close();
            c.disconnect();
        }
        assertEquals(List.of("null", "session=abc123"), cookiesSent);
        assertTrue(handler.asked.size() >= 3);
    }

    @Test
    public void requestsIgnoreAnInstalledHandlerAndSendNoCookie() throws IOException {
        RecordingHandler handler = new RecordingHandler();
        CookieHandler.setDefault(handler);
        for (int i = 0; i < 3; i++) {
            Http.Answer a = Http.get(url("/file"), 0, 0, null);
            assertEquals(200, a.status);
            a.connection.getInputStream().close();
            a.close();
            // Installed again between requests, as a new screen would.
            CookieHandler.setDefault(handler);
        }
        assertEquals(List.of("null", "null", "null"), cookiesSent);
        assertEquals(List.of(), handler.asked);
        assertEquals(0, handler.getCookieStore().getCookies().size());
        assertEquals(List.of("before a request", "before a request", "before a request"), reports);
    }

    @Test
    public void removeLeavesNoDefaultHandler() {
        CookieHandler.setDefault(new RecordingHandler());
        NoCookies.remove("test");
        assertNull(CookieHandler.getDefault());
        NoCookies.remove("test again");
        assertEquals(List.of("test"), reports);
    }

    @Test
    public void errorMessagesCutAnAddressBeforeItsQuery() {
        assertEquals("https://host/a/b?...", Http.shown("https://host/a/b?sig=SECRET&se=1"));
        assertEquals("https://host/a?...", Http.shown("https://host/a#frag"));
        assertEquals("https://host/a", Http.shown("https://host/a"));
        try {
            Http.get("ftp://host/x?sig=SECRET", 0, 0, null);
            org.junit.Assert.fail();
        } catch (IOException e) {
            assertEquals("only http and https: ftp://host/x?...", e.getMessage());
        }
    }
}

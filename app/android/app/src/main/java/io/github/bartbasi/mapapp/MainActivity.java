// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp;

import android.os.Bundle;
import android.webkit.CookieManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import io.github.bartbasi.mapapp.archives.ArchiveCatalog;
import io.github.bartbasi.mapapp.archives.ArchiveRequestHandler;
import io.github.bartbasi.mapapp.archives.ArchivesPlugin;
import io.github.bartbasi.mapapp.documents.UserDocumentsPlugin;
import io.github.bartbasi.mapapp.downloads.DownloadsPlugin;
import io.github.bartbasi.mapapp.downloads.NetworkStatePlugin;
import io.github.bartbasi.mapapp.downloads.NoCookies;
import io.github.bartbasi.mapapp.files.FilesOutPlugin;
import io.github.bartbasi.mapapp.location.DeviceLocationPlugin;
import io.github.bartbasi.mapapp.photos.UserPhotosPlugin;
import io.github.bartbasi.mapapp.settings.SystemSettingsPlugin;
import io.github.bartbasi.mapapp.tracks.TracksPlugin;
import io.github.bartbasi.mapapp.weather.WeatherPlugin;

public class MainActivity extends BridgeActivity {

    private static final String ASK_WEB_APP_TO_GO_BACK =
        "(function(){try{return !!(window.mapappBack&&window.mapappBack());}catch(e){return false;}})()";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ArchivesPlugin.class);
        registerPlugin(SystemSettingsPlugin.class);
        registerPlugin(DeviceLocationPlugin.class);
        registerPlugin(DownloadsPlugin.class);
        registerPlugin(NetworkStatePlugin.class);
        registerPlugin(UserDocumentsPlugin.class);
        registerPlugin(UserPhotosPlugin.class);
        registerPlugin(FilesOutPlugin.class);
        registerPlugin(TracksPlugin.class);
        registerPlugin(WeatherPlugin.class);
        super.onCreate(savedInstanceState);
        ArchiveRequestHandler archives = new ArchiveRequestHandler(ArchiveCatalog.get(this));
        bridge.setWebViewClient(new MapAppWebViewClient(bridge, archives));
        getOnBackPressedDispatcher().addCallback(this, new BackToWebApp());
        // Capacitor's bridge, built in super.onCreate above, installs a
        // process-wide cookie handler (its CapacitorCookies plugin) for every
        // request the app makes from native code. It would keep cookies a
        // download host sets, send them back, and print each address to the
        // log. The app has no accounts and wants no cookies, so it is removed
        // here, and the downloader removes it again before every request
        // (NoCookies). The WebView itself takes no cookies either: the page
        // only ever talks to the app's own origin.
        NoCookies.remove("after the bridge was built");
        CookieManager.getInstance().setAcceptCookie(false);
    }

    /**
     * The back button and the back gesture go to the web app first
     * (window.mapappBack in ui/App.svelte), which closes a panel or steps back
     * inside one. Only when it answers that nothing is open does the press go
     * on to the system, which leaves the app.
     */
    private final class BackToWebApp extends OnBackPressedCallback {

        BackToWebApp() {
            super(true);
        }

        @Override
        public void handleOnBackPressed() {
            WebView web = bridge == null ? null : bridge.getWebView();
            if (web == null) {
                passOn();
                return;
            }
            web.evaluateJavascript(ASK_WEB_APP_TO_GO_BACK, answer -> {
                if (!"true".equals(answer)) passOn();
            });
        }

        private void passOn() {
            setEnabled(false);
            getOnBackPressedDispatcher().onBackPressed();
            setEnabled(true);
        }
    }

    /** Capacitor's own client, plus the archive reads under /_tiles/. */
    static final class MapAppWebViewClient extends BridgeWebViewClient {

        private final ArchiveRequestHandler archives;

        MapAppWebViewClient(Bridge bridge, ArchiveRequestHandler archives) {
            super(bridge);
            this.archives = archives;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            if (ArchiveRequestHandler.handles(request)) return archives.handle(request);
            return super.shouldInterceptRequest(view, request);
        }
    }
}

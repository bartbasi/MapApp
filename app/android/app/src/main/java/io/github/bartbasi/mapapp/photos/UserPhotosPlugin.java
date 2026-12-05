// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.photos;

import android.os.Environment;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.IOException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;

/**
 * The user's photos, such as a waypoint's (DECISIONS D9, D45), kept as files
 * in the app's private storage: files/photos/<id>.jpg. Never the gallery,
 * never shared storage, never the WebView's storage. Its counterpart is
 * src/platform/android-photos.ts. Bytes cross the bridge as base64 text,
 * because the bridge carries only JSON.
 *
 * The manifest has android:allowBackup="false", so these files are not
 * copied to a cloud backup.
 *
 * The plugin also removes the camera's full-size originals once they are
 * no longer needed (see {@link CaptureLeftovers}).
 *
 * Nothing here writes a photo or its name to the log.
 */
@CapacitorPlugin(name = "UserPhotos")
public class UserPhotosPlugin extends Plugin {

    /** One worker, off Capacitor's plugin thread: operations run one at a time, in the order they came. */
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private PhotoFolder folder;

    @Override
    public void load() {
        folder = new PhotoFolder(new File(getContext().getFilesDir(), "photos"));
        // The app has just started: no capture is in use, so every leftover goes.
        try {
            io.execute(() -> clearCaptures(Long.MAX_VALUE));
        } catch (RejectedExecutionException e) {
            // The store is closing; the next start clears them.
        }
    }

    @Override
    protected void handleOnDestroy() {
        // Work already asked for still runs to its end.
        io.shutdown();
    }

    /** { id, base64 } */
    @PluginMethod
    public void put(PluginCall call) {
        String id = call.getString("id");
        String base64 = call.getString("base64");
        run(call, () -> {
            if (base64 == null) throw new IllegalArgumentException("a photo must be a JPEG");
            // Checked before decoding, so a text far too long is never turned into bytes.
            if (base64.length() > (PhotoFolder.MAX_BYTES / 3 + 1) * 4 + 8) throw new IllegalArgumentException("the photo is too large to keep");
            byte[] jpeg;
            try {
                jpeg = Base64.decode(base64, Base64.DEFAULT);
            } catch (IllegalArgumentException e) {
                throw new IllegalArgumentException("a photo must be a JPEG");
            }
            folder.put(id, jpeg);
            // The page stores a photo only after it has read the camera's file into its own memory, and offers
            // no second photo until this one is stored. So no capture is in use now, and every one goes.
            clearCaptures(Long.MAX_VALUE);
            return null;
        });
    }

    /** { id } -> { found, base64? } */
    @PluginMethod
    public void get(PluginCall call) {
        String id = call.getString("id");
        run(call, () -> {
            byte[] jpeg = folder.get(id);
            JSObject out = new JSObject();
            out.put("found", jpeg != null);
            if (jpeg != null) out.put("base64", Base64.encodeToString(jpeg, Base64.NO_WRAP));
            return out;
        });
    }

    /** { id } */
    @PluginMethod
    public void delete(PluginCall call) {
        String id = call.getString("id");
        run(call, () -> {
            folder.delete(id);
            return null;
        });
    }

    /** -> { ids: [id] } */
    @PluginMethod
    public void list(PluginCall call) {
        run(call, () -> {
            JSArray ids = new JSArray();
            for (String id : folder.list()) ids.put(id);
            JSObject out = new JSObject();
            out.put("ids", ids);
            return out;
        });
    }

    private void clearCaptures(long olderThanMs) {
        try {
            CaptureLeftovers.clear(getContext().getExternalFilesDir(Environment.DIRECTORY_PICTURES), olderThanMs);
        } catch (RuntimeException e) {
            // External storage not there just now: the next start tries again.
        }
    }

    private interface Work {
        JSObject run() throws IOException;
    }

    /** Runs the work on the worker and answers the call; any failure rejects it with a message. */
    private void run(PluginCall call, Work work) {
        try {
            io.execute(() -> {
                try {
                    JSObject out = work.run();
                    if (out == null) call.resolve();
                    else call.resolve(out);
                } catch (IllegalArgumentException e) {
                    call.reject(e.getMessage(), "bad-photo");
                } catch (IOException e) {
                    call.reject(storageMessage(e), "storage");
                } catch (OutOfMemoryError e) {
                    call.reject("the photo is too large for the phone's memory just now", "storage");
                } catch (RuntimeException e) {
                    call.reject("storage failure: " + e.getClass().getSimpleName(), "storage");
                }
            });
        } catch (RejectedExecutionException e) {
            call.reject("the photo store is closed", "storage");
        }
    }

    /** The message for a storage failure; a full disk is said in plain words. */
    static String storageMessage(IOException e) {
        String m = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
        if (m.contains("ENOSPC") || m.contains("No space left")) return "The phone's storage is full: " + m;
        return m;
    }
}

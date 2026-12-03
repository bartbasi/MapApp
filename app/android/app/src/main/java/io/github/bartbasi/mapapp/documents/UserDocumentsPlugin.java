// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.documents;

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
 * The user's own documents, such as saved sketches (DECISIONS D9, D41), kept
 * as files in the app's private storage: files/documents/<collection>/<id>.json.
 * Not the cache or no-backup folders, because this is the user's own work, and
 * never the WebView's storage. Its counterpart is
 * src/platform/android-documents.ts.
 *
 * The manifest has android:allowBackup="false", so these files are not copied
 * to a cloud backup.
 *
 * Nothing here writes a document's text or name to the log.
 */
@CapacitorPlugin(name = "UserDocuments")
public class UserDocumentsPlugin extends Plugin {

    /** One worker, off Capacitor's plugin thread: operations run one at a time, in the order they came. */
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private DocumentFolder folder;

    @Override
    public void load() {
        folder = new DocumentFolder(new File(getContext().getFilesDir(), "documents"));
    }

    @Override
    protected void handleOnDestroy() {
        // Work already asked for still runs to its end.
        io.shutdown();
    }

    /** { collection } -> { documents: [{ id, text, readable }] } */
    @PluginMethod
    public void list(PluginCall call) {
        String collection = call.getString("collection");
        run(call, () -> {
            JSArray rows = new JSArray();
            for (DocumentFolder.Entry e : folder.list(collection)) {
                JSObject row = new JSObject();
                row.put("id", e.id);
                row.put("text", e.text);
                row.put("readable", e.readable);
                rows.put(row);
            }
            JSObject out = new JSObject();
            out.put("documents", rows);
            return out;
        });
    }

    /** { collection, id } -> { found, text? } */
    @PluginMethod
    public void get(PluginCall call) {
        String collection = call.getString("collection");
        String id = call.getString("id");
        run(call, () -> {
            String text = folder.get(collection, id);
            JSObject out = new JSObject();
            out.put("found", text != null);
            if (text != null) out.put("text", text);
            return out;
        });
    }

    /** { collection, id, text } */
    @PluginMethod
    public void put(PluginCall call) {
        String collection = call.getString("collection");
        String id = call.getString("id");
        String text = call.getString("text");
        run(call, () -> {
            folder.put(collection, id, text);
            return null;
        });
    }

    /** { collection, id } */
    @PluginMethod
    public void delete(PluginCall call) {
        String collection = call.getString("collection");
        String id = call.getString("id");
        run(call, () -> {
            folder.delete(collection, id);
            return null;
        });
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
                    call.reject(e.getMessage(), "bad-name");
                } catch (IOException e) {
                    call.reject(storageMessage(e), "storage");
                } catch (RuntimeException e) {
                    call.reject("storage failure: " + e.getClass().getSimpleName(), "storage");
                }
            });
        } catch (RejectedExecutionException e) {
            call.reject("the document store is closed", "storage");
        }
    }

    /** The message for a storage failure; a full disk is said in plain words. */
    static String storageMessage(IOException e) {
        String m = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
        if (m.contains("ENOSPC") || m.contains("No space left")) return "The phone's storage is full: " + m;
        return m;
    }
}

// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.files;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.Intent;
import android.net.Uri;
import android.provider.DocumentsContract;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;

/**
 * Hands a file the app made to the user: an export of waypoints and tracks
 * (DECISIONS D45). Android's own "save a file" screen
 * (ACTION_CREATE_DOCUMENT) asks the user where it goes, and the app writes
 * the text to the place picked. It needs no storage permission, and the app
 * never chooses a place on shared storage itself. Its counterpart is
 * src/platform/android-files-out.ts.
 *
 * The text does not ride in the call that opens that screen (see
 * {@link PendingFile}): the page hands it over first with begin and append,
 * and saveText carries the name alone.
 *
 * Nothing here writes the file's text or name to the log.
 */
@CapacitorPlugin(name = "FilesOut")
public class FilesOutPlugin extends Plugin {

    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private PendingFile pending;

    @Override
    public void load() {
        pending = new PendingFile(new File(new File(getContext().getCacheDir(), "out"), "export.pending"));
        // The app has just started: a text left from before belongs to no one.
        pending.clear();
    }

    @Override
    protected void handleOnDestroy() {
        io.shutdown();
    }

    /** Starts the text of a new file; whatever was handed over before goes. */
    @PluginMethod
    public void begin(PluginCall call) {
        try {
            pending.begin();
            call.resolve();
        } catch (IOException | RuntimeException e) {
            call.reject("The file could not be prepared: " + reason(e), "storage");
        }
    }

    /** { text } : the next part of the file's text. */
    @PluginMethod
    public void append(PluginCall call) {
        String text = call.getString("text");
        if (text == null) {
            call.reject("not a file the app may save", "bad-file");
            return;
        }
        try {
            pending.append(text);
            call.resolve();
        } catch (IllegalArgumentException e) {
            call.reject(e.getMessage(), "too-large");
        } catch (IllegalStateException e) {
            call.reject("not a file the app may save", "bad-file");
        } catch (IOException | RuntimeException e) {
            call.reject("The file could not be prepared: " + reason(e), "storage");
        }
    }

    /** { name, mime } -> { saved } ; saved is false when the user backed out. The text is what begin and append handed over. */
    @PluginMethod
    public void saveText(PluginCall call) {
        String name = call.getString("name");
        String mime = call.getString("mime");
        if (!OutFileNames.isName(name) || !OutFileNames.isMime(mime) || !pending.ready()) {
            pending.clear();
            call.reject("not a file the app may save", "bad-file");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        // Android knows no ending for most of these types and would add none, or a wrong one;
        // a general type keeps the name as offered.
        intent.setType(OutFileNames.pickerType(mime));
        intent.putExtra(Intent.EXTRA_TITLE, name);
        try {
            startActivityForResult(call, intent, "placePicked");
        } catch (ActivityNotFoundException e) {
            pending.clear();
            call.reject("This phone has no screen for saving a file.", "no-picker");
        }
    }

    @ActivityCallback
    private void placePicked(PluginCall call, ActivityResult result) {
        if (call == null) {
            pending.clear();
            return;
        }
        Intent data = result.getData();
        Uri uri = data == null ? null : data.getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            pending.clear();
            JSObject out = new JSObject();
            out.put("saved", false);
            call.resolve(out);
            return;
        }
        try {
            io.execute(() -> write(call, uri));
        } catch (RejectedExecutionException e) {
            pending.clear();
            call.reject("the app is closing", "storage");
        }
    }

    private void write(PluginCall call, Uri uri) {
        ContentResolver resolver = getContext().getContentResolver();
        try (OutputStream out = resolver.openOutputStream(uri, "wt")) {
            if (out == null) throw new IOException("the place picked could not be opened");
            // If Android ended the app while its screen was up, the text is gone and this throws.
            pending.copyTo(out);
            out.flush();
        } catch (IOException | RuntimeException e) {
            pending.clear();
            // Do not leave an empty or half-written file where the user will look for the export.
            try {
                DocumentsContract.deleteDocument(resolver, uri);
            } catch (Exception ignored) {
                // The provider does not allow it; the message below tells the user the file is not whole.
            }
            call.reject("The file could not be written: " + reason(e), "storage");
            return;
        }
        JSObject out = new JSObject();
        out.put("saved", true);
        call.resolve(out);
    }

    private static String reason(Exception e) {
        return e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
    }
}

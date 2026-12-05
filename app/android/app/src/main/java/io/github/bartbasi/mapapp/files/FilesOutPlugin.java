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
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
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
 * Nothing here writes the file's text or name to the log.
 */
@CapacitorPlugin(name = "FilesOut")
public class FilesOutPlugin extends Plugin {

    private final ExecutorService io = Executors.newSingleThreadExecutor();

    @Override
    protected void handleOnDestroy() {
        io.shutdown();
    }

    /** { name, mime, text } -> { saved } ; saved is false when the user backed out. */
    @PluginMethod
    public void saveText(PluginCall call) {
        String name = call.getString("name");
        String mime = call.getString("mime");
        if (!OutFileNames.isName(name) || !OutFileNames.isMime(mime) || call.getString("text") == null) {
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
            call.reject("This phone has no screen for saving a file.", "no-picker");
        }
    }

    @ActivityCallback
    private void placePicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        Uri uri = data == null ? null : data.getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            JSObject out = new JSObject();
            out.put("saved", false);
            call.resolve(out);
            return;
        }
        String text = call.getString("text", "");
        try {
            io.execute(() -> write(call, uri, text));
        } catch (RejectedExecutionException e) {
            call.reject("the app is closing", "storage");
        }
    }

    private void write(PluginCall call, Uri uri, String text) {
        ContentResolver resolver = getContext().getContentResolver();
        try (OutputStream out = resolver.openOutputStream(uri, "wt")) {
            if (out == null) throw new IOException("the place picked could not be opened");
            out.write(text.getBytes(StandardCharsets.UTF_8));
            out.flush();
        } catch (IOException | RuntimeException e) {
            // Do not leave an empty or half-written file where the user will look for the export.
            try {
                DocumentsContract.deleteDocument(resolver, uri);
            } catch (Exception ignored) {
                // The provider does not allow it; the message below tells the user the file is not whole.
            }
            String m = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
            call.reject("The file could not be written: " + m, "storage");
            return;
        }
        JSObject out = new JSObject();
        out.put("saved", true);
        call.resolve(out);
    }
}

// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.files;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * The text of a file on its way out, kept in the app's private cache while
 * Android's "save a file" screen is up.
 *
 * The text must not ride in the plugin call that opens that screen:
 * Capacitor keeps such a call's options in the activity's saved state, and
 * Android ends the app when a saved state passes about 1 MB (a two-hour
 * track is about half that, and it is kept twice). So the page hands the
 * text over first, in parts, and the call that opens the screen carries the
 * name alone.
 *
 * One file at a time. The file is removed once it is copied out, when the
 * user backs out, and when the app starts.
 */
final class PendingFile {

    /** The most one export may hold. A day of recording is about 6 MB. */
    static final long MAX_BYTES = 64L * 1024 * 1024;

    private final File file;
    private final long maxBytes;
    private boolean begun;
    private long bytes;
    /** The first half of a character pair that ended a part; 0 when there is none. Its second half starts the next part. */
    private char carry;

    PendingFile(File file) {
        this(file, MAX_BYTES);
    }

    PendingFile(File file, long maxBytes) {
        this.file = file;
        this.maxBytes = maxBytes;
    }

    /** Starts a new, empty text; whatever was there before goes. */
    synchronized void begin() throws IOException {
        clear();
        File dir = file.getParentFile();
        if (dir != null && !dir.isDirectory() && !dir.mkdirs() && !dir.isDirectory()) throw new IOException("the cache folder could not be made");
        new FileOutputStream(file, false).close();
        begun = true;
    }

    /** Adds the next part of the text. */
    synchronized void append(String part) throws IOException {
        if (!begun) throw new IllegalStateException("no file was begun");
        String text = carry == 0 ? part : carry + part;
        carry = 0;
        if (!text.isEmpty() && Character.isHighSurrogate(text.charAt(text.length() - 1))) {
            carry = text.charAt(text.length() - 1);
            text = text.substring(0, text.length() - 1);
        }
        byte[] utf8 = text.getBytes(StandardCharsets.UTF_8);
        if (utf8.length > maxBytes - bytes) {
            clear();
            throw new IllegalArgumentException("The file would be too large to save in one piece.");
        }
        try (FileOutputStream out = new FileOutputStream(file, true)) {
            out.write(utf8);
        } catch (IOException e) {
            clear();
            throw e;
        }
        bytes += utf8.length;
    }

    /** True when a text was begun and is still here. */
    synchronized boolean ready() {
        return begun && file.isFile();
    }

    /** Writes the whole text to a stream as UTF-8, and lets it go. */
    synchronized void copyTo(OutputStream out) throws IOException {
        if (!ready()) throw new IOException("the text of the file is no longer here");
        try (InputStream in = new FileInputStream(file)) {
            byte[] buffer = new byte[64 * 1024];
            int n;
            while ((n = in.read(buffer)) > 0) out.write(buffer, 0, n);
            // A pair's first half with nothing after it is not a character; it goes out as a question mark.
            if (carry != 0) out.write('?');
        } finally {
            clear();
        }
    }

    /** Lets the text go. */
    synchronized void clear() {
        begun = false;
        bytes = 0;
        carry = 0;
        if (file.exists() && !file.delete()) {
            // Could not be removed just now: emptied instead, and removed at the next start.
            try {
                new FileOutputStream(file, false).close();
            } catch (IOException ignored) {
                // Nothing more to try; it is in the app's private cache.
            }
        }
    }
}

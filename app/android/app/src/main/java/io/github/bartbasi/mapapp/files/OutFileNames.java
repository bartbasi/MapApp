// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.files;

import java.util.regex.Pattern;

/**
 * The names and types a file handed to the user may have: the same rules as
 * checkOutFile() in src/platform/files-out.ts, checked again here. Plain
 * Java, so it is tested on the laptop.
 */
final class OutFileNames {

    private static final Pattern NAME = Pattern.compile("[A-Za-z0-9][A-Za-z0-9._-]{0,99}");
    private static final Pattern MIME = Pattern.compile("[a-z]+/[a-z0-9.+-]+");

    private OutFileNames() {}

    static boolean isName(String s) {
        return s != null && NAME.matcher(s).matches() && !s.contains("..");
    }

    static boolean isMime(String s) {
        return s != null && MIME.matcher(s).matches();
    }

    /**
     * The type given to Android's save screen, whatever the file's own type.
     * The save screen may add a file ending of its own when the name's
     * ending does not belong to the type asked for. With the general type
     * "application/octet-stream" it has nothing to add, so the name the app
     * offers, with its own ending, is the name the user gets. (To be seen on
     * a device for each Android version that matters.)
     */
    static String pickerType(String mime) {
        return "application/octet-stream";
    }
}

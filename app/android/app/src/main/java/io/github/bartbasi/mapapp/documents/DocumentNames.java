// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.documents;

import java.util.regex.Pattern;

/**
 * The names a collection and a document may have, as folder and file names.
 * The same rules as checkName() in src/platform/documents.ts, checked again
 * here so that nothing the web app sends can name a path outside the
 * documents folder: no dot, no slash, no backslash, nothing empty.
 */
final class DocumentNames {

    private static final Pattern COLLECTION = Pattern.compile("[a-z][a-z0-9-]{0,39}");
    private static final Pattern ID = Pattern.compile("[A-Za-z0-9][A-Za-z0-9_-]{0,79}");

    /** Every document file ends so; temporary files do not. */
    static final String SUFFIX = ".json";

    private DocumentNames() {}

    static boolean isCollection(String s) {
        return s != null && COLLECTION.matcher(s).matches();
    }

    static boolean isId(String s) {
        return s != null && ID.matcher(s).matches();
    }

    static void checkCollection(String s) {
        if (!isCollection(s)) throw new IllegalArgumentException("not a collection name: " + quoted(s));
    }

    static void checkId(String s) {
        if (!isId(s)) throw new IllegalArgumentException("not a document id: " + quoted(s));
    }

    static String fileName(String id) {
        return id + SUFFIX;
    }

    /** The temporary file a document is written to before it is renamed into place. */
    static String tempName(String id) {
        return "." + id + SUFFIX + ".tmp";
    }

    static boolean isTemp(String fileName) {
        return fileName.startsWith(".") && fileName.endsWith(".tmp");
    }

    /** The id of a document file "<id>.json", or null for any other file. */
    static String idOfFile(String fileName) {
        if (fileName == null || !fileName.endsWith(SUFFIX)) return null;
        String id = fileName.substring(0, fileName.length() - SUFFIX.length());
        return isId(id) ? id : null;
    }

    /** A name as it may be shown in an error: quoted, cut short, control characters replaced. */
    private static String quoted(String s) {
        if (s == null) return "null";
        String cut = s.length() > 90 ? s.substring(0, 90) + "..." : s;
        StringBuilder b = new StringBuilder("\"");
        for (int i = 0; i < cut.length(); i++) {
            char c = cut.charAt(i);
            b.append(c < 0x20 || c == 0x7f ? '?' : c);
        }
        return b.append('"').toString();
    }
}

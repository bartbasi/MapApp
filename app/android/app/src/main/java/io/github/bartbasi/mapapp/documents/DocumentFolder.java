// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.documents;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * The user's documents as files (DECISIONS D9, D41): a collection is a folder
 * under the root and a document is the file "<id>.json" in it, UTF-8 text.
 * The text is kept as given; nothing here reads inside it. Plain Java, so it
 * is tested on the laptop. The contract is at the top of
 * src/platform/documents.ts.
 *
 * Every method is synchronized: one document operation at a time, so a list
 * that clears a leftover temporary file never meets a write in progress.
 */
public class DocumentFolder {

    /** The largest document kept or read. A sketch is a few kilobytes. */
    static final int MAX_BYTES = 2 * 1024 * 1024;

    /** A document as listed. */
    public static final class Entry {
        public final String id;
        public final String text;
        /** False when the file could not be read whole as UTF-8 text; {@link #text} is then as much as could be read. */
        public final boolean readable;

        Entry(String id, String text, boolean readable) {
            this.id = id;
            this.text = text;
            this.readable = readable;
        }
    }

    private final File root;

    /** @param root the folder that holds one folder per collection; made when first written to */
    public DocumentFolder(File root) {
        this.root = root;
    }

    /**
     * Every document of a collection, in no set order; an empty list for a
     * collection that does not exist. A file that cannot be read, or not as
     * UTF-8, is still listed so the user can delete it. A temporary file left
     * by a write that never finished (the app killed, the phone off) is
     * removed: the document it was to replace is still whole beside it.
     */
    public synchronized List<Entry> list(String collection) throws IOException {
        File dir = collectionDir(collection);
        List<Entry> out = new ArrayList<>();
        File[] files = dir.listFiles();
        if (files == null) {
            if (dir.exists() && !dir.isDirectory()) throw new IOException("the documents of " + collection + " are not a folder");
            return out;
        }
        for (File f : files) {
            String name = f.getName();
            if (DocumentNames.isTemp(name)) {
                // Best effort: a temporary file that stays is never listed anyway.
                f.delete();
                continue;
            }
            String id = DocumentNames.idOfFile(name);
            if (id == null) continue;
            out.add(readEntry(id, f));
        }
        return out;
    }

    /** The text of a document, or null if there is none. */
    public synchronized String get(String collection, String id) throws IOException {
        File f = documentFile(collection, id);
        if (!f.exists()) return null;
        Entry e = readEntry(id, f);
        if (!e.readable && e.text.isEmpty()) throw new IOException("document " + id + " cannot be read");
        return e.text;
    }

    /**
     * Stores the text under the id, replacing any document with that id. The
     * text goes to a temporary file in the same folder, is synced to the
     * storage, then renamed over the old file, so the old document or the new
     * one is there whole, never a part of either.
     */
    public synchronized void put(String collection, String id, String text) throws IOException {
        File target = documentFile(collection, id);
        if (text == null) throw new IOException("no text for document " + id);
        byte[] data = text.getBytes(StandardCharsets.UTF_8);
        if (data.length > MAX_BYTES) throw new IOException("document " + id + " is " + data.length + " bytes; the most is " + MAX_BYTES);
        File dir = target.getParentFile();
        if (!dir.isDirectory() && !dir.mkdirs() && !dir.isDirectory()) throw new IOException("could not make the folder for " + collection);
        File tmp = new File(dir, DocumentNames.tempName(id));
        try {
            writeAndSync(tmp, data);
        } catch (IOException e) {
            tmp.delete();
            throw e;
        }
        if (!replace(tmp, target)) {
            tmp.delete();
            throw new IOException("could not put document " + id + " in place");
        }
    }

    /** Removes a document. Nothing happens if there is none. */
    public synchronized void delete(String collection, String id) throws IOException {
        File f = documentFile(collection, id);
        if (!f.delete() && f.exists()) throw new IOException("could not delete document " + id);
    }

    /** Writes the bytes to a new file and waits until the storage has them. Tests replace it to fail half way. */
    protected void writeAndSync(File file, byte[] data) throws IOException {
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(data);
            out.getFD().sync();
        }
    }

    /**
     * Renames {@code from} over {@code to}. On Android (Linux) a rename replaces
     * the target in one step. Only on Windows, where the laptop tests run, does
     * it refuse an existing target; there the old file is deleted first.
     */
    private static boolean replace(File from, File to) {
        return from.renameTo(to) || (to.delete() && from.renameTo(to));
    }

    private File collectionDir(String collection) throws IOException {
        DocumentNames.checkCollection(collection);
        File dir = new File(root, collection);
        // The name rules already keep every path under the root; this holds even if they were loosened.
        if (!dir.getCanonicalFile().getParentFile().equals(root.getCanonicalFile())) {
            throw new IllegalArgumentException("not a collection name: " + collection);
        }
        return dir;
    }

    private File documentFile(String collection, String id) throws IOException {
        File dir = collectionDir(collection);
        DocumentNames.checkId(id);
        File f = new File(dir, DocumentNames.fileName(id));
        if (!f.getCanonicalFile().getParentFile().equals(dir.getCanonicalFile())) {
            throw new IllegalArgumentException("not a document id: " + id);
        }
        return f;
    }

    /** Reads a document file, as far as it can be read. */
    private static Entry readEntry(String id, File f) {
        byte[] data;
        boolean whole = true;
        try (InputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[16384];
            int n;
            while ((n = in.read(buffer)) > 0) {
                int room = MAX_BYTES - out.size();
                if (n > room) {
                    out.write(buffer, 0, room);
                    whole = false;
                    break;
                }
                out.write(buffer, 0, n);
            }
            data = out.toByteArray();
        } catch (IOException e) {
            // A folder by that name, a file with no read permission, a storage fault.
            return new Entry(id, "", false);
        }
        try {
            String text = StandardCharsets.UTF_8.newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT)
                .decode(ByteBuffer.wrap(data))
                .toString();
            return new Entry(id, text, whole);
        } catch (CharacterCodingException e) {
            // Not UTF-8: the text with each bad byte replaced, so it is still listed.
            return new Entry(id, new String(data, StandardCharsets.UTF_8), false);
        }
    }
}

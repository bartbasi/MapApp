// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.photos;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * The user's photos as files (DECISIONS D9, D45): the photo with id X is the
 * file "X.jpg" in one folder of the app's private storage. Plain Java, so it
 * is tested on the laptop. The contract is at the top of
 * src/platform/photos.ts; the rules for an id and for what counts as a JPEG
 * are the same as there, checked again here so that nothing the web app
 * sends can name a path outside the folder.
 *
 * Every method is synchronized: one photo operation at a time.
 */
public class PhotoFolder {

    /** The largest photo kept or read. The page makes pictures far smaller before storing them. */
    public static final int MAX_BYTES = 8 * 1024 * 1024;

    private static final Pattern ID = Pattern.compile("[A-Za-z0-9][A-Za-z0-9_-]{0,79}");
    private static final String SUFFIX = ".jpg";

    private final File root;

    /** @param root the folder that holds the photos; made when first written to */
    public PhotoFolder(File root) {
        this.root = root;
    }

    /**
     * Stores a JPEG under the id, replacing any photo with that id. The bytes
     * go to a temporary file in the same folder, are synced to the storage,
     * then renamed over the old file, so the old photo or the new one is
     * there whole, never a part of either.
     */
    public synchronized void put(String id, byte[] jpeg) throws IOException {
        File target = photoFile(id);
        checkJpeg(jpeg);
        if (!root.isDirectory() && !root.mkdirs() && !root.isDirectory()) throw new IOException("could not make the folder for photos");
        File tmp = new File(root, "." + id + SUFFIX + ".tmp");
        try {
            writeAndSync(tmp, jpeg);
        } catch (IOException e) {
            tmp.delete();
            throw e;
        }
        if (!(tmp.renameTo(target) || (target.delete() && tmp.renameTo(target)))) {
            tmp.delete();
            throw new IOException("could not put photo " + id + " in place");
        }
    }

    /** The bytes of a photo, or null if there is none. */
    public synchronized byte[] get(String id) throws IOException {
        File f = photoFile(id);
        if (!f.isFile()) return null;
        if (f.length() > MAX_BYTES) throw new IOException("photo " + id + " is too large to read");
        try (InputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream((int) f.length());
            byte[] buffer = new byte[65536];
            int n;
            while ((n = in.read(buffer)) > 0) {
                if (out.size() + n > MAX_BYTES) throw new IOException("photo " + id + " is too large to read");
                out.write(buffer, 0, n);
            }
            return out.toByteArray();
        }
    }

    /** Removes a photo. Nothing happens if there is none. */
    public synchronized void delete(String id) throws IOException {
        File f = photoFile(id);
        if (!f.delete() && f.exists()) throw new IOException("could not delete photo " + id);
    }

    /**
     * The id of every photo, in no set order. A temporary file left by a
     * write that never finished is removed; any other file is left alone and
     * not listed.
     */
    public synchronized List<String> list() throws IOException {
        List<String> out = new ArrayList<>();
        File[] files = root.listFiles();
        if (files == null) {
            if (root.exists() && !root.isDirectory()) throw new IOException("the photos are not a folder");
            return out;
        }
        for (File f : files) {
            String name = f.getName();
            if (name.startsWith(".") && name.endsWith(".tmp")) {
                // Best effort: a temporary file that stays is never listed anyway.
                f.delete();
                continue;
            }
            if (!name.endsWith(SUFFIX) || !f.isFile()) continue;
            String id = name.substring(0, name.length() - SUFFIX.length());
            if (ID.matcher(id).matches()) out.add(id);
        }
        return out;
    }

    /** Writes the bytes to a new file and waits until the storage has them. Tests replace it to fail half way. */
    protected void writeAndSync(File file, byte[] data) throws IOException {
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(data);
            out.getFD().sync();
        }
    }

    /** Throws unless the bytes start as a JPEG does and are within the size kept. */
    static void checkJpeg(byte[] data) {
        if (data == null || data.length < 4 || (data[0] & 0xff) != 0xff || (data[1] & 0xff) != 0xd8 || (data[2] & 0xff) != 0xff) {
            throw new IllegalArgumentException("a photo must be a JPEG");
        }
        if (data.length > MAX_BYTES) throw new IllegalArgumentException("the photo is too large to keep");
    }

    private File photoFile(String id) throws IOException {
        if (id == null || !ID.matcher(id).matches()) throw new IllegalArgumentException("not a photo id");
        File f = new File(root, id + SUFFIX);
        // The id rule already keeps every path in the folder; this holds even if it were loosened.
        if (!f.getCanonicalFile().getParentFile().equals(root.getCanonicalFile())) throw new IllegalArgumentException("not a photo id");
        return f;
    }
}

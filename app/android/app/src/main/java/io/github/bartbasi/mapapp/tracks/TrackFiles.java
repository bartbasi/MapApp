// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.tracks;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * The point logs of the user's tracks as files (DECISIONS D10, D46): the
 * track with id X is the file "X.log" in one folder of the app's private
 * storage, in the format described at the top of src/tracks/track-log.ts.
 * Beside them, the small file "active" names the track being recorded and
 * whether it is paused, so a recording is found again after the app's
 * process was ended.
 *
 * Plain Java, so it is tested on the laptop. Nothing here reads inside a
 * log beyond finding line ends.
 */
public final class TrackFiles {

    /** The first line of every log. */
    public static final String HEADER = "mapapp-track 1";

    /** The most text one read gives the web app. */
    static final int MAX_READ_BYTES = 256 * 1024;
    /** The largest log stored whole from the web app (an imported track). A recorded log has no limit. */
    static final int MAX_WRITE_BYTES = 32 * 1024 * 1024;

    private static final Pattern ID = Pattern.compile("[A-Za-z0-9][A-Za-z0-9_-]{0,79}");
    private static final String SUFFIX = ".log";
    private static final String ACTIVE = "active";

    /** A piece of a log. */
    public static final class Chunk {
        /** Whole lines only. */
        public final String text;
        /** The byte to read from next. */
        public final long next;
        /** Nothing more was in the file after this piece when it was read. */
        public final boolean end;

        Chunk(String text, long next, boolean end) {
            this.text = text;
            this.next = next;
            this.end = end;
        }
    }

    /** What the "active" file says. */
    public static final class Active {
        public final String id;
        public final boolean paused;

        Active(String id, boolean paused) {
            this.id = id;
            this.paused = paused;
        }
    }

    private final File root;

    /** @param root the folder that holds the logs; made when first written to */
    public TrackFiles(File root) {
        this.root = root;
    }

    public static boolean isId(String s) {
        return s != null && ID.matcher(s).matches();
    }

    /** The log file of a track. Throws for an id that could name another place. */
    public File logFile(String id) throws IOException {
        if (!isId(id)) throw new IllegalArgumentException("not a track id");
        File f = new File(root, id + SUFFIX);
        // The id rule already keeps every path in the folder; this holds even if it were loosened.
        if (!f.getCanonicalFile().getParentFile().equals(root.getCanonicalFile())) throw new IllegalArgumentException("not a track id");
        return f;
    }

    /** Makes the folder if it is not there. */
    public void ensureFolder() throws IOException {
        if (!root.isDirectory() && !root.mkdirs() && !root.isDirectory()) throw new IOException("could not make the folder for tracks");
    }

    /**
     * Reads a log from a byte offset: whole lines only, at most
     * {@link #MAX_READ_BYTES}. A last line with no end yet is left for the
     * next read. A track with no log reads as empty.
     */
    public Chunk read(String id, long from) throws IOException {
        File f = logFile(id);
        if (from < 0) throw new IllegalArgumentException("not a place in the log");
        if (!f.isFile()) return new Chunk("", 0, true);
        try (RandomAccessFile in = new RandomAccessFile(f, "r")) {
            long length = in.length();
            if (from >= length) return new Chunk("", length, true);
            int want = (int) Math.min(MAX_READ_BYTES, length - from);
            byte[] buffer = new byte[want];
            in.seek(from);
            in.readFully(buffer);
            int cut = want;
            while (cut > 0 && buffer[cut - 1] != '\n') cut--;
            if (cut == 0) {
                // No line end in the piece: a line still being written, or one line longer than a
                // piece (never written by the recorder). Skip a too-long line so reading cannot stall.
                if (want < MAX_READ_BYTES) return new Chunk("", from, true);
                return new Chunk("", from + want, false);
            }
            return new Chunk(new String(buffer, 0, cut, StandardCharsets.UTF_8), from + cut, from + cut >= length);
        }
    }

    /**
     * Stores a whole log under an id (an imported track), replacing any log
     * with that id: written to a temporary file, synced, then renamed.
     */
    public void write(String id, String text) throws IOException {
        File target = logFile(id);
        if (text == null || !(text.startsWith(HEADER + "\n"))) throw new IllegalArgumentException("not a track log");
        byte[] data = text.getBytes(StandardCharsets.UTF_8);
        if (data.length > MAX_WRITE_BYTES) throw new IllegalArgumentException("the track is too large to keep");
        ensureFolder();
        File tmp = new File(root, "." + id + SUFFIX + ".tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(data);
            out.getFD().sync();
        } catch (IOException e) {
            tmp.delete();
            throw e;
        }
        if (!(tmp.renameTo(target) || (target.delete() && tmp.renameTo(target)))) {
            tmp.delete();
            throw new IOException("could not put the track in place");
        }
    }

    /** Removes a track's log. Nothing happens if there is none. */
    public void delete(String id) throws IOException {
        File f = logFile(id);
        if (!f.delete() && f.exists()) throw new IOException("could not delete the track");
    }

    /** The id of every track with a log, in no set order. Leftover temporary files are removed. */
    public List<String> list() throws IOException {
        List<String> out = new ArrayList<>();
        File[] files = root.listFiles();
        if (files == null) {
            if (root.exists() && !root.isDirectory()) throw new IOException("the tracks are not a folder");
            return out;
        }
        for (File f : files) {
            String name = f.getName();
            if (name.startsWith(".") && name.endsWith(".tmp")) {
                f.delete();
                continue;
            }
            if (!name.endsWith(SUFFIX) || !f.isFile()) continue;
            String id = name.substring(0, name.length() - SUFFIX.length());
            if (isId(id)) out.add(id);
        }
        return out;
    }

    /** The track being recorded, or null when there is none or the file does not read. */
    public Active readActive() {
        File f = new File(root, ACTIVE);
        if (!f.isFile() || f.length() > 200) return null;
        try (RandomAccessFile in = new RandomAccessFile(f, "r")) {
            byte[] data = new byte[(int) in.length()];
            in.readFully(data);
            String[] parts = new String(data, StandardCharsets.UTF_8).trim().split(" ");
            if (parts.length != 2 || !isId(parts[0])) return null;
            if ("recording".equals(parts[1])) return new Active(parts[0], false);
            if ("paused".equals(parts[1])) return new Active(parts[0], true);
            return null;
        } catch (IOException e) {
            return null;
        }
    }

    /** Notes the track being recorded, or with a null id that there is none. */
    public void writeActive(String id, boolean paused) throws IOException {
        File f = new File(root, ACTIVE);
        if (id == null) {
            if (!f.delete() && f.exists()) throw new IOException("could not clear the note of the recording");
            return;
        }
        if (!isId(id)) throw new IllegalArgumentException("not a track id");
        ensureFolder();
        File tmp = new File(root, "." + ACTIVE + ".tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write((id + " " + (paused ? "paused" : "recording") + "\n").getBytes(StandardCharsets.UTF_8));
            out.getFD().sync();
        } catch (IOException e) {
            tmp.delete();
            throw e;
        }
        if (!(tmp.renameTo(f) || (f.delete() && tmp.renameTo(f)))) {
            tmp.delete();
            throw new IOException("could not note the recording");
        }
    }
}

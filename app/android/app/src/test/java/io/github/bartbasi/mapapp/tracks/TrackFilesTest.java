// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.tracks;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class TrackFilesTest {

    @Rule
    public TemporaryFolder tmp = new TemporaryFolder();

    private File root() {
        return new File(tmp.getRoot(), "tracks");
    }

    private static final String LOG = "mapapp-track 1\nS 1000\nP 2000 40.1000000 -88.2000000 4.0 - -\nE 3000\n";

    private void append(String id, String text) throws IOException {
        root().mkdirs();
        try (FileOutputStream out = new FileOutputStream(new File(root(), id + ".log"), true)) {
            out.write(text.getBytes(StandardCharsets.UTF_8));
        }
    }

    @Test
    public void storesAWholeLogAndReadsItBack() throws IOException {
        TrackFiles f = new TrackFiles(root());
        f.write("a", LOG);
        TrackFiles.Chunk c = f.read("a", 0);
        assertEquals(LOG, c.text);
        assertEquals(LOG.length(), c.next);
        assertTrue(c.end);
        TrackFiles.Chunk more = f.read("a", c.next);
        assertEquals("", more.text);
        assertEquals(c.next, more.next);
        assertTrue(more.end);
    }

    @Test
    public void readsOnlyWholeLinesAndGoesOnFromWhereItStopped() throws IOException {
        TrackFiles f = new TrackFiles(root());
        append("a", "mapapp-track 1\nS 1000\nP 2000 40.10");
        TrackFiles.Chunk c = f.read("a", 0);
        assertEquals("mapapp-track 1\nS 1000\n", c.text);
        assertFalse("a line is still on its way", c.end);
        TrackFiles.Chunk waiting = f.read("a", c.next);
        assertEquals("", waiting.text);
        assertEquals(c.next, waiting.next);
        append("a", "00000 -88.2000000 4.0 - -\nE 3000\n");
        TrackFiles.Chunk rest = f.read("a", c.next);
        assertEquals("P 2000 40.1000000 -88.2000000 4.0 - -\nE 3000\n", rest.text);
        assertTrue(rest.end);
    }

    @Test
    public void givesALongLogInPieces() throws IOException {
        TrackFiles f = new TrackFiles(root());
        StringBuilder b = new StringBuilder("mapapp-track 1\nS 1000\n");
        for (int i = 0; i < 20_000; i++) b.append("P ").append(2000 + i).append(" 40.1000000 -88.2000000 4.0 - -\n");
        String log = b.toString();
        append("a", log);
        StringBuilder got = new StringBuilder();
        long from = 0;
        int pieces = 0;
        for (;;) {
            TrackFiles.Chunk c = f.read("a", from);
            assertTrue(c.text.length() <= TrackFiles.MAX_READ_BYTES);
            assertTrue(c.text.isEmpty() || c.text.endsWith("\n"));
            got.append(c.text);
            from = c.next;
            pieces++;
            if (c.end) break;
        }
        assertEquals(log, got.toString());
        assertTrue(pieces > 2);
    }

    @Test
    public void aTrackWithNoLogReadsAsEmpty() throws IOException {
        TrackFiles.Chunk c = new TrackFiles(root()).read("nothing", 0);
        assertEquals("", c.text);
        assertEquals(0, c.next);
        assertTrue(c.end);
    }

    @Test
    public void refusesAnIdThatCouldBeAPathAndTextThatIsNotALog() throws IOException {
        TrackFiles f = new TrackFiles(root());
        for (String bad : new String[] { null, "", "../a", "a/b", "a\\b", "a.log", ".a", "x".repeat(81) }) {
            try {
                f.write(bad, LOG);
                fail("write took " + bad);
            } catch (IllegalArgumentException expected) {
                // as it should
            }
            try {
                f.read(bad, 0);
                fail("read took " + bad);
            } catch (IllegalArgumentException expected) {
                // as it should
            }
            try {
                f.delete(bad);
                fail("delete took " + bad);
            } catch (IllegalArgumentException expected) {
                // as it should
            }
        }
        for (String bad : new String[] { null, "", "<gpx/>", "mapapp-track 2\n", "mapapp-track 1" }) {
            try {
                f.write("a", bad);
                fail("took text that is not a log");
            } catch (IllegalArgumentException expected) {
                assertEquals("not a track log", expected.getMessage());
            }
        }
        try {
            f.read("a", -1);
            fail("read from before the start");
        } catch (IllegalArgumentException expected) {
            // as it should
        }
        assertEquals(List.of(), f.list());
    }

    @Test
    public void listsDeletesAndClearsLeftovers() throws IOException {
        TrackFiles f = new TrackFiles(root());
        assertEquals(List.of(), f.list());
        f.write("a", LOG);
        f.write("b_2", LOG);
        f.writeActive("a", false);
        new File(root(), ".c.log.tmp").createNewFile();
        new File(root(), "notes.txt").createNewFile();
        List<String> ids = new ArrayList<>(f.list());
        ids.sort(Comparator.naturalOrder());
        assertEquals(List.of("a", "b_2"), ids);
        assertFalse(new File(root(), ".c.log.tmp").exists());
        f.delete("a");
        f.delete("a");
        assertEquals(List.of("b_2"), f.list());
        f.write("b_2", LOG + "S 9000\nE 9500\n");
        assertTrue(f.read("b_2", 0).text.endsWith("E 9500\n"));
    }

    @Test
    public void notesTheRecordingAndForgetsIt() throws IOException {
        TrackFiles f = new TrackFiles(root());
        assertNull(f.readActive());
        f.writeActive("trk-1", false);
        assertEquals("trk-1", f.readActive().id);
        assertFalse(f.readActive().paused);
        f.writeActive("trk-1", true);
        assertTrue(f.readActive().paused);
        f.writeActive(null, false);
        assertNull(f.readActive());
        f.writeActive(null, false);
    }

    @Test
    public void aNoteThatDoesNotReadCountsAsNoRecording() throws IOException {
        TrackFiles f = new TrackFiles(root());
        root().mkdirs();
        for (String bad : new String[] { "", "trk-1", "trk-1 running", "../x recording", "a b c", "x".repeat(300) }) {
            try (FileOutputStream out = new FileOutputStream(new File(root(), "active"))) {
                out.write(bad.getBytes(StandardCharsets.UTF_8));
            }
            assertNull(bad, f.readActive());
        }
    }
}

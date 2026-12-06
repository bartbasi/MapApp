// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.files;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class PendingFileTest {

    @Rule
    public TemporaryFolder tmp = new TemporaryFolder();

    private File file;

    @Before
    public void setUp() {
        file = new File(new File(tmp.getRoot(), "out"), "export.pending");
    }

    private static String taken(PendingFile p) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        p.copyTo(out);
        return new String(out.toByteArray(), StandardCharsets.UTF_8);
    }

    @Test
    public void givesBackTheTextHandedOverInParts() throws IOException {
        PendingFile p = new PendingFile(file);
        p.begin();
        p.append("<gpx>");
        p.append("café ☃");
        p.append("</gpx>");
        assertTrue(p.ready());
        assertEquals("<gpx>café ☃</gpx>", taken(p));
    }

    @Test
    public void isGoneOnceCopiedOut() throws IOException {
        PendingFile p = new PendingFile(file);
        p.begin();
        p.append("text");
        taken(p);
        assertFalse(p.ready());
        assertFalse(file.exists());
        try {
            p.copyTo(new ByteArrayOutputStream());
            fail("a text already copied out was given again");
        } catch (IOException expected) {
            // As it should be.
        }
    }

    @Test
    public void anEmptyTextIsAFileToo() throws IOException {
        PendingFile p = new PendingFile(file);
        p.begin();
        assertTrue(p.ready());
        assertEquals("", taken(p));
    }

    @Test
    public void aNewBeginThrowsAwayWhatWasThere() throws IOException {
        PendingFile p = new PendingFile(file);
        p.begin();
        p.append("old");
        p.begin();
        p.append("new");
        assertEquals("new", taken(p));
    }

    @Test
    public void keepsACharacterPairWholeAcrossTwoParts() throws IOException {
        String tree = new String(Character.toChars(0x1F332));
        PendingFile p = new PendingFile(file);
        p.begin();
        p.append("a" + tree.charAt(0));
        p.append(tree.charAt(1) + "b");
        assertEquals("a" + tree + "b", taken(p));
    }

    @Test
    public void aPairsFirstHalfLeftAtTheEndGoesOutAsAQuestionMark() throws IOException {
        PendingFile p = new PendingFile(file);
        p.begin();
        p.append("a\uD83C");
        assertEquals("a?", taken(p));
    }

    @Test
    public void refusesAPartBeforeABegin() throws IOException {
        PendingFile p = new PendingFile(file);
        assertFalse(p.ready());
        try {
            p.append("text");
            fail("a part was taken with no file begun");
        } catch (IllegalStateException expected) {
            // As it should be.
        }
    }

    @Test
    public void refusesATextOverTheLimitAndLetsItGo() throws IOException {
        PendingFile p = new PendingFile(file, 10);
        p.begin();
        p.append("12345");
        p.append("67890");
        p.begin();
        p.append("12345");
        try {
            p.append("678901");
            fail("a text over the limit was taken");
        } catch (IllegalArgumentException expected) {
            assertTrue(expected.getMessage().contains("too large"));
        }
        assertFalse(p.ready());
        assertFalse(file.exists());
    }

    @Test
    public void countsBytesNotCharactersAgainstTheLimit() throws IOException {
        PendingFile p = new PendingFile(file, 3);
        p.begin();
        try {
            p.append("éé");
            fail("four bytes were taken where three fit");
        } catch (IllegalArgumentException expected) {
            // As it should be.
        }
    }

    @Test
    public void clearRemovesALeftoverFromAnEarlierRun() throws IOException {
        PendingFile first = new PendingFile(file);
        first.begin();
        first.append("left behind");
        // The app was ended; a new start knows nothing of the text and clears the file.
        PendingFile second = new PendingFile(file);
        assertFalse(second.ready());
        second.clear();
        assertFalse(file.exists());
    }
}

// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.photos;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

/** The same behaviour as src/platform/photo-store-contract.ts asks of every store, plus what only files can do. */
public class PhotoFolderTest {

    @Rule
    public TemporaryFolder tmp = new TemporaryFolder();

    private File root() {
        return new File(tmp.getRoot(), "photos");
    }

    /** The smallest thing that starts as a JPEG does, with some bytes after it. */
    private static byte[] jpeg(int extra) {
        byte[] b = new byte[6 + extra];
        b[0] = (byte) 0xff;
        b[1] = (byte) 0xd8;
        b[2] = (byte) 0xff;
        b[3] = (byte) 0xe0;
        b[5] = 0x10;
        for (int i = 6; i < b.length; i++) b[i] = (byte) (i % 251);
        return b;
    }

    private static List<String> sorted(List<String> ids) {
        List<String> out = new ArrayList<>(ids);
        out.sort(Comparator.naturalOrder());
        return out;
    }

    private static void write(File f, byte[] data) throws IOException {
        f.getParentFile().mkdirs();
        try (FileOutputStream out = new FileOutputStream(f)) {
            out.write(data);
        }
    }

    @Test
    public void putsGetsListsAndDeletes() throws IOException {
        PhotoFolder s = new PhotoFolder(root());
        assertEquals(List.of(), s.list());
        assertNull(s.get("a1"));
        byte[] one = jpeg(1000);
        s.put("a1", one);
        s.put("b_2-x", jpeg(10));
        assertArrayEquals(one, s.get("a1"));
        assertEquals(List.of("a1", "b_2-x"), sorted(s.list()));
        assertTrue(new File(root(), "a1.jpg").isFile());
        s.delete("a1");
        s.delete("a1");
        assertNull(s.get("a1"));
        assertEquals(List.of("b_2-x"), s.list());
    }

    @Test
    public void aPutReplacesThePhotoWithThatId() throws IOException {
        PhotoFolder s = new PhotoFolder(root());
        s.put("a", jpeg(10));
        byte[] next = jpeg(20);
        s.put("a", next);
        assertArrayEquals(next, s.get("a"));
        assertEquals(List.of("a"), s.list());
        assertEquals(1, root().listFiles().length);
    }

    @Test
    public void refusesAnIdThatCouldBeAPath() throws IOException {
        PhotoFolder s = new PhotoFolder(root());
        for (String bad : new String[] { null, "", "../a", "a/b", "a\\b", "a.jpg", ".a", "-a", "a b", "x".repeat(81) }) {
            try {
                s.put(bad, jpeg(1));
                fail("put took " + bad);
            } catch (IllegalArgumentException expected) {
                assertEquals("not a photo id", expected.getMessage());
            }
            try {
                s.get(bad);
                fail("get took " + bad);
            } catch (IllegalArgumentException expected) {
                // as it should
            }
            try {
                s.delete(bad);
                fail("delete took " + bad);
            } catch (IllegalArgumentException expected) {
                // as it should
            }
        }
        assertFalse(root().exists());
        assertFalse(new File(tmp.getRoot(), "a.jpg").exists());
    }

    @Test
    public void refusesWhatIsNotAJpegAndWhatIsTooLarge() throws IOException {
        PhotoFolder s = new PhotoFolder(root());
        for (byte[] bad : new byte[][] { null, {}, { (byte) 0xff, (byte) 0xd8 }, { (byte) 0x89, 0x50, 0x4e, 0x47 }, "<svg".getBytes() }) {
            try {
                s.put("a", bad);
                fail("took bytes that are not a JPEG");
            } catch (IllegalArgumentException expected) {
                assertEquals("a photo must be a JPEG", expected.getMessage());
            }
        }
        byte[] big = new byte[PhotoFolder.MAX_BYTES + 1];
        big[0] = (byte) 0xff;
        big[1] = (byte) 0xd8;
        big[2] = (byte) 0xff;
        try {
            s.put("a", big);
            fail("took a photo over the limit");
        } catch (IllegalArgumentException expected) {
            assertEquals("the photo is too large to keep", expected.getMessage());
        }
        assertEquals(List.of(), s.list());
    }

    @Test
    public void aWriteThatFailsHalfWayLeavesTheOldPhotoWhole() throws IOException {
        byte[] old = jpeg(500);
        new PhotoFolder(root()).put("a", old);
        PhotoFolder failing = new PhotoFolder(root()) {
            @Override
            protected void writeAndSync(File file, byte[] data) throws IOException {
                try (FileOutputStream out = new FileOutputStream(file)) {
                    out.write(data, 0, data.length / 2);
                }
                throw new IOException("write failed: ENOSPC (No space left on device)");
            }
        };
        try {
            failing.put("a", jpeg(900));
            fail("the write should have failed");
        } catch (IOException expected) {
            assertTrue(expected.getMessage().contains("ENOSPC"));
        }
        assertArrayEquals(old, failing.get("a"));
        assertEquals(1, root().listFiles().length);
    }

    @Test
    public void listClearsALeftoverTemporaryFileAndIgnoresOtherFiles() throws IOException {
        PhotoFolder s = new PhotoFolder(root());
        s.put("a", jpeg(5));
        write(new File(root(), ".b.jpg.tmp"), new byte[] { 1, 2, 3 });
        write(new File(root(), "notes.txt"), new byte[] { 1 });
        write(new File(root(), "bad name.jpg"), jpeg(1));
        new File(root(), "folder.jpg").mkdirs();
        assertEquals(List.of("a"), s.list());
        assertFalse(new File(root(), ".b.jpg.tmp").exists());
        assertTrue(new File(root(), "notes.txt").exists());
    }

    @Test
    public void aFileTooLargeToReadIsRefusedNotHalfRead() throws IOException {
        PhotoFolder s = new PhotoFolder(root());
        write(new File(root(), "big.jpg"), new byte[PhotoFolder.MAX_BYTES + 1]);
        try {
            s.get("big");
            fail("read a photo over the limit");
        } catch (IOException expected) {
            assertTrue(expected.getMessage().contains("too large"));
        }
    }
}

// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.photos;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class CaptureLeftoversTest {

    @Rule
    public TemporaryFolder tmp = new TemporaryFolder();

    private File file(File dir, String name, long modified) throws IOException {
        File f = new File(dir, name);
        try (FileOutputStream out = new FileOutputStream(f)) {
            out.write(new byte[] { 1, 2, 3 });
        }
        assertTrue(f.setLastModified(modified));
        return f;
    }

    @Test
    public void knowsACaptureByItsName() {
        assertTrue(CaptureLeftovers.isCapture("JPEG_20261205_101500_1234567890.jpg"));
        assertFalse(CaptureLeftovers.isCapture("photo.jpg"));
        assertFalse(CaptureLeftovers.isCapture("JPEG_20261205.png"));
        assertFalse(CaptureLeftovers.isCapture("jpeg_20261205.jpg"));
        assertFalse(CaptureLeftovers.isCapture(null));
    }

    @Test
    public void removesOnlyCapturesOlderThanTheTimeGiven() throws IOException {
        File dir = tmp.newFolder("Pictures");
        long now = 1_800_000_000_000L;
        File old = file(dir, "JPEG_20261205_100000_1.jpg", now - 120_000);
        File young = file(dir, "JPEG_20261205_101459_2.jpg", now - 5_000);
        File other = file(dir, "keep.jpg", now - 120_000);
        File inner = new File(dir, "JPEG_folder.jpg");
        assertTrue(inner.mkdir());

        assertEquals(1, CaptureLeftovers.clear(dir, now - 60_000));
        assertFalse(old.exists());
        assertTrue(young.exists());
        assertTrue(other.exists());
        assertTrue(inner.exists());

        assertEquals(1, CaptureLeftovers.clear(dir, Long.MAX_VALUE));
        assertFalse(young.exists());
        assertTrue(other.exists());
        assertTrue(inner.exists());
    }

    @Test
    public void aMissingFolderCountsAsEmpty() {
        assertEquals(0, CaptureLeftovers.clear(null, Long.MAX_VALUE));
        assertEquals(0, CaptureLeftovers.clear(new File(tmp.getRoot(), "not-there"), Long.MAX_VALUE));
    }
}

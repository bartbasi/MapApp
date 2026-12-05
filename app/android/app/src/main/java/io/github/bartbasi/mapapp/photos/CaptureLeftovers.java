// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.photos;

import java.io.File;

/**
 * Clears the camera's full-size pictures the app no longer needs.
 *
 * When the page asks for a photo from the camera, Capacitor's web view
 * client has the camera app write the picture to a file named
 * "JPEG_<time>_<random>.jpg" in the app's own Pictures folder on external
 * storage (BridgeWebChromeClient.createImageFile) and never removes it. That
 * file is the camera's original: full size, and with whatever the camera app
 * wrote into it, which can include where it was taken. The page reads it,
 * makes its own smaller picture with nothing but pixels in it, and stores
 * that through {@link PhotoFolder} (DECISIONS D45). After that the original
 * has no use, so it is removed: when a photo is stored, and when the app
 * starts.
 *
 * Only files with that name pattern, directly in that folder, are touched.
 * Plain Java, so it is tested on the laptop.
 */
public final class CaptureLeftovers {

    private CaptureLeftovers() {}

    /** True for a file name Capacitor gives a camera capture. */
    static boolean isCapture(String name) {
        return name != null && name.startsWith("JPEG_") && name.endsWith(".jpg");
    }

    /**
     * Removes every capture file in the folder that was last written before
     * {@code olderThanMs} (a time in milliseconds), and gives how many went.
     * A folder that does not exist counts as empty.
     */
    public static int clear(File picturesDir, long olderThanMs) {
        if (picturesDir == null) return 0;
        File[] files = picturesDir.listFiles();
        if (files == null) return 0;
        int removed = 0;
        for (File f : files) {
            if (!f.isFile() || !isCapture(f.getName())) continue;
            if (f.lastModified() >= olderThanMs) continue;
            if (f.delete()) removed++;
        }
        return removed;
    }
}

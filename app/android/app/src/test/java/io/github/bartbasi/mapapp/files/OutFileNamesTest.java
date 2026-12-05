// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.files;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** The same rules as checkOutFile() in src/platform/files-out.ts. */
public class OutFileNamesTest {

    @Test
    public void takesTheNamesTheAppOffers() {
        assertTrue(OutFileNames.isName("mapapp-waypoints-2026-12-05.gpx"));
        assertTrue(OutFileNames.isName("mapapp-waypoints-2026-12-05.geojson"));
        assertTrue(OutFileNames.isName("a"));
    }

    @Test
    public void refusesANameThatCouldBeAPath() {
        for (String bad : new String[] { null, "", "../a.gpx", "a/b.gpx", "a\\b.gpx", "a..gpx", ".hidden", "a b.gpx", "a:b", "x".repeat(101) }) {
            assertFalse(String.valueOf(bad), OutFileNames.isName(bad));
        }
    }

    @Test
    public void takesOnlyAPlainType() {
        assertTrue(OutFileNames.isMime("application/gpx+xml"));
        assertTrue(OutFileNames.isMime("application/geo+json"));
        for (String bad : new String[] { null, "", "gpx", "application/", "application/gpx xml", "*/*", "text/plain; charset=utf-8" }) {
            assertFalse(String.valueOf(bad), OutFileNames.isMime(bad));
        }
    }

    @Test
    public void asksTheSaveScreenForTheGeneralType() {
        assertEquals("application/octet-stream", OutFileNames.pickerType("application/gpx+xml"));
    }
}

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
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

/** The recorder writes the format src/tracks/track-log.ts reads; the lines are checked here as text. */
public class TrackRecorderTest {

    @Rule
    public TemporaryFolder tmp = new TemporaryFolder();

    private static final long T0 = 1_796_500_000_000L;
    /** One meter north, in degrees of latitude. */
    private static final double M = 1.0 / 111_320.0;

    private long now = T0;

    private File root() {
        return new File(tmp.getRoot(), "tracks");
    }

    private TrackRecorder recorder() {
        return new TrackRecorder(new TrackFiles(root()), () -> now);
    }

    private List<String> lines(String id) throws IOException {
        String text = new String(Files.readAllBytes(new File(root(), id + ".log").toPath()), StandardCharsets.UTF_8);
        assertTrue("the log ends with a line end", text.endsWith("\n"));
        return Arrays.asList(text.substring(0, text.length() - 1).split("\n", -1));
    }

    /** A good fix `meters` north of the start, `seconds` after T0. */
    private boolean fix(TrackRecorder r, int seconds, double meters) throws IOException {
        now = T0 + seconds * 1000L;
        return r.fix(now, 40.1 + meters * M, -88.2, 4f, 213.44, 1.257f);
    }

    @Test
    public void writesTheHeaderARunItsPointsAndItsEnd() throws IOException {
        TrackRecorder r = recorder();
        assertEquals(TrackRecorder.State.IDLE, r.state());
        r.start("trk-1");
        assertEquals(TrackRecorder.State.RECORDING, r.state());
        assertEquals("trk-1", r.id());
        assertTrue(fix(r, 1, 0));
        assertTrue(fix(r, 4, 5));
        now = T0 + 9000;
        r.stop();
        assertEquals(TrackRecorder.State.IDLE, r.state());
        assertNull(r.id());
        assertEquals(
            List.of(
                "mapapp-track 1",
                "S " + T0,
                "P " + (T0 + 1000) + " 40.1000000 -88.2000000 4.0 213.4 1.26",
                "P " + (T0 + 4000) + " 40.1000449 -88.2000000 4.0 213.4 1.26",
                "E " + (T0 + 9000)
            ),
            lines("trk-1")
        );
        assertNull(new TrackFiles(root()).readActive());
    }

    @Test
    public void writesADashForWhatThePhoneDidNotGive() throws IOException {
        TrackRecorder r = recorder();
        r.start("a");
        now = T0 + 1000;
        assertTrue(r.fix(now, -33.5, 151.25, 12.34f, Double.NaN, Float.NaN));
        assertEquals("P " + now + " -33.5000000 151.2500000 12.3 - -", lines("a").get(2));
    }

    @Test
    public void keepsTheFirstGoodFixThenOnlyRealSteps() throws IOException {
        TrackRecorder r = recorder();
        r.start("a");
        assertTrue("the first fix of a run", fix(r, 1, 0));
        assertFalse("1 m is jitter", fix(r, 2, 1));
        assertFalse("2.9 m is under the step", fix(r, 3, 2.9));
        assertTrue("3.1 m is a step", fix(r, 4, 3.1));
        assertFalse("back to within 3 m of the last point kept", fix(r, 5, 1.0));
        // A rough fix has to move half its own accuracy.
        now = T0 + 6000;
        assertFalse(r.fix(now, 40.1 + 12 * M, -88.2, 20f, Double.NaN, Float.NaN));
        now = T0 + 7000;
        assertTrue(r.fix(now, 40.1 + 14 * M, -88.2, 20f, Double.NaN, Float.NaN));
        assertEquals(3, r.pointsWritten());
    }

    @Test
    public void leavesOutFixesThatAreTooRoughOldOrNotAPlace() throws IOException {
        TrackRecorder r = recorder();
        now = T0 + 10_000;
        r.start("a");
        assertFalse("no accuracy", r.fix(now + 1000, 40.1, -88.2, Float.NaN, 0, 0));
        assertFalse("rougher than 30 m", r.fix(now + 1000, 40.1, -88.2, 30.5f, 0, 0));
        assertFalse("taken before the run began", r.fix(now - 1, 40.1, -88.2, 4f, 0, 0));
        assertFalse("off the earth", r.fix(now + 1000, 91, -88.2, 4f, 0, 0));
        assertFalse("not a number", r.fix(now + 1000, Double.NaN, -88.2, 4f, 0, 0));
        assertTrue(r.fix(now + 2000, 40.1, -88.2, 30f, 0, 0));
        assertFalse("not newer than the last point", r.fix(now + 2000, 40.1 + 50 * M, -88.2, 4f, 0, 0));
        assertEquals(1, r.pointsWritten());
    }

    @Test
    public void aPauseEndsTheRunAndGoingOnStartsANewOne() throws IOException {
        TrackRecorder r = recorder();
        r.start("a");
        assertTrue(fix(r, 1, 0));
        now = T0 + 5000;
        r.pause();
        assertEquals(TrackRecorder.State.PAUSED, r.state());
        assertEquals("a", r.id());
        assertFalse("nothing is recorded while paused", r.fix(T0 + 6000, 40.2, -88.2, 4f, 0, 0));
        now = T0 + 60_000;
        r.resume();
        assertTrue("the first fix of the new run, however near", fix(r, 61, 0.5));
        now = T0 + 70_000;
        r.stop();
        List<String> got = lines("a");
        assertEquals("E " + (T0 + 5000), got.get(3));
        assertEquals("S " + (T0 + 60_000), got.get(4));
        assertEquals("E " + (T0 + 70_000), got.get(6));
        assertEquals(7, got.size());
    }

    @Test
    public void refusesASecondRecordingAndABadId() throws IOException {
        TrackRecorder r = recorder();
        r.start("a");
        try {
            r.start("b");
            fail("started a second recording");
        } catch (IllegalStateException expected) {
            // as it should
        }
        r.stop();
        for (String bad : new String[] { null, "", "../x", "a/b", "a.log" }) {
            try {
                r.start(bad);
                fail("took the id " + bad);
            } catch (IllegalArgumentException expected) {
                assertEquals(TrackRecorder.State.IDLE, r.state());
            }
        }
        assertNull(new TrackFiles(root()).readActive());
    }

    @Test
    public void aRecordingIsFoundAgainPausedAfterTheProcessEnded() throws IOException {
        TrackRecorder first = recorder();
        first.start("a");
        assertTrue(fix(first, 1, 0));
        assertTrue(fix(first, 5, 10));
        // The process ends here: no pause, no stop, no E line.

        TrackRecorder second = recorder();
        assertEquals(TrackRecorder.State.PAUSED, second.state());
        assertEquals("a", second.id());
        assertTrue(second.interrupted());
        now = T0 + 30_000;
        second.resume();
        assertFalse(second.interrupted());
        assertTrue(fix(second, 31, 10));
        now = T0 + 40_000;
        second.stop();
        List<String> got = lines("a");
        // The first run has no E line; the reader ends it at its last point.
        assertEquals("S " + (T0 + 30_000), got.get(4));
        assertEquals("E " + (T0 + 40_000), got.get(6));
        assertEquals(1, got.stream().filter(l -> l.equals("mapapp-track 1")).count());
    }

    @Test
    public void aTrackPausedByTheUserIsFoundAgainPausedAndNotInterrupted() throws IOException {
        TrackRecorder first = recorder();
        first.start("a");
        first.pause();
        TrackRecorder second = recorder();
        assertEquals(TrackRecorder.State.PAUSED, second.state());
        assertFalse(second.interrupted());
    }

    @Test
    public void goingOnAfterALineWasCutOffStartsOnAFreshLine() throws IOException {
        TrackRecorder first = recorder();
        first.start("a");
        assertTrue(fix(first, 1, 0));
        // The phone died in the middle of writing a point.
        try (FileOutputStream out = new FileOutputStream(new File(root(), "a.log"), true)) {
            out.write(("P " + (T0 + 2000) + " 40.10").getBytes(StandardCharsets.US_ASCII));
        }
        TrackRecorder second = recorder();
        now = T0 + 9000;
        second.resume();
        List<String> got = lines("a");
        assertEquals("P " + (T0 + 2000) + " 40.10", got.get(3));
        assertEquals("S " + (T0 + 9000), got.get(4));
    }

    @Test
    public void anEndIsNeverBeforeTheLastPointWhenTheClockWentBack() throws IOException {
        TrackRecorder r = recorder();
        r.start("a");
        assertTrue(fix(r, 10, 0));
        now = T0 + 2000;
        r.stop();
        assertEquals("E " + (T0 + 10_000), lines("a").get(3));
    }

    @Test
    public void tellsItsListenersOfStateAndOfPoints() throws IOException {
        TrackRecorder r = recorder();
        List<String> heard = new ArrayList<>();
        TrackRecorder.Listener l = (rec, stateChanged) -> heard.add(rec.state() + (stateChanged ? " state" : " point"));
        r.addListener(l);
        r.start("a");
        fix(r, 1, 0);
        fix(r, 2, 0.5);
        r.pause();
        r.noteProblem("location-off");
        r.noteProblem("location-off");
        r.resume();
        assertNull("going on clears the problem", r.problem());
        r.stop();
        r.removeListener(l);
        r.start("b");
        assertEquals(List.of("RECORDING state", "RECORDING point", "PAUSED state", "PAUSED state", "RECORDING state", "IDLE state"), heard);
    }

    @Test
    public void measuresAStepInMeters() {
        assertEquals(100.0, TrackRecorder.distanceM(40.1, -88.2, 40.1 + 100 * M, -88.2), 0.01);
        // A degree of longitude is shorter at 40 degrees north.
        assertEquals(111_320.0 * Math.cos(Math.toRadians(40.1)) * 0.001, TrackRecorder.distanceM(40.1, -88.2, 40.1, -88.199), 0.01);
    }
}

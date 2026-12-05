// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.tracks;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Records a track: takes the phone's fixes and writes the ones worth keeping
 * to the track's point log, by itself, whether or not the web app is awake
 * (DECISIONS D10, D46). {@link TrackService} feeds it and keeps it alive with
 * the screen off; {@link TracksPlugin} is how the web app starts and stops
 * it and reads what it wrote.
 *
 * WHICH FIXES BECOME POINTS
 *
 * - A fix with no accuracy, or rougher than {@link #MAX_ACCURACY_M}, is left
 *   out: a point that could be 30 m off draws a path nobody walked.
 * - A fix taken before the run began (an old one the phone had kept) is
 *   left out, and so is one not newer than the last point.
 * - The first good fix of a run is kept.
 * - After that a fix is kept when it lies at least {@link #MIN_STEP_M} from
 *   the last point kept, and at least half its own accuracy. So standing
 *   still adds almost nothing, a walk gives a point every few steps, and a
 *   rough fix has to move further before it counts.
 *
 * WHAT IS ON THE DISK
 *
 * Every line goes to the file as it is made, so ending the app's process
 * loses nothing. The file is forced to the storage itself every
 * {@link #SYNC_EVERY_MS} and at every pause and stop, so a phone that dies
 * loses at most that much. The reader ends a run that was cut off at its
 * last point (src/tracks/track-log.ts).
 *
 * All times are the phone's clock in milliseconds since 1970: the time each
 * fix was taken, worked out by the service from the fix's age.
 *
 * Plain Java with every method synchronized, so it is tested on the laptop
 * and safe to call from the service's and the plugin's threads.
 */
public final class TrackRecorder {

    public static final float MAX_ACCURACY_M = 30f;
    public static final double MIN_STEP_M = 3.0;
    static final long SYNC_EVERY_MS = 30_000L;

    public enum State {
        IDLE,
        RECORDING,
        PAUSED,
    }

    /** Told after every change of state and every point written. Called on the thread that made the change. */
    public interface Listener {
        void changed(TrackRecorder recorder, boolean stateChanged);
    }

    /** A clock in milliseconds since 1970, so tests can move time. */
    public interface Clock {
        long now();
    }

    private final TrackFiles files;
    private final Clock clock;
    private final CopyOnWriteArrayList<Listener> listeners = new CopyOnWriteArrayList<>();

    private State state = State.IDLE;
    private String id;
    /** The recording was found paused or cut off when the process started, and nothing has moved it on since. */
    private boolean interrupted;
    private FileOutputStream out;
    private long runStartMs;
    private boolean runHasPoint;
    private double lastLat;
    private double lastLng;
    private long lastPointMs;
    private long lastSyncMs;
    /** Points written since the process started, for the notification. */
    private int pointsWritten;
    /** Why recording is not going as asked, as a short code for the screens, or null. */
    private String problem;

    /**
     * @param files the track folder
     * @param clock the phone's clock
     */
    public TrackRecorder(TrackFiles files, Clock clock) {
        this.files = files;
        this.clock = clock;
        // A recording noted on the disk is found again, paused: the process was ended while it ran
        // or while it was paused. Whoever knows it should go on (the service Android restarted, or
        // the user) calls resume().
        TrackFiles.Active active = files.readActive();
        if (active != null) {
            state = State.PAUSED;
            id = active.id;
            interrupted = !active.paused;
        }
    }

    public synchronized State state() {
        return state;
    }

    /** The track being recorded or paused, or null. */
    public synchronized String id() {
        return id;
    }

    /** True when the recording was cut off by the process ending, and has not been resumed since. */
    public synchronized boolean interrupted() {
        return interrupted;
    }

    public synchronized int pointsWritten() {
        return pointsWritten;
    }

    /**
     * Why recording is not going as asked, or null: "denied" (the location
     * permission was taken away), "location-off" (the phone's Location switch
     * is off), "storage" (a point could not be written), "not-allowed"
     * (Android would not let the recording go on in the background).
     */
    public synchronized String problem() {
        return problem;
    }

    /** Notes or, with null, clears the problem, and tells the listeners if it changed. */
    public synchronized void noteProblem(String code) {
        if (code == null ? problem == null : code.equals(problem)) return;
        problem = code;
        tell(true);
    }

    public void addListener(Listener l) {
        listeners.addIfAbsent(l);
    }

    public void removeListener(Listener l) {
        listeners.remove(l);
    }

    /**
     * Begins recording a track: a new one, or more of one that has a log
     * already (a new run is added to it). Refused while another is active.
     */
    public synchronized void start(String trackId) throws IOException {
        if (state != State.IDLE) throw new IllegalStateException("a track is already being recorded");
        File log = files.logFile(trackId);
        files.ensureFolder();
        files.writeActive(trackId, false);
        try {
            openRun(log);
        } catch (IOException e) {
            closeQuietly();
            try {
                files.writeActive(null, false);
            } catch (IOException ignored) {
                // The note stays; the next start of the process finds a paused track with an empty log.
            }
            throw e;
        }
        id = trackId;
        state = State.RECORDING;
        interrupted = false;
        problem = null;
        tell(true);
    }

    /** Ends the run. The track stays active and can go on. Nothing happens unless recording. */
    public synchronized void pause() throws IOException {
        if (state != State.RECORDING) return;
        IOException failure = closeRun();
        state = State.PAUSED;
        interrupted = false;
        try {
            files.writeActive(id, true);
        } catch (IOException e) {
            if (failure == null) failure = e;
        }
        tell(true);
        if (failure != null) throw failure;
    }

    /** Starts a new run of the paused track. Nothing happens unless paused. */
    public synchronized void resume() throws IOException {
        if (state != State.PAUSED) return;
        files.writeActive(id, false);
        try {
            openRun(files.logFile(id));
        } catch (IOException e) {
            closeQuietly();
            try {
                files.writeActive(id, true);
            } catch (IOException ignored) {
                // Still noted as recording; the next start of the process finds it cut off, which is true.
            }
            throw e;
        }
        state = State.RECORDING;
        interrupted = false;
        problem = null;
        tell(true);
    }

    /** Ends the recording. The log stays; the track is no longer active. Nothing happens when idle. */
    public synchronized void stop() throws IOException {
        if (state == State.IDLE) return;
        IOException failure = state == State.RECORDING ? closeRun() : null;
        state = State.IDLE;
        id = null;
        interrupted = false;
        problem = null;
        try {
            files.writeActive(null, false);
        } catch (IOException e) {
            if (failure == null) failure = e;
        }
        tell(true);
        if (failure != null) throw failure;
    }

    /**
     * A fix from the phone. Returns true when it became a point.
     *
     * @param timeMs    when the fix was taken, by the phone's clock
     * @param accuracyM NaN when the phone gave none
     * @param altitudeM meters above sea level, NaN when not known
     * @param speedMps  NaN when not known
     */
    public synchronized boolean fix(long timeMs, double lat, double lng, float accuracyM, double altitudeM, float speedMps) throws IOException {
        if (state != State.RECORDING || out == null) return false;
        if (!keep(timeMs, lat, lng, accuracyM)) return false;
        String line = String.format(
            Locale.US,
            "P %d %.7f %.7f %.1f %s %s\n",
            timeMs,
            lat,
            lng,
            accuracyM,
            Double.isNaN(altitudeM) || altitudeM < -1000 || altitudeM > 10000 ? "-" : String.format(Locale.US, "%.1f", altitudeM),
            Float.isNaN(speedMps) || speedMps < 0 ? "-" : String.format(Locale.US, "%.2f", speedMps)
        );
        out.write(line.getBytes(StandardCharsets.US_ASCII));
        long now = clock.now();
        if (now - lastSyncMs >= SYNC_EVERY_MS || now < lastSyncMs) {
            out.getFD().sync();
            lastSyncMs = now;
        }
        runHasPoint = true;
        lastLat = lat;
        lastLng = lng;
        lastPointMs = timeMs;
        pointsWritten++;
        tell(false);
        return true;
    }

    /** Whether a fix becomes a point: the rule at the top of this file. */
    private boolean keep(long timeMs, double lat, double lng, float accuracyM) {
        if (Float.isNaN(accuracyM) || accuracyM <= 0 || accuracyM > MAX_ACCURACY_M) return false;
        if (Double.isNaN(lat) || Double.isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
        if (timeMs < runStartMs) return false;
        if (!runHasPoint) return true;
        if (timeMs <= lastPointMs) return false;
        return distanceM(lastLat, lastLng, lat, lng) >= Math.max(MIN_STEP_M, accuracyM * 0.5);
    }

    /** Opens the log to add to it, writes the first line if the file is new, and the start of a run. */
    private void openRun(File log) throws IOException {
        boolean isNew = !log.isFile() || log.length() == 0;
        out = new FileOutputStream(log, true);
        long now = clock.now();
        StringBuilder b = new StringBuilder();
        if (isNew) b.append(TrackFiles.HEADER).append('\n');
        // A log that was cut off in the middle of a line gets its line end first, so the start
        // line below is never read as the tail of that broken line.
        else if (!endsWithNewline(log)) b.append('\n');
        b.append("S ").append(now).append('\n');
        out.write(b.toString().getBytes(StandardCharsets.US_ASCII));
        out.getFD().sync();
        runStartMs = now;
        runHasPoint = false;
        lastSyncMs = now;
    }

    /** Writes the end of the run, forces it to the storage and closes the file. Gives the failure, if any, after closing. */
    private IOException closeRun() {
        IOException failure = null;
        if (out != null) {
            try {
                // A clock set back during the run never gives a run that ends before its last point.
                long end = Math.max(clock.now(), runHasPoint ? lastPointMs : runStartMs);
                out.write(("E " + end + "\n").getBytes(StandardCharsets.US_ASCII));
                out.getFD().sync();
            } catch (IOException e) {
                failure = e;
            }
        }
        IOException closing = closeQuietly();
        return failure != null ? failure : closing;
    }

    private IOException closeQuietly() {
        if (out == null) return null;
        try {
            out.close();
            return null;
        } catch (IOException e) {
            return e;
        } finally {
            out = null;
        }
    }

    private static boolean endsWithNewline(File log) throws IOException {
        try (java.io.RandomAccessFile in = new java.io.RandomAccessFile(log, "r")) {
            long length = in.length();
            if (length == 0) return true;
            in.seek(length - 1);
            return in.read() == '\n';
        }
    }

    private void tell(boolean stateChanged) {
        for (Listener l : listeners) l.changed(this, stateChanged);
    }

    /** Meters between two places close together: plenty for a step of a few meters. */
    static double distanceM(double lat1, double lng1, double lat2, double lng2) {
        double midLat = Math.toRadians((lat1 + lat2) / 2);
        double dy = (lat2 - lat1) * 111_320.0;
        double dx = (lng2 - lng1) * 111_320.0 * Math.cos(midLat);
        return Math.sqrt(dx * dx + dy * dy);
    }
}

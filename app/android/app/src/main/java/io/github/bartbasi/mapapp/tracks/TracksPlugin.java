// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.tracks;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.LocationManager;
import android.os.Build;
import androidx.core.content.ContextCompat;
import androidx.core.location.LocationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.IOException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * How the web app records tracks (DECISIONS D10, D46): it starts, pauses and
 * stops the recorder, and reads the point logs the recorder writes. The
 * recording itself happens in {@link TrackRecorder} and {@link TrackService},
 * with or without the web app awake. Its counterpart is
 * src/platform/android-tracks.ts.
 *
 * Every answer about the recorder is its status:
 * { state: "idle" | "recording" | "paused", id?, interrupted, problem? }.
 * The event "change" carries the same, after every change of state and, at
 * most once a second, after new points ("points": true).
 *
 * The precise location permission is asked for by the position marker
 * (DeviceLocationPlugin). A start without it is refused with the code
 * "denied". Notifications are asked for once here, on Android 13 and later;
 * recording runs either way.
 *
 * Nothing here writes a position or a track's id to the log.
 */
@CapacitorPlugin(
    name = "Tracks",
    permissions = { @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = TracksPlugin.NOTIFICATIONS) }
)
public class TracksPlugin extends Plugin implements TrackRecorder.Listener {

    static final String NOTIFICATIONS = "notifications";
    private static final long POINTS_EVENT_EVERY_MS = 1000L;

    /** One worker, off Capacitor's plugin thread: file work runs one at a time, in the order it came. */
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final AtomicBoolean askingNotifications = new AtomicBoolean();
    private TrackRecorder recorder;
    private TrackFiles files;
    private volatile long lastPointsEvent;

    @Override
    public void load() {
        recorder = TrackService.recorder(getContext());
        files = TrackService.files(getContext());
        recorder.addListener(this);
    }

    @Override
    protected void handleOnDestroy() {
        if (recorder != null) recorder.removeListener(this);
        io.shutdown();
    }

    // ------------------------------------------------------------ the recorder

    /** -> status */
    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(statusJs(false));
    }

    /** { id } -> status. Refused with code "busy", "denied", "location-off", "not-allowed" or "storage". */
    @PluginMethod
    public void start(PluginCall call) {
        if (
            Build.VERSION.SDK_INT >= 33 &&
            getPermissionState(NOTIFICATIONS) == PermissionState.PROMPT &&
            askingNotifications.compareAndSet(false, true)
        ) {
            requestPermissionForAlias(NOTIFICATIONS, call, "notificationsAnswered");
            return;
        }
        startNow(call);
    }

    @PermissionCallback
    private void notificationsAnswered(PluginCall call) {
        askingNotifications.set(false);
        startNow(call);
    }

    private void startNow(PluginCall call) {
        String id = call.getString("id");
        run(call, () -> {
            if (!TrackFiles.isId(id)) throw new IllegalArgumentException("not a track id");
            if (recorder.state() != TrackRecorder.State.IDLE) throw new Refusal("busy", "A track is already being recorded.");
            checkCanRecord();
            recorder.start(id);
            if (!TrackService.start(getContext())) {
                recorder.stop();
                throw new Refusal("not-allowed", "Android did not let the recording start.");
            }
            return statusJs(false);
        });
    }

    /** -> status */
    @PluginMethod
    public void pause(PluginCall call) {
        run(call, () -> {
            recorder.pause();
            return statusJs(false);
        });
    }

    /** -> status. Refused with code "denied", "location-off", "not-allowed" or "storage". */
    @PluginMethod
    public void resume(PluginCall call) {
        run(call, () -> {
            if (recorder.state() != TrackRecorder.State.PAUSED) return statusJs(false);
            checkCanRecord();
            recorder.resume();
            if (!TrackService.start(getContext())) {
                recorder.pause();
                throw new Refusal("not-allowed", "Android did not let the recording go on.");
            }
            return statusJs(false);
        });
    }

    /** -> status */
    @PluginMethod
    public void stop(PluginCall call) {
        run(call, () -> {
            recorder.stop();
            return statusJs(false);
        });
    }

    // ------------------------------------------------------------ the logs

    /** { id, from } -> { text, next, end } */
    @PluginMethod
    public void read(PluginCall call) {
        String id = call.getString("id");
        Double from = call.getDouble("from", 0.0);
        run(call, () -> {
            TrackFiles.Chunk c = files.read(id, from == null ? 0 : (long) Math.floor(from));
            JSObject out = new JSObject();
            out.put("text", c.text);
            out.put("next", (double) c.next);
            out.put("end", c.end);
            return out;
        });
    }

    /** { id, text }: stores a whole log (an imported track). Refused for the track being recorded. */
    @PluginMethod
    public void write(PluginCall call) {
        String id = call.getString("id");
        String text = call.getString("text");
        run(call, () -> {
            if (id != null && id.equals(recorder.id())) throw new Refusal("busy", "That track is being recorded.");
            files.write(id, text);
            return null;
        });
    }

    /** { id }. Refused for the track being recorded. */
    @PluginMethod
    public void delete(PluginCall call) {
        String id = call.getString("id");
        run(call, () -> {
            if (id != null && id.equals(recorder.id())) throw new Refusal("busy", "That track is being recorded.");
            files.delete(id);
            return null;
        });
    }

    /** -> { ids: [id] } */
    @PluginMethod
    public void list(PluginCall call) {
        run(call, () -> {
            JSArray ids = new JSArray();
            for (String id : files.list()) ids.put(id);
            JSObject out = new JSObject();
            out.put("ids", ids);
            return out;
        });
    }

    // ------------------------------------------------------------ TrackRecorder.Listener

    @Override
    public void changed(TrackRecorder r, boolean stateChanged) {
        if (!stateChanged) {
            long now = android.os.SystemClock.elapsedRealtime();
            if (now - lastPointsEvent < POINTS_EVENT_EVERY_MS) return;
            lastPointsEvent = now;
        }
        // Called with the recorder's lock held: answer from another thread, never from here.
        try {
            io.execute(() -> notifyListeners("change", statusJs(!stateChanged)));
        } catch (RejectedExecutionException ignored) {
            // The plugin is closing.
        }
    }

    // ------------------------------------------------------------ helpers

    private JSObject statusJs(boolean points) {
        JSObject out = new JSObject();
        TrackRecorder.State state = recorder.state();
        out.put("state", state == TrackRecorder.State.RECORDING ? "recording" : state == TrackRecorder.State.PAUSED ? "paused" : "idle");
        String id = recorder.id();
        if (id != null) out.put("id", id);
        out.put("interrupted", recorder.interrupted());
        String problem = recorder.problem();
        if (problem != null) out.put("problem", problem);
        if (points) out.put("points", true);
        return out;
    }

    /** Throws the refusal the screens show when the phone cannot give positions to a recording. */
    private void checkCanRecord() throws Refusal {
        Context context = getContext();
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            throw new Refusal("denied", "MapApp may not use this phone's precise location.");
        }
        LocationManager manager = (LocationManager) context.getSystemService(Context.LOCATION_SERVICE);
        if (manager == null || !LocationManagerCompat.isLocationEnabled(manager)) {
            throw new Refusal("location-off", "Location is switched off on this phone.");
        }
    }

    /** A request the plugin will not carry out, with a code for the screens. */
    private static final class Refusal extends Exception {
        final String code;

        Refusal(String code, String message) {
            super(message);
            this.code = code;
        }
    }

    private interface Work {
        JSObject run() throws IOException, Refusal;
    }

    /** Runs the work on the worker and answers the call; any failure rejects it with a message and a code. */
    private void run(PluginCall call, Work work) {
        try {
            io.execute(() -> {
                try {
                    JSObject out = work.run();
                    if (out == null) call.resolve();
                    else call.resolve(out);
                } catch (Refusal e) {
                    call.reject(e.getMessage(), e.code);
                } catch (IllegalArgumentException e) {
                    call.reject(e.getMessage(), "bad-request");
                } catch (IllegalStateException e) {
                    call.reject(e.getMessage(), "busy");
                } catch (IOException e) {
                    String m = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                    call.reject(m.contains("ENOSPC") || m.contains("No space left") ? "The phone's storage is full: " + m : m, "storage");
                } catch (RuntimeException e) {
                    call.reject("failure: " + e.getClass().getSimpleName(), "storage");
                }
            });
        } catch (RejectedExecutionException e) {
            call.reject("the track recorder is closed", "storage");
        }
    }
}

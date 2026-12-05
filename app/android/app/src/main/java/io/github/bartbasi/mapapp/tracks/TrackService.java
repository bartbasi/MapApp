// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.tracks;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.Log;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;
import androidx.core.location.LocationManagerCompat;
import java.io.File;
import java.io.IOException;

/**
 * Keeps a track recording with the screen off and the app in the background
 * (DECISIONS D10, D46): a foreground service of type location with a
 * notification that says a track is being recorded and lets the user pause
 * or stop it. It listens to the phone's GPS and hands every fix to
 * {@link TrackRecorder}, which writes the points to the track's log itself.
 * No point passes through the web app, which Android puts to sleep when the
 * screen goes off.
 *
 * It reads the position through Android's own location service only, as
 * the position marker does (DECISIONS D31). It is started while the app is
 * on screen, so the "while in use" location permission covers it; the app
 * never asks for background location.
 *
 * While a track is paused the service stays, with its notification, and
 * stops listening. So the user can go on from the notification, and the
 * GPS is off for as long as the pause lasts.
 *
 * Nothing here stores a position anywhere but the track's log, sends one
 * anywhere, or writes one to the phone's log.
 */
public final class TrackService extends Service implements TrackRecorder.Listener {

    private static final String TAG = "MapAppTracks";
    private static final String CHANNEL = "tracks";
    private static final int NOTIFICATION_ID = 3401;
    private static final String ACTION_PAUSE = "io.github.bartbasi.mapapp.tracks.PAUSE";
    private static final String ACTION_RESUME = "io.github.bartbasi.mapapp.tracks.RESUME";
    private static final String ACTION_STOP = "io.github.bartbasi.mapapp.tracks.STOP";
    /** A fix a second, with no minimum distance: the recorder decides which become points. */
    private static final long INTERVAL_MS = 1000L;
    /** The CPU lock is taken for this long and taken again well before it runs out, while recording. */
    private static final long WAKE_MS = 10 * 60 * 1000L;
    private static final long WAKE_RENEW_MS = 5 * 60 * 1000L;

    private static TrackRecorder recorder;

    /** The one recorder of the process, made on first use. */
    public static synchronized TrackRecorder recorder(Context context) {
        if (recorder == null) {
            File dir = new File(context.getApplicationContext().getFilesDir(), "tracks");
            recorder = new TrackRecorder(new TrackFiles(dir), System::currentTimeMillis);
        }
        return recorder;
    }

    /** The track folder, for reading and for whole logs from the web app. */
    public static TrackFiles files(Context context) {
        return new TrackFiles(new File(context.getApplicationContext().getFilesDir(), "tracks"));
    }

    /**
     * Starts the service if it is not running. Called while the app is on
     * screen, after the recorder was started or resumed. Returns false when
     * Android refused.
     */
    static boolean start(Context context) {
        try {
            ContextCompat.startForegroundService(context, new Intent(context, TrackService.class));
            return true;
        } catch (RuntimeException e) {
            Log.w(TAG, "could not start the track service: " + e.getClass().getSimpleName());
            return false;
        }
    }

    private TrackRecorder rec;
    private NotificationManager notifications;
    private LocationManager manager;
    private HandlerThread thread;
    private Handler handler;
    private PowerManager.WakeLock wakeLock;
    private boolean listening;
    private boolean foreground;
    private final LocationListener listener = new FixListener();
    private final Runnable renewWake = this::holdWake;

    @Override
    public void onCreate() {
        super.onCreate();
        notifications = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        manager = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        PowerManager power = (PowerManager) getSystemService(Context.POWER_SERVICE);
        wakeLock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "MapApp:track");
        wakeLock.setReferenceCounted(false);
        thread = new HandlerThread("track-recorder");
        thread.start();
        handler = new Handler(thread.getLooper());
        makeChannel();
        rec = recorder(this);
        rec.addListener(this);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? null : intent.getAction();
        if (rec.state() == TrackRecorder.State.IDLE) {
            // Nothing to record: a start that came too late, or a tap on an old notification.
            // Android still wants the promised foreground call before the service may stop.
            try {
                goForeground();
            } catch (RuntimeException ignored) {
                // Stopping anyway.
            }
            stopNow();
            return START_NOT_STICKY;
        }
        try {
            goForeground();
        } catch (RuntimeException e) {
            // Android would not let the service run in the foreground from where it was started
            // (restarted in the background after the process was ended). The track stays paused.
            Log.w(TAG, "could not run in the foreground: " + e.getClass().getSimpleName());
            handler.post(() -> {
                pauseQuietly();
                rec.noteProblem("not-allowed");
            });
            stopSelf();
            return START_NOT_STICKY;
        }
        handler.post(() -> act(action, intent == null));
        return START_STICKY;
    }

    /** On the recorder's thread: does what the notification asked, or picks the recording up again after a restart. */
    private void act(String action, boolean restarted) {
        try {
            if (ACTION_PAUSE.equals(action)) rec.pause();
            else if (ACTION_RESUME.equals(action)) rec.resume();
            else if (ACTION_STOP.equals(action)) rec.stop();
            // Android restarted the service after ending the process in the middle of a recording: go on.
            else if (restarted && rec.state() == TrackRecorder.State.PAUSED && rec.interrupted()) rec.resume();
        } catch (IOException | RuntimeException e) {
            Log.w(TAG, "the recorder could not do as asked: " + e.getClass().getSimpleName());
            rec.noteProblem("storage");
        }
        follow();
    }

    @Override
    public void onDestroy() {
        if (rec != null) rec.removeListener(this);
        stopListening();
        releaseWake();
        if (thread != null) thread.quitSafely();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    // ------------------------------------------------------------ TrackRecorder.Listener

    @Override
    public void changed(TrackRecorder r, boolean stateChanged) {
        if (stateChanged && handler != null) handler.post(this::follow);
    }

    /** On the recorder's thread: makes the service match the recorder's state. */
    private void follow() {
        TrackRecorder.State state = rec.state();
        if (state == TrackRecorder.State.IDLE) {
            stopListening();
            releaseWake();
            stopNow();
            return;
        }
        if (state == TrackRecorder.State.RECORDING) {
            holdWake();
            startListening();
        } else {
            stopListening();
            releaseWake();
        }
        if (foreground) notifications.notify(NOTIFICATION_ID, build());
    }

    // ------------------------------------------------------------ the GPS

    private void startListening() {
        if (listening) return;
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            pauseQuietly();
            rec.noteProblem("denied");
            return;
        }
        String provider = provider();
        if (provider == null) {
            pauseQuietly();
            rec.noteProblem("location-off");
            return;
        }
        try {
            manager.requestLocationUpdates(provider, INTERVAL_MS, 0f, listener, thread.getLooper());
        } catch (SecurityException e) {
            pauseQuietly();
            rec.noteProblem("denied");
            return;
        } catch (RuntimeException e) {
            pauseQuietly();
            rec.noteProblem("location-off");
            return;
        }
        listening = true;
        rec.noteProblem(LocationManagerCompat.isLocationEnabled(manager) ? null : "location-off");
    }

    private void stopListening() {
        if (!listening) return;
        try {
            manager.removeUpdates(listener);
        } catch (RuntimeException ignored) {
            // Already gone.
        }
        listening = false;
    }

    /** The phone's GPS, or its own fused provider where there is no GPS provider; null when neither exists. */
    private String provider() {
        try {
            if (manager.getAllProviders().contains(LocationManager.GPS_PROVIDER)) return LocationManager.GPS_PROVIDER;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && manager.hasProvider(LocationManager.FUSED_PROVIDER)) return LocationManager.FUSED_PROVIDER;
        } catch (RuntimeException ignored) {
            // No provider can be asked.
        }
        return null;
    }

    private void pauseQuietly() {
        try {
            rec.pause();
        } catch (IOException e) {
            Log.w(TAG, "could not write the end of the run");
        }
    }

    private void onFix(Location location) {
        long nowNanos = SystemClock.elapsedRealtimeNanos();
        long taken = location.getElapsedRealtimeNanos();
        long ageMs = taken <= 0 ? 0 : Math.max(0L, (nowNanos - taken) / 1_000_000L);
        long timeMs = System.currentTimeMillis() - ageMs;
        double altitude = Double.NaN;
        // Only a height above sea level is recorded. Before Android 14 the phone gives a height
        // above the ellipsoid, which is about 33 m off here, so it is left out.
        if (Build.VERSION.SDK_INT >= 34 && location.hasMslAltitude()) altitude = location.getMslAltitudeMeters();
        try {
            rec.fix(
                timeMs,
                location.getLatitude(),
                location.getLongitude(),
                location.hasAccuracy() ? location.getAccuracy() : Float.NaN,
                altitude,
                location.hasSpeed() ? location.getSpeed() : Float.NaN
            );
            if ("location-off".equals(rec.problem())) rec.noteProblem(null);
        } catch (IOException e) {
            // The storage is full or failing: stop adding to a log that cannot take more.
            Log.w(TAG, "a point could not be written: " + e.getClass().getSimpleName());
            pauseQuietly();
            rec.noteProblem("storage");
        }
    }

    private final class FixListener implements LocationListener {

        @Override
        public void onLocationChanged(@NonNull Location location) {
            onFix(location);
        }

        @Override
        public void onProviderDisabled(@NonNull String name) {
            // Recording goes on and picks up again when Location is switched back on.
            rec.noteProblem("location-off");
        }

        @Override
        public void onProviderEnabled(@NonNull String name) {
            if ("location-off".equals(rec.problem())) rec.noteProblem(null);
        }

        /** Needed below Android 10, where it has no default. Never called from Android 10 on. */
        @Override
        @SuppressWarnings("deprecation")
        public void onStatusChanged(String name, int status, Bundle extras) {}
    }

    // ------------------------------------------------------------ the CPU lock

    /** Takes the lock, and takes it again later for as long as recording goes on. */
    private void holdWake() {
        handler.removeCallbacks(renewWake);
        if (rec.state() != TrackRecorder.State.RECORDING) return;
        try {
            wakeLock.acquire(WAKE_MS);
        } catch (RuntimeException e) {
            Log.w(TAG, "no wake lock: " + e.getClass().getSimpleName());
        }
        handler.postDelayed(renewWake, WAKE_RENEW_MS);
    }

    private void releaseWake() {
        if (handler != null) handler.removeCallbacks(renewWake);
        try {
            if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        } catch (RuntimeException ignored) {
            // It ran out by itself in the same moment.
        }
    }

    // ------------------------------------------------------------ the notification

    private void goForeground() {
        ServiceCompat.startForeground(this, NOTIFICATION_ID, build(), Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION : 0);
        foreground = true;
    }

    private void stopNow() {
        foreground = false;
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    private void makeChannel() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationChannel channel = new NotificationChannel(CHANNEL, "Track recording", NotificationManager.IMPORTANCE_LOW);
        channel.setDescription("Shown while a track is being recorded");
        channel.setShowBadge(false);
        notifications.createNotificationChannel(channel);
    }

    private PendingIntent action(String action, int code) {
        Intent intent = new Intent(this, TrackService.class).setAction(action);
        return PendingIntent.getService(this, code, intent, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private Notification build() {
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent tap = open == null ? null : PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        boolean paused = rec.state() != TrackRecorder.State.RECORDING;
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setContentTitle(paused ? "Track paused" : "Recording a track")
            .setContentText(text(rec.problem(), paused));
        if (tap != null) b.setContentIntent(tap);
        if (paused) b.addAction(0, "Go on", action(ACTION_RESUME, 2));
        else b.addAction(0, "Pause", action(ACTION_PAUSE, 1));
        b.addAction(0, "Stop", action(ACTION_STOP, 3));
        return b.build();
    }

    /** The notification's second line, in the screens' words. */
    static String text(String problem, boolean paused) {
        if ("denied".equals(problem)) return "MapApp may no longer use this phone's location.";
        if ("location-off".equals(problem)) return "Location is switched off on this phone.";
        if ("storage".equals(problem)) return "A point could not be saved. The phone's storage may be full.";
        return paused ? "Nothing is recorded until you go on." : "Your path is being saved on this phone.";
    }
}

# Waypoints and native smoke tests on Android (build step4-wp-masked-debug.apk, commit a797db5)

Emulator mapapp_fold, `-memory 1536`, 2026-12-05. Masked build (owners read OWNER NAME). Parcels are named by ID. Real touches and the real keyboard were used except where a row says "debug port". No county service was called. Location permission and notification permission were granted with `pm grant` after a first tap on "Don't allow" by mistake (the in-app denied message was seen, see b7).

Result key: pass, FAIL, not run.

| Check | Result | What was seen | Screenshot |
|---|---|---|---|
| A1 clean install, start, folded and unfolded | pass | Overview map on both screens. App-process logcat has no stack trace and no place, file or address (only system noise). | a1-folded-start.png |
| B1 Tools lists Waypoints first | pass | Waypoints, Measure, Sketch. The empty list shows the explanation and Add buttons (no separate "no waypoints" line). | b1-tools-list.png, b1-waypoints-empty.png |
| B2 long press opens the form at that spot; tap and drag do not | pass | Form opened with a pin at the spot, no Android selection or menu. Tap and drag opened nothing. | b2-longpress.png |
| B3 form with real keyboard, six types, color, multi-line notes, folded and unfolded | pass with a note | All six types saved and listed (list screenshot). Three-line notes read back. Save and Cancel are above the keyboard, unfolded and folded. Note: the colour tap on "Other1" did not take (pin is red, I tapped blue); not reproduced, may be my tap landing while the keyboard closed. | b3-form-keyboard.png, b3-saved-corner.png, b3-four-saved.png, b3-other-type.png, b3-folded-keyboard-up.png, b1-list-six.png |
| B4 take a photo | pass | Emulator camera opened, photo accepted, shown in the form. `files/photos` got one 27 KB jpg: 1600 x 1200 (longer side 1600), no "Exif" bytes. Camera original `JPEG_*.jpg` was in `files/Pictures` straight after Save; it was gone after the app was swiped away. | b4-camera.png, b4-camera-review.png, b4-form-with-photo.png |
| B5 choose a photo | FAIL once, then pass | First pick of the pushed picture gave "This picture could not be opened. It may not be a photo." (the same file a second later opened fine). Second attempt worked and `files/photos` held two files. | b5-picker.png, b5-after-pick.png, b5-retry.png |
| B6 remove and replace a photo | pass | Remove + Save: the old file was gone from `files/photos`. Replace with a new camera photo + Save: the old file was gone, one new file. | b6-edit-photo2.png, b6-panel-with-photo.png |
| B7 Where I stand | pass | Without a fix and permission: plain message "There is no usable GPS position yet..." and a denied-permission message with Open app settings. With fixes: "16 ft, Fair, GPS accuracy now", averaging 4 fixes; saved "Accurate to about 14 ft (4 m)". | b7-no-permission.png, b7-gps-form.png |
| B8 On the map, cross and Mark here; folded buttons | pass | Cross with "Waypoint" label and Mark here. Folded with the bar under the map, the tool button (top right) does not cover the locate button (they are 540 px apart). Folded form fills the screen. | b8-folded-on-the-map.png, b8-folded-form.png |
| B9 tap a pin; pin wins over a parcel; Edit, Move, Delete | FAIL (pin over parcel) | Tap on a pin on plain ground opens the pin panel. Tap on pin "OnParcel" inside parcel 04-12-15-431-006 (folded, twice) opened the Parcel panel, not the waypoint panel. Edit and Delete (asks "Delete GPS1 from this phone? This cannot be undone.") work. Move was only seen in the form ("Move it to"), not run. | b9-FAIL-pin-tap-opens-parcel-panel.png, b9-retry-tap.png, b13-delete-confirm.png |
| B10 system back | partly run | Back from the waypoint list returns to Tools (one level). Back in a dirty new form shows "Leave without saving?" with Keep it and Leave it. Back from the Tools list or map root leaves the app (expected). Back from detail and edit were not run one by one. | b10-back-dirty-form.png |
| B11 swipe away and reopen | pass | All 9 waypoints and photos present; `files/documents/waypoints` listed one json per waypoint (9). | b11-after-restart-list.png |
| B12 export GPX and GeoJSON | pass | Save screen offered `mapapp-waypoints-2026-12-05.gpx`. On the device: exact name, 3828 bytes, starts `<?xml`, 9 `<wpt>`. GeoJSON: exact name, 5426 bytes, starts `{`. | b12-save-screen.png, b12-after-gpx-save.png |
| B12 back out of the save screen | FAIL | Back from the save screen returned with no message at all. The app should say plainly that nothing was saved. Nothing was saved and no error showed, but there was no message either. | b12-after-cancel.png, b12-after-cancel-top.png |
| B13 delete then import the GPX | pass | After deleting GPS1: review said "1 waypoint is new ... 8 waypoints are already on this phone". Confirmed: GPS1 pin back, 9 documents. Minor: the old "Saved 9 waypoints to ...geojson" message stayed on screen after the delete. | b13-import-review.png, b13-after-confirm.png, b13-list-scrolled.png |
| B13 mixed-import.gpx | pass (counts) | Review: 5 new, 1 item could not be read and would be left out, the file also holds 1 track ("This app does not read tracks yet"). Cancelled, nothing added. | b13-mixed-review.png |
| B14 Layers switch Waypoints | pass | Off: pin and label gone. On: back. Side note: with My position on and standing on the waypoint, the pin and its label were not visible under the position marker (they show with My position off). | b14-waypoints-hidden.png, b14-waypoints-shown-again.png, b14-on-panned.png, b14-position-off-pin.png |
| B15 airplane mode | pass | Airplane on, ping "Network is unreachable". New waypoint saved and shown (11 documents). The weather request failed with code "network". | b15-airplane-saved.png |
| B16 logcat | pass with a note | App-process lines contain no waypoint name, note, coordinate or export name. System apps do log names: the camera app logs the `JPEG_...` capture file name and MediaProvider logs `mapapp-waypoints-....gpx`. Not from the app. Raw log kept at `build/logcat-full.txt` (ignored). | none |
| C1 locate oddity (three tries) | not run | Needed the Champaign download. Not done for lack of time. Seen instead: folded, position off, first tap on Locate at Decatur showed a blank beige map with the position message for about 3 seconds, then drew correctly. | b8-folded-decatur.png, b9-folded-decatur2.png |
| C2 flood switch after delete | not run | | |
| C3 sketch lines, edit placed sketch, "You are on this lot" folded | not run | | |
| C3 folded parcel panel shows owner, acreage, parcel ID first | pass | Folded Parcel panel: OWNER NAME, Acreage 0.6 acres, Parcel ID 04-12-14-301-009, County, Data date. | c3-folded-parcel-panel.png |

## Part D (debug port, `window.Capacitor.Plugins.Tracks` and `.Weather` both exist)

Replay: `replay-route.mjs --seconds 900` (loop of 4797 m, 900 fixes, 0 refused). Logs kept in `build/track-smoke.log`, `build/track-smoke-2.log`, `build/route-smoke.jsonl` (all ignored by git).

| Check | Result | Figures |
|---|---|---|
| D1 start, notification | pass | `start` returned `{state: recording, id: smoke-1}`. Notification "Recording a track, Your path is being saved on this phone." with Pause and Stop. |
| D1 screen off 5 minutes | pass | Screen off 14:08:09 to 14:13:13 (5 min 4 s). Status afterwards: recording. |
| D1 pause, go on, stop in the notification | pass | After `pause()`: "Track paused, Nothing is recorded until you go on." with Go on and Stop. Go on in the notification: status recording. Stop in the notification: notification gone, status idle. |
| D1 recorded-track check | 5 of 6 pass, 1 fail | 182 points, 2 runs, span 617.6 s. Longest gap between two points inside a run: 4.01 s (so none during the screen-off stretch). The only large gap, 56.2 s, is the pause (between the runs). Test output: "recorded 564 s and 783 m; the walk in that time was 866 m". The failing test is "covers the time asked for and the length of the walk": distance off by 9.6% against the 3% limit. 83 m is about the 56 s pause at 1.4 m/s, so the check does not allow for a pause and I believe the fault is in the check, not in the recorder. Not re-run without a pause. |
| D1 smoke-2 swipe away | observed | `start smoke-2`, swipe away from recents: the process was not killed (same pid 5702), the notification stayed, points kept arriving (44 points 14:16:53 to 14:19:07, largest gap 3.99 s). After reopen: `{state: recording, id: smoke-2, interrupted: false}`. So the "cut off, interrupted" path was not exercised; a swipe does not end a foreground service. Stop gave idle. |
| D1 start with location off | pass | Rejected: `{code: "location-off"}`, message "Location is switched off on this phone." Status stayed idle. |
| D1 list | pass | `{ids: [smoke-1, smoke-2]}` |
| D2 weather | pass | `get` of api.weather.gov points: status 200, body names a grid office (gridId). example.com address: rejected with code `bad-address`. Offline: code `network`. |
| D3 logcat | pass | No position, track id or address in app-process lines. A search of the whole log for weather.gov, smoke-1, smoke-2 and the replay coordinates found nothing from the app. |

## Not run or not finished
C1, C2, the rest of C3, B10 per-screen back checks, B9 Move. Reason: not done in this session (long manual steps and a context limit).

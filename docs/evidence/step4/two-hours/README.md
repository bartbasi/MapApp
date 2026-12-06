# Two-hour track check (build step4-b-masked-debug.apk, commit bd7d4e8)

Emulator mapapp_fold, `-memory 1536`, 2026-12-05, folded screen, serial emulator-5554 on every adb command. Masked build. Parcels named by ID only. No network used. Pulled files are in `build/` (ignored by git): `track-2h.log`, `route-2h.jsonl`, `replay-2h.log`, `samples-2h.txt`, `check-2h.out`, `logcat-2h-after.txt`.

## Result

1. "A two-hour replayed route with the screen off produces one continuous track with no gaps": **PASS**. 1 run, 2,289 points, longest time between two points 5.0 s, furthest point 0.2 m from the route sent, recorded 7,338 s and 10,232 m against 10,236 m walked. Screen was Asleep from 16:14:44 to 18:16:21 (2 h 01 min 37 s), the rest of the 2 h 02 min recording was with the screen on.
2. "A GPX file exported from the app imports back with every waypoint and track intact": **FAIL, not testable**. The app crashes when it saves the two-hour track to a file (twice). No GPX was written (0-byte file), so import was not run.
3. Extra finding: "Show on the map" does not fit the whole loop (see below).

## Timeline

- 16:10 install, 16:11 location granted, notifications granted at 16:12 (both through dialogs, looked at first).
- Waypoints: "StandHere" (Where I stand, Corner or marker, pink, no note, 39.899998, -88.930000, accuracy 15 ft) and "LongPress" (long press, Tree stand, orange, note "tree by the road", 39.899387, -88.930374).
- Recheck of the hide fix (ShortTest, 27 points): Hide on the map, line gone at once with the panel open (`p1-s-hidden.png`); Show on the map again, line back (`p1-t-shown.png`). PASS. Track deleted afterwards, list empty (`p1-v.png`).
- Walk started 16:14:16 (command `node app/scripts/replay-route.mjs --serial emulator-5554 --seconds 7320 --out build/route-2h.jsonl`), recording started 16:14:22 (6 s later), notification and bar seen (`p2-bar.png`, `p2-notif.png`), screen off 16:14:44 (`mWakefulness=Asleep`). Walk ended 18:16:16 ("Done: 7320 fixes over 7319 s, 0 refused"). Screen on 18:16:2x.
- I started the walk with a plain shell background job, not the harness background command, so I polled by clock instead of being notified.

## Table from 2.4 (adb only, screen never woken; log `mxayzovj-1e355p1c232k.log`; extra samples every 25 s for 25 min are in `build/samples-2h.txt`, 68 rows, the count never stayed flat or fell)

| Time | Lines in log | mWakefulness | Doze (deep) |
|---|---|---|---|
| 16:14:44 | 9 | Asleep | INACTIVE |
| 16:18:17 | 74 | Asleep | INACTIVE |
| 16:45:18 | 581 | Asleep | INACTIVE |
| 17:12:07 | 1,085 | Asleep | INACTIVE |
| 17:37:21 | 1,557 | Asleep | INACTIVE |
| 18:03:28 | 2,049 | Asleep | INACTIVE |
| 18:16:21 | 2,291 | Asleep | INACTIVE |

Growth about 0.31 lines a second (one every 3.2 s). Doze never began (the emulator is charging). So this run did not exercise Doze; a phone on battery might behave differently. No stall, so no TrackService dump was needed.

## Wake and stop (2.5, 2.6)

- On waking, before touching anything, the bar read Recording, 2:02:08, 6.4 mi (`p2-wake.png`). Stop asked first (`p2-stopask.png`), named "Two hours" (`p2-name.png`).
- Panel: 6.4 mi (10.2 km), 2 h 02 min of recording, recorded 4:14 PM to 6:16 PM, 2,289 points (`p2-panel.png`).
- Show on the map: **FAIL**. The view (`p2-showmap.png`, `p2-showmap2.png`, `p2-showmap3.png`, same view each time, also after a second tap) shows the loop's left edge in the middle of the screen and the right side of the loop off the screen. The loop is about 1.6 km by 0.8 km; the view shows about 0.8 km of it across. The whole loop is not in view.

## Check output (3.2), every line

```
runs 1, points 2289, fixes sent 7320
longest time between two points: 5.0 s, at 2026-12-05T22:51:08.127Z
first point 5.1 s after the first fix sent; last point 1.6 s before the last fix sent
furthest a point lies from the route sent: 0.2 m
recorded 7338 s and 10232 m; the walk in that time was 10236 m
Test Files 1 passed (1), Tests 6 passed (6)
```
No test failed. The recording began 5.1 s after the first fix and covered 7,338 s, more than 7,200 s.

## Part 4

4.1 From the screens: waypoints as above. Track: name "Two hours", colour blue, 6.4 mi (10.2 km), 2 h 02 min, 2,289 points, recorded 4:14 PM to 6:16 PM.

4.2 FAIL. Waypoints, Save to a file, GPX file, then SAVE in the Android picker: the app crashed at 18:18:28 (`p4-saved.png` shows the home screen) and left `mapapp-waypoints-and-tracks-2026-12-05 (1).gpx` at 0 bytes in Downloads. Second try, from the track's own panel "Save to a file (GPX)": the app crashed again at 18:19:29 as the picker opened (`p4-trk-picker.png`, "MapApp keeps stopping"). Both crashes in `build/logcat-2h-after.txt`:
`FATAL EXCEPTION: main ... TransactionTooLargeException: data parcel size 1057876 bytes` (second: 1053672), with Bundle stats `capacitorLastPluginCallOptions [size=526952]` and `capacitorLastPluginCallBundle ... _json [size=526952]`. The whole GPX text (about 525 KB) is kept in the activity's saved state while the file picker is on screen, and Android refuses a saved state over about 1 MB. The earlier 143-point track (16 KB file) was fine. The track data on the phone was not harmed (log intact, 2,289 points).
4.3 to 4.6: not run, because there is no exported file. I did not hand-build a GPX, since that would test the importer only, not the app's export.

## Failures to hand to a developer

1. Export of a long track crashes the app. Steps: record or import a track of about 2,000 points (this one: 2,289 points, 2 h walk), Tools, Waypoints, Save to a file, GPX file, SAVE (or Tracks, the track, Save to a file (GPX)). Result: process dies with TransactionTooLargeException, 0-byte file left. Cause in the log: the plugin call options (the full file text, about 525 KB, held twice in the saved state, 1.05 MB) go into the activity's saved-state Bundle when the picker takes the foreground. Fix direction: do not pass the text through the plugin call options that Capacitor stores (write to a temp file in the app's storage and pass its path, or write from native), or keep the call out of saved state. A 0-byte file is also left behind.
2. "Show on the map" for the two-hour track does not fit the whole loop. Steps: Tools, Tracks, Two hours, Show on the map. The view is centred wrongly (loop's left edge near screen centre, right side cut off). The short ShortTest track and the 143-point track from the last session fitted; this one is a rectangle wider than tall.

## Left behind

Emulator shut down and confirmed gone. Emulator Downloads holds a 0-byte file from the crash. Nothing pushed.

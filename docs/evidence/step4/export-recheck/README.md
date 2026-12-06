# Export and read-back recheck (build step4-c-masked-debug.apk, commit 8b5102e)

Emulator mapapp_fold, `-memory 1536`, serial emulator-5554 on every adb command, 2026-12-05. Masked build (owner names read OWNER NAME; parcels named by ID only). Installed with `install -r`: the track "Two hours" (2,289 points) and both waypoints were still there. The real phone was not touched. Network use: only the app's own taps (Offline maps list and Macon download from GitHub, one wind forecast attempt in airplane mode that failed offline).

Pulled files are in `build/` (ignored by git): `track-2h-before.log`, `track-2h-readback.log`, `export-2h.gpx`, `export-2h-track.gpx`, `export-2h.geojson`.

## Result

Part A (export): all pass. Part B (read back): all pass. C1 folded: partial fail (the top of the loop is under the "Only a rough map here" card). Everything else passes except where noted (C4 pin partly under the card, D7 no switch to read). Details below.

## A. Export

- Before log matched last session: `track-2h-before.log` is byte-identical to `track-2h.log` (121,364 bytes).
- A1 Waypoints, Save to a file, GPX file: PASS. Saved "2 waypoints and 1 track". File `mapapp-waypoints-and-tracks-2026-12-05 (2).gpx` (the app's default name was taken, Android added a number), 245,005 bytes, 2 `<wpt`, 2,289 `<trkpt`. Screens: `a1-picker.png`, `a1-msg.png` (the saved line; `a1-saved.png` is the panel before scrolling).
- A2 Track panel, Save to a file (GPX): PASS. `mapapp-track-2026-12-05.gpx`, 244,141 bytes, 2,289 `<trkpt`. `a2-saved.png`, `a2-picker.png`.
- A3 GeoJSON: PASS. 231,728 bytes, 2 Point features and 1 MultiLineString. `a3-msg.png`.
- A4 Cancel: PASS. Backed out of the picker: the track panel said "The save screen was closed, so no file was saved." (`a4-cancelled.png`). No new file in Downloads. The next save (A2) worked at once.
- A5 `cache/out/` after all saves: PASS, folder exists and is empty (no `export.pending`).
- Logcat during A1 to A3: no FATAL from the app. The only `TransactionTooLargeException` text in logcat is a system NullBinder info line (RECOMMEND_NETWORKS, uid 1000) at 18:38, 18:45. Not the app.
- A6 Downloads at the end: the old 0-byte `mapapp-waypoints-and-tracks-2026-12-05 (1).gpx` is still there (left alone), plus mapapp-track-2026-12-05.gpx 244,141; mapapp-waypoints-and-tracks-2026-12-05 (2).gpx 245,005; mapapp-waypoints-and-tracks-2026-12-05.geojson 231,728; and the older files (16,244; 5,426; 3,828; 1,948 bytes).

## B. Read back

B1 before (from the screens): StandHere, Corner or marker, pink, no note, 39.899998, -88.930000, accuracy 15 ft (5 m), "Taken from the phone's GPS", added Dec 5, 2026. LongPress, Tree stand, orange, note "tree by the road", 39.899387, -88.930374, "Marked on the map", added Dec 5, 2026. Track "Two hours", blue, 6.4 mi (10.2 km), 2 h 02 min, "Recorded December 5, 2026, 4:14 PM to 6:16 PM", 2,289 points. Screens `b1-*.png`.
- B2 PASS. Deleted both waypoints and the track; Waypoints and Tracks lists empty (`b2-wp-empty.png`, `b2-tracks-empty.png`, `files/tracks` empty).
- B3 PASS. Import screen: "2 waypoints are new to this phone and would be added. 1 track is new to this phone and would be added." Took it: "Added 2 waypoints. Added 1 track." (`b3-import.png`, `b3-done.png`).
- B4 PASS. Same name, type, colour, notes and positions for both waypoints (accuracy line, source line and added date also came back). Track: same name, blue, 6.4 mi (10.2 km), 2 h 02 min, 2,289 points, "Recorded December 5, 2026, 4:14 PM to 6:16 PM" (not "Read from a file"). `b4-*.png`. The list order changed (StandHere now before LongPress).
- B5 PASS. Script compared `track-2h-before.log` and `track-2h-readback.log`: 2,289 P lines in each; 0 points differ in time, latitude or longitude (largest difference 0). Same track id, same S and E lines. Accuracy and speed read `-` after import (before: 5.0 and 0.00). Altitude: identical for all 2,289 points (32.8 in the first rows).
- B6 PASS. Reading the same file again: "This file would not change your waypoints and tracks. 2 waypoints are already on this phone ... 1 track is already on this phone ..." and only a "Back to the list" button. `b6-reread.png`.
- B7 PASS. One unbroken rectangular loop on the map after import. `b7-loop.png`.

## C. Show on the map (fixes sent with `adb emu geo fix` every 1.5 s around 39.9025, -88.925, jittered a few metres so the emulator reports each one)

- C1 folded: PARTIAL FAIL. Followed first (locate button dark). After Show on the map: the view stays put (3 s and 19 s shots are identical, `c1-showmap-folded-3s.png`, `c1-showmap-folded-19s.png`), and the locate button is white (not following; seen with the sheet closed in `c1-closed-sheet.png`). But the loop's top edge is under the "Only a rough map here" card: only the left and right edges can be seen going up behind the card, the top edge is not visible anywhere. The right edge sits at the left edge of the button column (not under it). So "whole loop in the clear part" fails on the folded screen.
- C2 unfolded: PASS. Whole loop clear of the card (top edge below the card), the button column (right edge about 25 px left of it) and the parcel card; view unchanged after 14 s; locate button white. `c2-showmap-unfolded-3s.png`, `c2-showmap-unfolded-17s.png`.
- C3 PASS (folded). Tap on locate: button dark, view centred on the position again. `c3-follow-again-folded.png`.
- C4 PARTIAL. LongPress (575 m away) from its panel, Show on the map: following ended (locate button white in `c4-closed.png`), view stable 3 s and 13 s later. But the pin itself sits under the "Only a rough map here" card; only its label "LongPress" shows just below the card edge. Folded.
- C5 PASS. Made a waypoint with "Where I stand" while following; after Save and 8 s the marker is still centred and the locate button is still dark (`c5-after-save.png`, `c5-closed.png`).

## D

- D1 PASS. Airplane mode on (`settings airplane_mode_on` 1, ping "Network is unreachable", status bar shows the plane). Wind, first-use consent, Get the forecast: "No connection, so the forecast could not be fetched." in a red box above the button (`d1-failure-line.png`). Closing and reopening the panel: line gone (`d1-reopened.png`). Airplane mode off afterwards. Note: the first tap on "Get the forecast" in the consent box did nothing; a second tap worked (I used adb taps; may be a tap-timing effect, not retested).
- D2 PASS. Recorded 22 s, `am force-stop`, reopened: bar "Recording was cut off. The track is paused." with Go on, Stop, Tracks (`d2-after-restart.png`). Went on, stopped, saved. Track panel says: "The phone closed the app once during this recording, and recording went on afterwards. A few seconds may be missing where the line has a gap." (`d2-panel.png`). The distances shown for my test tracks (10.6 mi, 43 mi) are wrong because two of my fix scripts overlapped and jumped the position; not a product fault.
- D3 PASS. Recording, Home, notification shade, expanded the MapApp notification and pressed Stop. Open the app: the track is in the list, panel says "Recorded December 5, 2026, 6:50 PM to 6:51 PM", no recording bar (`d3-notif.png`, `d3-after-stop.png`, `d3-app.png`, `d3-panel.png`). The notification offers Pause and Stop only after expanding it.
- D4 PASS. Took a picture with the emulator camera. While the app said "Preparing the photo" the original was in `/sdcard/Android/data/io.github.bartbasi.mapapp/files/Pictures/` (72,310 bytes). After Save the folder was empty; the copy is in the app's `files/photos/`. `d4-camera.png`, `d4-confirm.png`, `d4-saved.png`.
- D5 PASS. Folded, "Only a rough map here" card showing, Measure tool open: the card is a compact bar at the left (x 32 to 611); the button column on the right is clear (`d5-measure-folded.png`).
- D6 Sources and licenses, "What leaves the phone", word for word:
  - "The app has no account, no advertising, no analytics and no crash reporting. Your waypoints, tracks, photos and sketches stay on this phone, unless you save them to a file yourself."
  - "Two kinds of request do leave the phone. Each one shows the server that answers it something:"
  - Map downloads: Goes to "GitHub, where the map files are kept". It sees "The phone's network address, and which county or area is downloaded." When "When you open Offline maps, to read the list of maps on offer, and when you size or start a download."
  - Wind forecast: Goes to "The National Weather Service". It sees "The waypoint's place, rounded to about half a mile, and the phone's network address." When "Only when you tap to get a forecast."
  - Screenshot `d6-sources-end.png`. Below it is a "Diagnostics" button, not opened.
- D7 PASS with a caveat. Offline maps, Macon County with Flood zones ticked, total 7.2 MB, downloaded ("All of these are on this phone."). Layers: Flood zones switch turned on, flood shading on the map (`d7-flood-on.png`). Deleted the download (`d7-deleted.png`). Layers afterwards: no Flood zones row at all (only "Public land is not installed."), and the map shows no flood shading (`d7-layers-after.png`). So the layer is off, but there is no switch to read.

## Not checked

Fold/unfold during a recording; C4 and C5 unfolded; C1 with the sheet's own height varied; the Diagnostics screen; the wind forecast with a network (only the offline failure).

## State left behind

Test tracks and test waypoints I made were deleted; the app holds "Two hours", StandHere and LongPress as before. Macon County download deleted. Downloads folder: see A6. Emulator shut down.

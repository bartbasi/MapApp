# Step 4 report: waypoints, tracks and wind

Written 2026-12-05. You said "go" that morning. This is the whole of the brief's Step 4, "Scouting and tracking".

## Result

**Waypoints, track recording and wind are built, and all three were seen working on the Android emulator.** They are not on your phone. Nothing from this step is pushed to GitHub.

- **Waypoints.** You drop a pin by a long press, by "Where I stand" or by a cross on the map. A waypoint has a type, a name, notes, a color and a photo. You can edit, move and delete it. Waypoints go out to a GPX or GeoJSON file and come back in.
- **Tracks.** You start, pause and stop a recording from a bar on the map. It goes on with the screen off. A saved track shows its distance and its time, and goes into the same file as the waypoints.
- **Wind.** A waypoint's panel gets the National Weather Service forecast when you tap. You mark the good wind directions for a spot on a compass, and each hour then reads Good, Poor or Not rated. The last forecast stays on the phone and shows its age.

**The brief's three checks:**

| Check | Result |
|---|---|
| A two-hour replayed route with the screen off produces one continuous track with no gaps | RUNNING when this was written. A ten-minute run with the screen off for five, and a second run with it off for three, each had no gap longer than 4 seconds. |
| A GPX file exported from the app imports back with every waypoint and track intact | Met on the emulator with 2 waypoints and one 7-minute track of 143 points: same name, color, distance, time and points after deleting and reading back. The same with the two-hour track is RUNNING. |
| Wind ratings are covered by unit tests, including directions that wrap past north | Met. 15 tests on the compass and the rating (`app/src/wind/wind.test.ts`), with every quarter degree from minus 720 to plus 720 rated against its compass point. |

**What I need from you** is at the end: five questions, three of them left from Step 4a.

## What is new for you

One more type of waypoint than the brief lists: **"Corner or marker"**, for a property corner or a surveyor's pin. It is the first choice in the list, because your own use is showing property (D34). The brief's five follow: trail camera, tree stand, parking, animal sighting, and "Other" with your own word.

The tools are in the Tools panel, in this order: Waypoints, Tracks, Measure, Sketch a lot. The Layers panel has a switch for waypoints and one for tracks.

## How each part works

### Waypoints

- **Three ways to place one.** A long press on the map. "Where I stand", which averages several GPS fixes and shows the accuracy. "On the map", with a cross you move the map under.
- **The photo is private.** It is kept in the app's own storage, never in the gallery. The app makes its own smaller copy of the picture, so nothing the camera wrote into the file stays, the place included. The camera's full-size original is removed. The app holds no camera permission and no storage permission: Android's own camera app takes the picture.
- **A pin wins the tap** over a sketch, a track, a parcel, a flood zone and public land.
- **Files.** "Save to a file" opens Android's own save screen, and the file goes where you choose. "Read from a file" shows what the file would do before anything is stored: how many are new, how many would be updated, how many are already here. Reading a file twice adds nothing. An import never deletes anything.
- **A photo does not travel in a file.** Neither format has a place for one. The screen says so.

### Tracks

- **Recording goes on with the screen off.** A notice stays at the top of the phone while it runs, with Pause and Stop. The app does not ask for permission to use your location in the background: the recording is started while the app is on screen, and Android lets it go on.
- **Which GPS fixes become points.** A fix rougher than 30 m is left out. After the first point, a fix counts when it is at least 3 m from the last point kept. So standing still adds almost nothing.
- **A pause is a gap.** The line on the map shows a gap, never a straight line across ground you did not walk. The time and the distance leave the pause out.
- **If Android ends the app during a recording,** the recording goes on by itself where Android restarts it. If the app was force-stopped, the track is found again, paused, and the app says the recording was cut off and offers "Go on" and "Stop".
- **Nothing is lost by ending the app.** Each point is written to the phone as it comes.

### Wind

- **Nothing is sent until you tap.** The first time, a note says what is sent: the waypoint's place rounded to about half a mile, and the phone's network address. Nothing else goes.
- **A wind is named for where it comes from.** The compass has sixteen points. The rating is "Not rated" when you have marked no direction, when the forecast gives no direction, or when the hour is calm. The app never guesses a rating.
- **A light wind is flagged.** Under about 3 miles an hour the row says the wind may wander.
- **"Now" is the forecast for this hour** at the waypoint, not a reading from a weather station. The nearest station can be 20 miles away.
- **Offline,** the last forecast shows with its age, and says so when it is old.

## What was checked, and where

- **Unit tests:** 1,596 pass in the web app, up from 1,307 before this step. 126 pass on the Android side, up from 89. The type check is clean.
- **A desktop browser,** both folds, map view and aerial view: every screen of the three tools. The screenshots are in `docs/evidence/step4/waypoints/`, `tracks/` and `wind/`.
- **The Android emulator,** masked builds, three sessions: `docs/evidence/step4/waypoints-android/`, `android-2/` and `two-hours/`.

Seen on Android:

- **Waypoints:** the long press, the form with the real keyboard, the camera (stored photo 1600 by 1200, no Exif data), choosing a photo five times out of five, replacing and removing a photo, "Where I stand", "On the map", Move, waypoints and photos still there after the app was swiped away, both file types saved with the right names, backing out of the save screen, reading a file back with the right counts, the Layers switch, airplane mode.
- **Tracks:** start, the bar and the notification, pause and "Go on" from the bar and from the notification with each following the other, three minutes with the screen off with the longest time between two points at 4.0 seconds, stop and naming, the list, the panel, a tap on the line over a parcel, the Layers switch, the export and the read-back, both ways of being cut off, and the refusal with Location switched off.
- **Wind:** the first-time note, "Not now" sending nothing, a real forecast, marking NW to NNE on the folded screen, four rows checked by hand against their directions, the saved forecast offline after a restart, and the Sources screen.
- **The log:** no place, name, track id or file name from the app in the phone's log.

## Faults found on the emulator, and what became of them

| Fault | Now |
|---|---|
| A pin inside a parcel lost the tap to the parcel, twice, in the first session | Not explained. It did not happen in a browser in 7 tries, nor on the emulator in 11 tries in the second session with a build that records what each tap found. No code was changed for it. The record stays in test builds. |
| Backing out of the save screen gave no message | Fixed, seen on Android. |
| "Choose a photo" failed once | Changed to read the file twice before giving up. Five of five on Android afterwards. |
| A pin vanished under the position marker | Fixed, seen on Android: the pin shows as a band of its color round the marker, its name below. |
| A "Saved ..." message stayed after the list changed | Fixed, seen in a browser. |
| A color picked by hand was lost, once | Not reproduced. No fault found in the code. Nothing changed. |
| A hidden track stayed on the map while its own panel was open | Fixed. Seen on Android in the two-hours session: RUNNING. |
| The "no connection" line for wind was out of sight from the button, and stayed after the connection came back | Fixed. Not yet seen in a browser or on Android. |

## Not proven

- **Nothing was seen on a real phone.** The emulator's camera, GPS and battery saving are stand-ins. A real phone's battery saving is the main risk for a long recording, and only your phone can show it.
- **The pin that lost the tap** is unexplained, as the table says.
- **The two wind fixes in the last row** have not been seen on a screen.
- **The hybrid view** was not looked at with tracks on it.
- **A track's height** is recorded only where the phone gives a height above sea level (Android 14 and later). Otherwise it is left out, because the other height Android gives is about 33 m off here.
- **A photo taken while the phone is very short of memory** may be lost if Android closes the app behind the camera. This is how a web page's camera button works on Android. I did not see it happen.

## Step 4a's loose ends

- **The empty map after the locate button** is explained in part. With the Champaign County map downloaded, the first locate in Urbana showed an empty map for 5 to 9 seconds on the emulator, and then drew. The "outside both counties" message did not come. So it is a slow first draw of a downloaded map, not a wrong position. I did not measure it on a phone and did not change it. If your phone shows an empty map after locate, count the seconds and tell me.
- **The flood switch after a delete** was still not seen on a screen. The tester ran out of time twice.
- **The buttons two abreast with a tool's bar under the map** were seen on Android, folded: the locate button is clear.
- **The sketch items** from the Step 4a list were not run again.

## Decisions I made without you

They are in `docs/DECISIONS.md` as D45 and D46. The ones you may care about:

1. **No database.** Waypoints are small files in the app's private storage, like sketches. A track's points are a file the recorder only adds lines to. Both meet the reason the first plan gave for a database: your data is never in the browser's storage, which a phone may clear.
2. **The "Corner or marker" type,** as above.
3. **Wind is fetched only on a tap,** never when a panel opens and never in the background.
4. **A calm hour is not rated.**
5. **The weather request names the app** and gives the link to the source code on GitHub, as the service asks. It carries nothing about the user.
6. **Tracks and waypoints share one export file.** A single track can also be saved on its own.
7. **One new permission line** in the app: recording location in a foreground service. No camera permission, no storage permission, no background location.

## What happens next

- Step 5 is the last step of Phase 1: the crop and woodland layers, the About screen, the README and a release build.
- Before that I would like one hour on your phone with you: a long press, a photo, a ten-minute track in your pocket, and one forecast.

## Questions for you

1. **Shall I install the Step 4 build on your phone?** It needs your word. It holds the Macon County parcel file with real names, like the builds before it, and must not be passed on.
2. **Shall I push this step to GitHub?** It is about 30 commits and about 250 screenshots, many showing Macon County property lines with owners hidden. I have pushed nothing since 2026-12-04.
3. **Macon County (from Step 4a):** what did the county grant you, who said it, and is any of it in writing? The county's posted license forbids passing its data on.
4. **Champaign County (from Step 4a):** what have you sent, and has anything come back?
5. **The release of 2026-12-04 and the pushes that day (from Step 4a):** did your "everything is approved" cover them?

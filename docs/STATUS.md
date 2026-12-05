# Status

Last updated: 2026-12-05, afternoon. Step 4 (waypoints, tracks, wind) is under way. The owner said "go" on 2026-12-05. Step 4a still waits for his answers. Nothing from 2026-12-05 is pushed.

## Step 4: where it stands on 2026-12-05 (read this first)

The owner's word: on 2026-12-05 he asked "what's next", was told the plan (an emulator session for Step 4a's loose ends, then Step 4 with waypoints first, tracks second, wind last) and answered "go". He did not answer the Step 4a questions. He did not say "install", so nothing was installed on his phone. All commits since c9a7c8a are local. Push them only with the step's report, or when he says so.

**Decisions recorded:** D45 (waypoints are documents, not a database; what a file carries) and D46 (a track's points are a log the native recorder writes by itself).

**Built and tested (web side, vitest: 1,529 pass, 10 skipped; type check clean):**

- Waypoints: the model (`app/src/waypoints/`), GPX and GeoJSON in and out with the app's own XML reader (`app/src/interchange/`), the import plan, and the screens and map layer (`app/src/ui/waypoints/`, `app/src/map/style/waypoints.ts`), built by the developer agent and seen in a desktop browser in both folds (`docs/evidence/step4/waypoints/README.md`). A waypoint also holds its good wind directions (`goodWinds`), which no screen sets yet.
- Photos and export files: `platform/photos.ts`, `platform/files-out.ts`, with Android plugins `UserPhotos` and `FilesOut`. The manifest has a file provider for camera captures and a `<queries>` entry. No camera or storage permission.
- Tracks, no screens yet: the point log (`app/src/tracks/track-log.ts`), figures, the track record and library, the recorder interface (`platform/tracks.ts`) with a memory stand-in for the browser, and on Android `TrackRecorder`, `TrackService` (foreground service of type location) and `TracksPlugin`. The manifest gains `FOREGROUND_SERVICE_LOCATION`.
- Wind, no screens yet: compass sectors, the rating, the forecast grid reader, the weather service client, the saved forecast and the wording (`app/src/wind/`), and the request through the shell (`WeatherPlugin`, the weather service's host only). In development the request passes through the development server.
- Android unit tests: 126 pass in 20 suites (`gradlew testDebugUnitTest`), 37 of them new.
- The two-hour track check has its tools: `app/scripts/replay-route.mjs` (emulator serials only) and `app/src/tracks/recorded-track.check.test.ts`, proved on made-up data.

**The first emulator session on Step 4 is done** (`docs/evidence/step4/waypoints-android/README.md`, build `build/step4-wp-masked-debug.apk`, commit a797db5, masked, `--no-hosted`):

- Seen working on Android: long press, the form with the real keyboard, the camera (stored photo 1600 x 1200, no Exif; the camera's original gone after a restart), choosing and replacing a photo, "Where I stand", "On the map", waypoints and photos kept after the app was swiped away, GPX and GeoJSON saved through Android's save screen with the right names, import with the right counts, the Layers switch, airplane mode, a quiet log.
- The native track recorder's first run, through the debug port: recording with the screen off for 5 minutes with no gap over 4.01 s, pause and "Go on" and "Stop" from the notification, a refusal with location off. The weather request answered 200 from the weather service and refused another host.
- **Faults found, being fixed by the developer agent:** a pin inside a parcel did not win the tap (the Parcel panel opened) with the position marker on a lot; backing out of the save screen gave no message; "Choose a photo" failed once and worked on the second try; a pin and its name vanish under the position marker; a stale "Saved ..." message; a colour picked by hand was lost once (not reproduced).
- **Not run:** the Step 4a loose ends C1 (locate with Champaign County installed) and C2 (flood switch after a delete), the sketch items, Move, and the "cut off" path of the recorder (swiping the app away does not end a process that holds a foreground service). One related sighting for C1: folded, position off, the first Locate at Decatur showed a blank map for about 3 seconds and then drew.

**Since that session (all seen in a desktop browser only, both folds):**

- The waypoint faults are fixed except the pin that lost the tap to a parcel, which did not happen in a browser in seven tries. The build now keeps the last 8 map taps and what each found: `__mapappTaps()` through the debug port (`__mapapp.taps()` in development). A hand-picked colour lost once: no fault found in the code, nothing changed.
- **Track screens are built** (`app/src/ui/tracks/`, `app/src/map/style/tracks.ts`, evidence `docs/evidence/step4/tracks/README.md`): start, the bar on the map with clock and distance, pause as a gap in the line, stop and name, the list, a track's panel, hide and show, tracks in the same export file as waypoints, and reading them back. An exported track carries its own record (id, colour, name, each run's start and end), so it comes back the same.
- **Wind screens are built** (`app/src/ui/wind/`, evidence `docs/evidence/step4/wind/README.md`): a Wind section in every waypoint's panel, nothing fetched without a tap, a first-time note about what is sent, the hours by day, a sixteen-point compass for good winds, ratings as a word and a mark, the saved forecast with its age, and "What leaves the phone" plus the weather service's credit on the Sources screen. A calm hour is not rated.
- Vitest: 1,596 pass, 10 skipped. Type check clean. Android unit tests: 126 pass (run before the screens were added; no Java has changed since).

**Running when this was written:** the tester's second emulator session on `build/step4-masked-debug.apk` (commit 6c96a56, masked, `--no-hosted`): the pin-over-parcel fault with the tap record, the waypoint fixes, tracks through the screens (with the cut-off case two ways), wind, and the Step 4a loose ends. Evidence will be in `docs/evidence/step4/android-2/`.

**Still to do for Step 4:**

1. Act on the second session's findings.
2. The brief's two-hour check on the emulator: `node app/scripts/replay-route.mjs --serial <emulator> --seconds 7320 --out build/route-2h.jsonl`, start a recording from the screens within a minute, screen off, stop after the replay ends, pull `files/tracks/<id>.log` with `run-as`, then `MAPAPP_TRACK_LOG=... MAPAPP_ROUTE_SENT=... npx vitest run src/tracks/recorded-track.check.test.ts`. Then export, delete, read the file back and compare the figures.
3. (Done: D21's table no longer lists a live parcel lookup.)
4. The step-reviewer's review, the report `docs/reports/step-4.md`, and a build for the owner's phone (he has not asked for an install).

**Cautions:**

- The Android assets folder is staged for the masked test build (`--no-hosted`, owners masked in the web build). A build for the owner's phone needs `npm run android:sync` again without the mask.
- A waypoint stored by a development browser before commit a797db5 lacks `goodWinds` and lists as unreadable. No build with waypoints has gone to the owner, so no real data is affected.
- The phone showed as authorised on 2026-12-05. Nothing was installed. `build/step4a-b-debug.apk` is still the newest build made for it.

## What happened on 2026-12-04

- **The owner pushed `main` himself** (`! git push origin main`), up to commit 5404efd. Everything of Step 4a is on GitHub, the 300 screenshots included. Lines below that say "Push nothing" or "the push is blocked" are history.
- **The Step 4a build is on his phone** (`build/step4a-debug.apk`, see step 3 of the finish list below). He has not yet said how it went.
- **The 89 Android unit tests pass on the merged code** (`gradlew testDebugUnitTest`, 14 suites, 0 failures).
- **The locate button defect is fixed** (commit 6e0fa21): on a screen 480 px tall or less and at least 360 px wide the map buttons go two abreast. Seen in a desktop browser at three sizes (`docs/evidence/step4/fixes/README.md`, last section). Not seen on Android.
- **Flood zones and the address search are downloads now (D44).** Release `data-2026-12-04` is on GitHub: ten files, 390,278,520 bytes, no parcel data. The six files of `data-2026-11-18` went out again unchanged, and that release stays up. `catalog/catalog.json` points at the new release. The address search is always included and always taken whole. Checked in tests, in a desktop browser against a test release on this laptop, and from this laptop against GitHub's servers (`docs/evidence/step4/release/README.md`). **Not seen on Android.**
- `node scripts/stage-archives.mjs --no-hosted` makes a build without the flood and address files, to test them as downloads. The default still bundles them, so the owner's phone has them without a new download.
- Vitest: 1,307 pass, 3 skipped. Type check clean. 38 pipeline tests pass.
- **The emulator pass on the finished code is done** (`docs/evidence/step4/final/README.md`, two passes by the tester). Build `build/step4a-final-masked-debug.apk` (commit 58e061f), then `build/step4a-final2-masked-debug.apk` (commit 1009b1c), both masked and staged with `--no-hosted`. Seen on Android: a quiet logcat; a download from GitHub with the two new layers (Macon County, 7.2 MB); the address search and flood zones from the downloaded copy; a picked area taking the whole address file; an address found in airplane mode; the map buttons two abreast with the keyboard up, unfolded; lot lengths; the measuring snap; the sketch tool end to end with a line the reader reports, the correction field above the keyboard when folded, and a sketch kept across a force-stop; Back on every panel.
- **The pass found one defect, now fixed** (commit 1009b1c): flood zones downloaded in a session drew on the map but did not answer a tap until the app was restarted. The second pass saw the fix on Android, and saw the zones stop answering after the download was deleted.
- **Not seen on Android on the finished code:** fixes 1, 5, 6, 7 and 9 of the fix round and part of fix 8; the sketch outline on the map after a restart; the buttons two abreast on the folded screen (the address sheet covers the map there).
- **One odd result, not reproduced:** in the first pass, folded, with the Champaign County map installed, a tap on the locate button after a new mock fix showed a blank map and the "outside both counties" message. The tester thinks position was off after a restart. On a clean install the locate button behaved correctly, folded and unfolded. To close it: restart, position off, install Champaign County, send a fix in Urbana, tap locate.
- **A newer phone build is ready and NOT installed:** `build/step4a-b-debug.apk` (commit d8a2abd, no mask, real owner names, flood and address files inside, 34,949,241 bytes, SHA-256 9ea1a50f...). It has this afternoon's fixes. It was not installed because the owner had not asked, and the phone showed "unauthorized". It must not be passed on. The Android assets folder is left staged for this kind of build.

- **The reviewer's second pass is done.** Verdict: ready after small fixes. The release is clean (no parcel data, digests match), D44 breaks nothing in older builds or downloads in flight, and the flood fix is the right one. Its findings, all acted on: the report was rewritten so its first section is today's state and the rest is marked as history; the report now says that the release and the later pushes were made on "everything is approved" without a second question, and asks the owner to confirm; a second locate-button case (folded, a tool's bar under the map) is fixed by going by the map's own height (`shortMap` in `App.svelte`), seen in a browser only; the flood switch is turned off when the last flood data is deleted, seen nowhere yet; a screenshot with snippets of the laptop's clipboard was removed (it stays in git history).
- **Known and left:** every download holds its own copy of the address file, and a build that bundles it downloads it again; the flood fix has no test; the locate oddity above is unexplained, and the owner's phone matches the case where it happened.
- **The owner's phone has this morning's build** (commit 96846ff): none of this afternoon's fixes. With the new catalog its Offline maps lists "Address search" and "Flood zones" as boxes to tick. Nobody has looked at that on a device.
- **Emulator sessions share the laptop's clipboard.** Clear it or turn sharing off before taking screenshots with the keyboard up.

**Still to do for Step 4a:** nothing but the owner's answers (the five questions at the end of the report's first section). The next emulator session should also see: the buttons two abreast with a tool's bar under the map, folded; the flood switch after a delete; and the locate case with Champaign County installed.

**Still waiting on the owner:** what Macon County granted him (D35), what he already sent Champaign County, the letters, and how the build on his phone behaved.

## Step 4a: where it stopped on 2026-12-03

The report is `docs/reports/step-4a.md`. Read it before anything else. The plan and checks are "Step 4a" in `docs/STEP_PLAN.md`.

**The Macon County finding rules everything (D35).** The county's website posts a license agreement that calls its GIS data copyrighted and forbids passing it, or products derived from it, outside the licensee's organization. The project has nothing in writing from the county. Until the owner answers question 1 of the report:

- Make no request to the Macon County parcel service. `pipeline/layers/parcels-services.json` has `il-macon` blocked. Do not run `pipeline/checks/parcels_sample.py`, `parcels_line_distance.py`, `parcels_requests.py` or `parcels_data.py` against the service.
- Push nothing. `main` is about 40 commits ahead of `origin/main` (8839088). The new evidence holds 300 screenshots, many showing Macon County parcel lines with owners masked.
- The Macon County data stays on this laptop and in test builds. The owner has been asked whether local work with it should go on. A second copy made for testing is under `data/standin/`.

**What is built** (all committed locally): lot line lengths and corner marks on a tapped parcel (D38); a measuring tool (D38, D42); a flood zone layer from FEMA (D40); an offline address search from Census address ranges (D39); a tool that sketches a lot from its deed or plat (D41); a store for the user's documents on Android (D42); the build of a county's parcel archive from files the county hands over (D36); a release-build check against parcel data.

**What was tested where.**

- Tester on the emulator, build `build/step4a-masked-debug.apk` (commit 4e8763b): lot lengths, measuring, flood zones, Step 2 and 3 regression in part, downloads from GitHub's real servers. `docs/evidence/step4/emulator/README.md`.
- Developer on the emulator, build `build/step4a-native-masked-debug.apk` (commit 6e087a7): the document store, the keyboard, cookies, and the address search and sketch screens in part. `docs/evidence/step4/native/README.md`.
- Desktop browser only: the fix round (merge 7fc1663) and the last small fixes (23c204e).
- **Not done: the full Vitest suite, JUnit, an Android build and an emulator pass on the merged code.** The suite was started twice after the merge and stopped both times because the laptop ran out of memory (other work on the machine, not this project). The type check on the merged code passed. Before the merge, 1,167 tests passed on the fix branch and 1,126 on the main tree, with 89 JUnit tests.

**The owner wrote "continue, everything is approved" on 2026-12-03.** Taken as: go on working with the Macon County data on this laptop; the flood and address layers may go into a data release; everything may be pushed; finish the step. Not taken as an answer to what Macon County granted him, which is still unknown, and not as an instruction to take anything down from GitHub.

**Done since:** the full suite passes on the merged code (1,290 tests, 3 skipped, `npx vitest run --maxWorkers=2`). The deed reader's silent misreadings are fixed with 99 test lines, and recent address searches moved to the document store (commit ce39978).

**Blocked:**

- **The push.** `git push origin main` was refused by the session's permission system ("Sensitive Information Leakage"). Do not work around it. The owner can run it himself. `main` is about 45 commits ahead of `origin/main` (8839088).
- **The data release with flood and address layers.** It needs `flood` and `addresses` added to `PUBLISHABLE` in `pipeline/publish.py`, a check that the area planner handles the single-zoom address archive, the download screens showing the two layers sensibly, and then the catalog pushed. Not started, since the catalog cannot be pushed.
- **Any Android build or emulator run.** A phone build was started and stopped by the harness because the machine was critically low on memory (about 1 GB available; other sessions on this machine are running Flutter tests). The harness says not to start it again unasked.

**To finish the step, when about 3 GB of memory is free and the owner says to try again:**

1. In `app/android/`: `gradlew testDebugUnitTest` with `JAVA_HOME` at `.tools/jdk-21.0.13+9`, then `gradlew --stop`.
2. Build masked (`VITE_MAPAPP_MASK_OWNERS=1`) and run a short emulator pass on the merged code: the address search with a result placed on the map, the sketch tool end to end including a pasted description with a line the reader reports, the fix round's nine fixes (`docs/evidence/step4/fixes/README.md`), the keyboard on the folded sketch correction field, the new wordings from commit ce39978, and that logcat is quiet with Capacitor's logging off. Start the emulator with `-memory 1536` and run nothing else heavy.
3. Done on 2026-12-04 at the owner's request: `build/step4a-debug.apk` (commit 96846ff, no mask, SHA-256 ad87029a...) was built and installed on his phone. It started without a crash and kept his three earlier downloads. It carries the overview map, the Macon County parcel file, and the flood and address layers of both counties, and must not be passed on. **His phone is the first device to run the finished code: the emulator pass in step 2 has still not been done.**
4. Ask the step-reviewer for a second pass on the report, then update the report.
5. Still open from the review: the locate button sliding under the Tools button with the keyboard up on the unfolded screen.

**Standing limits:** spend nothing, sign nothing, publish no parcel data, publish no new data release without the owner's word (as of 2026-12-04 the flood and address layers are published, see the top of this file; any further release needs his word again), make no request to the Champaign County consortium's closed services, and send no letter: the drafts in `docs/letters/2026-12-02-drafts.md` are for the owner.

**Run fewer jobs at once.** This stretch ran up to six agents and the laptop ran out of memory. One emulator or Gradle job, plus at most two light agents.

## Where the project stands

**Step 3 (offline downloads) is built, tested on the emulator three times, and reviewed twice.** The report is `docs/reports/step-3.md`. The design is D33. Its three checks pass on the emulator. Nothing in its downloads has run on a real phone.

**Step 3 is pushed** (the owner said yes on 2026-11-18, screenshots included).

**The first data release is published** (the owner said yes on 2026-11-18): GitHub release `data-2026-11-18`, six archives (base map, imagery, public land for each county), 382,678,011 bytes, no parcel data. `catalog/catalog.json` on `main` points the app at it. It was read back and tested from this laptop against GitHub's servers before the catalog was pushed (`docs/evidence/step3/hosted/README.md`). The Android downloader itself has not yet been seen downloading from GitHub. To publish new data: build, `publish.py stage <new tag>` in WSL, `publish.py upload <new tag> --yes-publish`, run `MAPAPP_CHECK_HOSTED=1 npx vitest run src/downloads/hosted-release.test.ts`, then commit and push the catalog. A tag is never reused. Publishing anything new needs the owner's word again.

**The steps are not the brief's order.** Step 2 was position and property lines (D26). Step 3 was offline downloads. See `docs/STEP_PLAN.md`.

**The location plugin was replaced** (D31, approved 2026-11-17). No closed library is left in the build. The owner checked it outdoors on his phone: the dot was "spot on", accuracy 1 m, a few seconds to the first fix. Nobody has walked across a known property line in Macon County.

**Macon County has property lines. Champaign County has none.** The Champaign County consortium's service needs a token and was not read. The owner wants Champaign County next. He has a plan and a draft email to the consortium (in the conversation of 2026-11-17, and described in the Step 3 report, question 4). The build takes about two hours once a file with outline, parcel ID, acreage and owner arrives. See `docs/research/county-parcel-terms.md`.

**Property lines are not a download.** A parcel archive reaches a phone only inside a build. The app refuses any parcel entry in a catalog (`app/src/downloads/catalog.ts`). No check yet stops a release build from carrying parcel data: that check must exist before Step 5.

## What exists

- `pipeline/`: one layer for one county per run, in WSL. Layers `basemap`, `aerial`, `publicland`, `parcels`, and the overview map (`layers/overview.sh`). `publish.py` stages archives and writes the catalog.
- `data/build/<county-id>/`: the built archives, and `data/build/overview/`. Not in git.
- `data/publish/data-2026-11-17-test/`: the six archives staged for the test server, catalog base `http://10.0.2.2:8765/dl/` (the emulator). `data/publish/phone-test/`: the same with base `http://localhost:8765/dl/` (a phone on the cable).
- `app/src/downloads/`: the extract planner, the download manager, the contract (`contract.ts`). `app/src/ui/downloads/`: the screens. `app/android/.../downloads/`: the native downloader and its foreground service. `app/android/.../location/`: the location plugin.
- At the end of Step 3: `npm run check` passed, Vitest passed with 602 tests and JUnit with 73. For the state after Step 4a see the top of this file.
- `build/step3-debug.apk`: real owner names, for the owner's phone, catalog on GitHub (the default). It is on his phone since 2026-11-18. `build/step3-cable-debug.apk`: the same with the catalog at `http://localhost:8765/catalog.json`, for downloads through the cable. `build/step3-masked-debug.apk`: masked, with the download test hook, catalog at `http://10.0.2.2:8765/catalog.json`. Both carry only the overview map and the Macon County parcel archive.
- Evidence: `docs/evidence/step3/` (`location`, `downloader`, `screens`, `emulator`, `review-fixes`).

## How to build and run

- Browser: in `app/`, `MAPAPP_ARCHIVES=../data/dev-step3 VITE_MAPAPP_CATALOG_URL=http://10.0.2.2:8765/catalog.json npx vite`, with the test server running. Add `?maskOwners` to mask owners and `?fakeDownloads` for the stand-in service that shows every state.
- Test server: `node app/scripts/release-test-server.mjs data/publish/data-2026-11-17-test --port 8765` (read its header for `--kbps`, `--expire`, `--drop-every`).
- Android: in `app/`, set `VITE_MAPAPP_CATALOG_URL` and, for a masked build, `VITE_MAPAPP_MASK_OWNERS=1`, then `npm run android:sync`. In `app/android/`, `gradlew assembleDebug` with `JAVA_HOME` at `.tools/jdk-21.0.13+9`, then `gradlew --stop`. Delete `app/android/app/build/outputs/apk` first if the staged archives changed, or the APK keeps dead space. `node scripts/stage-archives.mjs --all` bundles every archive as Step 2 did.
- **A phone on the cable can download from this laptop:** start the test server on `data/publish/phone-test`, run `adb -s <phone> reverse tcp:8765 tcp:8765`, and use `build/step3-debug.apk`.
- **Take every kept screenshot from a masked build.** Owner names of private people must not be in the repository.
- **Check the emulator's airplane mode at the start of a session** (`adb shell settings get global airplane_mode_on`). The emulator reports airplane mode on a few seconds before the network is really gone.
- The owner's phone is serial R3CWA0Q2JQP. Agents pass the emulator's serial on every adb command and never touch the phone.

## Waiting on the owner

1. **What he sees when he downloads on his phone.** This is the first run of the downloads on a real phone, and the Android downloader's first run against GitHub.
2. **Whether parcel data may be made public.** On 2026-11-18 he wrote that property lines are the point of the app and every user should see them. He has not yet said, by name, that the Macon County parcel file may be published. He was asked again in plain terms, with his own distinction put to him: the Macon file is the county's own file, fetched from the county's service. Until he answers, parcel data stays inside test builds only, and the app refuses it from a catalog.
3. **Champaign County.** He asked for other sources of the same public information. A research task is writing `docs/research/champaign-parcel-alternatives.md`. A draft email to the consortium is written (in the Step 3 conversation); his Gmail connection needed signing in again before it could be saved as a draft.
4. From Step 2: any condition a county put on its grant, the leaf-off imagery and hunting table requests, and whether 3 m is the right allowance (D28).

## Lesson from Step 1

Read a service's terms before the first request to it, not only the license of the data it serves. A free service with no sign-up can still say that use is acceptance. Record the terms in `docs/DATA_SOURCES.md` before the pipeline touches the service, and ask the owner if use means acceptance.

## Known defects and open risks

From Step 3 (the full list is in the Step 3 report):

- Nothing in the downloads has run on a real phone: the background service, a long download with the screen off, a real mobile network, gesture navigation, the keyboard on the cover screen.
- GitHub's real release files and redirect are untested.
- A release build's first step now stops if a parcel file is staged (Step 4a). A whole release build has not been run.
- A download waiting for Wi-Fi keeps its notification, and the waiting counts toward Android's six hours a day for this kind of service.
- The overview map has no minor roads. Outlines of downloads show only while the downloads panel is open.

From Step 2:

- **A phone's GPS and a county's parcel lines are both inexact.** The readout shows the GPS accuracy and says "on or near a property line" when the line is within the accuracy plus 3 m (D28). The 3 m is a judgement.
- **Step 2 on a real phone:** the owner checked the marker outdoors once (spot on, 1 m accuracy). Real GPS under trees, and a walk across a known property line, are still open.
- **The Macon County lines sit about 0.5 m east of the GPS frame** (D29). Not corrected.
- **On the folded screen an open parcel panel covers the readout card.** The marker and the striped line still show.
- **After "My position" is switched off and on, the marker takes 3 to 4 s to return.**
- **A stack of 101 parcels on one outline was not seen on screen**; 14 was. "Acreage not listed" is shown on Android only in the tap panel screenshot `t8_noacre_tap.png`.
- **Within 25 m inside the county outline, a place in no parcel reads "No property lines for this place yet"** (D32). Cautious, and wrong for a Macon County road on the line.
- A position's age is now counted from the fix's own time on Android (fixed with the new location plugin). The browser source still counts from arrival.
- **With accuracy unknown the poor-fix title still says "GPS is too weak to place you."**
- **`real-archive.test.ts` logs one side mismatch** between zoom 15 and zoom 16 at a point where two lines are within 0.05 m of the same distance. Not asserted.
- **The tapped parcel and a tapped public land site share one yellow outline.**
- **There are two distance formatters**, `position/messages.ts` (rounded, for the accuracy) and `parcels/format.ts` (exact, for the line). They give different text for the same distance.
- **Two harmless log lines on Android:** "Error injecting safe area CSS" at start, and the location plugin's "Location services are not enabled" when location is off.
- **The location plugin uses Google's fused location service when there is a network**, and the GPS provider directly when there is none. The app sends nothing.
- **Some agents' commits carry "Claude Opus 5.5" as co-author**, the model that wrote them. Left as is.
- **Aerial imagery is two years joined.** About a quarter of Champaign County and half of Macon County is 2023 imagery. The owner has seen it and chose to leave it.
- **Aerial imagery is at half detail** (1.2 m). Full detail needs about 50 GB of reading or the MrSID decoder.
- **Closed sites.** PAD-US lists state nature preserves as closed even where people may walk in. The app shows "do not enter or hunt" for every closed record, ahead of the manager's own note. Seven such records are in or at the two counties.
- **Poor source records:** four "Unnamed Property" records, one "City Park" record that covers several parks, seven Champaign County parks with no manager.
- **A site's credit is matched by name.** `sourcesForSite` in `app/src/map/public-land.ts` finds a site's dataset by a word in the source's name. Give each metadata source an id equal to the tile's `source` value when the next source is added.
- **A site's panel opens 500 ms after the tap**, to tell a tap from a double tap. The owner used the build and did not object.
- **The near-miss tap lookup and the double tap cancel have no unit test.** On a touch screen the engine swallows the second tap of a double tap, so the app cancels a waiting tap when a zoom starts (`map-view.ts`).
- **A selected site can sit under the base view switch** on the folded screen.
- **The "Frame test running" message covers the credit line** while the test runs.
- **Parking aisles are drawn as roads.** Creeks appear only from zoom 13. No night mode.
- **The launcher icon and start screen are the framework's stock art.** The app needs its own before release.
- **`app/scripts/make-standin-aerial.py` and `data/fixtures/aerial-standin`** were for design work before real imagery existed. They can go.
- **The links to hunting rules were not tested.**
- **No archive over 2 GB has been tested.** The largest is 215 MB.
- **GitHub release hosting is only lightly tested.** Checked at the start of Step 3.
- **LANDFIRE license not confirmed.** The oak hint is blocked until it is.
- **The Illinois 2025 leaf-off imagery** has no complete download route.
- **Backup rules.** The app has `allowBackup="false"` until Step 4 sets its backup rules deliberately (D9).
- **The laptop runs out of memory with the emulator open.** See CLAUDE.md.
- Two stray empty folders in the project root, `BASI\PADX` and `C:SERSBART`, are left for the owner to delete.

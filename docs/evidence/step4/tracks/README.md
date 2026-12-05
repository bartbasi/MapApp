# Step 4: the track screens

Taken on 2026-12-05 in a desktop browser (Chromium, through Playwright) from the development server, page `?maskOwners`, so every owner reads OWNER NAME. Parcels are named by ID only. No phone or emulator was used. Folded is 344 x 882 CSS pixels, unfolded 690 x 829; "keyboard up" is 344 x 430 and 690 x 420. Shots 01 to 25 and 28 were taken with `MAPAPP_ARCHIVES=../data/dev-step3` (rough base map only, so the "Only a rough map here" card shows); 26 and 27 with `../data/build`, which has the aerial imagery. In a browser the recorder is the one in memory (`MemoryTrackRecorder`), fed by the page with every fix. Every GPS position is a replayed walk (`window.__mapapp.position.walk`) along the lines of parcel 04-12-15-431-006 and the street beside it, played 1.5 to 3 times as fast as walking. Taps on the map were sent as touch events.

| File | What it shows |
|---|---|
| `tr-01-folded-tracks-empty.png` | Folded. Tools, Tracks: the browser note (a track is recorded only while the page is open, and not kept), Start recording, the explanation, Read from a file, and where saving to a file is. |
| `tr-02-folded-recording-panel.png` | Folded, recording: the line grows behind the marker, dashed (the track being recorded). In the list: the recording card (state, clock, distance, Pause, Stop) and the row marked "Recording". |
| `tr-03-folded-bar-paused.png` | Folded, panel closed, paused: the bar sits above the position readout and the locate button and covers neither. "Paused", the clock stopped at 0:46, Go on, Stop, Tracks. |
| `tr-04-folded-pause-gap.png` | Folded. A track of three runs (paused twice, and walked on while paused): three separate lines with gaps, no straight line across the ground walked while paused. Bar: 2:00, 947 ft. |
| `tr-06-folded-stop-question.png` | Folded. Stop asks first, in the bar: "Stop recording? The track is kept. You can name it next." Back (Escape) dismissed the question and recording went on. |
| `tr-07-folded-name-after-stop.png` | Folded. After Stop: the track's form opens, with the figures already saved (72 points, 289 m, 132 s of recording with the pauses left out). |
| `tr-08-folded-track-panel.png` | Folded. A track's panel after Save, then Show on the map: the track in orange with a white glow above the sheet; distance, time with pauses left out, the five actions, notes, when it was recorded, the number of points. |
| `tr-09-folded-list.png` | Folded. The list with one finished track: color swatch, name, distance and time. |
| `tr-10-folded-chip-with-measure.png` | Folded, recording with the measuring tool open: the bar becomes a chip (0:10, 83 ft) above the readout; the measuring bar is under the map. |
| `tr-11-folded-chip-with-waypoint-marking.png` | Folded, recording while a waypoint is marked on the map: the chip again, clear of the readout, the locate button and the cross. |
| `tr-12-folded-tap-track-over-parcel.png` | Folded. A touch on the track's line where it crosses parcel 04-12-14-301-008 opens the track, not the parcel. A touch on a waypoint pin that lies on a track opened the waypoint (tap log: waypoint and track both found, waypoint chosen). |
| `tr-13-folded-one-hidden-layers.png` | Folded. Layers with the new Tracks switch ("The 2 paths you recorded or read from a file."). One track hidden from its panel: only the other was drawn. The switch off drew none; on again drew the visible one. |
| `tr-14-folded-save-waypoints-and-tracks.png` | Folded. Waypoints, Save to a file: "Your 1 waypoint and 2 tracks, in one file of the kind you pick." |
| `tr-15-folded-read-back-all-here.png` | Folded. The GPX just saved, read back: 1 waypoint and 2 tracks already here, nothing to store. The GeoJSON, read from the Tracks list, said the same, and back returned to the Tracks list. |
| `tr-16-folded-empty-page-review.png` | Folded, a fresh browser profile with nothing stored, the same GPX read from the Tracks list: 1 waypoint new and 2 tracks new, "Add 1 waypoint and 2 tracks". |
| `tr-17-folded-empty-page-after-read.png` | Folded. After Add: "Added 1 waypoint. Added 2 tracks." Both tracks listed with their figures. Both were drawn on the map where they were recorded (checked from the map's drawn features). Reading the file a second time said all three were already here. |
| `tr-18-folded-keyboard-form.png` | 344 x 430 (keyboard up). The track's form with the notes box focused: the box, Save and Cancel in view. |
| `tr-19-unfolded-bar-recording.png` | Unfolded, recording, panel closed: the bar to the right, above the readout and the locate button. |
| `tr-20-unfolded-list-recording.png` | Unfolded. The Tracks panel beside the map while recording: the recording card, the list newest first with the mark on the one being recorded. The bar is not on the map while the panel shows it. |
| `tr-21-unfolded-chip-with-measure.png` | Unfolded, recording with the measuring tool beside the map: the chip, clear of the cross. (An earlier try kept the full bar here, and it covered the cross; fixed.) |
| `tr-22-unfolded-delete-question.png` | Unfolded. Delete asks first. After Delete the record and the log were both gone. The green line under the question was left over from the stop; it now goes when the form is left. |
| `tr-23-unfolded-track-panel.png` | Unfolded. A finished track's panel, its track drawn with the white glow. |
| `tr-24-unfolded-location-off.png` | Unfolded. The recorder made to refuse with `location-off`: the problem in words and Turn on my position. The record saved before the start was removed again (2 tracks before and after). |
| `tr-25-unfolded-cut-off.png` | Unfolded. The recorder made to answer `{state: paused, interrupted: true, problem: not-allowed}` at start-up: "Recording was cut off. The track is paused.", the problem in words, Go on and Stop. |
| `tr-26-folded-aerial.png` | Folded, aerial view: a finished track in orange, one in blue, and the one being recorded dashed, each on its dark casing, above the property lines. |
| `tr-27-unfolded-aerial.png` | Unfolded, aerial view: the same. |
| `tr-28-unfolded-keyboard-leave-question.png` | 690 x 420. Back in the form with a changed name: "Leave without saving?". Then back dismissed it, back asked again, Leave them returned to the panel, back went to the list, back closed the panel. |

Checked without a screenshot, from the page's state:
- Start: the record was saved, then the recorder started (one new record, recorder state `recording`).
- Pause and Go on: the log holds one run per stretch (40, 16 and 16 points); the time counts only the runs (132 s of 146 s).
- An exported GPX: 2 `<trk>` with 4 `<trkseg>` (one a run) and 96 `<trkpt>`, and the waypoint. The file name is `mapapp-waypoints-and-tracks-2026-12-05.gpx`.
- The app restarted (the page reloaded by the development server) while a track was recorded: the bar came back attached to it.

Not seen in a browser: the Android recorder (screen off, the notification and its buttons, a real refusal, a real cut-off recording), the Android save screen, the real keyboard, and the two-hour check. In a browser the points of a track are lost when the page reloads, while its record stays; such a track is listed with its figures but has no line.

# Step 4: waypoint screens and the waypoint map layer

Taken on 2026-12-05 in a desktop browser (Chromium, through Playwright) from the development server, page `?maskOwners`, so every owner reads OWNER NAME. Parcels are named by ID only. No phone or emulator was used. Folded is 344 x 882 CSS pixels, unfolded 690 x 829. Shots 01 to 03 were taken with `MAPAPP_ARCHIVES=../data/dev-step3` (rough base map only); the rest with `../data/build`, which has the aerial imagery. Every GPS position is a replayed position (`window.__mapapp.position.replay`), a person standing still with fixes scattered about 0.6 m and reported at 3.5 to 4.3 m. Photos are pictures drawn by the test in a canvas; no camera was used. The waypoints are test spots in Decatur, named by the tester.

| File | What it shows |
|---|---|
| `wp-01-longpress-form.png` | Folded. A long press on the map (mouse held 0.8 s): the form opens at once, type "Corner or marker" (the type picked last), its pink color. |
| `wp-02-form-photo.png` | Folded. The same form with a name, notes, and a 3000 x 2000 picture chosen: kept at 1600 x 1067. "Remove the photo" shows; the position says "Marked on the map." Save and Cancel stay at the foot. |
| `wp-03-saved-panel.png` | Folded, after Save: the waypoint's panel with "Saved.". Taken before a fix: the pin was left under the card at the top of the map. Since then Save brings the pin into view above the sheet (see 04). |
| `wp-04-tap-pin.png` | Folded. A tap on the pin over the property lines opens the waypoint, not the parcel. The ring marks the open waypoint; the name sits under the pin. |
| `wp-05-folded-map-pins.png` | Folded, map view. All eight colors and all six pictures, each with its name. |
| `wp-06-folded-aerial-pins.png` | Folded, aerial view. The same pins: the white and dark edges keep every color readable on the imagery; names in white with a dark halo. |
| `wp-07-folded-list.png` | Folded. The list, newest first, each row with its pin, name, what it is when that differs, and the distance and direction from the replayed position. |
| `wp-08-folded-list-files.png` | Folded. The foot of the list: "Save to a file" open with GPX and GeoJSON, the note that photos stay on the phone, and "Read from a file". |
| `wp-10-folded-import-geojson-all-here.png` | The GeoJSON export read straight back in: "8 waypoints are already on this phone". Nothing to store, only "Back to the list". |
| `wp-11-folded-import-mixed-review.png` | `mixed-import.gpx` (in this folder): 2 new (from another program), 1 updated, 1 already here, 1 newer on this phone, 1 item left out (no latitude), 1 track not read. Taken before a wording fix: the third line now ends "as it is" for one waypoint. |
| `wp-12-folded-import-done.png` | After "Add 2 and update 1": "Added 2 waypoints. Updated 1 waypoint." The updated one is renamed "Truck by the gate". |
| `wp-13-folded-gps-averaging.png` | Folded. "Where I stand": accuracy now 14 ft (Fair), "Averaging the last 8 good fixes, over 7 seconds: accurate to about 12 ft", button "Use the average of 8". The preview pin sits under the position marker. |
| `wp-14-folded-form-gps-position.png` | The form after using the average: coordinates from the average, type from the last one picked. |
| `wp-15-folded-mark-on-map.png` | Folded. "On the map": the cross with the preview pin under it, "Mark here" in the bar under the map. |
| `wp-16-folded-leave-without-saving.png` | Folded. A saved waypoint's photo replaced, then back (Escape): "Leave without saving?" at the top. In the store at that moment: the old photo and the new one. After Save, only the new one. |
| `wp-17-folded-move-on-map.png` | Folded. Edit, Move, On the map: the cross starts on the waypoint; the stored pin is hidden and the preview pin follows the cross. |
| `wp-18-folded-delete-question.png` | Folded. Delete asks first, in the panel, with Keep it. |
| `wp-19-folded-layers-hidden.png` | Folded. The Waypoints switch in Layers, off: no pins on the map ("The 10 spots you marked. Hiding them here does not delete them."). |
| `wp-20-unfolded-tools-panel.png` | Unfolded. The Tools panel with Waypoints listed first. |
| `wp-21-unfolded-list.png` | Unfolded. The list beside the map, with distances. |
| `wp-22-unfolded-view.png` | Unfolded. A waypoint's panel: photo, what it is, "474 ft (144 m) to the northeast of you.", Edit, Show on the map, Delete, notes, coordinates to six decimals, where the position came from, the day added. |
| `wp-23-unfolded-edit.png` | Unfolded. The edit form beside the map; the pin being edited shows with a ring. |
| `wp-24-unfolded-name-too-long.png` | Unfolded. A name 11 characters over 80: the field turns red, "11 characters too long. Shorten it to save.", Save is off. The color was changed to yellow and the pin on the map follows, with a dark picture. |
| `wp-25-folded-keyboard-notes.png` | 344 x 430 (the folded screen with a keyboard up): the notes box in view with Save and Cancel under it. |
| `wp-26-unfolded-aerial-gps-bar.png` | Unfolded, aerial view. The "Where I stand" bar beside the map. |
| `wp-27-folded-no-position.png` | Folded. Position off: "There is no usable GPS position yet." with "Turn on my position" and "On the map instead". |
| `wp-28-folded-save-failed.png` | Folded. The browser's storage made to fail on purpose: "The waypoint could not be saved on this phone. Your changes are still here. Try Save again." The stored waypoint was unchanged; Save after the storage came back stored it. |
| `wp-29-folded-photo-large.png` | Folded. The photo shown larger from the waypoint's panel; back returns to the panel. |
| `wp-30-folded-empty-not-kept.png` | Folded, `?noStore` (no document store): the empty list, the notice that waypoints are not kept, the two ways to add one, the long press hint, and only "Read from a file" (nothing to save). |
| `wp-31-folded-unreadable-last.png` | Folded. A stored document of a later version: listed last as "A waypoint that cannot be read", with Delete only. |

Checked without a screenshot, from the page's state:
- Exports: `mapapp-waypoints-2026-12-05.gpx` (8 `<wpt>`, each with the app's record in `<extensions>`) and `.geojson`; the GeoJSON read back as 8 already here (shot 10).
- A picture with an Exif segment holding the text "GPSLatitude ... SECRET-PLACE-MARK" was chosen: the stored JPEG (3,610 bytes) holds neither "Exif" nor that text.
- A photo taken in a new waypoint and then Cancel: the photo store went from 1 photo to 2 and back to 1.
- A file that is not a picture: "This picture could not be opened. It may not be a photo. Try another picture."
- A long press while measuring opens nothing; a short tap and a drag do not start a waypoint.
- The type rule: Parking gives blue, back to Corner gives pink; after picking orange by hand, changing the type keeps orange.

Not seen in a browser: the camera itself (`capture="environment"`), the Android save screen, the Android photo store, a long press with a real finger, and the real keyboard.

## Fixes after the emulator run (2026-12-05, afternoon)

Faults from `docs/evidence/step4/waypoints-android/README.md`, checked in a desktop browser (Chromium through Playwright, `MAPAPP_ARCHIVES=../data/dev-step3`, page `?maskOwners`, folded 344 x 882). Positions are replayed. Touches were sent as touch events through the browser's debugging protocol, with touch emulation on, and once also at the emulator's pixel ratio (3.14).

| Fault | Result | Screenshot |
|---|---|---|
| A pin over a parcel opened the Parcel panel (B9) | Not reproduced. A pin inside parcel 04-12-15-431-006 near its south line, the replayed position on the lot's north line, the readout card up, property lines on: 4 touches on the pin with no panel open and 3 with the Parcel panel already open (lengths drawn), at pixel ratio 1 and 3.14. Every one opened the waypoint. No fix was guessed. A tester can now read what the last 8 taps found: `__mapapp.taps()` in a development build, `__mapappTaps()` in a masked test build from the debug port. Each entry gives the tap's screen pixels and zoom, every pin and name found within reach with its distance, the waypoint chosen, and what the screen did ("opened waypoint ...", "opened details: parcel", and so on). It holds no place. | `wp-34-folded-touch-pin-over-parcel.png` |
| Backing out of the save screen said nothing (B12) | Fixed. The list now says "The save screen was closed, so no file was saved." Seen with the save made to answer "cancelled". | `wp-33-folded-save-screen-closed.png` |
| "Saved 9 waypoints to ..." stayed after a delete (B13) | Fixed. The line is kept with a count of the changes to the list, and goes at the next save, delete or import. Seen: export, add a waypoint, delete it: the line was gone. | none |
| "Choose a photo" failed once (B5) | Changed as asked, not seen on Android. The picked file is read into memory first, read once more after 400 ms if the first read fails, and decoded from the copy. Two failed reads say "The picture could not be read from the phone. Try choosing it again." A file that is not a picture still says "This picture could not be opened ...". | none |
| A pin and its name vanished under the position marker (B14) | Fixed in the style. The marker's empty square for labels hid the name, and the dot covered the pin's disc. Now a pin within 12 px of the dot is drawn with a radius of 17 instead of 11, so its color shows as a band round the marker, and the name of a pin within 30 px is moved just below the marker's square. The marker is unchanged and stays on top. | `wp-32-folded-standing-on-pin.png` |
| A hand-picked color did not take once ("Other1") | No order of taps loses it in the form's logic. Tested: color then type; "Other" then color then the word typed; another type and "Other" again; the same type tapped again. No change made. | none |

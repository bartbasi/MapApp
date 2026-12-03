# Step 4: sketching a lot from its deed or plat (the screens)

Screenshots of the development build in a desktop browser (Chromium, through Playwright), on 2026-12-03, with the archives in `data/build` (both counties' base map and imagery, Macon County's property lines). Every owner is masked (`?maskOwners`), so each one reads OWNER NAME. Parcels are named by ID only. In Urbana only a public park was sketched. Every GPS position is a replayed position (`window.__mapapp.position`), not a real fix.

Sizes: folded is 344 x 882 CSS pixels; unfolded is 690 x 829 and 736 x 613. **The phone's keyboard is simulated** by making the window about half as tall (344 x 441, 736 x 307). What the real keyboard does needs the phone.

## Agreement with the county's lines

| Sketch | How it was entered | How it was placed | Largest distance between the sketch and the county's outline |
|---|---|---|---|
| Parcel 04-12-14-106-003, a Decatur town lot | Four sides of their own: front 50, back 48, left and right 102 ft, a square front left corner (the app's own lot dimensions for this parcel) | GPS on the north-west corner (accuracy 2.5 m), second corner tapped on the map, snapped to the county's south-east corner | **0.17 m (0.56 ft)**; corner by corner 0, 0.20, 0.10 and 0.15 m |
| Parcel 08-06-22-200-003, a farm in Macon County | Four calls worked out from the county's four outer corners (true bearings to the second, ground distances to the hundredth of a foot) | GPS on the north-west corner (3 m), second corner snapped to the south-east corner | **0.045 m (0.15 ft)** with the second corner; 0.057 m with the first corner only |

Both were measured along the whole outline both ways (the sketch's sides against the county's, and back), in the browser, from the county's own outline in `data/cache` (geometry and ID only). **What this does and does not show.** The replayed GPS position sat exactly on the county's corner, and the farm's calls were made from the county's own corners. So the figures check the drawing and the placing, from typed sizes to lines on the map. They say nothing about a phone's GPS outdoors, or about a real deed against the county's tax map, which can disagree by meters.

## The screens

| File | What it shows |
|---|---|
| 01, 02 | The button column with one Tools button in place of Measure; the Tools panel with Measure and "Sketch a lot from its deed or plat". |
| 03 | The notice on first use: a sketch is not a survey; only a licensed land surveyor can determine where a property line is; "I understand". Shown once. |
| 04, 05 | The empty list and "New sketch"; the choice of kind (the lot's sizes, bearings and distances, a part of a section). |
| 06, 07, 07b | The sizes form: rectangle or four sides, the corner you will stand on (with the drawing, corner 1 where you stand), and whether the front line is pointed out on the map or typed. |
| 08 | Placing: "Which corner are you on?", the drawing, corner buttons 1 to 4, "I am standing on it" and "Mark it on the map", the notice in one line. |
| 09, 10 | Waiting for the GPS on the corner: 21 ft "Poor", then 8 ft "Good", with the bars of the last readings. |
| 11, 12 | Which way the front line runs; pointing on the map: the cross sits above the position card (the map's middle moves up), and the yellow ring shows where the point will snap. |
| 13 | The result of pointing: how far off the lines may be, and what pointing did. |
| 14 | The sketch on the county's lines: two cyan rails with the county's chartreuse line showing between them, the lengths in cyan pills, "Sketch: ..." in the middle, the ringed corner marked and the dashed ring at the spot pointed at. |
| 15, 15b, 15c | The sketch's panel: the notice, how far off, the four actions, direction, area, when and how it was placed, what was typed, the drawing and the key. |
| 16 | The list with one sketch: name, kind, size, day, and On map, Change, Place again, Delete. |
| 17, 18, 19 | A second corner: which corner; marking it on the map with the snap; the result: 112.7 ft by the sizes, 113.0 ft on the ground, 0.32 ft farther apart, not stretched. |
| 20, 21, 22 | The position marker walking along the sketch's north side in Map, Hybrid and Aerial; the marker is drawn above the sketch. |
| 23, 24, 24b, 45 | Typing a description; the keyboard simulated, folded and unfolded, with the text box kept in view. |
| 25, 25b | The read-back with a line it could not read ("Southerly" is a general direction), its place in the text, and "Fix this line". The closure and drawing wait until every line reads. |
| 26, 27, 27b | Correcting line 2 in place with N for S: the description does not close, and two lines could each explain it (parallel sides), so both are listed. |
| 28 | Corrected: it closes, 105.9 acres against the stated 106.4, which agrees. |
| 29 to 31 | The farm placed from one corner (56 ft uncertainty) and with a second corner (22 ft; 3,135 against 3,136 ft). |
| 32, 33 | Urbana, Carle Park's block: the front line set by walking 200 ft west along the sidewalk and using the position there. |
| 34, 35, 59 | The park's sketch in Hybrid and Map, folded and unfolded, with the marker walking the north side. The park's own outline (crimson) is the public land layer, drawn from a different source. |
| 36 to 39 | A part of a section: picked as "NW 1/4 of the SE 1/4", whose corners are marked, the four corners one by one with their names, and the result in Hybrid. **The two south corners were tapped one mile south of the road crossings, where there is no road:** they show the screens, not checked section corners. |
| 40 to 44 | Unfolded, 690 and 736: the list beside the map, the panel in Map and Hybrid, choosing the corner, marking on the map. |
| 46 | Folded in the middle of typing: the text and the screen are kept. |
| 47 | Back on a form with typed text: "Leave without saving?" with Keep it and Leave it. A second back keeps the text. The panel's close button and the Tools button ask the same. |
| 50 | Several sketches, one hidden from the map. |
| 51, 52 | A stored sketch from a later version: "A sketch that cannot be read", with Delete only; Delete asks first. |
| 53 to 55 | No store on the platform (`?noStore`, as Android is now): the list and the result say sketches are not kept; the faint preview of the figure under the cross before the corner is marked. |
| 56 to 58b | Unfolded: the choice of kind, the sizes form with its mistakes shown in words, the read-back naming line 3 as the most likely mistake ("With S in place of N"). |
| 60 | The Tools panel unfolded. |

`colour_check.py` and `colour_check.txt`: the sketch's cyan against every other line colour on the map, under normal vision and the three common forms of colour blindness (CIEDE2000, Machado 2009 at full severity).

## How they were made

The development server was run from `app/` with `MAPAPP_ARCHIVES=../data/build npx vite --port 5185 --strictPort`. The scripts moved the map with `window.__mapapp.map`, stood or walked the position with `window.__mapapp.position.replay` and `.walk`, stopped the map following the position as a drag does (`position.store.userMovedMap()`), and pressed back with `window.mapappBack()`. Sketches were kept in the browser's storage, which the browser build uses for development only.

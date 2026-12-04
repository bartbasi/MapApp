# Step 4a fix round: screenshots

Taken on 2026-12-03 in a desktop browser (Chromium, through Playwright) from the development server (`MAPAPP_ARCHIVES=C:/bart/MapApp/data/build npx vite --port 5186 --strictPort`, page `?maskOwners`), so every owner reads OWNER NAME. Parcels are named by ID only. No phone or emulator was used. Folded is 344 x 882 CSS pixels, unfolded 690 x 829. Every GPS position is a replayed position (`window.__mapapp.position.replay`), not a real fix. Sketches were made through `window.__mapapp.sketch.ui`, the same state the screens use. The tester's findings F1 to F7 are in `../emulator/README.md`; the "before" for each finding is the tester's screenshot named there.

| File | Fix | What it shows |
|---|---|---|
| `fix1-edit-keeps-anchor.png` | 1 | A placed 102 by 50 ft sketch, its depth corrected to 52 ft: "Corner 1 (front left) stays on the spot you marked, and the figure is still turned to fit corner 3 (back right). The changes moved the other corners by up to 2.15 ft." |
| `fix1-edit-renumbers-place-again.png` | 1 | The same sketch changed to start from the other front corner: "The lot now starts from the other front corner, so the corners are numbered differently now. Place the sketch again." The saved placement is then empty. |
| `fix2-folded-parcel-first.png` | 2 | Folded, flood layer on, lot 04-13-18-329-002 tapped low on the screen (F2, before: `80-folded-lot-lake.png`). The sheet opens at 46 percent; the map has panned so the whole lot sits above it. Owner, acreage, parcel ID, county, data date, then the whole-parcel flood sentence, then Dimensions. The flood zone at the tapped spot follows further down. |
| `fix2-unfolded-parcel-first.png` | 2 | The same, unfolded: the same order beside the map. |
| `fix3-town-lot-sides-listed.png` | 3 | Town lot 04-12-14-106-003 (F4, before: `22-lot-map-zoom-in.png`): Sides 4, then "North side 102 ft, East side 48 ft, South side 102 ft, West side 50 ft". The lot was tapped right under the top controls; the map panned it clear. |
| `fix3-marker-on-lot.png` | 3 | The position marker standing on the same lot (F3, before: `03-town-lot-tapped-b.png`): the one line "You are on this lot, so the map leaves out the lengths near your position marker. They are all listed here." It shows only in this case. |
| `fix3-fix5-hole-parcel-all-sides.png` | 3 and 5 | Parcel 07-07-31-400-005 with "Show all 12 sides" opened: the outer edge from its main north side (1,280 ft) clockwise, then "Hole": 45, 35, 45, 35 ft. On the map, the hole with its 45 ft labels and the base map's lane that runs to it (F6, before: `41-hole-tapped.png`). |
| `fix4-corner-2ft-away-double-ring.png` | 4 | Measuring at zoom 21.5 with the cross 0.61 m (2 ft) from the town lot's north-east corner, along its north line (F5): the wide double ring, and "The next point will snap to a property corner." |
| `fix4-line-single-ring.png` | 4 | The cross on the north line 6 m from the corner: the small single ring with a dot on the line, and "The next point will snap to a property line." |
| `fix6-offline-first-checking.png` | 6 | Offline maps with the stand-in service set offline (`?fakeDownloads&fakeNet=offline`), 0.4 s after opening: "Checking the connection." (F7, before: `10-offline-maps.png`). |
| `fix6-offline-after-4s.png` | 6 | The same 5 s later: "You are offline" once the offline answer has held 4 s. |
| `fix6-online-no-note.png` | 6 | Online: no note. |
| `fix7-search-direction-first.png` | 7 | "n matt" typed with the map's middle south of Champaign, nearer S Mattis Ave: N Mattis Ave is listed first (both ZIP codes), then S Mattis Ave. |
| `fix8-two-corners-sizes-wording.png` | 8 | A rectangle placed from two corners: "The sizes you entered put these two corners 113.6 ft apart." |
| `fix8-sketch-label-over-caution-stripes.png` | 8 | The marker 1 m inside the lot's north line: the sketch's "102 ft" label drawn over the amber and black caution stretch. |
| `fix8-gps-average-on-corner.png` | 8 | Standing on corner 1 with replayed fixes scattered 1.2 m: "Averaging the last 12 good fixes, over 11 seconds: accurate to about 10 ft", and the button "Use the average of 12". |
| `fix8-gps-average-restarts-when-moved.png` | 8 | The replayed position jumps 12 m: "The phone moved, so the average started again from here." |
| `fix8-deed-north-true.png` | 8 | A description placed from one corner, "True north" chosen: the allowance reads half a degree and the far corner's figure drops from 11 to 10 ft. |
| `fix8-measure-no-lines-to-snap.png` | 8 | The measuring tool in Champaign, where there are no property lines: "No lines to snap to", turned off. In Decatur the same button reads "Snap on". |
| `fix9-whole-street-stroke.png` | 9 | County Road 1200 N, 61874, a whole street: the stroke is wider and stronger than a block's (before: `../search/13-folded-map-street-only-picked.png`). |

## The locate button under the button column (2026-12-04)

The defect: with the keyboard up on the unfolded screen the map is about 350 px tall, and the one column of buttons reached down over the locate button (`../native/21-unfolded-search-typing-suggestions-keyboard.png`). The fix: on a screen 480 px tall or less and at least 360 px wide, the buttons go two abreast. Seen in a desktop browser only, at the sizes below. Not yet seen on Android.

| File | What it shows |
|---|---|
| `90-browser-short-unfolded-buttons-two-abreast.png` | 884 by 353 px (the unfolded screen with the keyboard up), the address panel open: four buttons in two rows, the locate button clear below them. |
| `91-browser-short-sideways-buttons-two-abreast.png` | 800 by 345 px (a phone on its side), no panel: the same. |
| `92-browser-short-narrow-buttons-two-abreast.png` | 360 by 430 px (a folded screen with the keyboard up): the same. |

**Changed later on 2026-12-04.** The emulator pass showed the same defect with no keyboard: on the folded screen, with the sketch placement bar under the map, the page is tall but the map is about 350 px (`../final/32-folded-place-sketch.png`). The rule now goes by the map's own height: 480 px or less, and at least 360 px wide. Seen in a desktop browser only:

| File | What it shows |
|---|---|
| `93-browser-folded-tool-bar-under-map-buttons-two-abreast.png` | 412 by 560 px with the measuring bar under the map, which leaves the map 280 px tall: four buttons in two rows, the locate button clear. Measured: the buttons end at 140 px, the locate button starts at 174 px. At 884 by 353 px the same holds (140 and 255 px). |

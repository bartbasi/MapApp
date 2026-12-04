# Step 4a final emulator pass (build step4a-final-masked-debug.apk, commit 58e061f)

Emulator mapapp_fold, `-memory 1536`, 2026-12-04. Masked build: owners read OWNER NAME. Parcels are named by ID. No county service was called. The emulator already held a Champaign County download (map and public land, no address data) from an earlier pass.

| File | Check | What it shows |
|---|---|---|
| 01-start.png | 1 | App started, overview map. Logcat: `logcat-after-start-and-address.txt`. |
| 02-address-no-data.png | 2 | Go to an address: "No address search data is on this phone yet." |
| 03-offline-maps-list.png | 3 | Offline maps list before the download. |
| 04-macon-card-before-tick.png | 3 | Macon County card: Map and Address search "Always included", Flood zones unticked, total 5.2 MB. |
| 06-macon-download-complete.png | 3 | Macon County done: all four layers "On this phone". |
| 07-address-result-101-N-Main.png | 4 | 101 N Main St 62523: mark and block stroke, "About 101 N Main St". |
| 08-address-town-name-typed.png | 4 | "Decatur" was not used. The search goes by street and ZIP code, not by town. |
| 09-address-street-several-streets.png | 4 | "200 Main": "This address is in 3 places. Pick one". |
| 10-unfolded-keyboard-up-buttons.png | 6 | Unfolded, keyboard up: buttons two abreast, locate button fully visible. |
| 11-unfolded-keyboard-down-one-column.png | 6 | Keyboard down: one column again. |
| 12-layers-panel.png | 5 | Layers panel with Flood zones switch. |
| 14-flood-lake-decatur.png | 5 | Floodway hatch over Lake Decatur. |
| 15-flood-tap-water.png | 5 | FAIL: tap in the water in the same session as the download shows only "Not in a parcel", no flood zone. |
| 16-after-restart.png | 5 | After force-stop and restart. |
| 17-flood-tap-after-restart.png | 5 | After restart the same tap gives "Floodway", AE, panel 17115C0310D, June 16, 2011. |
| 18, 19 | 5 | Panning to the shore. |
| 20-parcel-by-lake-flood.png | 5, 8 | Parcel 04-13-08-402-015: whole-parcel flood sentence, corner marks, 4 sides, perimeter, area. |
| 22-measure-open.png, 23-measure-point-snapped-corner.png | 8 | Measure: a point placed 16 ft from a corner snapped onto the corner. |
| 24-sketch-start.png | 9 | Sketches list (unfolded). |
| 26 to 28 | 9 | Folded: new sketch, pasted text, read-back naming line 4 and why. |
| 30-folded-correction-keyboard-up.png | 9 | Folded, keyboard up: field, Use this and Cancel all above the keyboard. |
| 32 to 34 | 9 | Placing from corner 1 with a mock position, "Saved on this phone." |
| 35-folded-after-restart-sketch-list.png | 9 | After force-stop and restart: "Test lot" is still listed. |
| 36, 37, 39 | 7 | Pick an area: size lists. |
| 38-folded-champaign-shown.png | 7 | Champaign County framed from Show on map. |
| 40-folded-offline-address-champaign.png | 7 | Airplane mode on (icon in status bar): 102 N Neil St 61820 found. |
| 41-folded-keyboard-up-buttons.png | 6 | Folded, keyboard up: the sheet fills the screen, the map buttons are not visible. |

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
| (41, removed) | 6 | Folded, keyboard up: the sheet fills the screen, the map buttons are not visible. The image was removed on 2026-12-04 because the keyboard showed two snippets from the laptop's clipboard, which the emulator shares. It remains in the repository's history. |

## Second pass (build step4a-final2-masked-debug.apk, commit 1009b1c)

Clean install (uninstall, then install). The emulator had no Champaign County map. No restart of the app between download, flood tap and delete.

| File | Check | What it shows |
|---|---|---|
| r2-01-clean-start.png | A | Fresh install, overview map. |
| r2-02-download-started.png | A | Macon County download with Flood zones ticked, no imagery, 7.2 MB. |
| r2-03-A-water-tap-no-restart.png | A, C | Position at Lake Decatur centred after Locate; tap in the water: Floodway, AE, panel 17115C0310D, June 16, 2011, without a restart. |
| r2-04-A-parcel-no-restart.png | A | Neighbour parcel 04-13-08-402-026: "shows no part of this parcel in a high-risk flood zone." |
| r2-05-A-parcel-lakeside-no-restart.png | A | Parcel 04-13-08-402-015: "shows part of this parcel in a high-risk flood zone." |
| r2-06-B-delete-confirm.png | B | Delete confirmation on the Macon card. |
| r2-07-B-after-delete-map.png | B | After the delete, no restart: hatch gone, "Only a rough map here" toast. |
| r2-08-B-water-tap-after-delete.png | B | Tap on the water: only "Not in a parcel", no flood zone, no error. |
| r2-09-C-after-urbana-fix-before-locate.png | C | After the Urbana fix: the position toast now says "No property lines for this place yet." |
| r2-10-C-unfolded-locate-urbana-no-champaign.png | C | Unfolded, after Locate: centred on the blue marker, coarse overview map, "Only a rough map here". |
| r2-11-C-folded-locate-urbana.png | C | Folded, same. |
| r2-12-D-sketch-text-keyboard-up.png, r2-13-D-after-one-back.png | D | Keyboard up in the description box, then one Back: keyboard closed, form and text still there. |

## Notes added after the review (2026-12-04)

- `39-folded-pick-area-flood-ticked.png` shows 2.6 MB and no flood zones in the list, against its name. The tester's figure of 3.1 MB with flood zones ticked has no screenshot.
- `32-folded-place-sketch.png` and `33` show a defect neither pass reported: on the folded screen, with the placement bar under the map, the tool button covers the locate button. The rule was changed the same day to go by the map's own height (`../fixes/README.md`, last section). Not seen on Android since.
- In `32` to `34` no sketch line is visible on the map: the sketch was placed in the lake, under a message. The sketch's lines were not seen on the map on Android on this code.
- The back button was tried on the sketch list, Offline maps, Go to an address and the deed form, and with the keyboard up in the sketch description box (`r2-12`, `r2-13`). The other panels were not tried.
- The log file covers 51 seconds: start-up and opening the address search. It does not cover a download or a typed sketch.
- Turn clipboard sharing off for emulator sessions, or clear the laptop's clipboard first.

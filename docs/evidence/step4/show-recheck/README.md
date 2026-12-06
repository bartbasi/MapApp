# Show-on-the-map recheck (build step4-d-masked-debug.apk, SHA-256 910543b4853a1d8a, commit d8ad027)

Emulator mapapp_fold, `-memory 1536`, emulator-5554 on every adb command, 2026-12-05. Installed with `install -r`; "Two hours" (2,289 points), LongPress and StandHere were still there. Fixes sent with `adb emu geo fix` every 1.5 s around 39.9025, -88.925, one script at a time. Real phone not touched. No county request.

- C1 folded: PASS. `c1-folded-3s.png`, `c1-folded-18s.png`: card is the small one-line form; whole loop in the clear part (top edge about 190 px below the card, right edge about 25 px left of the button column, bottom edge well above the sheet). Identical at 3 s and 18 s. Locate button white with the sheet closed (`c1-folded-sheet-closed.png`); the card stayed small after the sheet closed.
- C2 folded waypoint: PASS. `c2-waypoint-3s.png`, `c2-waypoint-17s.png`, `c2-waypoint-sheet-closed.png`: pin and name clear of the card, not following (white), stable. Caveat: opening the panel had already put the pin at this spot, so Show on the map moved nothing visible.
- C3: PASS. `c3-after-drag.png`: after a hand drag the card went back to the full form. `c3-after-locate.png`: locate dark, following again, card stays full.
- C4 unfolded: PASS. `c4-unfolded-3s.png`, `c4-unfolded-18s.png`: whole loop clear of the card, button column and parcel card; same at 18 s; locate white.
- C5: SEE REPORT (no way found to show a track with the sheet closed; closing the sheet after Show was checked in C1).
- C6: skipped. Tools, Sketch shows a first-use warning needing "I understand"; I did not accept it (it would change app state) and so did not see a saved list.
- C7 folded: PASS. `c7-after-save-3s.png`, `c7-after-save-11s.png`, `c7-closed.png`: after Save following went on (locate dark, marker centred, pin visible). Test waypoint deleted afterwards.

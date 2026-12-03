# Step 4: go to an address (the search screen)

Screenshots of the development build in a desktop browser (Chromium, through Playwright), on 2026-12-03, with the archives in `data/build` (both counties' address data, Macon County's property lines). Every owner is masked (`?maskOwners`), so each one reads OWNER NAME. Parcels are named by ID only. Only public buildings were searched. The GPS position in 17 to 22 is a replayed position, not a real fix.

Sizes: folded is 344 x 882 CSS pixels; unfolded is 690 x 829 and 736 x 613. **The phone's keyboard is simulated** by making the browser window half as tall (344 x 441, 690 x 415, 736 x 307). What the real keyboard does to the page needs the phone.

The addresses used:

| Typed | What it is | Outcome |
|---|---|---|
| 102 N Neil St 61820 | Champaign City Hall | found on a block |
| 101 E Main St | the courthouse in Urbana, with no ZIP code | found in 8 ZIP codes |
| 214 N Franklin St 62523 | the Decatur post office | found on a block, property lines on |
| 1300 W Main St 61801 | a number outside every range | street found, number not listed |
| County Road 1200 N | a road with no number | street only, 8 places |
| 108 N Illinois St 62551 | a street not in the typed ZIP code | found elsewhere (62521) |
| 214 N Frnklin St 62523 | a misspelt street | no street by that name |

## The screens

| File | What it shows |
|---|---|
| 01 | The map with the new button column: Layers, Go to an address, Offline maps, Measure. |
| 02 | The screen just opened: the box, "Getting addresses ready: 3%", the hint, and whose addresses are on the phone. |
| 03 | Ready, nothing typed, nothing remembered yet: the hint. |
| 04 | Typing "102 n nei": street names under the box, each a row of 56 px with the street and its ZIP code, nearest first. |
| 05 | The keyboard simulated (344 x 441): the sheet reaches to the top, the box and five streets stay in view. |
| 06, 07 | City Hall found, Map and Hybrid: the block's stroke, the soft glow at the estimated spot, the label "About 102 N Neil St"; in the panel the result's line, the sentence that the spot is placed by even spacing and the app does not mark the lot (once), the two buttons and the legend. |
| 08 | The screen closed: the mark stays, and its name sits under the base view switch with a cross to clear it. |
| 09 | "101 E Main St" with no ZIP code: "This address is in 8 places", nearest to the middle of the map first, each with its distance. |
| 10 | One of the 8 picked (Hybrid), with "All 8 places" to go back to the list. |
| 11 | 1300 W Main St 61801: the street's area and its middle, labelled "W Main St, whole street"; the note says the number is not listed and gives the listed numbers (100 to 1199). |
| 12, 13, 13b | County Road 1200 N: the list of 8 roads, then one picked. It runs east to west, so it is drawn as a stroke ("Where the street runs"). |
| 14 | 108 N Illinois St 62551: the note says the street is not in 62551 and this is the same name in 62521. |
| 15 | A misspelt street: "No street by that name was found". The earlier mark stays on the map. |
| 16 | The box emptied: the remembered searches, "Kept on this phone only.", and "Forget recent searches". |
| 17, 18 | Decatur, property lines on, Map and Hybrid, with a replayed GPS fix a few metres from the spot: the position marker is drawn above the mark, the mark's label gives way to the marker (D26), and the panel adds "Tap the lot you mean to see whose it is." No parcel is opened by the search. |
| 19 | The user tapped the lot beside the mark (parcel 04-12-14-152-001): its panel opens as for any tap, owner masked; the mark and its name stay. |
| 20 | That panel closed: the mark and its name on the map. |
| 21 | The measuring tool open with a mark on the map: the column, the readout card and the tool's bar together on the folded screen. |
| 22 | After five back presses from a picked result with the keyboard up: keyboard, then the list, then the box, then the screen closed, then the press goes to the system. The mark stays. (The map was moved while the keyboard was up, so the mark is near the top.) |
| 30 to 36 | The same at 690 x 829 and 736 x 613: the screen beside the map, typing, the keyboard simulated, found on a block (Map and Hybrid), the list of 8, one picked, Decatur with property lines (Hybrid). |
| 39, 40, 41 | A result open unfolded (736 x 613), then folded, then unfolded again: the text, the result and the mark are kept, and the map brings the mark back into view above the sheet. |
| 50 | Layers: "Installed map data" no longer lists the address data. |
| 51 | Sources and licenses: "Address search", both counties, the Census Bureau's credit and license. |
| 60, 61, 63 | Only the overview map for Champaign County (a stand-in folder with the overview map and Champaign County's address data, nothing else): the result is found and marked on the rough map; the "Only a rough map here" card shrinks to its small form so it does not cover the mark. |
| 62 | A Decatur address with only Champaign County's addresses on the phone: the honest "Not found in ZIP code 62523" list, and "Addresses on this phone: Champaign County." |
| 64 | No address data on the phone at all (overview map only): the box is off and the screen says so. |

## How they were made

The development server was run from `app/` with `MAPAPP_ARCHIVES=../data/build npx vite --port 5184 --strictPort`, and for 60 to 64 a second server on port 5185 with a stand-in folder in the session's scratch space (60 to 63: `overview` and `il-champaign/addresses` copied from `data/build`; 64: `overview` only). The scripts moved the map with `window.__mapapp.map`, typed into the box, pressed Enter, and called `window.mapappBack()` for the back presses. Remembered searches were cleared first, so 16 shows only this session's.

On this laptop, under load, getting the address data of both counties ready took 8.6 s (106 pieces read). It happens once per session, when the screen is first opened.

# Step 4a on the Android emulator: first pass

Build: HEAD 4e8763b (main), masked (`VITE_MAPAPP_MASK_OWNERS=1`), catalog address is the real GitHub release. Kept as `build/step4a-masked-debug.apk`, 32,793,357 bytes, SHA-256 `B00419921BFC27C32D5BEC79E962A25B12142E0066E81EB5BF46A04ECB3DEDEE`. Emulator `mapapp_fold`, started with `-memory 1536` because `-memory 2048` was refused for lack of free memory (3.9 GB left, 4.1 GB needed). Unfolded is display 4619827259835644672, folded is 4619827551948147201. Owners read OWNER NAME in every screenshot. Parcels are named by ID. No request was made to Macon County's parcel map service.

The host was short of memory for the first 15 minutes (the emulator took 288 s to boot and raised ANRs in its own system processes, not the app), and the adb server dropped about once a minute for the whole session. A few screenshots were retaken for that reason.

Text quoted below was read from the WebView through the DevTools port, as in Step 3 (`cdp.mjs`). Pinch and scroll gestures were sent through the same port (`Input.synthesizePinchGesture`), because the release build has no map handle.

## Results

| # | Check | Result |
|---|---|---|
| 1 | Lot line lengths | pass for the numbers, with findings F3, F4 |
| 2 | Measuring tool | pass (302 ft and 5,010 sq ft exactly), finding F5 |
| 3 | Flood zones | pass at all six named places, notice, legend, link, Sources; two items not run |
| 4 | Together | pass, with finding F2 (folded panel) |
| 5 | Step 2 and Step 3 still pass | pass; kill and resume pass; crash log clean for the app |
| 6 | Downloads from GitHub | pass |

## 1. Lot line lengths
Town lot 04-12-14-106-003: sides 50, 102, 48, 102 ft, perimeter 302 ft (92 m), longest 102, shortest 48, area 5,010 sq ft (0.11 acres), 4 corner marks. Same numbers as the browser run. Map `22-lot-map-zoom-in.png`, Hybrid `23-lot-hybrid-unfolded.png`, folded `24-lot-hybrid-folded.png`.

| Parcel | Panel on the emulator | Browser README or unit test |
|---|---|---|
| 04-12-14-106-003 town lot | 4 sides, 302 ft, 102 / 48 ft, 5,010 sq ft | 50, 102, 48, 102, 302 ft, 5,010 sq ft: same |
| 08-06-22-200-003 farm | 4 sides, 1.7 mi, longest 2,617 ft, shortest 1,769 ft, 106.3 acres lines vs 106.7 county; labels 1,771, 2,616, 1,769, 2,617 (`32-farm-tapped.png`) | thousands comma and miles as described |
| 07-07-15-328-009 two parts | "10, in 2 separate parts", 1,056 ft, shortest 7 ft (`42-twopart-tapped.png`) | "10, in 2 separate parts": same |
| 07-07-31-400-005 hole | "12, with 1 hole", 1.6 mi, 75.3 acres vs 79.0 county (`41-hole-tapped.png`) | "12, with 1 hole": same |
| 04-12-22-203-001 curved | 9 sides, longest "about 1,314 ft", 3,789 ft (`43-curved-tapped.png`) | "about 1,314 ft": same |

`app/src/parcels/real-dimensions.test.ts` was run: 1 test, passed, not skipped (data present).
Labels: at the zoom where the town lot is 160 px wide, the two long labels (102 ft) show and the two short ones are left out; one zoom level further all four show (`22-...`). With the position marker standing on the lot (`03-town-lot-tapped-b.png`) no label shows at all. Nothing was piled up and no label sat over the marker. Brightness in sunlight cannot be judged on an emulator.

## 2. Measuring tool
- Opened with the cross at the middle, Add point, Undo, Close shape, Finish, Clear and "Measure again" are all present.
- Four corners of the town lot, each placed with the "next point will snap to a property corner" message showing: legs 102, 48, 102, 50 ft, perimeter 302 ft (92 m), area 0.11 acres (5,010 sq ft). Error 0 percent on both. `59-measure-town-lot-closed.png`. An earlier try with a hand-placed last point (`55-measure-closed.png`) read 299 ft and 4,800 sq ft: the last point snapped to a property line 2 ft from the corner, not to the corner (F5).
- A map tap while measuring: no parcel panel opened.
- Snapping off: the button reads "Snap off" and the message about snapping goes.
- Back: with the Layers panel open over the tool, the tool's bar is hidden; the first Back closed Layers and showed the bar, the second closed the tool, and the app stayed in front. Not run: Back with Offline maps over the tool.
- "From my position": it starts a path at the phone's position, not snapped ("Starts at your position. GPS accurate to about 16 ft (5 m)"). Not tested further.
- Folded (`81-folded-measure-open.png`, `82-...`): the bar sits under the map; the readout card and the locate button are visible above it. Fold and unfold in the middle of a measurement: the tool and its points stayed; the readout card, locate button and the position marker are visible (`83-unfolded-measure-after-unfold.png`).

## 3. Flood zones
Zone, FEMA code and panel read from the tap panel:

| Place | Result on the emulator | Expected | Match |
|---|---|---|---|
| Lake Decatur -88.881, 39.857 | AE, floodway, panel 17115C0310D | same | yes (`70-flood-lake.png`) |
| Sangamon -89.026, 39.826 | AE, floodway, 17115C0285E | same | yes |
| Downtown Decatur -88.9548, 39.8420 | X unshaded (minimal), 17115C0305E | same | yes |
| Lot 04-13-18-329-002 | "part of this parcel in a high-risk flood zone" | same | yes |
| Lot 04-12-26-426-007 | "comes within 10 ft (3 m) ... too close ... to say" | same | yes |
| Macon south edge -88.95, 39.6505 | "No FEMA flood map ... No shading does not mean low risk" | same | yes |
| Boneyard Creek -88.238, 40.113 | AE, floodway, 17019C0426D, revision 18-05-1977P | AE floodway | yes (`72-...boneyard.png`) |
| Saline Branch -88.20954, 40.12409 | AE, floodway, 17019C0427D | same | yes |
| Farmland -88.30, 40.20 | X unshaded, 17019C0285D | same | yes |

Champaign County's map came down from GitHub first (item 6). Legend: Floodway, High risk, Moderate risk, Not shaded, the sentence that zone lines are not a survey, and the FEMA file dates (`60-layers-flood-on.png`, `61-layers-legend.png`). The tap panel carries the notice and the link "FEMA's official flood map (msc.fema.gov)". The Layers panel lists Flood zones with FEMA's credit and both data dates under installed data; the Sources screen itself was not opened (not run).
Patterns: the floodway hatch and the high-risk ripples are plainly different on the emulator's screen (`83-unfolded-measure-after-unfold.png`); the moderate-risk dots in the legend swatch are faint. The three classes were not seen side by side in one frame over Aerial or Hybrid (not run: the imagery area does not reach a flood zone).
Whole-parcel sentence timing on parcel 04-12-19-100-004 (20 acres, crossed by the Sangamon floodway): at most 9.4 s the first time (cold tiles), 2.4 s the second time. These are upper bounds that include adb and polling overhead of about 1 to 2 s a poll. No farm larger than 20 acres was timed.

## 4. Together
Parcel with flood on and lengths showing, then measuring opened and closed: `80-folded-lot-lake.png`, `81-...`. On the folded screen the flood section comes before the owner. Measured: the panel's heading is at 297 css px, the owner at 1,027 and Parcel ID at 1,092, on a screen 732 css px high, so owner and parcel ID are about 300 css px below the bottom edge and need a scroll (F2). Nothing covered the position marker or readout when the tool was open (the readout card sat above the bar).

## 5. Step 2 and Step 3
- Position readout at latitude 39.9155: -89.0609 gave "Property line 213 ft (65 m) to the W", parcel 08-06-23-100-005; -89.0615 gave "45 ft (14 m) to the W", same parcel; -89.0625 gave "236 ft (72 m) to the E", parcel 08-06-23-100-007. Same as Step 3. `90-readout-lon-89.0625.png`.
- Airplane mode (`airplane_mode_on` 1, ping "Network is unreachable", "Active default network: none", Wi-Fi and data off): at Decatur in Hybrid view the imagery, base map, property lines, lot labels, and the parcel and flood taps all answered (`91-airplane-hybrid-parcel-flood.png`). Public land polygons were not checked in airplane mode. Airplane mode off, Wi-Fi and data on again at the end.
- Kill and resume against GitHub: see item 6.
- Crash log (`logcat -d` over the session): 0 FATAL EXCEPTION, 0 ANR for the app. The ANRs in system UI, phone and keyboard at 01:02 and 01:03 were the host running out of memory during boot.

## 6. Downloads from GitHub's real servers
Release `data-2026-11-18`. Each file's first request redirected to `release-assets.githubusercontent.com` (a signed URL); that worked without any retry, error or warning in logcat.

| Download | Shown | On disk | Time | pmtiles verify |
|---|---|---|---|---|
| Macon County map and public land | 4.4 MB | 4,271,625 + 99,815 = 4,371,440 B | 18 s (07:27:22.9 to 07:27:41.1 UTC) | both exit 0; basemap SHA-256 equals the catalog's `12a1def389e2...` and the local build's |
| Area 1.5 x 0.9 km, imagery High | 1.8 MB | 777,098 + 984,985 + 13,723 = 1,775,806 B | about 63 s from tap | all three exit 0 |
| Champaign County map and public land | 12.2 MB | 12,035,805 + 132,841 = 12,168,646 B | 36.5 s | both exit 0 |
| Champaign again, killed at 4,194,304 B (force-stop), then reopened | 12.2 MB | 12,168,646 B | resumed 12 s after relaunch, finished 18 s later | exit 0, SHA-256 prefix `2d19ea26b8189e3b` equal to the uninterrupted download and to the local build |

On resume the log said "going on from byte 4194304 of 12035805", so GitHub honoured the range request through its redirect. No earlier byte was fetched again. Throughput was 100 to 500 kB/s on the emulator; the small area was slow (about 24 kB/s for the first 777 kB). The kill test was run at 12 MB, not on imagery, to be polite to the host.

## Faults and findings
See the report. In short:
- F1 (minor, hygiene) Debug logcat prints GitHub's signed download URL (the `sig` token) 49 times, in `CapacitorCookies: Getting cookies at: ...`. The token expires in about 1 hour; debug builds only.
- F2 Folded: the tapped parcel panel hides the parcel; with flood on, the owner and parcel ID are about 300 css px below the fold.
- F3 With the position marker on a small lot, every length label is dropped (D26 by design, but the owner standing on his own lot sees none).
- F4 `04-12-14-106-003`: the short sides (50 ft, 48 ft) show a label only one zoom level closer than the long ones; the 50 ft side is not listed anywhere in the panel.
- F5 Snap prefers the nearest property line within about 24 px, so a hand-placed point 2 ft from a corner became a line point and moved a leg from 102 to 104 ft and the area by 4 percent.
- F6 Hole parcel 07-07-31-400-005: a small stray yellow square with a tail appears at the lower left of the outline (`41-hole-tapped.png`).
- F7 "You are offline" showed in the Offline maps panel for a few seconds while the network was up (first open after install).

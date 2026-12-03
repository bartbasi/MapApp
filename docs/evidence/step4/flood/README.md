# Flood zones in the app: screenshots

Taken on 2026-12-03 in a desktop browser (Chromium through Playwright) from the development server with `MAPAPP_ARCHIVES=../data/build` and `?maskOwners`, so every owner shows as OWNER NAME. Parcels are named by ID only. Sizes: folded is 344 by 882, open is 690 by 829, wide is 736 by 613 (the Fold 5's inner screen in two orientations). No phone or emulator was used.

The flood layer is off when the app starts. Each scene below turned it on in the Layers panel, picked the base view, moved the map and tapped the named point.

## The map

| File | What it shows |
|---|---|
| `overview-lake-folded-map.png`, `-aerial.png`, `-hybrid.png` | Lake Decatur at zoom 12.6. The floodway (hatched) along the lake and the high-risk zone (light fill with ripple strokes) along the creeks, under public land outlines and labels. |
| `parcel-high-{folded,open,wide}-{map,aerial,hybrid}.png` | Parcel 04-13-18-329-002 on the lake shore, tapped at zoom 17.2: its lines in yellow, its side lengths in pills, the high-risk zone covering its lake side. The panel: the zone at the tapped spot (minimal risk), the whole-parcel sentence "FEMA's flood map shows part of this parcel in a high-risk flood zone." (the zone reaches 8.1 m inside its lines), FEMA's zone code, panel 17115C0310D and its date. Nine screenshots: three sizes by three views. |
| `parcel-near-folded-map.png`, `parcel-near-open-aerial.png` | Parcel 04-12-26-426-007, where the high-risk zone reaches only 1.18 m inside one corner of the lot, less than the 3 m margin. The sentence says the zone "comes within 10 ft (3 m) of this parcel's lines, too close for these maps to say whether any of the parcel is in it." |
| `parcel-floodway-folded-hybrid.png`, `parcel-floodway-wide-map.png` | Parcel 04-13-18-451-009, tapped in the floodway: "part of this parcel in a high-risk flood zone, and some of that in the floodway." |
| `parcel-clear-folded-map.png` | A lot well away from the lake: "FEMA's flood map shows no part of this parcel in a high-risk flood zone." |
| `downtown-minimal-folded-map.png` | Downtown Decatur, minimal risk, with "Minimal is FEMA's word for the risk it mapped. It is not a promise that this land stays dry." |
| `lake-floodway-folded-aerial.png` | Lake Decatur, floodway, aerial view. The base flood elevation row says it is not in this map and is on FEMA's panel. |
| `sangamon-floodway-open-hybrid.png` | The Sangamon River in Rock Springs Conservation Area: the public land site first, then the flood zone, the floodway hatch over woods with the imagery still showing. |
| `boneyard-floodway-folded-map.png`, `boneyard-floodway-folded-map-flood-part.png`, `boneyard-floodway-wide-hybrid.png` | Boneyard Creek in Champaign (no parcel data there, as normal): the Boneyard Greenway site, then the floodway with map revision 18-05-1977P of November 12, 2020. |
| `shelby-nomap-folded-map.png`, `shelby-nomap-open-aerial.png` | Shelby County, just south of Macon County: "FEMA has no digital flood map for this place. No shading does not mean low risk." |
| `position-in-zone-{folded-map,folded-hybrid,open-aerial,wide-map}.png` | The position marker (placed with the development position handle, 4 m accuracy) inside the floodway on parcel 04-13-18-451-009, near its line: the marker, the connector, the amber and black caution stretch and the readout all draw above the flood shading. |
| `position-and-parcel-folded-map.png` | The same, with the parcel tapped and its lengths showing. |
| `fold-unfolded-keeps-panel.png`, `fold-folded-again-keeps-panel.png` | The window resized from folded to open and back with the panel open: the panel, its sentence and the map stay as they were. |

## The Layers panel and Sources

| File | What it shows |
|---|---|
| `legend-folded.png`, `legend-open.png`, `legend-wide.png` | The Flood zones switch and legend: Floodway, High risk, Moderate risk and Not shaded, each with its swatch drawn from the map palette, the note that zone lines are not a survey, and each county's FEMA file date. Only the classes in the installed archives are listed (read from the archives' tilestats). |
| `sources-folded.png`, `sources-open.png` | The Sources screen entry for Flood zones, with FEMA's credit, license and data date for each county, read from the archives' metadata. |

## Checks behind the screenshots

- The zone the app reports at a point was compared with the pipeline's own tile check (`pipeline/checks/flood_tiles.py --point`, which reads the same archives with the pipeline's own Python, not the app's code) at Lake Decatur, two Sangamon River points, downtown Decatur, a shoreline lot, two Boneyard Creek points and Shelby County. They agreed at every point. Two of the suggested test coordinates lie just off their stream (-89.026, 39.824 and -88.2278, 40.1112 are minimal risk in both); `app/src/flood/real-flood.test.ts` uses nearby points that are in the floodway, with the reason in a comment.
- Whole-parcel checks were run on 143 lots round the lake's west end (17 part high risk, 2 all high risk, 14 part floodway, 1 part floodway with all high risk, 3 all floodway, 106 no part) and on 824 more lots further south, among which four "near" cases were found.
- Timing on the desktop: 21 to 28 ms for a town lot, 108 ms for a 25 acre farm crossed by the Sangamon floodway (25 ms once its tiles are cached).
- `colour_check.py` and its output `colour_check.txt`: the fill colours composited on the map's ground and on dark woods, with CIEDE2000 differences under simulated protanopia, deuteranopia and tritanopia. The fills alone come as close as 2.6, which is why every shaded class also has its own pattern.

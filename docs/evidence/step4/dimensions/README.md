# Step 4a: lot line lengths and the measuring tool

Screenshots of the development build in a desktop browser (Chromium, through Playwright), on 2026-12-02, with the Macon County archives in `data/build`. Every owner is masked (`?maskOwners`), so each one reads OWNER NAME. Parcels are named by ID only. The GPS position in the measuring shots is a replayed position, not a real fix.

Sizes: folded is 344 x 882 CSS pixels; unfolded is 690 x 829 and 736 x 613.

The parcels used:

| Parcel ID | Shape |
|---|---|
| 04-12-14-106-003 | Town lot in Decatur, 4 sides |
| 08-06-22-200-003 | Farm field, 106.7 acres |
| 07-07-15-328-009 | Two separate parts, with curves along a creek |
| 04-12-22-203-001 | Large lot with a curved and a bent side, beside a railway |
| 07-07-31-400-005 | Farm parcel with a hole in it and a notch in one side |

## Lot line lengths

| File | What it shows |
|---|---|
| 01, 02, 03 | Town lot, Map, Hybrid and Aerial views: four lengths, four corner marks, and the dimensions in the panel. |
| 04, 04b | The same lot at zoom 16.4 (no lengths: the lot is too small on screen) and 17.4 (only the long sides have room). |
| 05 | The panel scrolled to the end: dimensions, the sentence that they are measured on the county's tax map lines and are not a legal survey. |
| 06, 07 | Farm field, Map and Hybrid. Lengths in feet with a comma; the perimeter in miles. |
| 08, 09 | Two-part parcel. "about 154 ft" is a side along the creek; the panel says "10, in 2 separate parts". |
| 10, 11 | Lot with a curved side: at this zoom only the longest side has room; "about 1,314 ft" follows a line that bends along the railway. |
| 12, 12b | Parcel with a hole: "12, with 1 hole". The hole is small and has no lengths at this zoom. |
| 13 to 17 | The same in the two unfolded sizes. The panel sits beside the map. |
| 18 | The GPS marker standing on the spot where the north side's "102 ft" label would go. That label is left out; the other three show. |

## The measuring tool

| File | What it shows |
|---|---|
| 20 | The tool just opened: the cross at the middle of the map, the bar under the map, the readout card and locate button above it. The cross's open middle leaves the marker in view. |
| 21 | "From my position" pressed, the cross moved near a lot corner: the yellow ring shows where the next point will snap, and the bar says so. |
| 22 | Two legs placed (57 ft from the phone to the corner, 50 ft along the lot's west side), both snapped. |
| 23 | Snapping turned off: no ring, and the next point would stay under the cross. |
| 24 | A tap on the map while measuring: no panel opens; the tapped spot is brought under the cross. |
| 25, 26 | The four lot corners measured and the shape closed: perimeter 302 ft, area 0.11 acres (5,010 sq ft), legs 50, 102, 48 and 102 ft. These match the lot's own dimensions (01). Map and Hybrid. |
| 27 | After the back key: the tool is closed. |
| 27b | The Layers panel opened over the tool: the bar is hidden. One back press closed the panel and showed the bar again; a second left the tool. |
| 28 to 30 | Unfolded sizes: the tool beside the map, Map and Hybrid, and a finished path. |

## How they were made

The scripts are in `.playwright-mcp/ev1.js` (lengths), `ev2.js` and `ev2b.js` (measuring), which is not committed. They move the map with `window.__mapapp.map`, tap the middle of the map, and frame the tapped parcel above the panel. The development server was run from `app/` with `MAPAPP_ARCHIVES=../data/build npx vite --port 5182 --strictPort`.

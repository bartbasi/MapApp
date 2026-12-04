# Flood zones and the address search as downloads (D44)

Seen on 2026-12-04 in a desktop browser (412 by 915 px), with the app's development server and the release test server (`app/scripts/release-test-server.mjs`) serving a test release staged on this laptop (`data/publish/data-2026-12-04-test`, ten files, 390,278,520 bytes). It was seen on Android later the same day (`../final/README.md`).

| What | Result |
|---|---|
| `01-browser-offline-maps-address-search-listed.png` | The Offline maps screen: Champaign County lists Map 12.0 MB and Address search 1.2 MB, both "Always included." Flood zones (3.6 MB) is a box to tick, further down. |
| Macon County with Flood zones ticked | "Total 7.2 MB". After the download the list reads "Macon County. Ready to use offline. 7.2 MB. Map, address search, public land and flood zones." |
| Address search from the downloaded copy | The build used had no address data of its own. After the download, "100 N Main St 62523" answered with N Main St, 62523, and the note that 100 is not among the listed numbers (101 to 599). |
| Flood zones from the downloaded copy | Flood zones switched on in Layers: the zones drew over Lake Decatur at zoom 13. No screenshot kept, since it shows county property lines. |

Tests: 1,307 pass and 3 are skipped (`npx vitest run --maxWorkers=2`). The cuts from the real flood and address files match their sources tile for tile (`src/downloads/real-archives.test.ts`, 46 tests). 38 pipeline tests pass.

## The release on GitHub (2026-12-04)

`data-2026-12-04` was published with `pipeline/publish.py upload data-2026-12-04 --yes-publish`: ten files, 390,278,520 bytes, no parcel data. The script read each file back from its public address and each matched. Six files are the same bytes as in `data-2026-11-18`, which stays up. Four are new: flood zones and the address search for each county.

The app's download code was then run from this laptop against GitHub's servers (`MAPAPP_CHECK_HOSTED=1 npx vitest run src/downloads/hosted-release.test.ts`, 4 tests pass):

| What | Result |
|---|---|
| A byte range through GitHub's redirect, twice | Status 206 both times, the same ETag. |
| A 3 km box of map, imagery and public land | 1,596,855 bytes, as estimated. Every tile matches the staged files. |
| A 3 km box of flood zones and the address search | Flood zones: 232,368 bytes cut from 1,928,891, every tile matching. Address search: 854,304 bytes, the whole file, byte for byte. |
| Macon County's map and public land, whole | 4,371,440 bytes, checksums checked. |

A download of the two new layers by the Android app was seen later the same day: `../final/README.md`.

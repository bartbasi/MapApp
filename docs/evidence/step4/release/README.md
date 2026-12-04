# Flood zones and the address search as downloads (D44)

Seen on 2026-12-04 in a desktop browser (412 by 915 px), with the app's development server and the release test server (`app/scripts/release-test-server.mjs`) serving a test release staged on this laptop (`data/publish/data-2026-12-04-test`, ten files, 390,278,520 bytes). Not yet seen on Android.

| What | Result |
|---|---|
| `01-browser-offline-maps-address-search-listed.png` | The Offline maps screen: Champaign County lists Map 12.0 MB and Address search 1.2 MB, both "Always included." Flood zones (3.6 MB) is a box to tick, further down. |
| Macon County with Flood zones ticked | "Total 7.2 MB". After the download the list reads "Macon County. Ready to use offline. 7.2 MB. Map, address search, public land and flood zones." |
| Address search from the downloaded copy | The build used had no address data of its own. After the download, "100 N Main St 62523" answered with N Main St, 62523, and the note that 100 is not among the listed numbers (101 to 599). |
| Flood zones from the downloaded copy | Flood zones switched on in Layers: the zones drew over Lake Decatur at zoom 13. No screenshot kept, since it shows county property lines. |

Tests: 1,307 pass and 3 are skipped (`npx vitest run --maxWorkers=2`). The cuts from the real flood and address files match their sources tile for tile (`src/downloads/real-archives.test.ts`, 46 tests). 38 pipeline tests pass.

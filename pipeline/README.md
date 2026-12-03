# Data pipeline

Scripts that turn public data into tile archives, one layer for one county per run. The decisions behind this are in `docs/DECISIONS.md` (D4, D6, D7, D14, D16, and D25 to D27 for parcels) and the approved sources are in `docs/DATA_SOURCES.md`.

## Running it

The pipeline runs inside WSL Ubuntu, where GDAL, tippecanoe and the PMTiles tool are installed.

```
wsl -d Ubuntu -- bash pipeline/build.sh <layer> <county-id>
```

For example: `bash pipeline/build.sh publicland il-champaign`.

- Downloads go to `data/cache/`. A rerun reuses them. `REFRESH=1` downloads again.
- Outputs go to `data/build/<county-id>/`. A build report (what each filter removed, manager names) goes to `data/reports/<county-id>/`.
- Nothing under `data/` is committed.
- `BUILD_ROOT=<absolute folder>` writes the outputs there instead of `data/build/`, for example `data/build-next/` while other work reads `data/build/`.
- A run is safe to interrupt. Files are written under a temporary name and renamed when complete.
- The PMTiles tool is go-pmtiles 1.31.2 for Linux in `.tools/pmtiles-linux/`. The scripts copy it to `~/.cache/map-data-build/` in WSL, because starting it from the Windows drive takes 20 to 50 seconds.
- `basemap` uses the newest Protomaps build. `PROTOMAPS_BUILD=<key>` (for example `20261112.pmtiles`) repeats an older one while Protomaps still keeps it.

Files:

| File | What it does |
|---|---|
| `build.sh` | The entry point. Checks the layer and county, runs `layers/<layer>.sh`, then validates the metadata against this contract. |
| `lib/common.sh` | Bash helpers: paths, downloads to a temporary name, atomic publish. |
| `lib/mapdata.py` | Python helpers: `counties.json`, the county outline, tile math, metadata writing and validation. `python3 -I pipeline/lib/mapdata.py validate-meta <meta.json> <archive>` checks any archive. |
| `sources.json` | Name, license, credit and address of each source, copied into the metadata. |
| `lib/protomaps.sh` | Chooses the Protomaps planet build and reads its OpenStreetMap data time. Used by `basemap` and the overview map. |
| `layers/basemap.sh` | The `basemap` layer. |
| `layers/overview.sh` | The overview map that comes with the app (see "The overview map" below). Not a county layer: run it on its own, with no county. |
| `checks/overview_tiles.py` | Tiles and bytes per zoom of a base map archive, and the decoded tile under given points: layers, road kinds, water and place names. |
| `layers/publicland.sh`, `layers/publicland.py` | The `publicland` layer. |
| `layers/publicland-mapping.json` | Every PAD-US mapping table: manager names, categories, access, filter thresholds, corrections. |
| `layers/flood.sh`, `layers/flood.py` | The `flood` layer: FEMA's county flood map files, the zone classes, the cut at panel and map revision lines, and the request log. |
| `checks/flood_tiles.py` | Walks every tile of a flood archive: tiles, bytes and features per zoom, property keys, classes against zones, the feature under named points, and how far the top zoom lines sit from FEMA's. Reads local files only. |
| `checks/flood_service.py` | Asks FEMA's own public flood map service for the zone, panel and map revision at named points, to compare with `flood_tiles.py`. Makes three logged requests per point. |
| `layers/addresses.sh`, `layers/addresses.py` | The `addresses` layer: the Census Bureau's address ranges and street names for the offline address search, the request log and the check that every feature came out of the tiles. `--measure 10,11,12` prints the archive size at each zoom instead of building. |
| `lib/addrnorm.py` | The street name key and house number rules of the address search, used by the build and by the lookup check. |
| `checks/address_lookup.py` | The reference implementation of the address search rule (below). Reads local archives only. |
| `checks/address_accuracy.py` | Runs the search on public buildings whose address and position the USGS publishes, and reports the distance. One logged request per building type per county, cached. |
| `checks/address_coverage.py` | How much of the county's road length (from the base map archive) has no address range near it. Reads local files only. |
| `layers/aerial.sh`, `layers/aerial.py` | The `aerial` layer: NAIP images found by a catalog search of the county, read at the 1.2 m level, cached per image in `data/cache/naip/`, tiled to WebP. `AERIAL_MAX_GB` (default 15) stops a county whose projected download is larger. |
| `layers/parcels.sh`, `layers/parcels.py` | The `parcels` layer: every parcel of the county, from the county's own service (cached in `data/cache/parcels/<county-id>/`) or from files the county handed over (see "When a county hands over files"). `--update-meta <county-id>` refreshes the metadata of an existing archive with no request. |
| `layers/parcels-services.json` | Where each county's parcels come from: for a service, its address, the exact field list and which fields become `pid`, `owner` and `acres`; for delivered files, the file names and columns. Also whether the county is approved or blocked. |
| `lib/parcelsvc.py` | Parcel service access shared by the layer and the checks: the field list, refusal of address, phone, tax and legal fields, one request at a time with a pause, and the request log. Also loads the configuration for both methods. |
| `lib/parcelfiles.py` | Delivered parcel files: reading only the configured columns, the parcel number normalizer, the pinned datum conversions, the join and its report. |
| `checks/parcels_files_sample.py` | Twenty random parcels of an archive built from delivered files, compared with those files: owner, acres, outline (pass under 0.5 m) and the datum shift. Prints "match" or "differs", never names. |
| `tests/` | `python3 -I -m unittest discover -s pipeline/tests -v` runs the unit tests (parcel numbers, formats, refusals, datum shifts, and that `publish.py` never stages parcel data). `bash pipeline/tests/parcels_files_standin.sh` runs the stand-in delivery test (below). |
| `lib/vtiles.py` | A small pure-Python reader for PMTiles archives and vector tiles, used by the checks. |
| `checks/parcels_fields.py` | Walks every tile of a parcel archive: property keys, counts against the service, largest tile per zoom, and whether any parcel is missing at zooms 13 to 15. Prints keys and counts, never owner names. |
| `checks/parcels_sample.py` | Twenty random parcels compared with the county's records, fetched fresh: owner, acres and outline (pass under 0.5 m). Prints "match" or "differs" for owners. |
| `checks/parcels_data.py` | Notes on a county's parcel data that the position readout must handle: multipart parcels, overlaps, empty owners, parcels outside the county and so on. Reads the cache only. |
| `lib/busy.ps1` | Run on Windows before each heavy step: lists a running Android emulator or a busy Gradle build, and the pipeline waits while it lists anything. |

## Counties

`pipeline/counties.json` lists the counties. Adding a county is one new entry. Nothing else in the pipeline names a county.

```json
{ "id": "il-champaign", "name": "Champaign County", "state": "IL", "stateName": "Illinois", "fips": "17019" }
```

The county outline is fetched from the US Census Bureau by FIPS code and cached: one single-county query of the Census TIGERweb `State_County` service, layer 1 "Counties" (January 1, 2026 vintage), about 140 KB. The national cartographic boundary file would be a much larger download.

## The archive contract

This is the agreement between the pipeline and the app. The app relies on it, so a change here is a change to both.

Each layer of each county is two files:

```
data/build/<county-id>/<layer>.pmtiles
data/build/<county-id>/<layer>.meta.json
```

### Rules for every archive

1. **Whole tiles (vector archives).** Every tile in a vector archive is complete: it holds everything the source has for that tile, including features that reach past the county line. Tiles are never clipped to the county outline. An archive holds every tile that touches the county. The app serves a vector tile from the first installed archive that has it, so a tile must not depend on which county it came from.
   **Raster archives** do not follow this rule. A county's raster archive holds that county's imagery, clipped to the county outline plus about 300 m, and is transparent outside it. The app draws each county's raster archive as its own layer, so neighbouring counties overlap slightly instead of leaving a seam.
2. **Web Mercator tiles**, the standard z/x/y scheme.
3. **Vector archives** hold Mapbox Vector Tiles, gzip compressed. **Raster archives** hold WebP tiles, 512 pixels square.

### The metadata file

```json
{
  "schema": 1,
  "layer": "publicland",
  "county": "il-champaign",
  "countyName": "Champaign County, Illinois",
  "kind": "vector",
  "title": "Public land",
  "minzoom": 10,
  "maxzoom": 14,
  "bounds": [-88.47, 39.87, -87.92, 40.41],
  "bytes": 123456,
  "buildDate": "2026-11-12",
  "sources": [
    {
      "name": "USGS PAD-US 4.1",
      "license": "Public domain",
      "credit": "U.S. Geological Survey Gap Analysis Project, 2024, Protected Areas Database of the United States (PAD-US) 4.1",
      "url": "https://doi.org/10.5066/P96WBCHS",
      "dataDate": "2025-03-31"
    }
  ],
  "notes": "Anything a user should know about the limits of this layer."
}
```

- `sources` lists every dataset that went into the archive. The app's attribution screen and legends are built from it. Credit text comes from `docs/DATA_SOURCES.md`.
- `dataDate` is the date of the data itself, not the day it was downloaded.
- `bounds` is the bounding box of the county outline, rounded outward to 4 decimals.
- `tileSize` is the tile size in pixels, for example `512`. It is required for raster archives and absent for vector archives. The pipeline reads it back from a decoded tile rather than assuming it.
- `notes` is shown to users on the app's sources screen, word for word. Write it for a user: where the data comes from and what it is not. Build details, project rules and decision numbers go in `provenance`, never in `notes`.
- `provenance` (optional, added in Step 1) is an object with build details for people, not for the app: the county outline source and vintage, the Protomaps build key and OpenStreetMap data time, the PAD-US service, and how many features each filter removed. The app should ignore it.
- `coverage` (optional, added in Step 2, written for the `parcels` layer) is the area the archive's data covers: the county outline as a GeoJSON geometry, `Polygon` or `MultiPolygon`, WGS84, longitude first. It is the same Census outline the other layers are clipped with, simplified with a tolerance of 5 m (`mapdata.coverage_geometry`), coordinates to 6 decimals. The app uses it to tell a place in no parcel inside the county (a road, a lake) from a place outside the county, where the archive simply has no parcels. Without it the app falls back to the bounding box and the tiles, which cannot tell the two apart near the county line.

### Layers

| Layer | Kind | Zooms | Source | What is inside |
|---|---|---|---|---|
| `basemap` | vector | 0 to 15 | OpenStreetMap, cut from the Protomaps planet build | The Protomaps basemap tile layout, version 4. Layers such as `earth`, `water`, `landuse`, `landcover`, `roads`, `boundaries`, `places`, `pois`. |
| `aerial` | raster | 7 to 16 | USDA NAIP 2025, with the newest earlier NAIP year where 2025 has gaps | Natural color, leaf-on summer imagery, built from the 1.2 m level. |
| `publicland` | vector | 10 to 14 | USGS PAD-US 4.1, corrected with the regional planning commission's open spaces | One vector layer named `publicland`. Fields below. |
| `parcels` | vector | 13 to 16 | The county's own parcel service, or files the county handed over, used with the county's permission (D25) | One vector layer named `parcels`. Four fields, below. Not built for Champaign County until its files arrive (see below). |
| `flood` | vector | 10 to 15 | FEMA National Flood Hazard Layer, the county files from FEMA's Flood Map Service Center | One vector layer named `flood`. Fields and classes below. |
| `addresses` | vector | 12 only | US Census Bureau TIGER/Line Address Range-Feature shapefile, newest vintage | Search data, not drawn. Two vector layers, `ranges` and `streets`. Fields and the search rule below. |

### The overview map

The app carries one small base map of the whole region, so the map and the area picker have something to show before any county is downloaded. It is built by:

```
wsl -d Ubuntu -- bash pipeline/layers/overview.sh
```

- It is a `basemap` archive like a county's: the same Protomaps build source and tile layout, so the app's base map style draws it unchanged. Its files are `data/build/overview/basemap.pmtiles` and `basemap.meta.json` (`OUT_DIR=<dir>` writes elsewhere).
- Its area is the bounding box of every county in `counties.json`, widened by 0.5 degrees on each side (`OVERVIEW_MARGIN`). Adding a county widens it with no code change. Tiles are whole, as in any vector archive.
- Its top zoom is measured, not fixed. The area is cut once at the highest candidate zoom by range reads, each lower candidate is cut from that local copy, and the highest zoom whose archive is under 8,000,000 bytes is kept (`OVERVIEW_ZOOMS`, default `9 10 11 12`; `OVERVIEW_MAX_BYTES`; `OVERVIEW_MAXZOOM=<z>` forces one). Measured on 2026-11-17 with build `20261117.pmtiles`: zoom 0 to 9 is 1.6 MB, to 10 is 3.5 MB, to 11 is 6.9 MB, to 12 is 13.7 MB, so zoom 0 to 11 is kept.
- Its metadata differs from a county archive's in three ways only: `county` is `"overview"`, `countyName` is `"Overview map"`, and `maxzoom` is the zoom the build kept, which must be above `minzoom` 0 and below the county base map's 15. `bounds` is the widened box. It has no `coverage`. The validator holds county archives to the zooms in the table below exactly as before.
- It is not a county, so `build.sh` and `publish.py` leave it out.

### Fields of the `publicland` layer

| Field | Meaning |
|---|---|
| `name` | The site's name. |
| `manager` | The managing body's full name, for example "Champaign County Forest Preserve District". |
| `category` | Who manages it, as one of a short fixed list. The map colors by this. See below. |
| `access` | `open`, `restricted`, `closed` or `unknown`. This means access on foot, not hunting. |
| `acres` | Area in acres, rounded. |
| `source` | Which dataset the shape came from: `padus` or `ccrpc`. |
| `src_date` | The date of the source record, where known. |

`category` values: `state`, `county_district` (forest preserve and conservation districts), `local` (city, village, township and park district land), `university`, `federal`, `ngo` (land trusts and similar private conservation owners), `other`.

Each feature also carries a numeric feature ID: the PAD-US `OBJECTID`, or 1,000,000,000 plus the planning commission's `objectid`. The same land has the same ID in every county's archive.

What is left out, and why:

- Easements on privately owned land that are closed to access. Drawing them as public land would send someone onto private land. "Privately owned" means a PAD-US owner type that is not public (`Own_Type` other than FED, STAT, LOC, DIST, JNT). A closed easement on publicly owned land is kept unless it repeats a fee record, because PAD-US marks state nature preserve dedications closed even where the site is open (Spitler Woods in Macon County is one).
- Privately owned land (`Own_Type` PVT or NGO), such as country clubs and private natural areas. Private land is not public land. The exception is land of a land trust or similar conservation organization (`category` `ngo`) that is open or restricted to the public.
- Planning boundaries that are not land ownership, such as the former air base boundary in Champaign County. These are every PAD-US feature class other than Fee and Easement.
- Duplicate shapes where PAD-US has both a "fee" and an "easement" record for one site. The fee record is kept. An easement is a duplicate when half or more of it lies under kept fee shapes.

Champaign County Forest Preserve District land comes from the regional planning commission's dataset (`source` = `ccrpc`). Its shapes replace each PAD-US record of that district that lies at least half under them. Any other PAD-US record that lies more than half inside one of those shapes repeats land already drawn and is left out too, whoever PAD-US says manages it. This is driven by the data: it applies wherever that dataset has land of a manager listed in `publicland-mapping.json`.

The layer starts at zoom 10 because features are fetched for every zoom 10 tile that touches the county, which keeps every tile whole (rule 1) at a small download, and the sites here are too small to see below zoom 10 anyway.

Whether hunting is allowed is not in the tiles. PAD-US has no hunting field. The app keeps its own short notes per managing body, each with a link to the rule (D16).

### Fields of the `flood` layer

FEMA's flood zones from its National Flood Hazard Layer (NFHL), the digital form of the Flood Insurance Rate Map (FIRM). The meaning of every FEMA field and code is taken from FEMA's "Flood Insurance Rate Map Database Technical Reference", November 2024 (https://www.fema.gov/sites/default/files/documents/fema_rm-firm-database-technical-reference-nov-2024.pdf), table S_Fld_Haz_Ar and Table 14, "Flood Zone and Zone Subtype Cross-Walk". Any other field in a flood tile is a defect, and `checks/flood_tiles.py` fails on it.

| Field | Meaning |
|---|---|
| `zone` | FEMA's flood zone code as published (`FLD_ZONE`): `A`, `AE`, `AH`, `AO`, `AR`, `A99`, `V`, `VE`, `X`, `D`, `OPEN WATER` or `AREA NOT INCLUDED`. On every feature. |
| `class` | The app's class, set from `zone` and `subtype` (below). The map colours by this. On every feature. |
| `subtype` | FEMA's zone subtype as published (`ZONE_SUBTY`), for example `FLOODWAY`, `0.2 PCT ANNUAL CHANCE FLOOD HAZARD` or `AREA OF MINIMAL FLOOD HAZARD`. Absent where FEMA gives none, as for most `A` and `AE` zones. |
| `bfe` | The base flood elevation, a number, where FEMA gives one elevation for the whole zone (`STATIC_BFE`), usually a lake or a basin. Absent otherwise. Along a stream the base flood elevation changes along its length; FEMA publishes it as lines and profiles on the FIRM, which this layer does not hold. |
| `depth` | The flood depth of a Zone AO area (`DEPTH`), where FEMA gives one. |
| `unit` | The unit of `bfe` and `depth` as FEMA writes it (`LEN_UNIT`), for example `Feet`. Present only with one of them. |
| `datum` | The vertical datum of `bfe` as FEMA writes it (`V_DATUM`), for example `NAVD88`. Present only with `bfe`. |
| `panel` | The FIRM panel number (`FIRM_PAN` of S_FIRM_Pan), for example `17019C0426D`. This is the number to look up on FEMA's Flood Map Service Center. |
| `eff_date` | The date that panel took effect (`EFF_DATE`), `YYYY-MM-DD`. |
| `lomr` | The case number of an effective Letter of Map Revision that changed this ground after the panel's date (S_LOMR), for example `18-05-1977P`. Absent where none applies. |
| `lomr_date` | That revision's effective date, `YYYY-MM-DD`. |

Classes:

| `class` | FEMA zones | Meaning |
|---|---|---|
| `floodway` | A or V zones whose subtype names a floodway (here always `AE` with `FLOODWAY`) | The regulatory floodway. The reference: floodways "are designated by FEMA and adopted by communities to provide an area that will remain free of development to moderate increases in flood heights due to encroachment on the floodplain." It lies inside the special flood hazard area. |
| `high` | `A`, `AE`, `AH`, `AO`, `AR`, `A99`, `V`, `VE`, any other subtype | The special flood hazard area (SFHA), the land in the 1 percent annual chance flood. The reference: `SFHA_TF` "will be true for any area coded as an A or V flood zone area." This is where the mandatory purchase of flood insurance applies. |
| `moderate` | `X` with a 0.2 percent subtype, one of the 1 percent subtypes of X (depth under 1 foot, drainage area under 1 square mile, future conditions) or reduced hazard behind an accredited levee | Zone X (shaded). FEMA's flood zone page: "the areas between the limits of the base flood and the 0.2-percent-annual-chance (or 500-year) flood." |
| `minimal` | `X` with `AREA OF MINIMAL FLOOD HAZARD` | Zone X (unshaded). FEMA's flood zone page: "the areas outside the SFHA and higher than the elevation of the 0.2-percent-annual-chance flood." |
| `undetermined` | `D` | Possible but undetermined flood hazard. Not present in these two counties. |
| `open_water` | `OPEN WATER` | Not present in these two counties. |
| `not_mapped` | `AREA NOT INCLUDED` | Ground FEMA's map leaves out. Not present in these two counties. |

A code or subtype not in this table stops the build, and so does an `SFHA_TF` that disagrees with the zone. A meaning is never guessed.

**Minimal is stored, so "no zone" means "no FEMA map".** FEMA covers every bit of a mapped county with zones (the reference: "The entire area of the jurisdiction(s) mapped by the FIRM should have a corresponding flood zone polygon"). So the layer keeps the `minimal` zones, and a place with no feature at all is a place where FEMA has no digital flood map, such as Shelby County at the south edge of Macon County's tiles. Keeping `minimal` costs 1.75 MB in Champaign County (3.61 MB against 1.86 MB without it) and 0.70 MB in Macon County (1.93 MB against 1.23 MB), measured on 2026-12-02. Thin strips along the county line, 1.7 acres in Champaign County and 6.0 acres in Macon County, have no zone because FEMA's county line and the Census line differ.

How it is built:

- **Source.** One zip per county from FEMA's Flood Map Service Center, by FEMA's documented direct download address `https://msc.fema.gov/portal/downloadProduct?productID=NFHL_<FIPS>C`. It redirects to a plain file, `https://hazards.fema.gov/nfhlv2/output/County/<FIPS>C_<YYYYMMDD>.zip`. No login, key or acceptance step is involved. The date in the file name is the data date. Each redirect is followed by a logged header request, then the file is fetched once. Every request goes into `data/logs/flood/requests.log` (time, method, host, path, status, bytes, seconds). Files are cached in `data/cache/flood/`, with `files.json` recording which file each county resolved to, so a rebuild makes no request. `REFRESH=1` asks FEMA again. Only https addresses on `msc.fema.gov`, `hazards.fema.gov` and the Census TIGERweb host are fetched. `FLOOD_MAX_FILE_MB` (default 300) and `FLOOD_MAX_TOTAL_MB` (default 1500) stop larger downloads.
- **Whole tiles (rule 1).** One Census TIGERweb query finds every county that touches the county's zoom 10 tiles plus 0.01 degrees. Each of their files is read and cut to that area, so a tile across the county line holds the neighbour's zones too. A county for which FEMA has no countywide file (the service center answers with a page, not a zip) is recorded in `provenance` and named in `notes`; its ground stays empty.
- **Duplicates.** Where a county file's zone records overlap and agree on every zone field, the later record loses the overlapping part. Records that overlap and disagree stop the build. FEMA's Champaign County file of 2021-07-14 has 17 such pairs, 142.7 acres, all in the area of map revision 18-05-1977P (Boneyard Creek). FEMA's own map service returns both copies there too.
- **Panels and map revisions.** Each zone is cut at the panel lines and at the outline of each effective map revision, so every piece carries one `panel`, `eff_date` and, where it applies, `lomr`. Cutting leaves slivers where FEMA's panel lines and zone lines do not quite meet. Pieces under 1 square metre, or under 0.1 m wide on average, are dropped: 73 pieces and 33.5 square metres in Champaign County, 66 pieces and 906.7 square metres in Macon County.
- **Coordinates.** FEMA's files are NAD83 longitude and latitude. They are written to the tiles as they are, with no NAD83 to WGS84 shift (about 1.3 m in central Illinois). That is small beside the accuracy of the flood lines themselves.
- **Tiles.** tippecanoe, zoom 10 to 15, with shared borders simplified alike, no feature limit, no tile size limit and no tiny polygon reduction, then only the tiles that touch the county outline are kept. Measured on 2026-12-02: at zoom 15 the lines sit within 0.16 m of FEMA's (largest of 8,176 vertices in three Champaign County tiles; 0.15 m in Macon County). Zoom 14 as the top would be 0.32 m and 2.33 MB instead of 3.61 MB for Champaign County. One feature per county is too small to draw at zoom 10. The app enlarges zoom 15 tiles beyond zoom 15.

Checks, run in WSL after a build (`--dir data/build-next` for an archive there):

```
python3 -I pipeline/checks/flood_tiles.py <county-id> --deviation --point "<name>,<lon>,<lat>" [--point "<name>,<lon>,<lat>,none"]
python3 -I pipeline/checks/flood_service.py "<name>,<lon>,<lat>" ...
```

`,none` marks a point where no zone is expected. `flood_service.py` makes live requests to FEMA, logged as above.

What the layer cannot tell:

- **Letters of Map Amendment (LOMA).** FEMA removes single lots or buildings from a flood zone by letter. The county files do not hold them, so a lot shown in `high` may have been taken out of the special flood hazard area by letter.
- **Changes after FEMA's file date.** A map revision that took effect after the date in the file name is not in the layer until the layer is rebuilt. Preliminary and pending maps are not in it at all.
- **Base flood elevations along streams** (see `bfe` above).
- **Ground with no digital FEMA map** draws nothing.

### The `addresses` layer: address search data

Data for the app's offline "go to an address" search. It is read, not drawn. It comes from the US Census Bureau's TIGER/Line Address Range-Feature shapefile (ADDRFEAT), one zip per county. The meaning of every Census field is taken from the "TIGER/Line Shapefiles Technical Documentation" for 2026 (https://www2.census.gov/geo/pdfs/maps-data/data/tiger/tgrshp2026/TGRSHP2026_TechDoc.pdf): section 4.12.5, chapter 5.1 ("Address Ranges") and Appendix L-5 (the record layout). No county or city address data is used.

The archive holds two vector layers, both points, at zoom 12 only.

#### Layer `ranges`: one point per address range

An address range is the Census's span of possible house numbers on one side of one edge of a street (in practice one side of one block). An edge with several street names (for example a highway and its town name) has one feature per range and per name, so a search by either name finds it.

| Field | Meaning |
|---|---|
| `name` | The street name exactly as the Census writes it (`FULLNAME`), for example `Co Rd 1200 N`, `N 1st St`, `US Hwy 45`. |
| `key` | The matching key of `name` (rule below), for example `CR 1200 N`, `N 1ST ST`, `US 45`. |
| `side` | `L` or `R`: the side of the line, looking from its first point (`x0`,`y0`) to its last (`x1`,`y1`). From the documentation: "If a person stands on an edge at the start node and faces the end node, data listed in the fields carrying a right qualifier [are] to the right of the edge." |
| `hf` | The house number at the line's first point (`x0`,`y0`): the Census's "from" number (`LFROMHN` or `RFROMHN`), as an integer. |
| `ht` | The house number at the line's last point (`x1`,`y1`): the Census's "to" number (`LTOHN` or `RTOHN`). |
| `pre` | Only when the Census numbers carry one: the text before the number, the same at both ends. Letters (`HA` in `HA900` to `HA998`, `Z` in `Z600`) or digits and a hyphen (`1001-` in `1001-01` to `1001-99`). `hf` and `ht` are then the numbers after it. |
| `par` | Which numbers the range holds (`PARITYL` or `PARITYR`): `O` odd, `E` even, `B` both. The documentation lists the field but not its codes; these three are the only values in both counties' files. |
| `zip` | The five-digit ZIP code of this side (`ZIPL` or `ZIPR`), as text. |
| `x0`, `y0`, `x1`, `y1` | Longitude and latitude of the line's first and last points, numbers to 6 decimals. |
| `xm`, `ym` | Only on a bent block: the point halfway along the line by length (see below). |

The point itself is the halfway point along the line, so a feature always sits whole in one tile. Its tile position is rounded to the tile grid (about 2 m at zoom 12); the app uses the fields above, not the point.

**Ranges that run high to low.** The lowest and highest numbers of a range are the smaller and the larger of `hf` and `ht`. They are kept in the line's direction, not sorted, because that decides which end a number sits near. The documentation (5.1.4) says "low-high orientation reversals may exist in the data" and that they "may be valid". 6,802 of 23,993 ranges in Champaign County and 3,228 of 17,046 in Macon County run high to low along their line.

Each feature carries a numeric feature id: a hash of the Census address range id (`ARIDL` or `ARIDR`) and street name id (`LINEARID`), below 2^52 so that it is exact in JavaScript. It is the same in every build and in both counties' archives.

#### Layer `streets`: one point per street name and ZIP code

So that a street typed with no number, or with a number the Census has no range for, still lands on the street.

| Field | Meaning |
|---|---|
| `name` | The commonest `FULLNAME` of the street's ranges. |
| `key` | The matching key, as in `ranges`. |
| `zip` | The ZIP code. A street in two ZIP codes has two features. |
| `x`, `y` | The street's middle: the point on its lines nearest to the length-weighted centre of its blocks. Also the feature's point. |
| `w`, `s`, `e`, `n` | The street's extent: the box around all its lines in that ZIP code. |
| `lo`, `hi` | The lowest and highest house number of its ranges (ranges with a `pre` are left out). Absent if every range has a `pre`. |
| `nr` | How many `ranges` features it gathers. |

Its feature id is a hash of the key and the ZIP code.

#### What the app must know about the tiles

- **One zoom, 12.** Measured on 2026-12-02 (`--measure 10,11,12,13,14`): Champaign County is 6 tiles and 1.14 MB at zoom 10 (largest tile 413 KB), 20 and 1.18 MB at 11 (344 KB), **63 and 1.20 MB at 12 (212 KB)**, 205 and 1.26 MB at 13 (96 KB), 768 and 1.39 MB at 14 (36 KB). Macon County: 4, 16, **43**, 131 and 450 tiles, 0.82 to 0.95 MB, largest tile 366, 307, **185**, 80 and 29 KB. Zoom 12 keeps a county to a few dozen tiles while no tile passes about 200 KB. A zoom 12 tile is about 7.5 km square here.
- **Nothing is dropped.** tippecanoe runs with `-r1 --no-feature-limit --no-tile-size-limit --buffer=0`. After tiling, the build reads every tile back and stops unless the set of feature ids in each layer equals the set it put in.
- **Remove duplicates by feature id.** With no buffer a point still lands in two tiles when it lies exactly on a tile edge: 13 ranges and 2 streets in Champaign County, 11 ranges in Macon County. A range on the county line can also be in both counties' archives. The app keeps the first feature of each id, per layer.
- **Read every installed archive.** Rule 1 (whole tiles) does not hold: a county's file holds only that county's ranges, so a tile on the county line has only part of what is there. The app must search the `addresses` archive of every installed county, not the first one that has a tile, as it does for parcels.
- **Picked areas.** An area download copies the zoom 12 tiles that touch the area, so it holds every range whose point (its block's middle) lies within those tiles, which usually reach well past the area's edge (a tile is about 7.5 km). A block whose middle lies outside every one of those tiles is not copied, even if one end of it reaches into the area. That happens only where the area's edge runs close to a tile edge and a block crosses it; the street's other blocks, and its `streets` point if that lies inside, are still there.
- **No `coverage`.** The metadata carries no county outline (the validator refuses one), because the app drops any catalog entry that has one.
- **Coordinates** are the Census's NAD83 longitude and latitude, written as WGS84 with no shift (about 1.3 m in central Illinois), small beside the error of even spacing.

#### The address search rule

`checks/address_lookup.py` follows these steps exactly. The key rule is `lib/addrnorm.py`.

1. **Read.** Every feature of both layers of every installed `addresses` archive, each id once per layer.
2. **Parse what was typed.** Upper case, spaces collapsed. If there are commas, the street is the part before the first comma, and a ZIP code is a five-digit number (with or without `-1234`) at the end of the rest; town and state after a comma are ignored. With no comma, a five-digit number at the end is the ZIP code and a trailing `IL` or `ILLINOIS` is dropped. A trailing unit (`APT`, `UNIT`, `STE`, `SUITE`, `LOT`, `#` and what follows) is dropped. ` 1/2` or ` 1 / 2` after the first word is dropped. The first word is a house number when it contains a digit, something else follows it, and it has one of the forms in step 3; but if what follows is only a direction (`2400 N`), the whole text is the street.
3. **House number.** Spaces removed and a trailing letter or `1/2` dropped (`123A` and `123 1/2` sit at 123). Then it is `prefix` + `number`, where the prefix is letters (`HA912`) or digits and a hyphen (`1001-05`), and the number is the trailing digits as an integer. The Census ends `hf`, `ht` and `pre` are made the same way.
4. **Key of a street name.** In order:
   1. Accents removed, upper case, `&` becomes ` AND `, `.` and `'` removed, every other character that is not a letter or digit becomes a space.
   2. Split on spaces. A word that is digits then a direction letter is split (`1200N` becomes `1200 N`); a word that is `I`, `US`, `SR`, `IL` or `CR` then digits is split (`I57` becomes `I 57`).
   3. Each word is replaced by its short form, from three tables in `lib/addrnorm.py`: directions (`NORTH` to `N`, `NORTHEAST` to `NE` and so on), ordinals (`FIRST` to `1ST` up to `TWENTIETH` to `20TH`) and words (USPS Publication 28 street types and a few others: `STREET` to `ST`, `AVENUE` to `AVE`, `ROAD` to `RD`, `HIGHWAY` to `HWY`, `ROUTE` and `RT` to `RTE`, `COUNTY` and `CNTY` to `CO`, `SAINT` to `ST`, `INTERSTATE` to `I`, `BUSINESS` to `BUS`, and the rest of the table). Every word is replaced wherever it stands, on both sides of the comparison, so `North St` becomes `N ST` both in the data and in what is typed.
   4. Word groups followed by a number become one word: `CO RD` to `CR`; `US HWY`, `US RTE` to `US`; `STATE RTE`, `STATE HWY`, `IL RTE`, `IL HWY`, `ILLINOIS RTE`, `ILLINOIS HWY`, `IL`, `ILLINOIS` to `SR`. Not followed by a number they stay (`Illinois St`, `State St`).
   5. Words joined with one space.

   So `West Main Street`, `W Main St` and `w. main st` are all `W MAIN ST`; `County Road 1200 North`, `CR 1200 N` and `Co Rd 1200 N` are all `CR 1200 N`; `IL-130` and `State Rte 130` are both `SR 130`.
5. **Loose key.** From a key: drop a first word that is a direction, then a last word that is a direction, then a last word that is a street type (the `TYPES` list), then again a last direction, then a first road designator (`CO HWY`, `TWP HWY`, `TWP RD`, `CR`, `US`, `SR`, `I`, `HWY`, `RTE`). A step is skipped if it would leave nothing. `W MAIN ST` gives `MAIN`, `CR 1200 N` gives `1200`.
6. **Find the street.** The candidates are the features whose `key` equals the typed key. If there are none, the features whose loose key equals the typed loose key; among those, keep only the keys that agree best with the typed key, where agreement is the number of words both have minus the words only one has. If neither finds anything, drop the last typed word (a town name typed without a comma) and try again, down to one word. Nothing left: "street not found".
7. **ZIP code.** If a ZIP code was typed and the street has a `streets` feature with that ZIP code, only features with that ZIP code are used from here on. If the street has none in that ZIP code, the results below are shown as "not in ZIP code X; found elsewhere", never as a plain match.
8. **Find the number.** A `ranges` candidate holds number `n` with prefix `p` when its `pre` (empty if absent) equals `p`, `min(hf, ht) <= n <= max(hf, ht)`, and its parity fits (`O` and `n` odd, `E` and `n` even, or `B`). Place each hit (step 9). Hits that place the number at the same point in the same ZIP code (the same block under another name) are shown once. One ZIP code among the hits: found. Several: show them all with their ZIP codes, nearest to the map's centre first; the data has no town names to choose by. (The reference check has no map and lists them by ZIP code.)
9. **Place it.** `t = (n - hf) / (ht - hf)`, or `t = 0.5` when `hf = ht`. This is in 0 to 1 whichever way the range runs. With no `xm`: the point is `x0 + t (x1 - x0)`, `y0 + t (y1 - y0)`. With `xm`: if `t <= 0.5` it is `u = 2t` of the way from (`x0`,`y0`) to (`xm`,`ym`), otherwise `u = 2t - 1` of the way from (`xm`,`ym`) to (`x1`,`y1`). Straight lines between longitude and latitude are exact enough at block length.
10. **No number, or no range holds it.** Show the `streets` features of the candidates (point, extent and number span), and say the number is not in the Census ranges.
11. **A street found from no name (applied by the app's screens, not by the reference lookup).** If step 6 had to drop typed words, and every word of the key it found is a direction, a street type or a road designator (the `DIRECTIONS`, `TYPES` and `PRETYPES` tables), the answer is shown as "No street by that name was found" with no results. A misspelt street can otherwise lose its own name in step 6 and keep only a direction: `214 N Frnklin St` drops to `N` and finds a street keyed `N` in another town. `checks/address_lookup.py` stops at step 10 and still returns that street; the app's search (`app/src/search/address-search.ts`) does the same, so the two agree word for word, and the screens put this step over its answer (`app/src/search/weak-match.ts`).

#### Three worked examples from the 2026 data

1. `102 N First St, Champaign 61820`. Key `N 1ST ST` (`FIRST` is `1ST`), exact. ZIP code 61820. Hit: the range `N 1st St`, side `R`, `hf` 100, `ht` 110, `par` `E`, `x0` -88.238742, `y0` 40.116332, `x1` -88.238738, `y1` 40.116823, no `xm`. `t = (102 - 100) / (110 - 100) = 0.2`. Longitude -88.238742 + 0.2 × 0.000004 = **-88.238741**, latitude 40.116332 + 0.2 × 0.000491 = **40.116430**.
2. `301 US Hwy 45 61863` (Pesotum; the same block is also `S Chestnut St`, and `301 S Chestnut St 61863` gives the same point). Key `US 45`. Hit: side `L`, `hf` 399, `ht` 201 (high to low), `par` `O`, `x0` -88.275818, `y0` 39.908347, `xm` -88.274139, `ym` 39.910622, `x1` -88.273661, `y1` 39.913240. `t = (301 - 399) / (201 - 399) = 0.49495`, so `u = 2t = 0.98990` from the first point to the halfway point. Longitude -88.275818 + 0.98990 × 0.001679 = **-88.274156**, latitude 39.908347 + 0.98990 × 0.002275 = **39.910599**.
3. `2701 County Road 1200 North 61822`. Key `CR 1200 N` (the Census writes `Co Rd 1200 N`), exact. Hit: side `R`, `hf` 3199, `ht` 1801 (high to low), `par` `O`, `x0` -88.294939, `y0` 40.054837, `x1` -88.276050, `y1` 40.054645, no `xm`. `t = (2701 - 3199) / (1801 - 3199) = 0.35622`. Longitude -88.294939 + 0.35622 × 0.018889 = **-88.288210**, latitude 40.054837 - 0.35622 × 0.000192 = **40.054769**. Typed as `2701 1200N` with no ZIP code, the loose key `1200` finds `CR 1200 N` in 61822 and in 61849 (Homer, range 2799 to 2701), and both are shown.

#### How exact it is

- **The shape of a block.** Placing a number on two straight pieces instead of the real line is off by a median 0.5 m (Champaign County) and 0.1 m (Macon County), 15 to 17 m at the 95th percentile, 50 to 55 m at the 99th, and at most 255 to 270 m on long curving rural edges, measured at 21 points along every range. On one straight piece it would be 34 to 36 m at the 95th percentile and up to 575 m. `xm` is stored when the halfway point lies more than 1 m from the middle of the straight line: 7,805 ranges in Champaign County, 4,720 in Macon County.
- **Even spacing.** The Census ranges are possible numbers (100 to 198), not the real ones, and real houses are not evenly spaced. Measured with `checks/address_accuracy.py` on public buildings from the USGS National Structures Dataset, the found point lies a median 47 m (Champaign County, 128 buildings) and 30 m (Macon County, 76 buildings) along the street from the building, and 72 m and 85 m in a straight line, most of the rest being the building's setback from the street's centre line. Most test buildings are schools and post offices on large lots, so this is not the figure for a house.
- **What cannot be found by number**: roads with no Census range (`checks/address_coverage.py`), single addresses the Census suppresses for confidentiality, rural route and box addresses, and addresses in a village whose ranges carry another ZIP code.

Checks, run in WSL after a build (`--dir data/build-next` for archives there):

```
python3 -I pipeline/checks/address_lookup.py "<address>" ...
python3 -I pipeline/checks/address_accuracy.py <county-id>
python3 -I pipeline/checks/address_coverage.py <county-id>
```

**Requests.** Per build day, one listing of `https://www2.census.gov/geo/tiger/` to find the newest `TIGER<year>` folder (`ADDRESSES_VINTAGE=<year>` pins one and skips it), and one download per county of `TIGER<year>/ADDRFEAT/tl_<year>_<FIPS>_addrfeat.zip`, with the pipeline's generic User-Agent. Every request goes into `data/logs/addresses/requests.log`. Files are cached in `data/cache/addresses/` with `<FIPS>.file.json` (address, size, checksum, Last-Modified date), so a rebuild makes no request. `REFRESH=1` asks again. The data date in the metadata is the file's Last-Modified date.

### Fields of the `parcels` layer

The decision is D27. Any other field in a parcel tile is a defect, and `checks/parcels_fields.py` fails on it.

| Field | Meaning |
|---|---|
| `pid` | The parcel ID as the county writes it, as text. In Macon County this is the service's `ParcelNumb`, the number the county's own viewer shows as "Parcel". |
| `owner` | The owner name as the county writes it, as text. It may be empty. |
| `acres` | The county's recorded acreage, a number. Absent when the county has none for that parcel. It is the assessment figure, not the drawn area. Exception: for a county built from delivered files with `computeMissingAcres` on, a parcel the list gives no acreage for gets the area of its outline, and the archive cannot tell the two apart. |
| `county` | The county id, for example `il-macon`. |

Each feature also carries a numeric feature id: the record's number in that build, so the pieces of one record cut by tile edges can be joined. It is not stable from one build to the next. Use `pid` to name a parcel.

How it is built:

- **Zoom 16** holds every parcel with no simplification, no dropping and no tiny polygon reduction, at the full 4096 tile units (about 0.11 m on the ground).
- **Zooms 13 to 15** are simplified, with shared borders simplified the same way on both sides so no gaps open between neighbours. No parcel is dropped.
- **Rule 1 does not apply as written.** A parcel tile holds only that county's parcels (D27). Where two counties meet, both counties' parcel archives must be drawn. Parcel tiles are not cut to the county outline: the archive holds every tile that has one of the county's parcels in it. Its header bounds are widened to cover the county outline's box.
- **Permission, not a license.** The metadata `license` says the data is used with the county's permission as stated by the owner. **Parcel archives are not put on GitHub or any other public host until the owner says so in plain words (D25).**
- The download asks only for the fields listed in `layers/parcels-services.json`. `lib/parcelsvc.py` refuses any field name that looks like an address, phone, tax or legal description, and refuses a response that carries any field not asked for. Every request goes into `data/logs/parcels/requests-<county-id>.log`.
- The raw pages are cached in `data/cache/parcels/<county-id>/`. A rebuild reuses them and makes no request. `REFRESH=1` downloads again.
- The metadata carries `coverage`, the county outline (see the metadata file above). `python3 -I pipeline/layers/parcels.py --update-meta <county-id>` rewrites the metadata of an existing archive (the user notes, the source entry from `sources.json` with the same data date, and `coverage` from the cached county outline) without touching the archive and without any request. It stops if the county outline is not cached.
- A county whose entry in `layers/parcels-services.json` is `blocked` stops with the reason and makes no request. Champaign County is blocked: its parcel services need a login (see `docs/research/county-parcel-terms.md`), and it waits for files from the county (next section).

Checks, run in WSL after a build:

```
python3 -I pipeline/checks/parcels_fields.py <county-id>
python3 -I pipeline/checks/parcels_sample.py <county-id>
python3 -I pipeline/checks/parcels_data.py <county-id>
```

For a county built from delivered files, the second and third are replaced by `checks/parcels_files_sample.py` and the join report (next section).

### When a county hands over files

A county that has no openly readable service can hand over its parcels as files. Champaign County is expected to send two, from two offices: the outlines from the GIS consortium (a shapefile or file geodatabase, likely zipped, likely in Illinois State Plane feet, with only the parcel number), and a list from the Supervisor of Assessments (CSV, Excel or DBF, with the parcel number, the owner name, the acreage and many columns the project must never keep). The pipeline joins the two on the parcel number and builds the same archive and metadata as for a service county. It makes no request to any county server.

What the file path guarantees:

- **Only four things are read**: the outline, the parcel number, the owner name and the acreage. Every other column of both files is set to be ignored before the first row is read, so its values never reach the pipeline. The configuration is refused if it names a column that looks like an address, phone, value or tax field.
- **No owner name is printed.** Logs, the join report and the checks give counts and parcel IDs. A value that does not look like a parcel number (letters where digits belong) is never matched or printed, so a configuration with the columns swapped stops with counts only.
- **The build stops** if fewer than half of the outlines' parcel numbers have a row in the list (`minMatchShare`), or if more than 1 percent of the parcel numbers are fractions or in scientific notation (what a spreadsheet makes of a long number). The join report is written first, so the cause can be read.
- **Parcel numbers are matched on a key**: letters and digits only, upper case, leading zeros removed. So `01-01-02-100-004`, `010102100004` and the number `10102100004` match.

#### The steps, in order, on the day the files arrive

1. **Put the files in place, unopened and unchanged.** Make the folder `data/incoming/il-champaign/` and copy each delivered file into it as it came (keep a zip zipped). `data/` is ignored by git; `git status` must show nothing new. Never forward the files or put them anywhere else.
2. **Record what was granted.** Keep the county's letter or e-mail. Its terms, any required credit wording and the data date go to the lead, who records the change of status in `docs/DATA_SOURCES.md` and `docs/DECISIONS.md`. If the county requires its own credit wording, set `credit` for that file (below).
3. **Look at the files' structure, never their contents.** In WSL, `ogrinfo -so` prints layer names, column names, the projection and the row count, and no values. Never run `ogrinfo` without `-so` on these files, and never open the list in a spreadsheet program that could save it again.
   ```
   cd /mnt/c/bart/MapApp/data/incoming/il-champaign
   ogrinfo -so -ro /vsizip/<outlines>.zip            # lists the layers inside a zip
   ogrinfo -so -ro /vsizip/<outlines>.zip <layer>    # fields, projection, count
   ogrinfo -so -ro <list>.csv <layer>                # columns (CSV: the layer is the file name without .csv)
   ogrinfo -so -ro -oo HEADERS=FORCE <list>.xlsx     # sheets, then add the sheet name for its columns
   ```
4. **Fill in the county's entry** in `pipeline/layers/parcels-services.json` (the example below explains every key): the file names, the layer or sheet, the parcel number field of each file, the owner and acreage columns, and the frame. Then set `status` to `approved`.
5. **Build.** `wsl -d Ubuntu -- bash pipeline/build.sh parcels il-champaign`. It waits while the emulator or a Gradle build runs. The stand-in test below took about 40 seconds for 56,000 parcels, with a peak of 370 MB.
6. **Read the join report**, `data/reports/il-champaign/parcels-join.md`. Look at:
   - matched against outlines without a row and rows without an outline. A few hundred of each is normal. Thousands means the two offices number parcels differently; compare the "parcel number shapes" lines of the two files;
   - parcel numbers with several owners. A large count can mean the list holds more than one tax year. Ask the county before building again;
   - acreage that differs from the outline by more than 10 percent. Macon County's own data has about 8 percent. A much larger share means a wrong join or an acreage column that means something else;
   - parcel numbers that do not fit `pinPattern`.
7. **Run the checks** in WSL. Both must end in PASS (fields) and 20 of 20 (sample), and the sample check's frame line must say pass:
   ```
   python3 -I pipeline/checks/parcels_fields.py il-champaign
   python3 -I pipeline/checks/parcels_files_sample.py il-champaign
   ```
8. **See it in the app** as for Macon County, with owners masked in any screenshot that is kept (D30).
9. **Never publish it.** `publish.py` refuses the `parcels` layer and any archive whose source license says "not for publication", which the delivered files' entries in `sources.json` do.

#### Example configuration

```json
"il-champaign": {
  "status": "approved",
  "method": "file",
  "folder": "data/incoming/il-champaign",
  "outlines": {
    "file": "parcels.zip",
    "member": "Parcels.gdb",
    "layer": "TaxParcels",
    "pin": "PIN",
    "srs": null,
    "encoding": null,
    "dataDate": "2026-12-01",
    "source": "champaign-parcels-outlines",
    "credit": null
  },
  "list": {
    "file": "assessment.xlsx",
    "member": null,
    "sheet": "Sheet1",
    "pin": "Parcel Number",
    "owner": "Owner Name",
    "acres": "Acres",
    "encoding": null,
    "dataDate": "2026-12-01",
    "source": "champaign-parcels-assessment",
    "credit": null
  },
  "pinPattern": "##-##-##-###-###",
  "pinLetters": false,
  "frame": "nad83-itrf2014-2026",
  "computeMissingAcres": true,
  "minMatchShare": 0.5
}
```

| Key | Meaning |
|---|---|
| `status` | `approved` lets the build run. `blocked` stops it with `reason`, and nothing is read. |
| `method` | `file` for delivered files. Leave it out for a county service. |
| `folder` | Where the files are. Must be under `data/`. Default `data/incoming/<county-id>`. |
| `outlines.file`, `list.file` | The file name in the folder: `.shp`, `.zip`, `.gdb` (a folder), `.gpkg`, `.geojson` for outlines; `.csv`, `.xlsx`, `.dbf` (or a `.zip` holding one) for the list. A zip is read in place, never unpacked. |
| `member` | The dataset inside a zip, for example `Parcels.gdb` or `folder/parcels.shp`. Only needed when the zip holds more than one. |
| `outlines.layer`, `list.sheet` | The layer (or sheet) to read. Only needed when the file has more than one. |
| `outlines.pin`, `list.pin` | The column holding the parcel number in each file. Matched exactly, then ignoring case. They may be written differently in the two files. |
| `list.owner` | The owner name column. A list of columns, for example `["OWNER1", "OWNER2"]`, is joined with a space. Never a "care of" or address column. |
| `list.acres` | The acreage column, or `null` when the list has none. Text such as `12.50` is read; 0 or less counts as none. |
| `outlines.srs` | Only when the outlines come with no projection (no `.prj`): the projection the county names, for example `EPSG:3435` (Illinois East, US feet) or `EPSG:3436` (Illinois West). |
| `encoding` | Only when a CSV or DBF is not UTF-8, for example `cp1252`. The build stops and says so when it is needed. |
| `dataDate` | The date of the data, `YYYY-MM-DD`, from the county's letter. Without it, the date is taken from the file: an Excel workbook's own modified date, the newest file date inside a zip, or else the file's modified time, which a copy may have reset. The report says which. |
| `source` | The entry in `pipeline/sources.json` for the metadata's `sources` list. Both Champaign County entries say "Delivered by the county under a license for the owner's own use; not for publication." |
| `credit` | Replaces that entry's credit line, when the county asks for its own wording. |
| `pinPattern` | How a parcel ID is written in the archive, one `#` per digit. The key is padded with leading zeros to fit. Without it, the list's own writing is kept, or the outline file's for a parcel with no row. |
| `pinLetters` | `true` only if the county's parcel numbers contain letters. Otherwise a value with letters is treated as a mistake and never printed. |
| `frame` | How the coordinates become the archive's WGS84 numbers (D29; there is no default). `nad83-itrf2014-2026`: NAD83 to the phone's GPS frame (ITRF2014 at 2026.0), about 1.3 m from plain NAD83 in central Illinois. `nad83-esri-108190`: what the Macon County archive holds, 0.49 m east of the GPS frame. `wgs84-as-is`: for files already in WGS84. The build refuses a frame that does not fit the file's datum, and the sample check fails if the shift in the archive is not the frame's. |
| `computeMissingAcres` | `true`: a parcel with no acreage in the list gets the area of its outline, in an equal-area projection, rounded to 0.01 acre. `false`: it gets none, as for a service county. |
| `minMatchShare` | The share of the outlines' parcel numbers that must have a row in the list. Default 0.5. |

How duplicates and gaps are handled (recorded in the join report and the metadata `provenance`):

- **Several outlines with one parcel number** become one parcel. Exact copies are dropped; different pieces are joined into one shape, so no edge between two pieces of one parcel is drawn as a property line.
- **Several rows with one parcel number**: exact duplicates count once. Different owners are all kept, sorted and joined with `; `, so the result does not depend on row order. Different acreages: the largest. (The Macon County service has no parcel number on more than one record, apart from 379 records with a blank one, so there was no rule to copy from it.)
- **An outline with no row** is drawn with an empty owner. **A row with no outline** is not drawn; the report counts it. **An outline with no parcel number** is kept as lines, with an empty `pid`, as the Macon County build keeps its blank records.
- **Invalid outlines** are passed to tippecanoe as they are, as the service build does; tippecanoe cleans polygons when it tiles. Only pieces being joined are repaired first.

#### The stand-in test

`bash pipeline/tests/parcels_files_standin.sh` (in WSL) proves the file path without any county's files. From the Macon County cache it makes a zipped shapefile in State Plane East feet with only a parcel number (dashes removed) and a CSV list with the parcel number as the service writes it, the owner, the acreage, and decoy address, phone and value columns full of "DECOY" text. It shuffles both, drops about 1 percent from each and duplicates 20 of each. Then it builds that with a test configuration into `data/standin/il-macon-files/out/` (never `data/build/`), runs both file checks and a build with the parcel number and owner columns swapped (which must stop), and compares: the join report's numbers with what was dropped and duplicated, the archive with the real Macon County archive parcel for parcel, and every output with the decoy text and the cache's owner names. Results are in `data/standin/il-macon-files/out/standin-compare.md`.

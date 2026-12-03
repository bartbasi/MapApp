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

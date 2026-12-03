# Parcel outlines for Champaign County from local and regional publishers

Researched 2026-12-02 from public web pages, open data catalog pages and public service descriptions. This is research, not legal advice. No person is named here. No parcel record, owner name or address was downloaded or read.

## The result first

**I found no body other than the county and its consortium that openly licenses Champaign County parcel outlines.** Every parcel-shaped layer I could reach is either a copy of the consortium's data, a small city-made subset with no license that grants reuse, or closed behind a token. The one clean, explicit open license I found (State of Illinois portal, "Public Domain") covers City of Urbana tables that carry a parcel number and a point, not an outline.

The owner's hunch was partly right, in a way that does not help yet. The City of Champaign does publish parcel-shaped data on its own servers, and some of it is reachable without a login. But:

1. The county-wide parcel layers on the city's servers carry the consortium's name as the copyright holder, or the consortium's own field names. They are copies of the consortium's licensed data. A city cannot give away what it holds under a license (the consortium agreement, section 10(b), says the supplying member owns its data and the consortium owns what it builds).
2. The layers that are the city's own work (city-owned lots, school lots, church lots, annexation agreements, vacant lots, addresses) are small subsets, not the whole county, and their terms are a "no warranty" notice with no grant of copying.

**Three things the owner should know that change earlier notes:**

- **Macon County does post a license, and it forbids redistribution.** `county-parcel-terms.md` says the Macon GIS page has "no terms of use, fee schedule or data request form" and an empty downloads table. On 2026-12-02 the county's downloads page lists three files: a GIS FOIA Request Form, a License Agreement (dated 2023-03-14) and a Digital Distribution Policy. The license says: "Reproduction, modification, or redistribution of digital datasets of the GIS data or products derived there from, outside of Licensee's organization or entity, is expressly forbidden." The preamble says the data "is copyrighted original works". Parcel data is priced at "$0.10 per parcel with PIN and Address attributes", about 58,000 parcels, on CD. This does not touch D25 (the owner says the county allows a stored copy), but the app ships Macon data now and the owner should see this wording. See the Macon section.
- **The City of Champaign has an unauthenticated parcel layer on its public works reference service.** It is not published as open data and has no terms. I read only its description (see "Best lead"). I did not query it, and I recommend the project does not either until the city says in writing that it may.
- **Urbana closed its own open data site in 2025.** `data.urbanaillinois.us` no longer resolves. Its remaining datasets moved to the State of Illinois portal (`data.illinois.gov`), where eleven City of Urbana datasets are listed and most carry "Public Domain". Urbana's zoning layer is not among them now.

## Table of candidates

Verdicts: **usable now**, **usable with a question** (a short written answer from the publisher would settle it), **viewable only**, **not usable**.

| # | Candidate | What it holds | License wording found | Date | Address | Verdict |
|---|---|---|---|---|---|---|
| 1 | Urbana Rental Inspection Grades Listing and History (State of Illinois portal) | Rental properties: parcel number, address, inspection grade, license status, a point. No outline. | License field: "Public Domain". Publisher: City of Urbana. | Updated 2026-11-03 | `https://data.illinois.gov/resource/k5wm-jkx9` (listing), `.../jnbr-y3e3` (history) | **Usable now**, for parcel number plus point only. Covers rentals only. |
| 2 | Urbana Community Development Permits Issued | Permits since 1999: parcel number, address, a point. No outline. | License field empty ("None"). | Updated 2026-11-03 | `https://data.illinois.gov/resource/dvw9-7wyx` | Usable with a question (no license stated). Not parcel outlines. |
| 3 | City of Champaign "Open_Data" map service, layer 2 City Owned Properties | Polygons of city-owned parcels: PIN, acreage, zoning, department. | Item license field: "NO WARRANTY: The data files are provided "as is". There is no guarantee or warranty concerning the accuracy of information contained in the data. No warranty is made, either expressed or implied, as to any other matter whatsoever, ... The burden for determining fitness for use lies entirely with the user. LIMITATION OF LIABILITY: In no event shall the City of Champaign have any liability whatsoever ...". Layer copyright text: "City of Champaign". Credit line: "City of Champaign". It grants no right to copy. | Item modified 2025-03-27 | Item `3ecbc7baf1a44110a98f6d4420432000`; service `https://gisportal.champaignil.gov/ms/rest/services/Open_Data/Open_Data/MapServer/2`; hub `https://gis-cityofchampaign.opendata.arcgis.com/` | **Usable with a question.** City-made, publicly listed as open data, no reuse terms. Subset only. |
| 4 | Same service, layers 10 Educational Properties, 13 Religious Properties, 16 Annexation Agreements | Polygons of school lots, church lots (owner field is an organization), annexation agreement lots (PIN). | Same "no warranty" license. Layer copyright text blank. | Items modified 2022 to 2025 | `.../Open_Data/MapServer/10`, `/13`, `/16` | Usable with a question, same as row 3. |
| 5 | Same service, layer 15 Zoning Classifications, 19 Planned Developments, 20 Special Use Permits, 9 Building Footprints, 8 Apartments | Zoning, planned developments, special use permits, buildings, apartment parcels (field "Parcel"). Whether zoning polygons follow lot lines is not stated. | Same "no warranty" license. | 2022 to 2025 | `.../Open_Data/MapServer/15`, `/19`, `/20`, `/9`, `/8` | Usable with a question. Lot-level geometry unconfirmed. |
| 6 | City of Champaign "Address Points" | Points for addresses under the city's addressing authority: full address parts, `ParcelNumber`, status, date. 47 fields. | Same "no warranty" license. Catalog mirror says "No License Provided". | Item modified 2025-03-27 | Item `7b2c48600f4f44dab4ccaab4a051ef4b`; `.../Open_Data/MapServer/7`; mirror `https://data.ccrpc.org/dataset/address-points5` | **Usable with a question.** City limits only. Good for the offline address search inside Champaign. |
| 7 | City of Champaign "Vacant_Parcels" | Polygons with PIN only. Vacant lots in the city. | Service description and copyright text blank. | Not stated | `https://gisportal.champaignil.gov/ms/rest/services/NSD/Vacant_Parcels/MapServer/0` | Usable with a question. Not meant as open data (not on the hub). Subset only. |
| 8 | City of Champaign "TaxParcels_Assessed" (folder "CCGISC") | The earlier search was right: layer name, display field is the taxpayer name, parcel and assessment fields. | Answers "Token Required" (error 499), as does the whole `CCGISC` folder. | n/a | `https://gisportal.champaignil.gov/ms/rest/services/CCGISC/TaxParcels_Assessed/MapServer` | **Not usable.** Closed. The folder name says it is the consortium's data. |
| 9 | City of Champaign public works reference service, layer 7 "Parcels" | Polygons of tax parcels with `PIN`, `PIN_DASH`, `TaxParcelType`, `CondoUnit`, `FLOOR`. Extent covers the whole county. | None. Description blank, copyright text blank. Service description is the single letter "a". | Not stated | `https://gisportal.champaignil.gov/ms/rest/services/PWD/Reference/MapServer/7` | **Not usable for now; ask first.** Reachable without a login, but not published as open data. Same fields as the consortium layer. See "Best lead". |
| 10 | City staff's hosted copy "CCGISV.CCGIS.TaxParcelDissolve" inside item "bike share public_WFL1" | Polygons of tax parcels: PIN, deeded acreage, document number, recorded date. Extent covers the whole county. | Layer copyright text: "Champaign County GIS Consortium". Description: "REQUIRED". Item license field empty. | Data edited 2025-01-24 | Item `0bd5f521d1444c56beed686b64f77be9`; `https://services.arcgis.com/tpnvcOxxttZuMwYB/arcgis/rest/services/bike_share_public_WFL1/FeatureServer/41` | **Not usable.** A copy of the consortium's data. A city staff working file, not a publication. |
| 11 | City staff's hosted items "Map3", "DowntownParcels" (Social Pinpoint and Downtown map items), "Lots" polylines (Public County Map, bike map and transit plan items) | Downtown parcels (one carries taxpayer name and mailing address fields, which the project must never take), lot line polylines with the consortium credited as source. | "Champaign County GIS Consortium" in copyright text or layer description. No license field. The Public County Map item is marked "Coming Soon." | 2024 to 2026 | Items `72ebc32a605840bdb1ee7d978311c164`, `dcdf7ece326e4e1c9dac883869d98923`, `9598fc1189ad4acc9f54cc3e7fe427c4` | **Not usable.** Copies of consortium data, partial, working files. |
| 12 | CCRPC data portal, whole catalog (355 datasets) | 283 CCRPC datasets (almost all tables, transit, census, crashes), 62 City of Champaign layers harvested from row 3 to 6, 10 City of Urbana datasets. | CCRPC-made datasets: "Open Data Commons Open Database License (ODbL)" (264 datasets on the site) or CC BY (8). The harvested city datasets: "No License Provided" or blank. | Listing live 2026-12-01 | `https://data.ccrpc.org/dataset/` | CCRPC's own: **usable now** but none is lot-level (see detail). City and Urbana mirrors: same verdict as the city rows. |
| 13 | CCRPC Land Use Inventory | A land use database "at the building level geography" built from tax parcels and building footprints. | The CCRPC page says it is "available for authorized users". Not open. | Not stated | `https://ccrpc.org/divisions/planning_and_development/data_services/index.php` | **Not usable** without a request. A request form and a contact are on that page. |
| 14 | City of Urbana Zoning Districts (old Socrata ID `uex2-cuyz`, mirrored on CCRPC) | Zoning district polygons. | Mirror shows no license. | Mirror updated 2024-04-10 | `https://data.ccrpc.org/dataset/` (search "zoning"); the source host is gone | Not usable (source closed, no license, districts not lots). |
| 15 | Urbana Park District items (ArcGIS Online account `urbanaparkdistrict`, 36 items) | Park, school district and park district boundaries, trails, amenities. No parcels. | Item license is the usual "The data files are provided "as is"" notice. Access credit: "Champaign County GIS Consortium" on district boundaries. | 2018 to 2023 | `https://www.arcgis.com/sharing/rest/search?q=owner:urbanaparkdistrict` | Not usable (no parcels, consortium credited). |
| 16 | USDOT National Address Database (NAD) | Address points compiled from state and local submissions. | Catalog shows rights "public", license "not specified". I could not read the disclaimer page (HTTP 403). | Compiled 2026-09-30 (catalog) | `https://data.transportation.gov/d/fc2s-wawr`; `https://www.transportation.gov/NAD` | **Usable with a question.** Whether Champaign and Macon counties are in it, and the disclaimer wording, are unconfirmed. |
| 17 | OpenAddresses sources for Champaign (city and county) and Macon | Address (and parcel ID) source definitions. | The files carry no license or attribution field. | Not applicable | `https://github.com/openaddresses/openaddresses/blob/master/sources/us/il/` | **Not usable** for the county (points at the consortium's proxy). City source points at row 6, so it has row 6's terms. |
| 18 | Macon County parcel service and address points | Parcels, address points (the address layer includes name and phone fields the project must not request). | Service: no license, no copyright text. But the county's posted License Agreement forbids redistribution (quoted above). | Parcels edited 2026-10-28 | `https://services1.arcgis.com/a3k0qIja5SolIRYR/arcgis/rest/services/Parcels2021/FeatureServer/1` | **Not usable for redistribution** without the county's written permission. Viewable. |
| 19 | Student and staff copies on ArcGIS Online (University of Illinois accounts) | Parcel value analyses built on a copy of consortium parcels. | None. | Various | e.g. items `035817477c2a43958d91ff70e177908d`, `b720dc46a9124b29931128c13bb65000` | **Not usable.** Third-party copies. |
| 20 | Equator Studios page "Champaign County GIS Data - For CAD" | Parcel and building outlines (DWG, SHP, GeoJSON, GPKG), contours, LiDAR. | Not stated. Price not stated. No source named. | Page footer 2026 | `https://gis.equatorstudios.com/illinois_champaign/` | **Not usable.** A reseller with no stated source or license. It is very likely the consortium's data. |

## Detail

### 1. CCRPC (Champaign County Regional Planning Commission)

I read the whole catalog through the portal's catalog interface (355 dataset records, metadata only). The split is 283 CCRPC, 62 City of Champaign and 10 City of Urbana.

- **CCRPC's own 283 datasets** are almost all tables: transit and crash measures, census tables for municipalities and townships, labor market tables, soil series. Seven carry geometry. **Champaign County Greenways** is the open space dataset the project uses (parks, forest preserves, golf courses, recreation lands). The other geometry datasets are **Traffic Counts**, **Trails and Bikeways**, **Traffic Crashes**, **Building Permits** (point and address with parcel number, 2015 to 2019, ODbL, last updated 2019-03-07), and **Affordable Housing** (points, 2019). None is a lot-level polygon layer. There is no land use inventory, zoning, sidewalk inventory or address dataset of CCRPC's own.
- **The geometry download links in the catalog embed an access token.** I did not use them. The project rule is no tokens. The catalog marks the data ODbL, so it is meant to be public, and the project already uses the open space one.
- **Land Use Inventory.** CCRPC's page calls it "A land use database at the building level geography" that is "available for authorized users" and feeds the CUUATS Land Use Model. A City of Champaign staff map describes a downtown parking layer as "derived from RPC's Landuse layer (2022)". So a parcel-based layer exists. It is not open. The page says data requests go to a CCRPC planner and are filled "within the limits of Illinois state law". It is worth a question only if the owner wants lot-level land use. It will not give outlines, and the inventory is built from the consortium's parcels, so it probably carries the same limits.
- **The 62 City of Champaign layers** are mirrors of the city's hub (row 3 to 6). The mirror shows "No License Provided". The harvest was created 2019-09-12.
- **Not found at CCRPC:** a parcel layer, a zoning layer for the whole county, an address layer other than the city's.

### 2. City of Champaign

**Who publishes what.** The city runs an ArcGIS Hub site (`https://gis-cityofchampaign.opendata.arcgis.com/`, item `ac666a1f16b84c30acb25f69dad146cd`) backed by its own ArcGIS Enterprise server (`gisportal.champaignil.gov`, version 11.5) and an ArcGIS Online organization of 130 items. The hub page itself loads only a script, so I read the catalog through the service directory and item metadata instead.

**The "Open_Data" service (what the hub lists).** 38 layers in five groups (Boundaries, Community, Environment, Safety, Transportation). The parcel-related ones are in rows 3 to 6 of the table. The service answers without a login. Its description and copyright text are blank. Each hub item carries the same license text quoted in row 3. That text disclaims warranty and liability. It does not say whether anyone may copy or redistribute the data. In plain words, the data is **viewable and apparently meant to be public, but no right to reuse is stated.** The city page "City of Champaign Digital Data Release Agreement" exists (it is named in search results) but returned an error for me (HTTP 403, then 404), so I do not know what it says. A copy of that agreement, or a short email from the city, is the next step.

**What "TaxParcels_Assessed" is.** It is a map service in the server's `CCGISC` folder, named after the consortium. Its layer shows a taxpayer-name display field, a parcel number and assessment fields (from a search result listing of the layer directory). It needs a token today, as does the whole folder. The same layer was also listed inside a second service (`OpenGov/Open_Gov_Map_Service`), which also needs a token. So the answer to the owner's question is: it is the consortium's assessed parcel layer, stored on the city's server, and it is closed on purpose. It is not meant to be public.

**The open parcel layer (row 9).** The server's `PWD/Reference` map service, a street and utility reference map for the public works department, lists a layer 7 named "Parcels". It answers without a token. Its fields are `PIN`, `PIN_DASH`, `TaxParcelType`, `CondoUnit`, `FLOOR`. Those are the same field names as the consortium's parcel layer (the city's hosted copy in row 10 shows the same names and names the consortium as copyright holder). Its extent runs from about x 947,874 to 1,097,220 and y 1,169,890 to 1,359,977 in Illinois East State Plane feet, which is the whole county and more. It carries no description, no copyright text and no license, and the service description is just "a". I read the layer's description page only (fields, extent, query formats). I did not run a query and did not request any records. This looks like a layer left open on an internal reference service. Treat it as **not published**, and therefore not licensed, however easy it is to reach. A city can only release what it may release, and the consortium agreement says the consortium owns what it builds and the data supplier owns its data. The Illinois statute (5 ILCS 140/7(1)(i), as read in *Hurlbert*, see `champaign-parcel-alternatives.md`) lets a body withhold exactly this kind of file. Using it without leave invites the same problem the earlier notes warn about.

**Other city layers.** Zoning classification (layer 15) holds a table of lot and setback standards per zone. Whether its polygons follow lot lines is not stated, and I did not query it. The older `PLN/Zoning` service has a "Rezonings" layer with a `PIN` field per polygon, so rezoning outlines are parcel-based, but that is a small history layer.

**Building footprints, addresses.** City Building Footprints (layer 9) and the address points have the same terms as above. An OpenStreetMap wiki page says Champaign building footprints were imported in 2013 from a City of Champaign dataset on the State portal, listed there as "Public Domain". The state portal record (`ypum-ncwe`) no longer exists, so I could not verify the license today. Buildings are in OpenStreetMap already.

### 3. City of Urbana

- The Socrata site `data.urbanaillinois.us` is gone (the host does not resolve). A local news site reported the closure in November 2025. The city says it was a change of hosting. Eleven datasets are on the State of Illinois portal. The catalog read gives these licenses: "Public Domain" for rental inspection grades (listing and history), nuisance complaints, open expenditures and the budget; no license for permits and the police datasets.
- Urbana's zoning districts are no longer on the state portal. CCRPC still mirrors an old copy (updated 2024-04-10), with no license.
- Urbana's Public Works page names two map sites: `maps.urbanail.gov` and `urbana.ccgisc.org`. The second is the consortium's. I could not read the first (a script page).
- No Urbana parcel, lot or address dataset exists in open form.
- Detail for row 1: the rental listing has columns property address, parcel number, inspection date, grade, license status, expiration date, mappable address, and a point. It is Public Domain and the city's own. It holds rentals only, so it is a thin source for "go to an address".

### 4. Villages and other bodies

- **Savoy, Mahomet, Rantoul, St. Joseph, Tolono.** No parcel, zoning or address download found for any. Mahomet's maps pages and Savoy's pages point visitors to the county's public web map. Savoy's zoning code says the zoning map is signed by the clerk and updated each March, which shows a paper or PDF map exists, not data. Rantoul's one public ArcGIS Online item (storm fees) runs through Esri's stored-login proxy, which is closed.
- **Park districts.** Urbana Park District has 36 public ArcGIS Online items (row 15). Champaign Park District data appears only as a boundary layer in that account. No parcels.
- **Sanitary District, Mass Transit District, drainage districts, school districts, township road districts, county highway department, Forest Preserve District.** I found no open GIS data from any of them. The consortium's server has folders named `DrainageDistrictProject`, `Highway`, `Savoy` and others, all closed (`champaign-parcel-alternatives.md` and `county-parcel-terms.md`). The consortium's data client list includes the Mass Transit District and Sanitary District, which means they use the consortium's data rather than publish their own.

### 5. University of Illinois and other research publishers

- **Illinois Data Bank and IDEALS.** I searched the public DataCite registry (which holds Illinois Data Bank records) for parcel, land use, zoning and address terms together with Champaign. It found nothing. The Data Bank's own site refused my request (HTTP 403), so I could not browse it. Result: **nothing found, not proven absent.**
- **WebStore "Champaign County GIS Consortium Data" geodatabase.** Already covered. Offered to university staff and students only. Not usable.
- **ArcGIS Online items from University of Illinois accounts** are student and staff analyses on a copy of the consortium parcels (row 19). Not usable.
- **ISGS and Water Survey.** Their PLSS layer was covered already (copyright held by the university, "requires permission" beyond fair use). I found no parcel layer.
- **Big Ten Academic Alliance Geoportal** lists the City of Champaign hub as "Access rights: Public" with no license. Its records pass a browser check, so I read only two of them. No parcel record found.

### 6. ArcGIS Online and Hub, Champaign and Macon

- **Champaign.** The only government accounts with parcel-like items are the City of Champaign accounts in rows 3 to 11. The consortium's own account was reviewed before (23 items, none a parcel layer). I scanned all 48 hosted feature services in the city's ArcGIS Online organization by layer name only. Items with parcel or lot layers are in rows 10 and 11. Their copyright text or layer description names the consortium. The county's own ArcGIS Online listing did not show a parcel layer.
- **Macon County (Decatur).** The county's ArcGIS Online account (23 public items) holds election, wind farm and imagery items and the parcel service already used. The parcel service has an empty license and empty copyright text. The county's posted License Agreement is a different, stricter document (below). The City of Decatur's maps page points to an atlas application; I found no downloadable city parcel data. Third-party sellers list Macon parcels for money.

### 7. Address points

| Source | Coverage | License | Fields | Notes |
|---|---|---|---|---|
| City of Champaign Address Points | City of Champaign addressing jurisdiction | "no warranty" notice, no grant | 47 fields incl. `AddNum`, `StreetName`, `StreetPostType`, `City`, `ZipCode`, `ParcelNumber`, `Status` | Public service, no login. Row 6. |
| Champaign County address points (consortium) | Whole county | Closed | `AddNum`, `StreetName`, `Zip`, `UniqueID` | Reached only through the consortium's proxy (OpenAddresses source). Do not use. |
| Macon County Address_Points | Macon County | No license field. County license forbids redistribution. | Includes `LASTNAME`, `FIRSTNAME`, `PHONE` fields as well as `HOUSE_NUMB`, `STREET_NAM`, `ParcelNumb` | The project must never request name and phone fields. Same terms as Macon parcels. |
| USDOT National Address Database | Nationwide, partial | Catalog: rights "public", license "not specified" | Not read | Coverage of both counties not confirmed. Disclaimer page returned 403. |
| Urbana rentals (row 1) | Rental properties only | Public Domain | Address, parcel number, point | Thin. |
| Illinois statewide 911 address data | Planned. A 2024 list showed no statewide Illinois source. | | | No public download found. |
| TIGER/Line address ranges (Census) | Whole county | US federal data | Ranges, not points | Public domain by law. Good for a fallback street-number search. This is from general knowledge and search listings; I did not read the license page. |

## Best lead and the next concrete step

**Best lead: the City of Champaign's GIS and IT office, by a written question.** It is the only local body that both publishes open data under its own name and holds a county-wide parcel layer. The question should be short and ask three things:

1. For the City's Open_Data layers (city-owned properties, educational and religious properties, annexation agreements, zoning, address points, building footprints): "May we copy and redistribute these in a free, open source app, with credit to the City of Champaign?" and "Is the 'Digital Data Release Agreement' the governing document, and may we read it?"
2. For the public works reference parcel layer and the hosted copies of the consortium's parcel layer: "Is this layer meant to be public, and under whose authority? Does the City have the consortium's permission to let others use it?" Asking also tells the city that the layer is open, which is a courtesy the owner may want to extend.
3. Whether the City will release its address points to the project under an open license.

A "yes" to the first question gives a few hundred polygons (city lots) and city addresses. It does not give county outlines. A "yes" to the second is unlikely, because the City does not own the layer.

**The route most likely to deliver outlines is still the one in `champaign-parcel-alternatives.md`: a written request to the consortium's Policy Committee.** What this research adds is evidence for that request: the City, a consortium member, already holds and uses the whole layer, and Urbana points visitors to the consortium's map. The owner can say so.

## What I tried that led nowhere

- `data.ccrpc.org` for land use, zoning, sidewalk, address or parcel datasets of CCRPC's own: none exists in the catalog (355 datasets read).
- `data.urbanaillinois.us`: host does not resolve.
- State of Illinois portal for "parcel", "Champaign", "footprints", "address": no Champaign County or City of Champaign dataset. The City of Champaign building footprints record `ypum-ncwe` (cited in an OSM wiki page) returns "not found".
- ArcGIS Online searches for public copies by Illinois counties and cities other than the City of Champaign: only the University student copies and the City of Champaign staff copies.
- `TaxParcels_Assessed`, the whole `CCGISC`, `OpenGov`, `FIN`, `EagleView`, `Utilities`, `Test`, `UC2B`, `Portal_Editing`, `CPD_Crime_Analysis` and `Liquor_Licensing` folders on the city's server: all "Token Required". I did not try to get a token.
- The City of Champaign "Digital Data Release Agreement" page, the city disclaimer page, the Illinois Data Bank site, the BTAA geoportal records, `transportation.gov` NAD pages, `ilga.gov`: returned an error or a verification screen.
- Illinois Data Bank by registry search: no dataset found with parcel, land use or zoning for Champaign.
- Forest Preserve District of Champaign County: no GIS page found. Searches returned other counties' districts.
- Sanitary District, Mass Transit District, drainage districts, township road districts, county highway department: nothing published.
- Mahomet, Savoy, Rantoul, St. Joseph, Tolono: nothing downloadable found.
- Paid resellers (Regrid, Land Records, ReportAll, Equator, Acres): not usable by the project's rules, and not researched further.

## What I could not reach

- The text of the City of Champaign Digital Data Release Agreement and of its general disclaimer.
- The full catalog of the City of Champaign Hub (a script page). I used the service directory and item metadata instead.
- Whether Zoning Classifications (city layer 15) follows lot lines. Reading that needs a query, which I did not run.
- Whether the USDOT National Address Database holds Champaign or Macon County addresses, and its disclaimer wording.
- The Illinois Data Bank site itself and the BTAA Geoportal search.
- Urbana's `maps.urbanail.gov`.
- The Champaign County GIS Consortium Digital Data Policy (behind login or the store).
- Whether Macon County has since changed the posted license. I read the PDF as published (created 2023-03-14). The Digital Distribution Policy PDF is dated 2008-10-10.

## Method note

Reads were limited to catalog pages, service and layer descriptions (name, description, copyright text, field list, extent, query formats), item license fields, and public PDFs. No record query was run. No token, login, form, proxy or click-through was used. The three data hosts named in the task (`maps.ccgisc.org`, `services.ccgisc.org`, and any address forwarding through its proxy) were not touched. Requests used a generic client name and no personal or project details. Nothing was downloaded other than small catalog and metadata documents, and two Macon County policy PDFs that the county links publicly. Those two were saved to the session's scratch area, not the repository.

## Sources (all read 2026-12-02)

- City of Champaign server directory and layer descriptions: `https://gisportal.champaignil.gov/ms/rest/services` (folders `Open_Data`, `NSD`, `PLN`, `PWD`, `CCGISC`).
- City of Champaign ArcGIS Online items (owner account of the city's GIS team, org id `tpnvcOxxttZuMwYB`), item `3ecbc7baf1a44110a98f6d4420432000` and the listing of that account.
- City staff hosted services: `https://services.arcgis.com/tpnvcOxxttZuMwYB/arcgis/rest/services/` (`bike_share_public_WFL1`, `Map3`, `Social_Pinpoint_Webmap_WFL1`, `Public_County_Map_WFL1`, `City_Owned_Lots_for_Purchase`, `Business_Locations_WFL1`).
- CCRPC portal and its catalog interface: `https://data.ccrpc.org/`; data services page `https://ccrpc.org/divisions/planning_and_development/data_services/index.php`; harvest source `https://data.ccrpc.org/harvest/about/champaign`.
- State of Illinois portal catalog: `https://data.illinois.gov/` (datasets `k5wm-jkx9`, `jnbr-y3e3`, `dvw9-7wyx`).
- Urbana portal closure: `https://cu-citizenaccess.org/2025/11/urbana-quietly-closed-its-open-data-portal-suddenly-several-public-safety-datasets-were-gone/`; Urbana maps page `https://www.urbanail.gov/public-works/page/maps-and-gis`.
- OSM wiki page on the Champaign building import: `https://wiki.openstreetmap.org/wiki/User:Champaigngisupload`.
- Macon County GIS downloads: `https://maconcounty.illinois.gov/downloads/gis` with `.../download/license-agreement/` and `.../download/digital-distribution-policy/`.
- NAD: `https://data.transportation.gov/d/fc2s-wawr`, `https://catalog.data.gov/dataset/national-address-database-nad-text-file`.
- OpenAddresses source files: `https://github.com/openaddresses/openaddresses/blob/master/sources/us/il/champaign.json`, `city_of_champaign.json`, `macon.json`.
- DataCite registry search: `https://api.datacite.org/dois`.
- Equator Studios: `https://gis.equatorstudios.com/illinois_champaign/`.

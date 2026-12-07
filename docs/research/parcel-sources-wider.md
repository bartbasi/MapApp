# Champaign County parcel lines: state, federal, national, academic, commercial, historical and build-it-yourself sources

Researched 2026-12-02 from public web pages and search summaries only. No bulk download, no sign-up, no login, no token, no click-through term, no form. Nothing was requested from `maps.ccgisc.org`, `services.ccgisc.org` or the consortium's portal proxy. No private person is named. This is research, not legal advice. Anything marked **LAWYER** needs a lawyer's eye. This file adds to `champaign-parcel-alternatives.md` and `county-parcel-terms.md` and does not repeat them.

How the pages were read: I used a page-reading tool that returns a summary of each page, plus search summaries. Where I quote, the quote is as that tool returned it. Several university and library pages answered "403 Forbidden" or showed a browser check, so some points rest on search summaries. Each such point is marked.

## The result first

**No. I found nobody who has openly published current parcel outlines for Champaign County, Illinois.** I looked at every state body, federal body, national collection, academic repository, commercial provider and historical archive on the brief's list, and several more. The only places that carry current Champaign parcel outlines are:

- the consortium itself (licensed, redistribution barred, already known);
- paid resellers that hold a copy (Regrid lists 80,369 Champaign parcels, last updated 2026-08-05; Land Records lists about 77,000; ReportAll sells it), none of which allow a free app to ship the lines;
- a University of Illinois WebStore copy for staff and students only (already known);
- one third-party web portal run by an engineering-data company, which does not say where its parcels come from (see candidate 17).

The owner's belief that someone has published it has a real basis, and it is worth saying what that basis probably is. Many Illinois counties do publish parcels openly (Lake, DuPage, Will, per the earlier note), and national aggregators show a Champaign layer on a free map. A free view is not a free copy. Champaign County is not among the counties that publish.

**Three things are genuinely usable and free, but none is a parcel outline:**

1. The federal Public Land Survey System lines from the Bureau of Land Management (township and section lines, public domain label). Usable with one question, below.
2. The USDA field boundaries for Illinois (public domain). These are crop fields, with ownership removed, built from the pre-2008 Common Land Unit data. Usable as a picture of fields. They are not property lines.
3. Public-domain historical maps: the Champaign and Urbana Sanborn maps of 1915 and earlier, and the county atlases of 1893, 1913 and 1929. These describe lots in the older towns and rural owners at those dates, not today's lines.

**The one route that could change the answer is a request, not a download.** Regrid runs a program, Data With Purpose, that gives qualifying nonprofit, academic and research projects a free bulk snapshot of its standard-schema parcel data for any county (Regrid page, quoted in candidate 5). The program page does not say whether open source software projects qualify, and the license terms I could read forbid bulk redistribution. So it might supply a lawful working copy for the owner's own use and for checking, and probably would not allow shipping the lines in a public app. That needs a written question to Regrid and the owner's decision. I did not apply or contact anyone.

**Building lines from public facts (leads 7a to 7c)** is possible for some parcels and not for others. My honest numbers, which are estimates and not measurements:

- Rural parcels that are whole aliquot parts of sections (halves, quarters, eighties, forties) can be drawn by rule. Accuracy depends wholly on where the grid is placed. On the open PLSS data the grid is typically off by about 100 feet and sometimes up to 600 feet. That is fine for "this is the south half of the section" on a hunting map and wrong for "the fence is here".
- Subdivision lots can be drawn exactly from the recorded plat, but only by someone who can see the plat. I could not confirm that Champaign County's recorded plats are free to view online.
- A "stand on the corner pin" feature can reach the accuracy of the phone's GPS, about 10 to 30 feet in open country, with a second known pin fixing rotation. It cannot reach survey grade, and the app must say so.

## Ranked table of every candidate

Verdicts: **Usable** (license or statute allows copying and redistribution in a free app), **Usable with a question** (probably usable, one fact unconfirmed), **Ask first** (a lawful copy might be obtained by a request), **Not usable**, **Not parcels** (usable data, but not property lines).

| # | Candidate | What it would give | License wording (where read) | Accuracy and date | Effort | Verdict |
|---|---|---|---|---|---|---|
| 1 | BLM national PLSS (CadNSDI), township and section polygons | Township, range and section lines for Illinois | Other BLM CadNSDI entries carry the "Public Domain" label (`usa.gov/publicdomain/label/1.0`, data.gov catalog, via search summary). The ISGS-hosted copy of the Illinois layer states no license (REST page: "License: the page does not state a license"). Credit line: "Compiled by the Bureau of Land Management (BLM), National Operations Center (NOC), OC-530." | BLM says the data are "not better than the sources from which they were derived", not a legal document (earlier note, summary). Illinois layers seen: Township, Section, Intersected. No quarter-section layer seen. | Low. Download once, build tiles. | **Usable with a question**: confirm the license on BLM's own Illinois metadata page, which I could not open |
| 2 | USDA ARS "Agricultural land use by field: Illinois 2010-2020" (ACPF field boundaries) | Crop-field polygons for all of Illinois | data.gov entry: "Public domain under the USA.gov Public Domain label 1.0. Access level is public." Publisher: USDA Agricultural Research Service. Also on DataLumos (project 250720). | Built from pre-2008 Farm Bill FSA Common Land Unit data, "extensively edited" to match 2009 land cover. "All USDA programmatic and ownership information from the original data was removed. The data no longer reflects discrete ownership patterns." No accuracy figure given. Updated 2025-11-21. | Low to medium (a large zip) | **Usable, but not property lines.** Fields cross ownership lines and one owner has many fields. |
| 3 | USDA NASS Crop Sequence Boundaries | Algorithm-drawn field polygons from satellite crop layers | 2022 metadata: "considered public domain and free to redistribute" (search summary) | NASS says the boundaries are "of crops grown only, not ownership boundaries or tax parcels". Keeps the positional accuracy of the 30 m Cropland Data Layer. | Low | **Not parcels.** Weaker than candidate 2 for fields. |
| 4 | USGS PAD-US 4.0 (Fee layer) | Outlines of publicly owned land (federal, state, most local) | USGS catalog: public-domain label (search summary). One sibling entry says "no license information". | Coverage of local parks "incomplete". No Illinois or Champaign check made. | Low | **Usable for public land only.** Does not touch private parcels. |
| 5 | Regrid "Data With Purpose" (free bulk snapshot for nonprofits, academics, researchers) | Current county parcel outlines, standard schema | Program page: "non-commercial projects that create public or community benefit." "Standard Schema... a single current bulk snapshot at no cost." Researcher terms: "will not resell or provide bulk downloads of the parcel data and associated assessment information"; polygons may be rendered on maps only "in a manner that reasonably prevents" copying substantial geometry. | Regrid takes data "directly from counties". Champaign: 80,369 parcels, updated 2026-08-05. | Needs an application by the owner | **Ask first.** The terms read against shipping lines offline in a public app. See detail. |
| 6 | Regrid Data Store, API, Esri Living Atlas tile layer | Same data, paid or view-only | Store license: "nonexclusive, non-transferable"; may not make the data "available to third parties"; may "render high resolution parcel polygons on maps viewable by Licensee's customers" if copying a large share is not easy; credit required, may be on the licensee's website for a mobile app; one-year term, then "cease all use of the data or delete". API terms: "may not... cache the Data or otherwise store Data offline without written approval". | Quarterly or rolling refresh | Money, and a license | **Not usable** (cost, and a one-year term and no-offline rule) |
| 7 | Land Records, ReportAll, LightBox, ATTOM, CoreLogic | Same data, paid | Land Records (earlier note): "private use only and under no circumstances may this data be made publicly available." ReportAll, LightBox and ATTOM: terms are in contracts I could not read. ATTOM's site terms "exclude the right to modify, resell, or create derivative works". | | Money | **Not usable.** None showed a free or open-source program. |
| 8 | ISGS statewide PLSS (Illinois Geospatial Data Clearinghouse) | Township and section lines, plus line types | Metadata: copyright "held by the University of Illinois Board of Trustees", fair use if credited, "reproduction beyond fair use requires permission". Clearinghouse terms: credit the source, "It is your responsibility to determine the copyright holder", acceptance by use. | "Average locational error is estimated at about plus or minus 100 feet, but some areas have errors up to about 600 feet." Traced from 7.5 and 15 minute USGS quads, 1960s to 1985. Not for scales above 1:62,500. | Low | **Not usable as is.** Not an open license. Prefer candidate 1. |
| 9 | ISGS "Illinois_Parcels_Database" map service (`maps.isgs.illinois.edu/arcgis/rest/services/IL_Parcels/Illinois_Parcels_Database/MapServer`) | Unknown. The name suggests a statewide parcel compilation. | None readable. The address returns the ArcGIS login page. | Unknown | I did not probe it (no login or token allowed) | **Not usable. A lead to ask about.** A written question to the ISGS would settle what it holds and whether counties' parcels in it carry restrictions. Almost certainly it holds copies of county files under their licenses. |
| 10 | IDNR "OMLP" parcel fabric (`gis.prairie.illinois.edu/.../OMLP_Parcel_Fabric_No_LandUse`) | Parcels of land the Department of Natural Resources owns, manages or leases | Item page: license, credits and access fields blank | Not stated | Low | **Not private parcels.** State-owned sites only, no license stated. Of use only if the app wants state land. |
| 11 | Historical Sanborn maps: Champaign and Urbana, March 1915 (UIUC) | Lot lines, building footprints and lot dimensions inside the two cities, 1915 | UIUC record: rights statement "In the public domain" (search summary) | Scale and georeferencing not confirmed. UIUC lists 24 sheets (Champaign) and 14 (Urbana). | Heavy: georeference by hand | **Usable, historical.** See lead 6. |
| 12 | Library of Congress Sanborn: Champaign 1897 (7 sheets), Urbana 1909 (15 sheets) | Same, older | LOC says its Sanborn collection is public domain and free to use and reuse (search summary) | Not georeferenced as far as I found | Heavy | **Usable, historical.** Older than candidate 11. |
| 13 | County atlases and plat books: 1893, 1913, 1929 | Rural owner outlines by section, and city plats, at those dates | Published before 1931, so out of US copyright (see lead 6). UIUC holds a digital copy marked "No Copyright - United States" (search summary, edition not confirmed). The 1978 reprint is a modern work. | Drawn pictures, not surveys | Heavy | **Usable, historical.** |
| 14 | BLM General Land Office survey plats and field notes (`glorecords.blm.gov`) | The original 1820s and 1830s township surveys: section corners, distances | Federal records | Original survey; the basis of all later lines | Heavy | **Usable. A source for building, not a layer.** |
| 15 | USGS historical topographic maps (topoView) | Section lines and some roads at 1:24,000 and 1:62,500 | Federal map product; one UIUC copy shows "No Copyright - United States" | Standard map accuracy, tens of feet at best | Medium | **Usable. A cross-check, not a parcel layer.** |
| 16 | OpenStreetMap, Overture Maps | Roads, buildings, some land use. No parcels. | ODbL. The OSM wiki records that a statewide parcel import was reverted and the importer blocked. | | | **Not parcels.** |
| 17 | Equator Studios Champaign portal (`gis.equatorstudios.com/illinois_champaign/`) | Says it offers "parcel boundaries" and "building footprints" for download in DWG, SHP, GeoJSON and other formats | No license stated. The page does not say where the parcels come from. | Unknown | | **Not usable.** A third-party resale of unknown origin. Probably a copy of the consortium's data. Do not use. |
| 18 | Third-party copies of the consortium file (ArcGIS Online student copies, OpenAddresses proxy source) | The same lines | None | | | **Not usable.** The consortium's license bars redistribution outside the licensee's organization (quoted in a search summary of its data page; Piatt County's license says the same). A copy re-posted by someone else carries the original owner's restriction and the poster had no right to give it. |
| 19 | Build from public facts (leads 7a to 7c) | Aliquot parcels, plat lots, user-entered deeds | Facts are not copyrightable (*Feist*, earlier note) | See lead 7 | Large | **Possible, partial.** |

## Detail by lead

### Lead 1: State of Illinois bodies

**Nothing at state level publishes Champaign County private parcel outlines.** Body by body:

- **Department of Revenue.** I found no parcel layer. Revenue holds assessment rules and statistics. One Lake County parcel record credits the Department of Revenue and the International Association of Assessing Officers, but only as a data standard.
- **Department of Transportation (IDOT).** It has a GIS data share program (`idot.illinois.gov/transportation-system/local-transportation-partners/gis-data-share`) built around a statewide road layer and a data sharing agreement for "HERE" proprietary map data. Its download site has terms and says IDOT "does not guarantee the data's accuracy". I found no right-of-way parcel layer. IDOT plan sheets (`apps.dot.illinois.gov/eplan`) show right of way on individual projects as PDFs. Those are public documents but cover only road corridors, and a bulk copy would be scraping of a kind the brief forbids.
- **Department of Natural Resources.** Its OMLP database maps land it owns, manages or leases and has been moved to a parcel fabric. The public can view site boundaries and deeds of IDNR-bought parcels (IDNR article, via search summary). That is state land only (candidate 10). The Natural Resources Geospatial Data Clearinghouse (run by the ISGS) carries nature preserves, wildlife areas and administrative boundaries. A 2015 "State-Owned Open Space" layer is listed, with a download noted for some northeastern counties only (search summary).
- **Department of Agriculture, Environmental Protection Agency, Emergency Management Agency.** Searches found no parcel layer. Not confirmed by reading their data pages.
- **Office of Broadband** (Department of Commerce, with the University of Illinois Broadband Lab). Its mapping hub carries county boundaries and broadband eligibility by location, and a county dashboard for BEAD eligibility. No parcels found.
- **State Police NG911 program.** It collects road centerlines and address points under a state data model, checked by Western Illinois University's GIS Center, and says a statewide dataset that any municipality or county can download is a byproduct (Esri article, via search summary). The required layers named were road centerlines, address points and boundaries, not parcels. The address-point angle belongs to the other researcher.
- **Illinois Geospatial Data Clearinghouse (ISGS).** Its terms of use ask for credit and say "It is your responsibility to determine the copyright holder for any particular item." It carries the PLSS layer and no Champaign parcel layer. Two things on the ISGS and Prairie Research Institute servers are worth a written question: the "Illinois_Parcels_Database" service (candidate 9, behind a login) and the IDNR parcel fabric (candidate 10).
- **State open data portal (data.illinois.gov) and the Illinois GIS Association.** I found no statewide parcel dataset on the portal, and no statewide parcel initiative by the Association. The 2008 Illinois GIS strategic plan and a 2011 federal grant report about nine northeastern Illinois counties both note there is no standard statewide parcel database. The ArcGIS Online search in the earlier note found the same.
- **Illinois Digital Archives and the Illinois State Archives.** They hold the original federal survey field notes (Illinois Historical Land Cover and the University of Illinois' microfilm inventory, via search summary), which matter for lead 7, not for current lines.

### Lead 2: Federal bodies

**No federal body publishes private-land parcel polygons for Champaign County.** The 2007 National Academies report on a national parcel system said little progress had been made, and I found nothing since. Federal custodians of land ownership data cover federal land. Be exact about the three that matter:

- **BLM CadNSDI PLSS.** The national dataset is the best open copy of the grid. Federal works carry no copyright, and other BLM CadNSDI items in the data.gov catalog carry the usa.gov "Public Domain" label (via search summary). The ISGS's copy of the national layer lists three layers for Illinois: Township, Section and Intersected. The description says "First Division" only, meaning sections. I did not find a "Second Division" layer (quarter and quarter-quarter sections) for Illinois, and a BLM availability table from 2019 lists Illinois as a download from BLM's own navigator, so a copy with more divisions might exist there. **I could not open BLM's pages directly to settle this.** Its accuracy is the accuracy of its sources (earlier note). Updated quarterly per one catalog.
- **ISGS PLSS.** The state copy (edition 2.2, April 2003) has the weaker license and the stated error of about 100 feet, up to 600 feet. It was traced from 1960s to 1985 USGS quads. The ISGS says its layer includes estimated sections where land was never surveyed under the PLSS (French land grant areas), which does not affect Champaign County. Best open copy: the BLM one. If the BLM and ISGS lines disagree, the BLM layer is the one with a public-domain label.
- **HIFLD Open, FEMA, HUD, USDA, USACE, EPA, DOT, Census.** None publishes a private parcel layer. Census TIGER gives roads, hydrography and boundaries, with no parcels (data.gov Champaign TIGER listings). FEMA flood maps and the HIFLD open tier carry no parcels that I could find. I could not confirm whether HIFLD's restricted tier carries any. Restricted tiers need login and are not usable here anyway.
- **PAD-US** is the one federal layer of owned land that reaches below state level, for public land only.

### Lead 3: USDA field boundaries

- **Common Land Unit (CLU).** Section 1619 of the 2008 Farm Bill restricts disclosure of producers' information, including CLU attributes (search summaries of the statute and a farmland-group fact sheet). Current CLU data is not public. I found **no archive of a raw pre-2008 Illinois CLU file**. The USDA's own Illinois field dataset (candidate 2) says it started from the pre-2008 CLU data, which shows the raw files existed in the public era, but it released only an edited and ownership-stripped version. I could not confirm that any university or library holds a copy of the raw pre-2008 files, and I could not check what license the pre-2008 release carried. Federal data released before the restriction is public domain as a federal work. Whether a copy someone kept can be used after the 2008 statute is a question I would put to a lawyer. **LAWYER.**
- **What fields are, against ownership.** CLU outlines follow farm operations (who farms a field), not title. A field can be rented from several owners. A quarter section owned by one person may hold three fields. A field may straddle a property line. Candidate 2 removed even the operator. Do not present these as property lines.
- **Crop Sequence Boundaries** (candidate 3) do not use tax parcels or ownership at all and are drawn by algorithm.
- **What this is good for.** Field polygons are a real and free picture of cultivated blocks, hedgerows and woodlots. For someone on the ground, a field edge is often a better thing to show than a property line they cannot see.

### Lead 4: National open parcel collections, academic and nonprofit

I searched for a nationwide or Illinois parcel set on Zenodo, Harvard Dataverse, ICPSR, the Illinois Data Bank, IDEALS, Hugging Face, Kaggle, data.world, Source Cooperative, AWS and Google public datasets, GitHub, Overture and OpenStreetMap. **Result: none holds Champaign County parcels.** Specifics:

- **Source Cooperative** returned only a county-boundary set. No parcels.
- **Minnesota** publishes a statewide compilation of opt-in counties (a model for what Illinois lacks).
- **OpenAddresses.** Its Champaign source goes through the consortium's proxy (earlier note). Not a license.
- **OpenStreetMap.** The wiki says parcels are contentious, a statewide import was reverted, and imports need a documented plan. Parcel imports are a poor fit.
- **Academic repositories.** The University of Illinois Library's land ownership guide for Champaign County lists only printed plat books and atlases, and says "very few items are available online." Nothing in IDEALS or the Data Bank turned up.
- **The Wallace-pARCs site** (`wallaceparcs.uea.ac.uk/USA/Illinois/`) is a directory of about 300 PDFs of conservation easement and public land documents for Illinois. It does not describe itself and I found no parcel data and no license. Not relevant.
- **Nationwide commercial aggregations** (Regrid, ATTOM, LightBox, Land Records, Smarty) are paid. Regrid's nationwide package was reported at $25,000 a year (search summary).
- **A re-posted copy of the consortium's licensed file** cannot be used. The consortium's license bars "reproduction or redistribution of digital data products derived from the provided digital data for use outside Licensee's organization" without written permission (search summary of its data page, matching the Hurlbert record). A third party who got the file under that license had no right to pass it on, so a copy from that party carries the same bar, and taking it would also involve taking something from someone who could not lawfully give it.

### Lead 5: Commercial providers

The project cannot accept a license or spend money without its owner. This is for his information. Quoted terms are from pages I could read.

**Regrid** (formerly Loveland Technologies). Sells all 102 Illinois counties. Champaign: 80,369 parcels, last updated 2026-08-05 (store page). It "source[s] our data directly from counties, states, municipalities and their designated vendors wherever possible" (Regrid FAQ).

- Data Store license (`app.regrid.com/store/license`): "Loveland grants a nonexclusive, non-transferable license to LICENSEE to use the data." The licensee may not resell, sublicense or make the data "available to third parties". The licensee may "Render high resolution parcel polygons on maps viewable by Licensee's customers" provided the customers cannot easily copy a large share of the geometries. "LICENSEE will credit LOVELAND Technologies as a Data Source with a link to regrid.com on each public facing webpage." For a mobile app the credit may sit on the licensee's website. Term: one year, then "cease all use of the data or delete the data entirely". The data covers one export, no updates.
- API terms (`regrid.com/terms/api`): "Customer may not (i) cache the Data or otherwise store Data offline without written approval from Company". A separate clause lets the customer "cache or store the parcel records retrieved or collected by the API", conditioned on destroying them when the agreement ends. Geometry may be used in "web and mobile applications" and no other derivative works without written approval.
- Researcher terms (`regrid.com/terms/researchers-academics`): non-commercial use by colleagues and peers. "Researcher will not resell or provide bulk downloads of the parcel data and associated assessment information". Assessment information may not be shown "in a website accessible to the public". Polygons may be shown on maps "in a manner that reasonably prevents" copying of substantial geometry. Credit "LOVELAND Technologies" as a data source in "any written work".
- Free programs. **Data With Purpose** (`regrid.com/purpose`): for researchers, academics and nonprofits using parcel data for "non-commercial projects that create public or community benefit". Standard schema: "a single current bulk snapshot at no cost", for counties, states or the nation. Anything beyond that, "propose a budget". "Commercial use isn't allowed." "The page doesn't say whether open source or software projects are eligible." A free tile layer of nationwide boundaries also exists through Esri's Living Atlas, as view-only premium content that needs an ArcGIS login.
- **Reading.** Play, Inc. is a company. Whether it counts as a nonprofit for this program is a question for Regrid. The researcher terms and the display clause both point to showing lines in a way that prevents copying of the data, which is the opposite of a bundled offline parcel archive that any user could extract from the phone. The honest expectation: Regrid would allow the owner to use the snapshot to check the app against, and would probably refuse offline redistribution under the GPL. Only Regrid can say. **LAWYER** before any signature.

**ReportAll USA.** Sells Champaign County, Illinois shapefiles (paid, volume discount above $2,500). Says customers can "license our full database or maintain a real-time connection". Its public terms are for its LandGlide phone app (2017) and say the data are copyrighted. No redistribution terms for the data were readable. The Champaign County, Ohio page it also lists ($200, 27,650 parcels) is a different county.

**Land Records (`landrecords.us`).** Champaign: one-time $260, annual $455, web service $200 a month. Terms barred public use (earlier note).

**LightBox.** Parcel API covers over 155 million parcels with ownership, tax and land use fields. Terms are in a Master Services Agreement and "Additional Service Terms" I could not read. No program for nonprofits found. A name clash: "Lightbox API" from Disconnect, Inc. is a different company.

**ATTOM.** Parcel boundaries refreshed quarterly in Shapefile, GeoJSON and GeoParquet, with Essential and Plus tiers. The data license is separate from the website terms and was not readable. No nonprofit pricing found.

**CoreLogic.** Not researched beyond the brief; the large brokers license under negotiated contracts.

**Sidwell Company** (St. Charles, Illinois). A mapping vendor for county cadastral work (Pope County, McLean County edits, Cook County's historical "Sidwell maps"). I found nothing tying it to Champaign County, and no terms. The Cook County Clerk sells its digital tax map for a base fee of $30,000 (county page, via search summary), which shows how a county can price what it holds.

**DEVNET and Beacon (Schneider Geospatial).** Beacon is a county map viewer. Each county sets its own terms. Ogle County's Beacon site shows a disclaimer and needs acceptance of a liability limit. I could not identify who hosts Champaign County's assessor lookup, so I cannot say whether a vendor holds rights. A vendor generally hosts the county's data under the county's rights, so a vendor is not a separate source.

### Lead 6: Public domain historical maps

**Copyright rule used.** Works published in the United States before 1931 are public domain as of 2026. That is general knowledge, and **LAWYER** should confirm it for each item before use. A 1929 atlas qualifies. A 1978 reprint is a new work.

| Item | Date | What it shows | Status as found |
|---|---|---|---|
| Atlas of Champaign County (Ogle) | 1893 | County, townships, owners' names and acreage on rural plats, city plats | Listed in the UIUC library catalog (printed and microform). Combined reprint of 1893, 1913 and 1929 exists (1978, Unigraphic; also a 1984 entry), which is a modern work. Full free scan not confirmed. |
| Standard Atlas of Champaign County (Ogle) | 1913 | Same, with village and city plats | The Osher Map Library catalogues it (LC call number G1408.C4 O4 1913), with no rights statement and no download on the page. A UIUC digital item "Atlas of Champaign County, Illinois" is marked "No Copyright - United States" (search summary), edition not confirmed. A dealer sells restored copies. |
| Standard Atlas of Champaign County | 1929 | Same | Held in print. Digital copy not found. |
| Sanborn, Champaign, March 1915 | 1915 | Streets, lots, building outlines, materials, usually street addresses and sometimes lot dimensions | UIUC digital library, "In the public domain" (search summary), 24 sheets. |
| Sanborn, Urbana, March 1915 | 1915 | Same | UIUC, 14 sheets. |
| Sanborn, Champaign, Nov. 1897 (7 sheets), Urbana, June 1909 (15 sheets) | 1897, 1909 | Same | Library of Congress, public domain and free to use (search summary). |
| Later Sanborn (1920s to 1950s) | | | Held by the UIUC Map Library for in-library use. Not in the public domain, per the library. |

**Do they show lot lines and dimensions?** Sanborn maps show building footprints and the lots they sit on, and the street names. Lot lines appear, but dimensions are not reliably given, and the maps are meant to show fire risk, not title. County atlases of the period show rural parcels by owner, as outlines with acreage, drawn from deeds, and show city plats of additions (blocks and lots).

**Georeferenced?** I found none. I searched for Allmaps, Map Warper and Illinois georeferencing projects and found no reference to any for these sheets. Georeferencing 24 plus 14 sheets by hand, against modern street corners, is a manageable job, though it is work for a person.

**How much of today's lot pattern do they describe?** I could not measure this. My judgment from general knowledge, not from a source: the street grids and block shapes of original Champaign and Urbana and the older additions are largely unchanged since 1915, so lot patterns in the oldest neighborhoods would still match in many blocks. Lot divisions, combinations and replats after 1915 are numerous, and the maps would be wrong for those. For rural land they describe ownership in 1893 to 1929, which has since changed hands, though the section and quarter lines they show are as stable as the PLSS.

**Illustrative use.** These maps are helpful as a visual underlay and as a check on a drawn line, not as a parcel layer. Using them as parcels would repeat the main flaw of the PLSS option, in a harder form.

**Where to find original survey records.** The BLM General Land Office site (`glorecords.blm.gov`) holds scans of survey plats and field notes. The site warns it does not hold every record. Illinois field notes' originals are at the Illinois State Archives (search summary).

### Lead 7: Building lines from public facts

#### 7a. Rural parcels by aliquot parts

**The idea.** Take the assessor's short legal description and acreage (a record the county must release by FOIA at media cost, route 1 in the earlier note). Parse "NW 1/4 of SE 1/4, Sec. 12, T20N R9E, 40 acres" into a township, range, section and fraction. Cut the section polygon from the PLSS grid by rule.

**What exists.**
- **pyTRS** (Python) parses real-world PLSS land descriptions into township, range, section and aliquot fields (GitHub). Its license is a "Modified Academic Public License" that "DISALLOWS ANY COMMERCIAL OR FOR-PROFIT USE, MODIFICATION, AND DISTRIBUTION", so it cannot go into a GPL app. Its author says it is not for legal descriptions. The parser is the easy part. The grammar of aliquot parts is small and could be written fresh, which also avoids the license.
- **pyTRSplat** draws plat images from those descriptions, as PNG or PDF, not map geometry.
- **brsloan/patent-platter** and **patent-platter-SVG** (JavaScript, 2020) draw aliquots of land patents. No license shown on the topic page.
- **Others** on the GitHub "plss" topic: a Kansas Geological Survey tool (LEO) that handles section-level locations, Townshipamerica (hosted, needs a key), and a data pack for an ATAK plugin built from BLM CadNSDI data.
- **I found no published method or tool that draws whole-county parcels from assessor descriptions.** The nearest, a hobby project to extract parcels using township, range and section, does nothing for counties where no parcel file exists.

**How many parcels could be drawn by rule?** Unknown. I found no measurement of how many Champaign County parcels are whole aliquot parts. My expectation, which is a guess: most of the county's roughly 80,000 parcels are town lots, subdivision lots and small rural homesites, which this method cannot draw. The aliquot method fits the large farm tracts, which were the parcels that mattered most when this was written for hunters. A way to measure it: with the assessor's file (FOIA), count the records whose legal description parses to a clean aliquot part and whose stated acreage matches the nominal area of that part within a few percent. That test needs only the FOIA data and no outlines.

**Accuracy.** Two errors add:
1. **Grid error.** The ISGS layer is about 100 feet typical and up to 600 feet. A better placement is available, because Champaign County's section lines are mostly the centerlines of section-line roads, so snapping the grid to road centerlines (TIGER or OSM, both open) would likely improve it. That is my idea and is not tested.
2. **Section shape error.** A nominal section is 5,280 feet square, but the original survey left excesses and shortages that the rules threw into the north and west rows, and the Third Principal Meridian survey was not precise (ISGS, via search summary: it "deviates more than a mile from a true north bearing over the length of the state"). Acreage will not match nominal: an "80" may be 78 or 82 acres. The assessor's acreage catches this and also flags the parcels the rule cannot draw. Fractional parts of irregular sections (government lots) cannot be drawn by rule at all.

**Corner coordinates.** Every section and quarter corner is by law a public land survey monument (Illinois rules, via search summary), and surveyors who use one must record a monument record at the Recorder (Land Survey Monuments Act, 765 ILCS 220; recording is charged at the miscellaneous document rate). I found no Champaign County list of corner coordinates, and the Illinois program comparable to Missouri's coordinate project does not appear to exist. The City of Urbana runs a 79-station horizontal control network from 1997 (city page, via search summary). So surveyed corner coordinates are not available as open data. They exist as paper monument records.

**Conclusion 7a.** Worth doing as a coarse layer, labelled as drawn by rule, with a stated error of at least 100 feet. Useless for boundary disputes. Honest value: a user can tell which quarter-quarter they are standing near, and the assessor's acreage gives a reasonableness check on each polygon.

#### 7b. Recorded plats and deeds

**Bearings and distances are facts.** Plotting them uses no one's map. Tools and formats:

- **Free web plotters.** "Free Deed Plotter" (`mapscaping.com/deed-plotter/`) handles lines and curves (by radius, central angle, arc length, chord), checks closure, gives area, rotates for magnetic bearings, and moves the whole parcel by dragging its start point. Its source license is not stated. A hobbyist plotter on the SparkFun forum is JavaScript, with source at GitHub (`AndrewR74/Deed-Plotter`), license not stated, and it can anchor a deed to a surveyed point and rotate it about that point using a second point (see 7c).
- **Open source.** `domfahey/metesParser` (Python, AGPL-3.0): checks closure, handles line and arc comparisons, exports GeoJSON and DXF. It is a proof of concept, and AGPL-3.0 is compatible in principle with a GPL v3 project but should be read by a lawyer. The QGIS "Easting" plugin extracts calls from deeds and recomputes the traverse, but it runs on a hosted paid service. Esri's DeedDrafter was on GitHub (its address returned 404 for me). Others named were commercial: DeedMapper, DeedPro, Land id, Sandy Knoll.
- **Building blocks I would use instead.** The geometry is simple: walk a traverse in a local plane, close it, close error and area by the shoelace formula, arcs by radius and chord. Open libraries (turf.js, proj4js, GeographicLib) cover the position maths. I name them from general knowledge, not from this research.
- **LandXML.** An XML interchange format for survey and civil design data, with a Parcel element (via the Singapore LandXML mapping and ePlan documents). Version 1.2 is from 2008. A 2.0 draft appeared in 2014 and was not finalized as of 2025 (Wikipedia). I found no license statement. Illinois surveyors do not file in it. It matters only if the app imports files from others.

**Are recorded plats free to view online?** I could not confirm it for Champaign County.
- The county's 2022 budget says the Recorder's archive is available and searchable online, and a goal to digitize and index all county plats. The e-recording agreement says images are available "on our Laredo/Tapestry search engines" (search summaries; the PDFs would not read for me). Laredo and Tapestry are commercial records search systems, and such systems generally charge a subscription or per-page fee. Champaign's fees were not found.
- Third-party listings give the general recording fee as $61 and no separate plat copy fee. Other Illinois counties charge per page for plat copies (Ogle $10 a page; Effingham $109 to record a plat), for comparison only.
- Recording moved under the County Clerk and Recorder in 2022. Phone (217) 384-3720 (directory listing).
- **City of Champaign** carries a "Final Plats" page (`champaignil.gov/?p=71459`, 403 for my tool). The cities' subdivision plats belong to the other researcher.
- Champaign County *Hurlbert* point (earlier note): the PDF tax maps are public records that must be disclosed.

**Pitfalls.** The recorded plat controls in a subdivision. Old deeds use magnetic bearings, call for monuments that are gone, and contradict each other. Surveyors resolve these using the Illinois rule that gives boundary decisions to licensed land surveyors (Lake County notice quoted in the earlier note). The Illinois boundary survey rule (68 Ill. Adm. Code 1270.56) ties positional accuracy to the National Society of Professional Surveyors model standards rather than a fixed ratio (JCAR text, via search summary). I did not find the 1 in 15,000 ratio I half remembered.

**Conclusion 7b.** Fine for a tool where a user types or picks the calls. As a way to build the county's whole parcel layer it is a research project (earlier note). Its real obstacle is access to the plat images, not open formats.

#### 7c. A feature for the app

**What it is.** The user enters a deed's calls, or picks an aliquot part. The app draws the parcel. Anchor it either to a section corner chosen from the grid, or to the spot where the user stands on a known corner pin. A second known point fixes rotation. The existing open work: the SparkFun deed plotter does this "RTK localization" (anchor to a surveyed point, rotate about it with a second point, optional scale solve, report residuals), and its author warns "not intended to provide survey-grade results." That is a design reference, not code to copy, since its license is unstated. metesParser and the free web plotter cover closure and curves.

**Accuracy to expect.**
- Phone GPS in the open: about 10 to 30 feet (general knowledge; no source read). Under tree canopy, worse. A user who stands on a pin gets a pinned position with that error.
- The anchoring step removes the grid error (100 to 600 feet) for the area between the two pins. That is the strength of the idea: a local fix beats a regional grid.
- The deed's closure is a separate error. A deed that misses closure by 1 foot in 1,000 across a 2,640 foot side leaves 2.6 feet. Small beside the phone's error.
- Two pins 2,640 feet apart with a 20 foot error each give a rotation error of about 0.9 degree, which moves the far end of a 2,640 foot line by about 40 feet in the worst case. Pins far apart help. This is my arithmetic.

**Pitfalls.**
1. **Basis of bearings.** A deed's north may be true, magnetic (of the deed's date), the plat's assumed north, or grid. State what the deed says. Rotation from the second pin will correct a wrong basis for the area covered.
2. **Magnetic against true north.** Declination near Champaign has changed over the 1800s and 1900s and is a few degrees. NOAA's historic declination calculator covers 1750 to now for the contiguous US. I did not read Champaign's values. A deed from the 1950s that gives magnetic bearings is off by a few degrees from true, which is 50 to 100 feet over a quarter mile. Let the user enter the deed year and compute declination from NOAA's model or let the second pin absorb it.
3. **Grid against ground distance.** Plats and deeds give ground distances. State plane coordinates (Illinois East zone covers Champaign) are grid distances. The difference at Champaign is a few hundredths of a percent, about a foot or less a mile by my estimate. Small beside phone error, so draw on the ground by a local tangent plane.
4. **Curves.** Plats call arcs by radius and chord or arc length and bearing, and the chord direction differs from the tangent. Closure and area checks catch most errors.
5. **Chain of title and the survey.** The deed may describe a tract that has since been split or surveyed differently. The drawn line is the deed as written, not where the owner holds.
6. **Law and liability.** Only licensed land surveyors determine boundaries in Illinois. The result must carry plain text saying so. **LAWYER.**

**Conclusion 7c.** Buildable with open maths and no outside data, and the part least tied to anyone's license. It does not produce parcels for the county, only for a parcel the user already has a description for. Best expectation is "within a few tens of feet after a two-pin fix, and that is a map, not a survey."

### Lead 8: Anything else

- **Consortium route.** Already known. Hurlbert lets the county refuse. The 2022 agreement makes the consortium a public body (earlier note).
- **Cook County model.** The Cook County Clerk sells its digitized tax map for a base fee of $30,000. Illinois counties are free to charge and license.
- **Other Illinois counties that publish.** Lake, DuPage and Will (earlier note). Macon County publishes its parcel service publicly, which is how Macon is already in the app. Neighbouring counties' terms were not researched here.
- **The ISGS and the IDNR services** (candidates 9 and 10): one email each could settle what they hold.
- **The consortium's own data page** says the download subscription carries parcel numbers only (earlier note). That means that even a signed license would deliver outlines and parcel numbers, and owner names must come from the assessor.

## Everything tried that led nowhere

- Statewide Illinois parcel dataset on data.illinois.gov, the Illinois GIS Association, the Illinois Department of Revenue, Agriculture, EPA or Emergency Management: none found.
- IDOT right-of-way parcel layer: none found.
- Office of Broadband parcels: none; county boundaries and broadband eligibility only.
- NG911 statewide data: road centerlines and address points, not parcels.
- Federal private-land parcel layers (HIFLD open, FEMA, HUD, USACE, EPA, Census, FGDC): none found.
- A raw pre-2008 Illinois CLU archive on a university site or the USDA gateway: none found.
- Source Cooperative, Zenodo, Dataverse, ICPSR, Illinois Data Bank, IDEALS, Hugging Face, Kaggle, data.world, Overture, OpenStreetMap: no Champaign parcels.
- The Wallace-pARCs directory: conservation PDFs, not parcels.
- Free parcels from any commercial provider other than Regrid's program: none.
- A free scan of the 1893 and 1929 atlases: not found. A georeferenced Champaign Sanborn: not found.
- A published method for drawing whole-county parcels from assessor legal descriptions: none found.
- A Champaign County list of section corner coordinates: not found.
- An Illinois PLSS layer containing quarter sections under an open license: not found.
- Champaign County's plat fees and free online plat viewing: not confirmed.
- The deed-drafter repository at Esri's GitHub address: 404.

## What I could not reach

- BLM's own Illinois PLSS metadata page (the search results gave other states' pages). The license and any Illinois second-division data are therefore unconfirmed.
- The University of Illinois digital library pages, the Library of Congress item page, and the BTAA Geoportal (403 or a browser check). The Sanborn and atlas statements rest on search summaries. The 1913 UIUC item's edition is unconfirmed.
- Champaign County government pages (Recorder, Clerk, Assessor), and the City of Champaign pages (403). County plat fees and the Laredo or Tapestry terms are unconfirmed. The County budget and e-recording PDFs would not decode or returned 404.
- The ISGS Illinois_Parcels_Database service and the IDNR parcel fabric: behind login or blank metadata. I did not probe them.
- Regrid's current data terms for the nonprofit program, and the Data Store price for Champaign.
- ReportAll, LightBox, ATTOM and CoreLogic license agreements.
- Whether Hurlbert binds in Champaign County's district today (earlier note).
- How many Champaign parcels are whole aliquot parts: unmeasured.

## Questions for the owner or a lawyer

1. Is Play, Inc. a "nonprofit, academic or research" project for Regrid's program, and would Regrid allow offline parcel lines inside a free, open source app? (Ask Regrid in writing. Do not sign anything before a lawyer reads it.) **LAWYER.**
2. Should anyone write to the ISGS (and the IDNR) to ask what the Illinois_Parcels_Database and the OMLP parcel fabric hold and under what terms?
3. Confirm the BLM license for the Illinois PLSS layer and whether a quarter-section layer exists.
4. Do the owner and a lawyer accept the 1931 cut-off for the 1893, 1913 and 1929 atlases?
5. Does the owner want the app to include a deed-entry tool (7c)? It needs no outside data and keeps the boundary-survey disclaimer.

## Sources

All read 2026-12-02 unless noted. Items marked (summary) were read only through a search summary.

- Illinois statewide parcel layers and related: `https://maps.isgs.illinois.edu/arcgis/rest/services/IL_Parcels/Illinois_Parcels_Database/MapServer` (login page only); `https://gis.prairie.illinois.edu/arcgis/rest/services/OMLP/OMLP_Parcel_Fabric_No_LandUse/MapServer/info/iteminfo?f=pjson`; IDNR OMLP articles (`dnr.illinois.gov/conservation/iwap/expansion-of-idnr-omlp-database.html`, summary); `https://clearinghouse.isgs.illinois.edu/about/terms`.
- PLSS: `https://clearinghouse.isgs.illinois.edu/data/reference/illinois-public-land-survey-system-plss-boundaries`; `https://maps.isgs.illinois.edu/arcgis/rest/services/Reference/PLSS_Public_Land_Survey_System/MapServer/info/iteminfo`; `https://data.isgs.illinois.edu/arcgis/rest/services/Reference/BLM_Natl_PLSS_CadNSDI/MapServer`; `https://webarchive.library.unt.edu/web/20170124203116/http://nationalcad.org/download/PLSS-CadNSDI-Data-Set-Availability.pdf` (summary).
- USDA: `https://catalog.data.gov/dataset/agricultural-land-use-by-field-illinois-2010-2020`; DataLumos project 250720 (summary); `https://www.nass.usda.gov/research-and-science/crop-sequence-boundaries` and the 2022 and 2025 metadata pages (summary); Section 1619 fact sheet, `farmlandinfo.org` (summary).
- PAD-US: `https://usgs.gov/data/protected-areas-database-united-states-pad-us-4` (summary).
- Regrid: `https://app.regrid.com/store/license`; `https://regrid.com/terms/researchers-academics`; `https://regrid.com/terms/api`; `https://regrid.com/purpose`; `https://support.regrid.com/articles/parcel-data-faq`; `https://app.regrid.com/store/us/il`; `https://regrid.com/terms`.
- Other commercial: `https://reportallusa.com/purchase-shapefiles/Illinois/17019` (summary); `https://developer.lightboxre.com/apis/parcels` (summary); `https://www.attomdata.com/data/boundaries-data/parcel-boundaries/` (summary); Sidwell, Cook County Clerk tax map page (summary); `https://gis.equatorstudios.com/illinois_champaign/`.
- Historical: `https://www.library.illinois.edu/funkaces/landownership/champaign`; `https://oshermaps.org/container?id=89578` and `?id=89577`; UIUC digital library Sanborn items `ce42ef20-c451-0133-1d17-0050569601ca-1`, `adf639f0-c451-0133-1d17-0050569601ca-c` (summary); Library of Congress Sanborn items (summary); `https://glorecords.blm.gov` (summary); USGS topoView (summary).
- Building lines: `https://www.github.com/JamesPImes/pyTRS`; `https://www.github.com/topics/plss`; `https://github.com/topics/platting`; `https://github.com/domfahey/metesParser`; `https://mapscaping.com/deed-plotter/`; `https://community.sparkfun.com/t/interactive-deed-plotter-with-rtk-localization-kml-export-and-csv-reporting/67705`; `https://plugins.qgis.org/plugins/easting/`; LandXML (Wikipedia, summary); Land Survey Monuments Act 765 ILCS 220 (summary); 68 Ill. Adm. Code 1270.56 (summary); NOAA declination calculators (summary).
- Champaign records: County 2022 budget pages `080-023.pdf`, `614-023.pdf` and the e-recording agreement (summary; the PDFs would not read); `https://www.urbanaillinois.us/HCP` (summary).

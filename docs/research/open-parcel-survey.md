# Where parcel outlines are published openly: Illinois counties and US states

Researched 2026-12-02 from public web pages only. Nothing was downloaded, no form or click-through term was accepted, and no map service was queried. No parcel owner is named here. This is research, not legal advice. Where I could read only a search summary instead of the publisher's own page, I say so.

## The result first

### (a) Illinois counties the app could use today, nearest to Champaign and Decatur first

No county near Champaign or Decatur publishes parcel outlines under an open license. The nearest ones that do are 70 to 140 miles away. In order of distance:

1. **Kankakee County.** About 75 miles northeast of Champaign. Parcels sit on the county's open data site with the parcel ID, owner name and gross acres. The dataset says "No License Provided" and is public. This is **public with no stated terms**, not an open license, so it needs the owner's decision under Rule 5. The same layer also carries mailing and site addresses, which the app must drop. It had 54,929 records, data updated 2026-01-27.
2. **Kendall County.** About 120 miles northeast. **Open license (CC0).** Parcel ID and GIS acres only, no owner name. Shapefile and GeoParquet downloads.
3. **Will County.** About 120 miles northeast. **Open license** (the county's "Open Geo-Spatial Data License", which allows copying, distribution and commercial use with attribution). Parcels are listed as "Parcels (SOA, Summer 2026)". I could not confirm which fields the file has. One older layer description contradicts the license (see the table). Ask the county which governs.
4. **DuPage County.** About 130 miles northeast. **Open license** (same license family, version 1.0, approved by the County Board 2015). The only county I found with owner (billing) name, parcel ID and acreage in an openly licensed file. The file also has billing and property addresses, which the app must drop. The license says it gives no right to use "Personal Information", so the owner should have that clause read before the billing name is shown.
5. **Lake County.** About 150 miles north. **Open license in effect** ("Lake County, Illinois does not hold a copyright on this data. The County hereby grants any person the right to the data for personal use or business use."). Parcel number only. No owner, no acreage.
6. **Cook County.** About 140 miles north. Public, but the dataset license field says only "See Terms of Use", and I could not read those terms. Polygons carry the PIN and tax districts, no owner and no acreage.

The counties that matter most to the owner are all closed. Champaign (sold under a license, see the earlier note), Macon, Piatt, Vermilion, Edgar, Peoria, St. Clair and Madison either sell the data or restrict it. The details are in the table.

### (b) States whose statewide data the app could use today

With an open license:
- **Utah.** CC BY 4.0 by default and "no constraints" on the parcel page. All 29 counties. **No owner names.**
- **Connecticut.** CC0 according to the federal catalog copy. Owner names are not in the parcel file I read. Coverage not confirmed statewide.
- **Maryland.** Free to distribute if the metadata is kept and the State of Maryland is credited. Statewide. **No owner name field**, but owner mailing address fields are present and must be dropped.

Public with no stated terms, **with owner names**:
- **Wisconsin** (about 1.6 GB, 3.56 million records, annual; some counties redact owners), **Florida** (all 67 counties, owner name in the roll), **North Carolina** (all 100 counties), **Delaware** (described as "Parcels with Ownership Information"), **Montana** (monthly, "most of Montana"; one summary mentions a legal limit on mailing-list use, unconfirmed), **Arkansas** (74 of 75 counties), **Texas** (free but not all 254 counties), **Ohio** (owner likely, not confirmed).

Public with no stated terms, **without owner names**:
- **Indiana** (credit requested, not required), **Hawaii** (all four counties), **New Jersey** (owner names deliberately removed), **Vermont** (has a use policy that bars resale of unaltered copies; partial coverage).

Restricted or not usable as a statewide source: **Colorado** (resale "strictly forbidden", commercial use allowed with credit, partial coverage), **Tennessee** (no bulk or statewide files), **Washington**, **Oregon**, **New York** (38 of 62 counties), **Minnesota** (opt-in counties), **Virginia**, **West Virginia**, **Nebraska** ("internal use" wording), and states with no statewide set (Alaska, Iowa, Missouri, Michigan, Pennsylvania, Kentucky).

None of these states is near Illinois except Indiana (no owners, so it gives outlines only), Wisconsin (owners), and the four neighbours with nothing (Iowa, Missouri, Kentucky, Michigan).

## The three surprising findings

1. **Macon County has a written license that forbids what the app does.** The project notes say Macon posts no terms. The county's GIS downloads page carries a "License Agreement" and a "Digital Distribution Policy". The agreement says: "Reproduction, modification, or redistribution of digital datasets of the GIS data or products derived there from, outside of Licensee's organization or entity, is expressly forbidden." The policy prices parcels at "$0.10 per parcel". The owner's word that Macon allows a stored copy is the only basis in the project, so it should be put in writing (see D25).
2. **Peoria County's "Open Data License Agreement" is not open.** The portal says the data is free for "not for profit" users, but the license allows use "for internal, governmental consulting purposes only" and bars giving the data to anyone outside the licensee's organization.
3. **Kendall County releases its parcels as CC0.** It is a small county next to the Chicago area, and its license is the cleanest in Illinois. Meanwhile the biggest names (Cook, Kane, McHenry) restrict or do not state terms.

## Illinois: county table

Kind: **Open** = open license. **No terms** = public with no stated terms. **Restricted** = license agreement, fee or no redistribution. Dates in "Read" are 2026-12-02 unless shown. "Owner / ID / acres" says what the polygon file carries.

| County | Kind | Owner / ID / acres | Data date | License or terms wording | Address |
|---|---|---|---|---|---|
| Kankakee | No terms | Yes / yes / yes (gross_acres). Mailing and site addresses also present. | Updated 2026-01-27; 54,929 records | Hub item shows "No License Provided". The hub has a Terms of Service link that I could not read (it opens in a script window). | hub.k3gis.com/datasets/4dedad17d2b0404397a6498f9723a6ec_0 |
| Kendall | Open (CC0) | No / yes (name = PIN) / yes (gis_acres, "not the same as the legal acreage") | No date stated; "a snapshot" | "This layer is released under the CC0 license." Also: "The data in this layer does not represent a survey." Owner data comes from the Assessments Office or FOIA. | geodata.kendallcountyil.gov/catalog/vector/parcels.html |
| Will | Open | Fields not confirmed | Parcels "SOA, Summer 2026" | License PDF: "The Information Provider grants you a worldwide, royalty-free, perpetual, non-exclusive license to use the Information, including for commercial purposes". Free to "Copy, modify, publish, translate, adapt, distribute". Attribution: "Contains information licensed under the Open Geo-Spatial Data License – Will County." No right to use "Personal Information". **Conflict:** the older "Will County Tax Map Parcels" service text says "Under no circumstances may the data be redistributed or made available over a network without explicit permission". | willcounty.gov/County-Offices/Administration/GIS-Division/Data/Vector ; license: willcounty.gov/Portals/0/WillCountyOpenGISDataLic.pdf |
| DuPage | Open | Billing name (BILLNAME), PIN and ACREAGE in the file; also billing and property addresses | "most current", assessment joined weekly; 337,346 records | Same license text, DuPage version, approved 2015-04-14. Attribution: "Contains information licensed under the Open Geo-Spatial Data License – DuPage County." Exemptions: "Personal Information" and records not accessible under the Illinois FOIA. | gisdata-dupage.opendata.arcgis.com/datasets/b47d0bd9cef14b2fbeec45bc0df50935_0 ; license: videos.dupagecounty.gov/gis/Open%20Geo-Spatial%20Data%20License%201.0%20Final%202015.pdf |
| Lake | Open in effect | No / parcel number only ("The ONLY attribute included is the Property Index Number") / no | Catalog entry shows 2023-03-01 (a federal listing shows 2026) | Terms of Use PDF: "Lake County, Illinois does not hold a copyright on this data. The County hereby grants any person the right to the data for personal use or business use." Use "constitutes acceptance" of disclaimers. | data-lakecountyil.opendata.arcgis.com/datasets/318e616ff0d14efe83927d8dd3bc1e12_0 |
| Cook | No terms (unresolved) | No owner / PIN yes / no acres (polygon layer fields: pin10, taxcode, districts) | Parcel 2021 updated 2026-01-27 | Portal license field reads "See Terms of Use". I could not read those terms. A 2013 county release said noncommercial use is free and commercial users may use it "if they are compiling it with other data". The Assessor's property site warns against unauthorized collection of its detail data. Search summary only: a hosted Cook service says no redistribution without permission. | datacatalog.cookcountyil.gov/d/77tz-riq7 |
| Macon | Restricted | Parcels with PIN and address attributes per the policy | Policy dated 2008; license form 2023 | "Reproduction, modification, or redistribution ... outside of Licensee's organization or entity, is expressly forbidden." Policy: "$0.10 per parcel with PIN and Address attributes". Data is "copyrighted original works". | maconcounty.illinois.gov/downloads/gis (License Agreement, Digital Distribution Policy) |
| Peoria | Restricted | Tax_Parcels: PIN and GIS acres, no owner; updated 2026-11-14 | 2026-11-14 | "provided free of charge to use for 'not for profit' organizations and individuals" but "internal, governmental consulting purposes only" and "shall not make the GIS Data available to anyone outside of Licensee's own organization". | peoriacountygis.hub.arcgis.com/pages/a979f2ceac8d4fffb7ea1e5712f45bd6 |
| Piatt | Restricted | Parcel polygons for sale | Not found | Summary only: $40 a year at the Champaign consortium's store under a license agreement. | maps.piattcounty.org/public/ |
| Champaign | Restricted | See earlier note | | See champaign-parcel-alternatives.md | |
| Vermilion | Restricted | Not found | Fee schedule dated Nov 2013 | Summary only: $0.35 per parcel, requests go through a county contractor. | vercounty.org/home-feature/property-tax-gis-information/ |
| Edgar | Restricted | Not found | | Summary only: package "25 cents per parcel". | edgarcountyillinois.com/property-records |
| Sangamon | Unknown | Not found | | A "Data Download" link goes to a login page. Parcel viewer only otherwise. | sangamonil.gov/departments/d-l/information-systems-gis |
| McLean | Unknown, viewer only | Not found | | County hub lists no parcel dataset. Its disclaimer: "display and reference purposes only". | mcleancounty-mcggis.hub.arcgis.com |
| St. Clair | Restricted | | | Agreement bars "provide access to the GIS/GIS Data to any third party". About $1.00 a parcel (summary). | stclaircountyil.gov/departments/gis/data-request |
| Madison | Restricted | | | Price table: "$10.00 or $2,500.00 for all" for the parcel shape file. A "Geographic Spatial Data Set Agreement" is linked but I could not read it. | madisoncountyil.gov/departments/information_technology/geographic_spatial_data.php |
| McHenry | Restricted | | | Summary only: shared with governments and non-profits by letter and agreement. | mchenrycountyil.gov/departments/geographic-information-system-gis |
| Rock Island | Restricted (likely) | | | A "Digital Data Release Policy" and request form exist. I could not read them. | rockislandcountyil.gov |
| Kane | Restricted, may change | | | County FAQ says it has no open data policy, and data is sold through a reseller. A May 2026 committee summary (secondary site, not read) says a plan to share about 500 datasets including parcels was approved. Check. | kanecountyil.gov/Pages/gis-faq.aspx |
| Boone | Restricted | | | Earlier note: duplication "for use by others" without permission. | |
| Douglas, Ford, DeWitt, Coles, Moultrie, Christian, Shelby, Logan, Iroquois, Tazewell, LaSalle, Winnebago, Ogle | Nothing found | | | I found only commercial resellers and, for Coles, a tax map viewer that "cannot be downloaded" (library guide). Douglas gets a copy from the Champaign consortium under an intergovernmental agreement. | |

Note on Winnebago: search results kept returning Winnebago County, Wisconsin. I found no Illinois Winnebago source.

## Illinois-wide lists

I found **no Illinois-wide list or index** of which counties publish parcels, and no state parcel layer. Details:
- The Illinois Geospatial Data Clearinghouse (ISGS) holds lidar and boundary layers, not parcels. A FEMA-hosted state document says no statewide parcel coverage is available.
- The University of Illinois Springfield GIS Lab points to a list of county GIS sites ("Illinois County GIS Links" on gis2gps.com). That page returned 404 for me, and the lab says its links may not be current.
- Commercial sellers cover all 102 counties (Regrid and others) but their terms bar redistribution.
- The Big Ten Academic Alliance geoportal catalogs some Illinois county parcel layers with an access-rights field, but it was behind a verification screen.

## States: table

Classes as above. Owner means owner name in the public polygon data. "Read" means I read the publisher's page, or a federal catalog copy where stated.

| State | Publisher and page | Kind | Owner | Updates, size | License or terms wording |
|---|---|---|---|---|---|
| Utah | UGRC, gis.utah.gov/data/cadastre/parcels | Open (CC BY 4.0) | No (owner type only) | Monthly in big counties, quarterly to annual elsewhere. Size not stated. | "There are no constraints or warranties with regard to the use of this dataset." Policy page: UGRC licenses data "Unless otherwise stated" under CC BY 4.0. |
| Connecticut | OPM CT GIS Office. License read on federal catalog copy: catalog.data.gov/dataset/connecticut-state-parcel-layer-2023 | Open (CC0) | Not in file read | Annual. Size not stated. | License field: "https://creativecommons.org/publicdomain/zero/1.0". OPM's own page states none. "The spatial accuracy and completeness of the data can vary". |
| Maryland | MD Dept of Planning, MD iMAP (federal catalog copy, MD iMAP parcel points) | Open-style | No name; owner address fields yes | Monthly from tax data. Size not stated. | "The Data can be freely distributed as long as the metadata entry is not modified or deleted." Derived data "must acknowledge the State of Maryland". |
| Wisconsin | State Cartographer's Office, sco.wisc.edu/parcels/data | No terms | Yes (OWNERNME1, 2); some counties partial or redacted | Annual; V12 in 2026; V13 due 2027-06-30. 1.6 GB, 3.56 million records. | "This data is provided free of charge" and "No warranty, expressed or implied". No license. |
| Florida | Dept of Revenue, floridarevenue.com/property/Pages/DataPortal_RequestAssessmentRollGISData.aspx | No terms | Yes (OWN_NAME) | Annual, August. All 67 counties. Size not found. | "There are no restrictions on the use of tax rolls or public records unless specified here". |
| North Carolina | NC OneMap (service metadata) | No terms | Yes (OWNNAME) | Reported weekly. All 100 counties. | "This dataset is an inventory of county representations of tax parcels." No license. A 2022 state slide (search summary) said use is free "without restriction" and a commercial-use review was under way. |
| Delaware | FirstMap, enterprise.firstmap.delaware.gov (DE_StateParcels) | No terms | Described as "Parcels with Ownership Information"; fields not seen | Monthly merge. | License field empty. FirstMap data "as is". |
| Montana | State Library, msl.mt.gov/geoinfo/msdi/cadastral/ | No terms | Yes plus owner addresses | Monthly. | No terms on the page. Possible statutory limit on distribution lists (search summary, unconfirmed). |
| Arkansas | GIS Office (metadata page) | No terms | Yes | Biannual; 74 of 75 counties. | License field empty. Liability disclaimer only. |
| Texas | TxGIO, geographic.texas.gov/stratmap/land-parcels.html | No terms | Yes plus owner address lines | "attempt to refresh annually". | License field "None". "Not all counties are available for download". "not survey grade". |
| Ohio | OGRIP, ohioparcels-geohio.hub.arcgis.com | No terms | Not confirmed | Modified 2025-09-12. | Informational, "as is". No license. |
| Indiana | Indiana GIO, gisdata.in.gov | No terms | No owner field; has property address | Annual, Nov 2025. | "It is requested, but not required, that the Indiana GIS Data Harvest Program be cited". |
| Hawaii | Statewide GIS Program, geodata.hawaii.gov (Statewide TMKs) | No terms | No | "as of May 2026". | No license on the service. Portal terms page returned 403. |
| New Jersey | NJ Office of GIS, nj.gov/njgin/edata/parcels/ | No terms | Redacted ("Daniel's Law") | As received. | State legal page: "anyone may view, copy or distribute State information found here without obligation to the State". |
| Vermont | VCGI, CadastralParcels metadata | Policy | Yes in joined layer | Generally weekly; partial coverage. | Open Geodata Policy bars "direct, non-value added, reproduction ... with intent to sell". Parcel data "not a legal survey". |
| North Dakota | State GIS Hub (summary and closeout report) | No terms, unverified | Probably | Since July 2021. | No license text found. |
| New York | NYS GIS Program Office, gis.ny.gov/parcels | No terms, partial | Yes (PRIMARY_OWNER) | Annual. 38 counties' polygons, 62 counties' centroids. | "for planning and general use purposes only". Counties control distribution. |
| Minnesota | MnGeo (summary) | No terms, partial | Yes plus owner addresses | Mixed. | No license field. Opt-in counties only. |
| Massachusetts | MassGIS | Not determined | Not verified | Annual | mass.gov returned 403. Summary only. |
| Colorado | OIT GIS Team (service page) | Restricted | Yes plus mailing addresses | Annual. Public counties only. | "Resale of this data is strictly forbidden." "Commercial use of the data is allowed so long as the State of Colorado is attributed". |
| Tennessee | Comptroller, comptroller.tn.gov parcel-data.html | Restricted by policy | In joined table | Weekly. Nine counties missing. | "Any company or organization can use, save, and maintain the shapefile data for any use case." But "We do not offer bulk or historical downloads" and "We do not provide statewide extracts". |
| Washington | Counties via state project (mirror read) | Restricted or unclear | Yes | Not found | Some counties restrict use to state business. |
| Oregon | ORMAP / Oregon GEO | None usable | Unknown | 2022 | "you will need to contact the county Assessor's office." |
| Virginia | VGIN (service page) | No terms, partial | No (IDs only) | Quarterly | "intended for cartographic use and spatial analysis only". |
| West Virginia | WV GIS Technical Center | No terms | Not determined | Tax Year 2023 service; 2025 file about 528 MB (summary) | "provided as a public service, as is". Footer: "all rights reserved". |
| Nebraska | State, StatewideParcelsExternal | Unclear | Not determined | 2024 snapshot | "compiled from data provided by each County for official, internal use by the State of Nebraska." |
| Rhode Island | RIGIS | None statewide | Not determined | 37 towns | "Any public facing parcel viewer containing RI parcels must contain a proper disclaimer." |
| New Hampshire | NH GRANIT (service) | No terms | No owner seen | Not shown | Use constraints blank. |
| Maine | Maine GeoLibrary | No terms, partial | Separate table | Varies by town | "Users must assume responsibility to determine the usability" (summary). |
| Alaska, Iowa, Missouri, Michigan, Pennsylvania, Kentucky | None statewide found | | | | Alaska has an archive of borough parcels with an empty license field. Kentucky charges $50 per county request (summary). |

## What could not be determined

- Kankakee's Terms of Service text, and whether "No License Provided" on a public county layer lets a free app copy it.
- Will County: the parcel field list, and which of the two conflicting statements governs.
- Cook County's Terms of Use.
- Macon's license applies to licensees. Whether the county's permission to the owner covers a public app is a question for the county in writing.
- Counties I could not read: Madison's and Rock Island's agreements, Sangamon's login page, and the Big Ten geoportal rights fields.
- The Kane County public sharing plan in May 2026, from a secondary summary only.
- Iroquois, Douglas, DeWitt, Ford, Moultrie, Christian, Shelby, Logan, Tazewell, LaSalle and Winnebago (Illinois): only resellers turned up. They may have viewers or request-only data that search could not find. About 15 of 102 counties were looked at directly, covering all the counties named in the task. The other 87 were not individually checked.
- States: Massachusetts (all pages blocked), the exact North Carolina terms, Maryland's polygon download terms, Montana's legal limit, Wisconsin's county redaction list, Ohio's field list and county count, Washington and Oregon from their own pages, North Dakota's terms, and file sizes for nearly every state. Several "statewide" claims come from search summaries or from service metadata pages, which are not terms of use. Absence of a statewide set for Iowa, Missouri, Michigan, Pennsylvania and Kentucky rests on search results, not on a state statement.
- Whether the "owner name" fields found here match what the project may show. Many files also carry mailing or billing addresses, which the app must strip.

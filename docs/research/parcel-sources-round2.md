# Champaign County parcels, second round: tax maps, assessor records, plats, state projects, federal grids, addresses

Researched 2026-12-02 from public web pages, public documents and Internet Archive (Wayback Machine) copies of public pages. No bulk download, no sign-up, no login, no click-through term, no token, no search run in any property lookup. Nothing was requested from `maps.ccgisc.org`, `services.ccgisc.org`, `taxmap.ccgisc.org` or any county or city map service. The only live queries were three small count requests to the public OpenStreetMap Overpass service (lead 7) and one read of the federal NAD dataset's catalog record. No private person is named here. This is research, not legal advice. Anything marked **LAWYER** needs a lawyer's eye.

This file adds to `champaign-parcel-alternatives.md`, `parcel-sources-local.md`, `parcel-sources-wider.md`, `open-parcel-survey.md` and `county-parcel-terms.md`. It does not repeat them.

## The result first

**Nobody openly publishes Champaign County parcel outlines. That still holds after this round.** But this round found four things the earlier passes did not have, and one of them changes the plan.

### 1. The consortium's own Digital Data Policy is posted on its public website, and it contains a written route for a derived product

Earlier passes said the policy could not be found online. It is a public PDF on the consortium's ordinary website (not the map or service hosts): `https://www.ccgisc.org/AdminDocs/CCGISCDataPolicy_Complete.pdf`. I read the Wayback copy taken 2024-04-22. The document is stamped "Approved: May 5, 2023". The live file may have changed since, so the owner should open the live copy before relying on any line.

What it says that matters (quotes are exact):

- **There is a licence for products built on the data.** Section 9(c): "It shall be standard practice for Digital Data License Agreements to contain provisions that restrict the reproduction or redistribution of products derived from CCGISC data purchases outside of the Licensee's organization without permission of the CCGISC. Permission which allows for the reproduction and redistribution of CCGISC data through a derived product may be provided to the Licensee, at the discretion of the CCGISC Director, only upon execution of the Digital Data License Agreement for derived products (Appendix E)."
- **Appendix E is a real form, titled "Digital Data License Agreement, Derived Products".** It is the same agreement as the standard one with one change. The standard clause bars redistribution "outside of the Licensee's organization or entity". The derived-products clause says redistribution "shall be strictly limited as detailed in the Data Usage Provision included as Appendix B", and the Appendix B page reads only: "[To be prepared by Licensee.]" So the licensee writes the usage terms and the Director decides whether to accept them. Credit to the consortium is required. The agreement also says the data stay "the property of CCGISC", and carries the usual no-warranty and limitation-of-liability clauses.
- **A free route also exists on paper.** Section 7(a): "CCGISC custodial data shall be made available at no cost to non-members only 1) under specific agreement approved by the GIS Policy Committee or 2) pursuant to the execution of the Digital Data Release Agreement for Consultants found at Appendix C." So the Policy Committee can approve a no-cost agreement with a non-member.
- **The standard licence already allows "view-only" publishing.** "digital data may be distributed by the Licensee in a 'view-only' capacity on hardcopy, through digital documents or web-based maps if appropriately credited". A tile layer drawn on a screen is a "web-based map". An offline archive that a user could copy out of the phone is not "view-only" in any plain sense. **LAWYER:** only the consortium can say where it draws that line.
- **Posted prices (Appendix F, price list dated updated April 21, 2023, which the policy says is available "at no charge to any member agency or member of the public").** Set-up fee $11.25 per order. "Parcel Polygons - entire county" $100.00. "Parcel Boundary Line Features - entire county" $100.00. "Subdivisions/Lots - entire county" $150.00. Annual download subscription $250.00 a year. The parcel layers "only include the parcel number attribute". Assessment attributes are separate: "Parcel master table - full file (entire County)" $1,500.00, "Parcel sales table - full file" $500.00, or $0.05 a record.
- **The State's Attorney's FOIA opinion is attached as Appendix H** (letter dated 2022-10-18). It says it is "very likely" that the section 7(1)(i) exemption "will be routinely applicable to requests for GIS data", and gives the reason: where the data are "normally subject to a digital data license agreement", disclosure through FOIA "would produce both private gain and public loss by evading a proper license". It also says a public body "is not required to copy public records available online" (5 ILCS 140/8.5). This confirms in the county's own words what `Hurlbert` suggested.
- **Members may not do what the app wants either.** Section 13(a): members may put custodial data on their websites "for the purpose of public viewing and printing only" and "may not place any CCGISC custodial data on their website in a way which would allow the raw data to be downloaded." So a city cannot hand the app the layer.
- **The Policy Committee meets in public.** Its rules (`https://www.ccgisc.org/AdminDocs/Rules_CCGISCPolicyCommittee_ACTIVE.pdf`, Wayback copy) say it meets at least quarterly, "typically on the third Friday of January, April, July, and October", under the Open Meetings Act, and that each agenda includes time for public participation of up to five minutes per person.

What this means: the owner does not have to ask for something the consortium has no form for. The consortium has a standing form for a derived product. The open question is the price and the offline-copy clause, and that is a letter and possibly a five-minute statement at a quarterly meeting. This is a better-defined request than the earlier notes describe. **The owner must decide who signs and whether to accept the agreement's terms; I accepted nothing.**

### 2. The county's tax maps exist as a yearly atlas, sold for $100, not posted free

The consortium's store page (Wayback copy 2026-08-12, `https://www.ccgisc.org/MapStore.aspx`) says: "The current Champaign County Tax Map Atlas Edition is the 49th Edition (RY 2025 with 2026 Subdivisions)". The price is $100.00 for an annual subscription. The Products page (Wayback copy 2026-08-12, `https://www.ccgisc.org/Products.aspx`) says the subscription gives "online access to: All interactive editions from the 32nd (RY 2008) to the most current; All archived editions (non-interactive) RY 1980 to RY 2007; Historic plat maps from 1970 and 1976". Subscribers enter a separate "Tax Map Website" on a consortium host. I did not open it. This is the "PDF tax maps" the 2022 appeals court case treated as public records (see lead 1). So the document exists, is current to 2026, and the county sells it. Details in lead 1.

### 3. The Recorder's free index and the GIS fee

The County Clerk and Recorder runs a free "Direct Search" of recorded documents (index only, images cost money). Every recording pays a Geographic Information Systems fee that goes to the consortium. See lead 3. The second fact is useful for the owner's letter: the public already pays for this data through recording fees.

### 4. Federal and state facts settled

- The National Address Database is explicitly free to reuse. Whether it holds Champaign and Macon points could not be confirmed (lead 6).
- Census TIGER/Line is public domain and carries a trademark request (lead 6).
- The BLM national PLSS service for Illinois has township and section lines only, and no stated licence (lead 5).

### What is usable now, in one table

| Item | Verdict | Why |
|---|---|---|
| Consortium derived-products licence (Appendix E), or a no-cost Policy Committee agreement | **Usable with a question** (the question is price and the offline-copy clause) | Written route in the consortium's own policy |
| Tax map atlas as an FOIA record | **Usable with a question** | Public record per `Hurlbert`, but format unknown, and a county could assert copyright. **LAWYER** |
| NAD address points | **Usable, if the counties are in it** | "available for re-use without limitation or restriction". Coverage unconfirmed |
| TIGER/Line address ranges (ADDRFEAT) | **Usable** for fallback street search | Public domain by 17 U.S.C. 105 |
| OpenStreetMap fences, walls, hedges | **Usable, nearly empty** | ODbL. Counts in lead 7 |
| Urbana council ordinances with attached plats | **Public, terms unstated, patchy** | See lead 3 |
| BLM PLSS township and section lines | **Usable with a question** | No licence text on the service. Federal work |

---

## Lead 1: Champaign County's tax maps as documents

**Is there a free, no-terms copy online? No.** I looked at the Supervisor of Assessments (called the Chief County Assessment Officer on the county site), the County Clerk and Recorder, the consortium, and the City of Champaign.

- **Supervisor of Assessments.** The page `https://champaigncountyil.gov/ccao/taxpayerresources.php` returns 403 to my tool. I read the Wayback copies (2026-07-10 for the Taxpayer Resources page, 2026-08-10 for the home page). Neither lists a tax map, map book or section map. The office's duty statement says it will "Maintain an accurate county cadastral map system, including line maps, and other property & owner information, to be used by the property tax function, other county offices, other governmental offices and the public, in conjunction with the county's Geographical Information System." The only map links on the pages are to the consortium's web map and a "Parcel Slice Detector App" on the consortium's map host. The Internet Archive's index of `champaigncountyil.gov/ccao/*` lists assessment abstracts (2008 to 2025), farmland value tables, exemption forms and meeting notices. It lists no tax map file. A job description named `TaxMapTechnician.pdf` (`champaigncountyil.gov/descript/assr/bu/`) exists, which shows the county employs people to keep the maps. I could not read it.
- **The consortium.** Its store sells the atlas (above). Its "Tile Index Maps" page (`https://www.ccgisc.org/IndexMaps/IndexMaps.aspx`, Wayback 2026-07-22) is an index for aerial photo and contour tiles, not for tax maps. The public site's only tax map image is a 350 by 225 pixel sample at `https://www.ccgisc.org/photos/TaxMap1.jpg` (Wayback copy). I looked at it. It shows lot lines with dimensions in feet (such as 90.00, 45.00, 110.00 and curve radii "R-50"), lot numbers, house numbers and parcel number fragments, in a clean drawn style. That is what a page of the atlas holds: **lot lines, dimensions, lot numbers and parcel numbers.** It tells nothing about whether the atlas files are vector or scanned. The consortium describes its newer editions as "interactive" and the 1980 to 2007 editions as "archived (non-interactive)", which hints at scanned or flat images for the old ones. That is a guess, not a finding.
- **How many pages, and the date.** Not stated anywhere I could read. The edition is the 49th, "RY 2025 with 2026 Subdivisions", released each spring ("New editions of the Tax Map Atlas are released each spring", FAQs page).
- **The City of Champaign.** Its Economic Development "Maps" page (Wayback 2026-01-18) links the interactive map, historic aerials and "Champaign County Interactive Tax Map", which is the consortium's map. Nothing downloadable.
- **Terms.** No copyright notice on any atlas page I could read. The consortium's website terms say they govern "www.ccgisc.org, sub-domains, and any associated web-based and mobile applications", and are accepted by use ("By using our Website, you agree to fully comply with and be bound by our Legal Terms"). Wayback copy of `https://www.ccgisc.org/TermsOfUse.aspx`, 2026-02-01. The atlas site is behind a subscription and a licence agreement, which is a contract the owner would have to sign.

**FOIA for the atlas.** The 2022 appeals court case (*Hurlbert v. Edmonds*, in `champaign-parcel-alternatives.md`) treated the PDF tax maps as public records that must be disclosed. So a FOIA request for the current atlas files, as the county holds them, is a lawful route to the same pages the store sells. Two cautions. First, the county's published FOIA statement (`champaigncountyil.gov/HeaderMenu/generalinfo.php`, Wayback 2026-08-14) says electronic records are provided "by printing native files to hard copy or by converting native files into image files, such as Portable Document Format (PDF)", so the county may hand over flat PDFs. Second, the *Suffolk* case lets a county hold copyright in tax maps. **LAWYER.** The county's FOIA fee schedule (`champaigncountyil.gov/FOIA/feeschedule.pdf`, Wayback copy): first 50 pages free, then $0.15 a page black and white, $0.30 colour, CD or DVD $1.00. The Supervisor of Assessments is not on the county's list of offices that publish "categories of documents", which is a minor sign it handles few requests.

**Townships.** Champaign City Township ("City of Champaign" township) and Cunningham Township (Urbana) are among the 19 assessing jurisdictions the county lists. I found no township assessor website, and no township copy of maps. The county's statement is that township assessors send their work to the Supervisor, who keeps "maps, ownership lists, and property record cards" (county FOIA "County Office Functions" PDF: "Maintains tax maps, property record cards, soil record cards (farmland) and exemption certificates."). Not separately reachable.

**What led nowhere on lead 1:** any free PDF page, any scanned section map, any section map or township map page on a county or city site.

---

## Lead 2: What the assessor's public lookup shows

The county's Property Tax Inquiry is now a hosted product, built by the software company DEVNET (the footer reads "(c) 2026 DEVNET, Inc", `wEdge Version 5.1.9258.33250`). The older lookup for tax years 2017 and earlier is on the county site. I did not search. I read the public search form (Wayback copy 2026-07-22 of `https://champaignil.devnetwedge.com/`) and the tab labels and field labels of two archived parcel pages (a rural farm parcel and a town lot, both stored by the Internet Archive; I do not record any person's name or address from them).

**How you can search.** By parcel number, or by house number, street name, street type and city. By sales date and price. By advanced criteria (township, tax district, property class). Owner name search exists only for the "Mobile Home Search" tab. This matches the earlier finding that owner-name search was removed.

**What a parcel page shows.** Tabs: Overview, Billing, Drainage / Special Districts, Payment History, Assessments, Exemptions, Taxing Bodies, Redemption, Forfeiture, Farmland, Sales History, Legal. Overview fields: Parcel Number, Site Address, Owner Name and Address, Tax Year, Sale Status, Property Class, Tax Code, Tax Status, Net Taxable Value, Tax Rate, Total Tax, Township, Acres, Mailing Address, Legal Description. Farm parcels also list acres by land type and soil, and the drainage district charged.

**Answers to your specific questions:**
- **Legal description:** yes, but short. On the town lot the field reads like a subdivision name and lot number ("Lot 81" plus a named addition). On the rural parcel the field held only a recorded document number (a year, the letter R, and a number). So the lookup gives the **subdivision name and lot number** for platted lots and a **document number** for rural tracts. That is a handle to find the recorded plat or deed.
- **Acreage:** yes, to four decimals on the farm parcel. On the town lot the Acres field read 0.0000 (an exempt or zero-value lot), so it is not reliable for every lot.
- **Frontage and depth:** **not shown.** I saw no lot dimension field.
- **Subdivision name and lot number:** yes, in the Legal Description field for platted lots.

**Terms of use.** I found no terms page on the lookup. The home page carries payment notices only. The county's general website terms (Wayback copy of `champaigncountyil.gov/HeaderMenu/generalinfo.php`, 2026-08-14) say: "Harvesting of information from the Champaign County Government website through automated processes is forbidden. Actions that impose an unreasonable or disproportionately large load on the system are prohibited." That bars scraping the lookup. It grants no reuse licence and also does not claim copyright.

**Is the roll available for download or by request?** Two ways, both with posted terms:
1. **From the consortium, with a licence:** "Parcel master table - full file (entire County)" for $1,500.00, "Parcel sales table - full file" for $500.00, or $0.05 per record (Appendix F of the Data Policy, above). The consortium's data download carries only the parcel number, so these tables are where the owner, acreage and other fields come from. A table sold by the county under a licence can carry the licence's redistribution limit.
2. **By FOIA to the Supervisor of Assessments at media cost.** See `champaign-parcel-alternatives.md` route 1 (*Sage v. Humm*, *Sage v. Suhr*). The county's fee schedule above is $1.00 for a disc. The county's FOIA statement and contact list are at `champaigncountyil.gov/HeaderMenu/generalinfo.php`. Interesting contrast: the consortium prices the same assessment file at $1,500 while two Illinois appeals decisions say an assessor may charge only media cost under FOIA. **LAWYER.**

The Illinois Property Tax Code treats property record cards as public (35 ILCS 200/9-20, 9-25; seen only in search summaries). The Assessment Office says it is "responsible for over 76,000 parcels".

---

## Lead 3: Recorded plats and subdivision records

**The Recorder's system.** The Recorder merged into the County Clerk's office on 2022-01-01. Records go back to 1833 (county FOIA "County Office Functions" PDF: "Records in this office date from 1833 (the beginning of the County) to the present. These records include deeds, mortgages, plats, surveys..."). The Clerk and Recorder's "Search Records" page, Wayback copy 2022-01-19 (the live page returns 403 to my tool; the live fees may differ), names four services:

- **Direct Search:** "gives you the ability to search records, for free, filed with the Champaign County Recorder of Deeds Office. Search results will include basic information about the document, acquiring an image of the document is at a modest cost. There is a 10-day delay..."
- **Tapestry** (Fidlar Technologies): "Index / Image Search - $6.95 per search. Print Copies - $1.00 per page." Pay as you go by card, or an account plan with "$25 minimum per month". A newer "Tapestry EON" was activated in 2026 (page copy 2026-03-11).
- **Laredo:** a monthly subscription, "0-250 minutes $75" up to "2001 and up $400" a month (2022 prices).
- **Monarch** (also Fidlar): bulk copies, for example "all the deeds filed in one month". Terms are Fidlar's and not read.

The page tip for plats: "If searching for a Plat, look up the document number from the subdivision list located under the forms tab. You will need to use the number not the name to find your plat." That **subdivision list** would be the free index of subdivisions the owner asked about. It is **not on the Recorder's current forms page** (copy 2025-02-24 lists only deed forms and a Plat Act affidavit). I could not find it online. It may be on paper at the office, or removed.

**Recording fees (current schedule, Wayback copy 2025-03-01 of the Clerk's fee page, "As of July 1st, 2023"):** standard real estate document $70.00, plat $117.00. The About page (copy 2026-05-01) shows a $15 slice of the older $61 fee labelled "Geographical Information Systems", which "goes to the Champaign County GIS Consortium". That breakdown is from 2018 and is out of date in amount, but it shows the model.

**The cities.**
- **City of Champaign.** Its "Final Plats" page (Wayback copy 2025-04-02) explains that "The final plat is the legal document that is recorded with the County Recorder's office". There is no posted archive of approved plats, only application forms. The page on locating a property line says to use the consortium's mapping tool and, failing that, "hire a licensed surveyor". Terms: none relevant.
- **City of Urbana.** Search results show many council ordinances posted as PDFs that approve final plats and annexations and carry the plat as an attachment, for example ordinances numbered 2019-02-013, 2022-07-029, 2017-08-045 and 2014-03-028 under `city.urbana.il.us/_Ordinances_-_Resolutions/Ordinances/<year>/`. In my tool, those old addresses now redirect to a SharePoint folder (`urbanail.sharepoint.com/.../PublicDocuments`), and I could not open one, so I cannot say if the plats are vector or scanned. These are public council records, with no copyright notice that I could read. **Coverage: only land that went through Urbana's council, one ordinance at a time.** There is no index by subdivision.
- **Savoy, Mahomet, Rantoul, St. Joseph:** nothing found.
- **Engineering record drawings:** no posted archive found at any city.

**State and university.**
- **Illinois Regional Archives Depository (IRAD)** at Illinois State University holds Champaign County local government records and takes research requests online. I found no catalog entry for plats.
- **University of Illinois Library.** Its Champaign County land ownership guide (`library.illinois.edu/funkaces/landownership/champaign`) lists printed atlases and plat books from 1873 to 2011 and says "very few items are available online". It points to Ask a Librarian for tax maps and recorder records.
- **Federal survey plats and field notes (1804 to 1891):** microfilm at the university, originals at the State Archives. Original township surveys only.
- **Monument records.** Illinois's Land Survey Monuments Act (765 ILCS 220/7, in search summaries) makes surveyors file a "monument record" with the recorder when they use a section or quarter corner as control, and says they are indexed by section, township and range. I found no online index for Champaign.

**Is there a free complete index of subdivisions? No.** The consortium's data has a "Subdivisions / Lots" layer sold at $150 for the whole county. The Recorder's list is not online. The county's "Restrictive Covenants Project" page (Wayback copy 2025-03-01) says "19 subdivisions in Champaign County contain over 900 properties that include discriminatory covenants" and links the consortium's web map. That is a partial list of 19, not an index.

---

## Lead 4: The Illinois State Geological Survey "Illinois Parcels Database"

**What it is.** A map service named `Illinois_Parcels_Database` in a folder `IL_Parcels` on the ISGS's map server (`https://maps.isgs.illinois.edu/arcgis/rest/services/IL_Parcels/Illinois_Parcels_Database/MapServer`). Search listings show only the service's title and viewer options. I did not open it. A third party that tested it in October 2026 (a code repository's pull request, not a government source) reports that it "answers Token Required (499)" and describes a separate Prairie Research Institute "parcel fabric" as a "20-county project slice", and the Revenue Department's server as publishing "tax districts, not parcels" (`github.com/mikeab7/planyr/pull/2437`). That is the only outside statement about it. **Who built it, from what sources, who may use it, and what it covers: not published anywhere I could reach.** I found no report, coverage map, parcel count or paper about it. The ISGS's public pages and the Illinois Geospatial Data Clearinghouse list no parcel dataset. Whether Champaign County is one of the 20 counties is unknown. If it is, it would hold county data under the county's own licence, and I would expect the same restrictions.

**Other state projects.** Searches found no parcel layer from the Department of Revenue (it holds assessment statistics and sales declarations, not geometry), the broadband office, the emergency management agency, the State Police NG911 programme (address points and road centerlines, not parcels), the Water Survey's floodplain buyout database (login only, and only bought-out properties), or the Department of Natural Resources (state-owned land only; earlier note). No Illinois statewide parcel law or programme turned up. A 2024 Oregon state document that lists each state's address sources puts Illinois under "No Statewide Addresses Found" (search summary).

**Question worth asking, to the ISGS:** "What does the Illinois Parcels Database hold, from which counties, and under what terms?" A reply would settle it. I did not write to anyone.

---

## Lead 5: BLM national PLSS and section corners

**What I could confirm.**
- BLM's national service `https://gis.blm.gov/arcgis/rest/services/Cadastral/BLM_Natl_PLSS_CadNSDI/MapServer` describes itself: "This Service is a compilation of feature classes designed to represent the Public Land Survey System (PLSS) grid". Layers: State Boundaries, PLSS Township, PLSS Section, PLSS Intersected. Copyright line: "Compiled by the Bureau of Land Management (BLM), Headquarters (HQ)". **No licence or use-constraints text on the page.** No second-division (quarter and quarter-quarter section) layer is listed. The ISGS's copy of the same service says: "This data includes township, range, section (First Division), and Intersected." Layers: Township, Section, Intersected. Also no licence text.
- BLM's "PLSS CadNSDI Data Set Availability" table (October 2019, via a University of North Texas web archive copy, `webarchive.library.unt.edu/web/20170124203116id_/http://nationalcad.org/download/PLSS-CadNSDI-Data-Set-Availability.pdf`) lists Illinois as a "BLM hosted Navigator download" with no other steward. The table does not say which divisions Illinois has.
- The federal catalog entry I could read (`data.amerigeoss.org/dataset/blm-national-plss-public-land-survey-system-polygons5`, read 2026-12-02): licence "No License Provided", publisher "GeoPlatform ArcGIS Online", modified 2023-07-19. Other BLM CadNSDI entries in the catalog (Idaho) carry the federal "Public Domain" label (search summary). The BLM's own page `blm.gov/services/geospatial/GISData/plss` returned 404.

**Conclusion.** The national dataset for Illinois gives **sections, not quarter sections**. As a federal work it carries no copyright, but the catalog entry I could read does not state a licence. **Usable with a question: confirm with BLM, or treat as a federal work.** The only quarter-section records I found for Illinois are the Land Survey Monuments Act records (lead 3) and the original federal survey notes. I found no published coordinate list of corners from the county, the highway department, or the state geodetic programmes. The Illinois Department of Transportation posts project plan sheets with right-of-way lines for road corridors only (earlier note). I did not search NGS datasheets in this round beyond a search, which found no Champaign corner list.

---

## Lead 6: Addresses

**National Address Database (US Department of Transportation).**
- Catalog record for the text-file version (`https://data.transportation.gov/api/views/fc2s-wawr.json`, read 2026-12-02): "The Address Points from National Address Database dataset was compiled on September 30, 2026 by the US Department of Transportation." Rights "public". The record's licence field is empty.
- The disclaimer page (Wayback copy 2026-11-20 of `https://www.transportation.gov/mission/open/gis/national-address-database/national-address-database-nad-disclaimer`) says, exactly: "The NAD is a work of the federal government and as such is not subject to copyright protection in accordance with 17 U.S.C. § 105. It is available for re-use without limitation or restriction." And: "Although the NAD is open data, it is not intended for use as a mailing list and is subject to individual state statutes that prohibit it's use as a mailing list." And: "The states that partner with USDOT to provide data for the NAD do so willingly, with no obligation. Not every state that provides data to the NAD has complete coverage." Also a no-warranty clause and an indemnity clause ("users further agree to indemnify, defend, and hold harmless USDOT"). **LAWYER** on the indemnity wording before anyone clicks a download link; the page says "Before downloading, please read the disclaimer", which is a browse-wrap term.
- **Does it hold Champaign or Macon County, and how many points? Could not confirm.** The files are several gigabytes, so I did not download them, and the participation table was not readable. A 2024 state document puts Illinois among states with no statewide address set, and my earlier-pass notes say the Champaign County address points sit behind the consortium's proxy. A third-party page gives about 80 million records for the whole country and says "not all states have 100% coverage". If Illinois sends only some counties, Champaign and Macon may be absent. The only way to know is a one-time download or a question to `nad@dot.gov`.

**Census TIGER/Line address ranges (ADDRFEAT).** From the 2024 technical documentation (`assets.nhgis.org/original-data/gis/TGRSHP2024_TechDoc.pdf`, which I read as text):
- **Public domain:** "Copyright protection is not available for any work of the United States Government (Title 17 U.S.C., Section 105). Thus, you are free to reproduce census materials as you see fit. We would ask, however, that you cite the Census Bureau as the source."
- **A trademark request:** "TIGER/Line is a registered trademark of the Census Bureau. TIGER/Line cannot be used as or within the proprietary product names of any commercial product..." The Bureau asks that any repackaging carry "a conspicuously placed statement to this effect".
- **No warranty, and a boundary caution:** "No warranty, expressed or implied, is made with regard to the accuracy of the data in the TIGER/Line Shapefiles". The boundary information "does not constitute a determination of jurisdictional authority or rights of ownership".
- **What the ranges are:** "The 2024 TIGER/Line Shapefiles contain potential address ranges, not individual addresses. Potential ranges include the full range of possible structure numbers even though the actual structures might not exist." And on position: "the positional accuracy of these coordinates may not be as great as the six decimal places suggest. The spatial accuracy varies with the source materials used."
- **Accuracy when a street number is placed by interpolation:** the documentation gives no number. Interpolation places a number proportionally along a street segment, so error grows with block length and with uneven lot widths. My estimate, not a finding: tens of feet on short town blocks and hundreds of feet on rural segments or where numbers jump. Only a test against known addresses can tell. The Census blog (`census.gov/newsroom/blogs/research-matters/2016/04/understanding-census-bureau-address-ranges.html`) says only that ranges place an address on a side of the street rather than at an exact point.

---

## Lead 7: Fences, hedges and walls in OpenStreetMap

I counted features with the public Overpass service, three small count-only requests per feature type, on 2026-12-02. Boxes are rough: Champaign-Urbana is latitude 40.04 to 40.17, longitude -88.35 to -88.15; Decatur is 39.80 to 39.90, -89.02 to -88.88. Counts are of ways (lines).

| | Champaign-Urbana | Decatur |
|---|---|---|
| `barrier=fence` ways | 806 | 223 |
| `barrier=hedge` ways | 30 | 19 |
| `barrier=wall` ways | 69 | 22 |
| Buildings (ways) | 38,382 | 5,194 |
| Features with a house number | 23,111 | 1,102 |

Reading it plainly: Champaign-Urbana has about 21 mapped fences for every 1,000 buildings, and Decatur about 43 (but the Decatur building count is clearly low, so that ratio means little). A town where roughly one house in four or five has a fence line would have thousands, so what is mapped is a few percent at best. **Fences, hedges and walls are effectively not a lot-edge source.** Decatur has only 1,102 mapped house numbers against a city of tens of thousands of homes, so OpenStreetMap is also a poor address source there; Champaign-Urbana has 23,111, which is a fair start. Counts come from OpenStreetMap contributors and licence is ODbL. I know no public statistic that gives mapped fence length against a true total, and I do not think one exists.

**Other lot-level edge datasets.** I found none that are open. The City of Champaign's open data service lists building footprints, address points, city-owned lots and zoning (see `parcel-sources-local.md`; terms unstated). Sidewalk and driveway inventories: no public dataset found. Tree inventories with lot references: none found. Building footprints with addresses: the city's layers above.

---

## Lead 8: New angles

Each kind below exists in some form for Champaign County, and each covers only a patch. None is parcel-complete.

- **The consortium's own Restrictive Covenants map.** 19 subdivisions, "over 900 properties". Hosted on the consortium's map host (not touched). Not usable.
- **Urbana TIF district maps.** Urbana's pages and council packets carry maps and ordinance exhibits for its tax increment financing districts. A 2016 packet proposed closing TIF 1 and removing properties from TIF 2, with exhibits listing properties; a Central TIF runs to 2040 (search summary). Downtown and corridor areas only. Terms unstated. Detailed boundary maps are PDFs (e.g. Urbana's "Detailed TIF District Map", 1.36 MB).
- **City of Champaign TIF and enterprise zone.** Programme pages exist; I could not read maps. Likewise small.
- **Annexation ordinances with plats.** Urbana packets list an "Annexation Plat" as an exhibit and describe land by section, township, range. Each covers one parcel or a few. Public council record. Champaign's annexation ordinances for 2024 are named in the city's podcast feed. Their exhibits were not reachable.
- **Drainage districts.** A county planning document says the county's district map is built from the districts' own maps on file. Parcel-level drainage charges appear on each parcel's lookup page ("Drainage / Special Districts" tab, e.g. a Harwood and Kerr drainage district). The Soil and Water Conservation District holds district maps; no online copy found. The consortium lists "DrainageDistricts" as repository data from the USDA and the Soil and Water Conservation District.
- **Floodplain buyouts.** The state Water Survey's buyouts database is password protected, and holds only bought-out properties. Not usable.
- **Historic district maps, school attendance boundaries drawn by parcel, utility or railroad valuation maps, environmental impact statements:** searched, nothing found for Champaign County that is posted with lot lines. The university's Sanborn fire insurance maps and county atlases (public domain, 1897 to 1929) are in `parcel-sources-wider.md`.
- **Court records and published legal notices with plats:** not searched in depth. The Circuit Clerk's court records are viewable at the courthouse and on the clerk's site; any plat in a case file is a one-off.
- **Modern commercial plat books.** The university library lists plat books to 2011. They are copyrighted works by commercial publishers, not usable.
- **Maps the consortium sells:** a "Champaign-Urbana Area Street Map" at $15 and a "Historic Map of Champaign County" at $10 (store page above). Not usable for the app.

**How big are the patches?** Urbana's ordinance plats cover individual subdivisions and annexed tracts as the council approved them. City of Champaign's layers cover a few hundred lots (earlier note). The restrictive covenants map covers 19 subdivisions. OpenStreetMap fences cover a few percent of town homes. None gets near 80,000 parcels.

---

## What led nowhere and what could not be reached

- **Champaign County government pages (`champaigncountyil.gov`, `champaigncountyclerk.com`, `champaigncountyclerkil.gov`, `champaignil.gov`).** The live pages return 403 to my page-reading tool. I read Wayback copies instead, with dates above. Where a Wayback copy was older than the live page (Recorder search page, 2022), the fees and options may have changed.
- **The Recorder's subdivision list.** Mentioned on the 2022 search page, not found online now.
- **The tax map atlas files themselves, and the subscriber "Tax Map Website".** Not opened (subscription site on a consortium host).
- **The Urbana ordinance PDFs with plats.** Redirected to a SharePoint folder, not opened, so vector or scanned is unknown.
- **The ISGS parcel service.** Login-only, not probed.
- **The NAD files and participation table.** Not read; coverage of Champaign and Macon unknown.
- **BLM's own PLSS page** (404) and any Illinois second-division layer (none found).
- **The consortium's Appendix B/C/D/E text beyond what is quoted.** I read the agreement text in the policy PDF. The live policy could differ from the 2024 copy.
- **Whether the owner's organisation counts as a "non-member" eligible for a no-cost agreement,** and what a derived-products licence would cost. Only the consortium can say.
- **Township assessors' separate records:** none found online.
- **Illinois Data Bank and other university repositories:** already covered by earlier passes.

## What I suggest, in order

1. **Write to the consortium** (`ccgisc@co.champaign.il.us`, 217-819-3555, 102 East Main Street, 3rd Floor, Urbana; the policy form says it processes licence agreements) asking for the Appendix E derived-products licence. Say plainly: free, open source, no ads, offline tiles on hunters' phones, credit "Champaign County GIS Consortium", parcel outlines plus parcel number only. Ask what Appendix B terms they would accept, and ask whether section 7(a)'s "specific agreement approved by the GIS Policy Committee" could apply. Quote section 9(c) back to them. Mention the recording-fee contribution. Consider the quarterly Policy Committee public comment slot. **The owner signs; I signed nothing.**
2. **FOIA for the current Tax Map Atlas PDFs and for the assessment table** (parcel ID, owner name, acreage) to the Supervisor of Assessments. The consortium's $1,500 price for the same table against the FOIA media-cost rule is worth a lawyer's comment.
3. **Ask the ISGS** what its parcel database holds.
4. **Ask USDOT** (`nad@dot.gov`) whether Champaign and Macon points are in the National Address Database.

## Sources (all read 2026-12-02 unless noted; Wayback copies as stated)

- Consortium Digital Data Policy: `https://www.ccgisc.org/AdminDocs/CCGISCDataPolicy_Complete.pdf` (Wayback snapshot 2024-04-22). Policy Committee rules: `https://www.ccgisc.org/AdminDocs/Rules_CCGISCPolicyCommittee_ACTIVE.pdf`.
- Consortium pages: `https://www.ccgisc.org/MapStore.aspx`, `/Products.aspx`, `/DataAndServices.aspx`, `/FAQs.aspx`, `/TermsOfUse.aspx`, `/IndexMaps/IndexMaps.aspx`, `/photos/TaxMap1.jpg` (Wayback, 2026-02 to 2026-09).
- County Assessment Office: `https://champaigncountyil.gov/ccao`, `/ccao/taxpayerresources.php`, `/ccao/propsearch_history.php` (Wayback 2026-03 to 2026-08). County general information (FOIA statement and website terms): `https://champaigncountyil.gov/HeaderMenu/generalinfo.php` (Wayback 2026-08-14). FOIA fee schedule and office functions: `https://www.champaigncountyil.gov/FOIA/feeschedule.pdf`, `/FOIA/countyofficefunctions.pdf`.
- Property Tax Inquiry: `https://champaignil.devnetwedge.com/` (Wayback 2026-07-22, plus two archived parcel pages).
- Clerk and Recorder: `https://champaigncountyclerk.com/recorder-deeds/search-records` (Wayback 2022-01-19), `/tapestry-eon` (2026-03-11), `https://champaigncountyclerkil.gov/recorder-deeds/recording-fee-schedule` (2025-03-01), `/about-office` (2026-05-01), `/restrictive-covenant-project` (2025-03-01), `/recorders-office-general-forms` (2026-03-11).
- City of Champaign: `https://champaignil.gov/?p=71459` (Final Plats, Wayback 2025-04-02), `https://champaignil.gov/?p=71468` (property line, 2025-04-04), `https://champaignil.gov/edmaps` (2026-01-18).
- City of Urbana: `https://www.urbanail.gov/` (home page), ordinance addresses named above (search results only).
- University of Illinois Library: `https://www.library.illinois.edu/funkaces/landownership/champaign`.
- BLM and ISGS PLSS: `https://gis.blm.gov/arcgis/rest/services/Cadastral/BLM_Natl_PLSS_CadNSDI/MapServer`; `https://data.isgs.illinois.edu/arcgis/rest/services/Reference/BLM_Natl_PLSS_CadNSDI/MapServer`; `https://data.amerigeoss.org/dataset/blm-national-plss-public-land-survey-system-polygons5`; availability table via UNT web archive.
- NAD: `https://data.transportation.gov/api/views/fc2s-wawr.json`; disclaimer (Wayback 2026-11-20); `https://www.transportation.gov/gis/national-address-database` (Wayback).
- Census: `https://assets.nhgis.org/original-data/gis/TGRSHP2024_TechDoc.pdf`; `https://census.gov/newsroom/blogs/research-matters/2016/04/understanding-census-bureau-address-ranges.html`.
- ISGS parcel service (listing only): `https://maps.isgs.illinois.edu/arcgis/rest/services/IL_Parcels/Illinois_Parcels_Database/MapServer`; third-party test note: `https://github.com/mikeab7/planyr/pull/2437`.
- OpenStreetMap counts: public Overpass service, 2026-12-02.

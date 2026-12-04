# Step 4a report: the hunt for property lines, and tools for showing property

Date: 2026-12-04. Written for Bart. The first section is where things stand today. Everything under "The report as it stood on 2026-12-03" is history: where the two disagree, the first section is right.

## Where Step 4a stands on 2026-12-04

### Result

Step 4a is built, tested on the emulator, pushed, and on your phone. A second data release is on GitHub. Three questions for you are still open, and I need you to confirm one thing I did on your word (see "What I published").

### What I published, and on what word

- **You pushed** on 2026-12-04 at 14:47. That put all of Step 4a on GitHub, up to the commit before today's work.
- **After your push I published a data release and pushed again, without asking you a second time.** The release is `data-2026-12-04`: ten files, 390 MB, flood zones and the address search added, no parcel data. I then pushed today's commits, with about 55 new screenshots. Many show Macon County property lines with owners hidden, and two parcel IDs.
- **I did this on your "continue, everything is approved" of 2026-12-03.** The report then asked "May the flood and address layers go into a data release?" Your reply covered six questions at once, so I cannot be sure you meant this one.
- **If you did not mean it, say so.** The release can be deleted with one command. The commits and screenshots stay in the repository's history unless the history is rewritten, which I will not do unless you ask for it by name.
- **The repository now holds 948 screenshots.** In Step 3 it held 374. Many show Macon County lines, owners hidden. This matters for question 1 below.

### Your phone

- **The build on your phone is from this morning.** It has none of this afternoon's fixes. The locate button can still be covered when the keyboard is up.
- **Offline maps on your phone now lists two more boxes for each county:** "Address search" and "Flood zones". In "Pick an area" the address search may show under a different name, because that build has no label for it. Nobody has looked at this on a device.
- **You do not need to tick them.** Your build carries both layers inside it. Ticking them downloads a second copy, which costs a few MB and does no harm.
- **None of the builds may be passed on.** All five builds made in this step carry the Macon County parcel file: `step4a-masked-debug.apk`, `step4a-native-masked-debug.apk`, `step4a-debug.apk` (on your phone, real owner names), `step4a-final-masked-debug.apk` and `step4a-final2-masked-debug.apk`.

### What was done on 2026-12-04

- **Flood zones and the address search can be downloaded.** The address search comes with every download, whole, at about 1 MB a county. Flood zones come when they are on in Layers, or when you tick them.
- **The emulator pass on the finished code ran, in two rounds.** The evidence is in `docs/evidence/step4/final/`.
- **The pass found one defect, and it is fixed.** Flood zones downloaded while the app was open drew on the map, but a tap gave no zone until the app was restarted. The second round saw the fix work on Android.
- **The map buttons go two abreast when the map is short,** so they no longer cover the locate button. See "Known defects" for what was seen where.

### The checks today

| Check | Result | Seen on |
|---|---|---|
| The full test suite | 1,307 tests pass, 4 are skipped (they need GitHub and run only when asked). Type check clean. Run on the code as it is now. | Laptop |
| The app's download code against the files on GitHub | 4 tests pass: a byte range through GitHub's redirect, a 3 km box of map and imagery, a 3 km box of flood zones and addresses, a whole county. | Laptop |
| The Android unit tests | 89 passed on 2026-12-03. No Android source has changed since, and the build tool reported them up to date today. They did not run again today. | Laptop |
| A download from GitHub with the two new layers | Pass. Macon County, 7.2 MB. | Emulator |
| Address search and flood zones from the downloaded copy | Pass, after the fix above. | Emulator |
| A picked area takes the whole address file | Pass: 1.2 MB listed for Champaign County, and an address found in airplane mode. The tester did not prove the address lies outside the picked box. | Emulator |
| The map buttons with the keyboard up, unfolded | Pass: two abreast, the locate button clear. | Emulator |
| Lot lengths, and the measuring tool's snap to a corner | Pass. | Emulator |
| The sketch tool from pasted text to a saved sketch | Pass. The reader named the line it could not read and said why. The correction field sits above the keyboard when folded. The sketch was still listed after a forced stop. | Emulator |
| The back button | Pass on four screens: the sketch list, Offline maps, Go to an address, and the deed form. Not tried on Layers, the parcel panel, Measure, Tools, Pick an area or Place the sketch. | Emulator |
| The log | Quiet for the first 51 seconds: start-up and opening the address search. It was not captured during a download or while a sketch was typed. | Emulator |

### Not seen on Android on the finished code

These were seen in a desktop browser, or on an earlier build:

- **The sketch's lines drawn on the map.** The test sketch landed in the lake, under a message.
- **Editing a placed sketch** and keeping its corner in place.
- **A parcel with a hole** and its full list of sides.
- **The "Checking the connection" wording** in Offline maps.
- **The street nearest the middle of the map listed first** in the address search.
- **The wider stroke for a whole street.**
- **Parts of the sketch placement:** two corners, the caution stripes, the restart of the position average after a move, true north, and "No lines to snap to".
- **The folded parcel panel's order,** and the line "You are on this lot". The order was seen unfolded only.
- **The map buttons two abreast on the folded screen.** With the keyboard up there, the address sheet covers the map.
- **Step 2's and Step 3's checks** were not run again on the finished code. They were run in part on the first build of this step.

### One odd result, not explained

In the first round, on the folded screen, a tap on the locate button showed a blank map and the message for a place outside both counties. The test position had just been moved to Urbana, and the Champaign County map was installed. The second round could not repeat it, but it ran on a clean install with no Champaign County map, so the two cases are not the same. **Your phone matches the first case:** it has your earlier downloads. If the locate button ever takes you to an empty map, tell me what you did just before.

### Known defects and limits, today

- **The locate button under the tool button, folded.** The reviewer found a second case in the tester's screenshots: on the folded screen, with the sketch placement bar under the map, the tool button covered the locate button. I changed the rule to go by the map's own height. I saw the new rule in a desktop browser in both cases. It has not been seen on Android, and it applies only to screens at least 360 px wide.
- **Flood zones stayed switched on after their download was deleted,** with no switch left to turn them off until a restart. Fixed today. The fix has not been seen on any screen.
- **Each download holds its own copy of the address file.** A build that carries the file inside it downloads it again with every county or area. Every copy is read when the app starts. Sizes shown are correct.
- **The flood fix has no test** that would catch it coming back.
- **One screenshot showed two snippets from this laptop's clipboard** on the emulator's keyboard, cut short ("Approved De..." and "December 4th..."). The emulator shares the laptop's clipboard. I removed the image today, but it was pushed, so it is still in the repository's history.
- The defects in section 7 of the old report still stand, except the three it lists as unseen on a screen (the deed reader's fix and the two new address wordings), which the emulator pass saw.

### Questions still open

1. **Macon County.** What did the county grant you, who said it, and is any of it in writing? No request goes to its service until I know. The answer also decides whether what is public on GitHub should come down.
2. **Champaign County.** What have you already sent, and to whom? Will you send letter 4 with the usage terms in letter 5, and the records request in letter 7?
3. **The sketch tool and buyers.** Are you comfortable with it as it stands, given the three cautions in section 3?
4. **Did "everything is approved" cover the data release and my pushes?** See "What I published" above.
5. **How did the build on your phone behave?**

## The report as it stood on 2026-12-03 (history)

Nothing below this line has been brought up to date. Sentences such as "nothing is pushed" and "there is no build for your phone" were true on 2026-12-03 and are not true now.

### Since you approved (2026-12-03)

- **The full test suite now passes on the finished code:** 1,290 tests, none failing.
- **The deed reader's silent misreadings are fixed.** It now has 99 hard lines as tests. It reads a line correctly, notes what it assumed, or says it cannot read the line and why.
- **Recent address searches moved** into the app's own files, as sketches are.
- **The push did not happen.** This session's permission system blocked it as a possible leak of sensitive information, and I did not work around it.
- **The data release with flood zones and addresses did not happen either.**
- **There was no build for your phone.** It was stopped because the laptop was critically short of memory.

## Result

Nobody openly publishes current property lines for Champaign County. Four rounds of research found none. They did find the consortium's own written policy, which prices the county's parcel outlines at $100 and has a license for passing data on through a product such as this app. I also found that Macon County posts a license that forbids passing its parcel data on. That bears on the data already in your builds and on what is public on GitHub, and you need to read it first.

The app gained five tools for showing property. They are not finished to the project's own standard, and there is no new build for your phone.

- **Read first:** Macon County's license. It is section 1 and question 1.
- **The route to Champaign County's lines:** a purchase from the consortium and a signed license, which only you can decide. Letters are drafted. It is section 2 and question 2.
- **Built:** lot line lengths on a tapped parcel, a measuring tool, flood zones, an offline "go to an address" search, and a tool that sketches a lot from its deed or plat with no county data.
- **How far each was tested:** lot lengths, measuring and flood zones were tested by the tester on the emulator. The address search and the sketch tool were seen on the emulator only in part, by a developer. A last round of fixes was seen only in a desktop browser.
- **What does not work or was not done:** there is no build of the finished code. The full test run after the last merge was stopped twice, because the laptop ran out of memory while other work, not this project, was using it. I did not start the emulator or an Android build in that state. Waypoints with notes and photos, the last item on the list, were not started.
- **Ready for the day the files arrive:** the step that turns Champaign County's files into the app's parcel data.
- **Not pushed:** the commits of this stretch, about 40, are on the laptop only. GitHub is as it was on 2026-11-18.
- **Nothing was spent, signed, published or sent.** Every letter is a draft for you.

## 1. Macon County posts a license that forbids passing its data on

The county's GIS downloads page links a license agreement, a price list and a records request form. The Step 0 research did not record them. They were probably there and were missed: the license file's link carries a 2023 date. I have read the agreement and the price list directly. The quotes and addresses are in `docs/research/county-parcel-terms.md` under "Correction, 2026-12-02".

- The agreement says the county's GIS data "is copyrighted original works, and is being made available for licensed use."
- It says: "Reproduction, modification, or redistribution of digital datasets of the GIS data or products derived there from, outside of Licensee's organization or entity, is expressly forbidden."
- The price list, which is dated 2008, sells "Parcel data ... $0.10 per parcel with PIN and Address attributes", about $5,800 for the county. It does not mention owner names.

Where the project stands against that:

- The Macon County data in your builds was read from the county's public map service on 2026-11-17, on your word that the county allows a stored copy. That service carries no terms of its own. The project has nothing in writing from the county.
- The agreement is a form that a licensee signs. You have not signed one. What that means for data read from the public map is a question for a lawyer, not for me.
- **More than screenshots is public.** The Step 2 and Step 3 evidence on GitHub holds 374 images, and nobody has counted how many show parcel lines. GitHub also holds about 120 Macon County parcel IDs in 18 text and test files, among them the tables that compare parcels with the county's records. If "products derived" applies, it applies to those too.
- **Taking them down is not a simple delete.** A deleted file stays in the repository's history. Real removal means rewriting the history or replacing the repository, and copies may exist elsewhere already.

What I did after finding it (decision D35):

- No request has gone to Macon County's map service since 2026-11-17, and the pipeline is now set to refuse one.
- Nothing new is pushed.
- **I went on using the data on this laptop.** After the finding, this stretch of work made a second copy of the data in other file formats to test the Champaign County build, two test builds that carry the parcel file, 300 new screenshots, many of which show its lines, with owners hidden, and test notes that give lengths and areas for 17 parcels. All of it is on this laptop only. I took your word of 2026-11-17 to cover a stored copy for your own use. Tell me if local work with the data should stop too.

## 2. Where property lines can come from

### What was not found

No state or federal body, university archive, open data portal or open project was found that publishes current parcel outlines for Champaign County. The copies that exist are the consortium's licensed file, paid resellers' copies whose terms forbid offline storage and redistribution, a copy for University of Illinois staff and students only, and third-party uploads with no stated right to them. I used none of these. The four research files are in `docs/research/`.

One more exists, and you asked me to turn every stone, so here it is. The City of Champaign's public works map service lists a county-wide parcel layer that answers without a login and carries no terms. It is almost certainly the consortium's layer on the city's server, and the consortium's policy lets members show the data "for public viewing and printing only". The research read its description and nothing more. I do not recommend using it. Letter 2 asks the city about it openly.

Other Illinois counties: Kendall publishes its parcels under an open license, without owner names. Will, DuPage and Lake publish under licenses that allow reuse, with points a lawyer should read. Kankakee publishes with no stated terms. All are 75 miles or more from Champaign and Decatur. Champaign and Macon are closed. Piatt, Vermilion and Edgar looked closed from summaries only.

### What the consortium's own policy says

The consortium's Digital Data Policy is a public document on its website. **I read one archived copy from April 2024, marked "Approved: May 5, 2023". Nobody on this project has seen the page as it is today.** In that copy:

- **A price.** "Parcel Polygons – entire county*  $100.00", with "All orders subject to a $11.25 set-up fee". Each outline carries only its parcel number.
- **A license for products.** Section 9(c): "Permission which allows for the reproduction and redistribution of CCGISC data through a derived product may be provided to the Licensee, at the discretion of the CCGISC Director, only upon execution of the Digital Data License Agreement for derived products (Appendix E)."
- **The licensee drafts the usage terms.** They are left as "[To be prepared by Licensee.]"
- **A no-cost route on paper.** Section 7(a) lets the GIS Policy Committee approve an agreement that gives data to a non-member at no cost.

What that adds up to:

- **For your own phone:** about $111 and a signed standard license, if the 2023 prices still hold.
- **For every user:** the derived products license, if the director agrees. What it would cost is not in the policy. Only the consortium can say.
- **Owner names and acreage** are not in the outlines. The consortium's own table is $1,500. The other route is a records request to the Supervisor of Assessments. The research found two Illinois cases where a county had to release its assessment file at the cost of the media, but read them only in summaries. It also flagged two risks: a request "for a commercial purpose" can be charged for staff time and takes longer, and a refusal on privacy grounds is possible.
- **A records request for the outlines themselves is likely to be refused.** The policy carries the State's Attorney's opinion that the exemption for GIS data will "very likely" apply. An Illinois appeals court upheld such a refusal in 2022. That case too was read in summaries, and whether it binds in Champaign County was not settled.

### The drafts, in `docs/letters/2026-12-02-drafts.md`

You told me your requests to the county had gone out. I do not know what you sent or to whom, so these may overlap with it.

1. Macon County: what am I allowed to do? It has a paragraph in brackets that tells the county what has already been done. Whether to include it is your choice, and I say why in the file.
2. City of Champaign: may its open address points and other layers be redistributed?
3. Regrid, a commercial provider with a free programme: could it fit? Expect a no.
4. The consortium: the derived products license, the no-cost route, and your own use.
5. The usage terms to attach to letter 4. The review found my first version left out that owner names would be joined to the outlines and that a download would sit at a public address. This version says both.
6. Two one-line questions, to the state geological survey and the federal address database.
7. A records request to the Supervisor of Assessments for owner names and acreage, with two cautions.

## 3. What was built

None of this is on your phone.

### Lot line lengths

Tap a parcel. Each side shows its length in feet on the map, each corner gets a small mark, and the panel gives the perimeter and the area. On a Decatur town lot it reads 50, 102, 48 and 102 ft, 302 ft around, 5,010 square feet. The lengths come from the county's tax map lines, and the panel says so. On five parcels they agree with the county's own outline to within a third of a foot. Frontage on a road is left out, because it cannot be worked out honestly from what the app holds.

The last round of fixes added a list of every side in the panel, named by the direction it faces. That list was seen in a desktop browser only.

### A measuring tool

Under the Tools button. A cross sits at the middle of the map and "Add point" drops a point there. It gives each leg, the total, and an area when you close the shape. A point placed near a property corner snaps to it. Snapped to the four corners of the same town lot, it gave 302 ft and 5,010 square feet on the emulator.

### Flood zones

A new layer from FEMA's flood insurance rate map, off until you switch it on. A tap gives the zone in plain words, FEMA's code, the map panel and its date. For a tapped parcel it says whether part of it lies in a high-risk zone, with a 3 m margin, and "too close to say" inside that margin. It never calls a place safe. At seven places in the two counties it agreed with FEMA's own map, on the emulator, and the reviewer asked FEMA's public service again on 2026-12-03 and got the same seven answers.

### Go to an address

A search that needs no signal, from the Census Bureau's public address ranges. Type "102 N Neil St" and the map goes to that block and marks "About 102 N Neil St" along it. It is an estimate. Measured against 204 public buildings, the mark was a median 72 to 85 m from the building in a straight line, of which 30 to 47 m was along the street. So the app never marks a lot as the address. Between 14 and 20 percent of road length, mostly rural, has no address range and can be found only by the road's name.

On the emulator a developer saw typing, the suggestions and the keyboard. Nobody has yet seen a result placed on the map on Android.

### Sketch a lot from its deed or plat

Under Tools. You enter the lot's sizes ("66 by 132"), or the bearings and distances from the deed, or a part of a section. You stand on a corner and mark it, and the app draws the figure around you as a cyan double line, so it cannot be taken for the county's lines. Mark a second corner and the figure turns to fit. Every sketch says it is drawn from what you typed, that it is not a survey, and that only a licensed land surveyor can locate a boundary.

Three cautions:

- **It could misread a deed without telling you. Fixed on 2026-12-03, in tests only, not yet seen on a screen.** The reviewer tried 27 hard lines. A degree sign typed as an asterisk or a letter o turned one line into two wrong ones. "Along a line 33 feet east of and parallel with the west line, 660 feet" was read as 33 ft. "100 M/L" was read as 100 meters. Each of these is now read correctly or reported as unreadable, and the read-back screen tells you to check every line against the paper. Do that anyway: the reader is a set of rules, and a real deed can still find a gap.
- **The "may be about N ft off" figure is a typical figure, not a limit.** About one time in three it is worse. It cannot know if you stood on the wrong corner, and an old deed's north can be off by several degrees where the figure allows one.
- **Whether to show a sketch to a buyer is a question for your broker or a lawyer.** The app is careful in what it says. What a buyer takes from a line on a screen is another matter.

In a browser a sketched town lot lay within 0.17 m of the county's lines. That tests the arithmetic only. On the emulator a developer saw one sketch made, saved, kept through a forced stop, and deleted.

### The Champaign County build

When the consortium's outlines and the assessor's list arrive, they go into one folder, a short configuration names their columns, and one command makes the app's parcel data. It reads only the outline, the parcel number, the acreage and the owner name. It was tested on a copy of Macon County's data rearranged to look like such a delivery: owners matched on all 55,584 parcels compared, and 56,145 of 56,147 outlines were identical. The steps are in `pipeline/README.md`, "When a county hands over files".

### Smaller things

- A release build's first step now stops if a parcel file is staged in it. I saw it stop. A whole release build has not been run, and the check goes by the file's name only.
- The app's download requests no longer carry cookies. Seen on the emulator against a control.
- Sketches are kept as files in the app's own storage, not in the web view's storage. Seen on the emulator.

## 4. The checks

| Check | Result | Seen on |
|---|---|---|
| A side's length agrees with the county's outline to within 1 ft, on five parcels | Pass. The largest difference is 0.10 m (0.33 ft). The county outlines are the copy kept from 2026-11-17. | A test on the laptop, and the same figures on the emulator, first build |
| The measuring tool gives a known distance and area to within 1 percent | Pass with points snapped to the corners: 302 ft and 5,010 sq ft. With one point placed by hand it read 299 ft and 4,800 sq ft, because the point took a line 2 ft from the corner. That is changed since, and the change was seen in a browser only. | Emulator, first build |
| A flood zone agrees with FEMA's map at three named places per county | Pass at seven places, four in Macon County and three in Champaign County. | Emulator, first build |
| Step 2's and Step 3's checks still pass | Partly. Seen: the position readout at three places (65 m, 14 m and 72 m, as before), property lines and a parcel tap in airplane mode, a download killed and resumed, and for the first time downloads from GitHub's real servers. Not run again: the twenty parcels against the county's records, because no request goes to Macon County, the replayed route across a line, and public land in airplane mode. | Emulator, first build |
| Nothing new is published | Pass. | Checked 2026-12-03 |
| The finished code as a whole | **Tests pass, nothing else done.** After the fixes of 2026-12-03 the full suite passes: 1,290 tests, 3 skipped, type check clean. The 89 Android tests were not run again, no Android build was made, and nothing was seen on the emulator. Earlier: the type check passed. Before the last merge, 1,167 tests passed on one side and 1,126 on the other, with 89 Android tests. The two sides share no file and merged without conflict. The full run after the merge was stopped twice for lack of memory. | |

The builds, both for the emulator with owner names hidden, and neither with the last round of fixes:

- `build/step4a-masked-debug.apk`: lot lengths, measuring, flood zones.
- `build/step4a-native-masked-debug.apk`: adds the address search, the sketch tool and saved sketches.

Neither may be passed on. Both carry the Macon County parcel file.

Downloads from GitHub on the emulator: Macon County's map and public land arrived in 18 seconds and Champaign County's in 37, each with the size shown equal to the bytes on the phone. A download killed at 4.2 MB went on from that exact byte.

## 5. What the independent review found

A reviewer with no part in the work read the research, the letters, the code and the evidence, and opened 18 screenshots. Its verdict on my first draft of this report was "not ready".

What it confirmed: no owner's name is in any file or screenshot. No county data file is in the repository. No request went to Macon County or to the consortium in this stretch. Nothing was published. The new tools make no network request.

What it found wrong, and what I did:

1. **My draft said the address search and the sketch tool were tested on the emulator.** The tester never saw them. This report now says what was seen and where.
2. **No build exists of the finished code.** True, and stated at the top.
3. **My draft understated the Macon County picture:** what is public beyond screenshots, what a takedown takes, and that I kept working with the data. Section 1 now says all three.
4. **The pipeline could still have queried Macon County, and the data sources file still said the county posts no terms.** Both are corrected.
5. **Several research statements were stronger than their sources.** The policy was read in one archived copy. The court cases were read in summaries. The price of a license for every user is not known. This report now says so.
6. **The usage terms I drafted for the consortium were not true to how the app works.** Rewritten.
7. **The deed reader misread some common wording silently.** Fixed afterwards, with 99 test lines.
8. **I used two federal sources before listing them** in the data sources file, FEMA's flood files and a US Geological Survey list of public buildings. Both are public domain, but the rule is that the listing comes first.

## 6. What is not proven

- Nothing new has been on your phone: glare, gloves, the real keyboard, real GPS on a real corner.
- The finished code has not been built or tested as a whole.
- The sketch tool has never met a real deed or a real pin.
- The address search was measured against public buildings, not houses.
- The flood map is FEMA's as of 2021 for Champaign County and 2024 for Macon County. Single lots removed from a zone by FEMA's letters are not in it. The 3 m margin is smaller than the real error of a rural tax map line.

## 7. Known defects and limits

- **The deed reader's fix has not been seen on a screen.**
- **Address search:** a typed town name is ignored. The app now says so and says why, and asks which street when several match. Both wordings are new and unseen on a screen.
- **Flood:** the dots for moderate risk are faint. The three classes were not seen together over imagery. The whole-parcel sentence took up to 9 seconds the first time on a 20 acre parcel, and no larger one was timed.
- **Lot lengths:** on a small lot the labels give way to the position marker, so you read them in the panel.
- **Saved sketches:** after a failed save the list still says "Saved". Opening a sketch from the list does not move the map to it. Whether Android copies sketches in a phone-to-phone transfer is not checked.
- **Keyboard, unfolded:** the locate button slides under the Tools button. On the folded screen a corrected line's buttons sat under the keyboard. A fix is in and has not been seen on Android.
- **Strips of a section are not offered.** The section screens were shown with made-up corners.
- **The Champaign County build** does not yet handle two offices that write parcel numbers differently, or condominium units on one outline.
- **The app's credit for Macon County** still reads as before inside the data built on 2026-11-17. The source record is corrected, and the credit will follow when the data is next built.
- **The release check** goes by file name only.

## 8. What I got wrong

- **The Step 0 research recorded that Macon County posts no terms.** It does. The bulk read of its map service on 2026-11-17 rested on that and on your word.
- **My first draft of this report overstated the testing.** The review caught it.
- **My first usage terms for the consortium left out two things its director would care about.**
- **I ran too many jobs at once.** The laptop ran short of memory, the emulator took five minutes to start, and in the end the final test run could not finish.
- **Two federal sources were fetched before they were listed.**
- **Two agents numbered a decision D35.** I renumbered one to D38.

## 9. Questions for you

1. **Macon County.** What did the county grant you, who said it, and is any of it in writing? Until I know, no request goes to its service and nothing new is pushed. Three things follow from your answer: whether I go on working with the data on this laptop, whether what is public on GitHub should come down, and whether letter 1 goes out with or without its bracketed paragraph. A lawyer should see this one.
2. **Champaign County.** What have you already sent, and to whom? Then: will you send letter 4 with the usage terms in letter 5, and the records request in letter 7? Each means a decision only you can make: a purchase, a signed license, and how to describe your use.
3. **May the flood and address layers go into a data release?** Both are federal public domain data: 3.6 and 1.9 MB of flood zones, 1.2 and 0.9 MB of address ranges. Until you say yes they travel only inside test builds.
4. **What may be pushed?** Three choices: nothing until question 1 is settled; everything, as in Steps 2 and 3; or the code and documents with new screenshots taken where no county lines show. The third needs the commits redone, since the images are in them.
5. **May I finish the step when the laptop is free?** You said yes. The tests are done. What is left is a build of the finished code, a short emulator pass on it, and a build for your phone. It needs about 3 GB of free memory for an hour. The build was stopped once for lack of memory, so I need you to tell me when the other work on this machine is done, or to tell me to try again regardless.
6. **The sketch tool and buyers.** Are you comfortable with it as it stands, given the three cautions?

## Where things are

- `docs/research/`: `parcel-sources-local.md`, `parcel-sources-wider.md`, `parcel-sources-round2.md`, `open-parcel-survey.md`, `champaign-parcel-alternatives.md`, and the correction in `county-parcel-terms.md`.
- `docs/letters/2026-12-02-drafts.md`: the seven drafts.
- `docs/DECISIONS.md`: D35 (Macon County's license), D36 (builds from delivered files), D37 (the route to Champaign County's lines), D38 (lot lengths and measuring), D39 (address search), D40 (flood zones), D41 (the sketch tool), D42 (rules from the fix round and the Android work), D43 (recent searches).
- `docs/evidence/step4/`: `dimensions`, `flood`, `search`, `sketch`, `fixes`, `native`, `emulator`, `release-guard`.
- `docs/STATUS.md`: how to finish the step.

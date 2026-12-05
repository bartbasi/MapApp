# Step 4, wind: screenshots

Taken on 2026-12-05 in a desktop browser (Chromium through Playwright) against the development server, at the two sizes of the Z Fold: folded 344 x 882 CSS px and unfolded 690 x 829. Every page had `?maskOwners` in its address. The waypoint "Creek stand" is a test tree stand in Macon County at 39.7934, -88.8612 (moved to 39.8204, -88.8612 for screenshot 14).

Two real requests for a forecast went to the National Weather Service, through the app's own code path and the development server: one for the stand (2 HTTP requests, both answered 200, 172 hours) and one for a test waypoint in Paris (1 HTTP request, answered 404). Every other forecast on these screens came from a stand-in set through the development hook (`window.__mapapp.wind.ui.get`), and the old and finished forecasts from moving the hook's clock (`window.__mapapp.wind.ui.clock`).

| File | Size | What it shows | Forecast |
|---|---|---|---|
| wind-01-folded-no-forecast.png | Folded | A tree stand with no forecast: two sentences and "Get the wind forecast". No marks, so the stand invites the user to mark good winds, and says once how a wind is named and what a good wind means for a stand. | None |
| wind-02-folded-first-note.png | Folded | The first tap ever: the note on what is sent, with "Get the forecast" and "Not now". No request had been made at this point (0 requests). | None |
| wind-03-folded-real-forecast.png | Folded | The real forecast: the wind now, from the west at 3 mph, with the arrow pointing east, where the wind blows to. | Real |
| wind-04-folded-hours-unrated.png | Folded | A corner waypoint with no marks: the hours have no rating column. Calm hours show a dash, not an arrow. | Stand-in |
| wind-05-folded-compass.png | Folded | The compass after four taps: NW, NNW, N and NNE marked (dark, white letters, a dot), and the words "North-west to north-north-east". Save, Cancel and Clear all in view with the ring. The ring is 297 px across. | Real |
| wind-06-folded-hours-rated.png | Folded | After Save: each hour rated Good or Poor with a word, a tick or cross, and a colour. "Light wind. It may wander." under the light hours. | Real |
| wind-07-folded-stand-through-north.png | Folded | A stand marked NW to NNE, on a forecast set by hand: winds from 350, 5, 320, 20, 337, 11.25 and 303.75 degrees rated Good; 300, 35, 180 and 33.75 rated Poor; now (from the east) Poor. | Stand-in |
| wind-08-folded-rating-changed.png | Folded | East added on the compass and saved: the same hour now rated Good. | Stand-in |
| wind-09-folded-getting.png | Folded | While fetching: "Getting the forecast", the button cannot be tapped. A second tap sent nothing. | Stand-in, slow |
| wind-10-folded-day-header.png | Folded | Scrolled into the hours: only "Tomorrow" stays at the top while its own hours are in view. | Stand-in |
| wind-11-folded-offline-after-reload.png | Folded | After a page reload with the request made to fail: the saved forecast is still shown, with "No connection, so the forecast could not be fetched. The forecast below is the last one fetched." | Saved, request failed |
| wind-12-folded-old-forecast.png | Folded | Clock moved on 4 hours: "This forecast was fetched 4 hours ago..." at the top, with "Get it again". | Saved, clock moved |
| wind-13-folded-all-over.png | Folded | Clock moved on 4 days: "Every hour in this forecast is over..." with "Get it again", and the age in the line under it. | Saved, clock moved |
| wind-14-folded-moved.png | Folded | The stand moved about 3 km in its edit form: the forecast says it was fetched for where the waypoint was before. The form's save kept the five marked directions. | Saved |
| wind-15-unfolded-compass.png | Unfolded | The compass beside the map, 312 px across, with south-west added. | Stand-in |
| wind-16-unfolded-forecast.png | Unfolded | The wind section beside the map after saving the marks. | Stand-in |
| wind-17-unfolded-not-covered.png | Unfolded | A waypoint in Paris: "The National Weather Service has no forecast for this place. It covers the United States only." | Real, refused |
| wind-18-unfolded-sources-leaves.png | Unfolded | Sources and licenses: "What leaves the phone", with map downloads and the wind forecast, what each server sees, and when. | None |
| wind-19-unfolded-sources-credit.png | Unfolded | The National Weather Service credit, listed like a map source. (Taken before it was moved below the map layers; the words are the same.) | None |

Checked in the browser without a screenshot:

- "Not now" under the note: no request, and the note is asked again next time.
- Leaving the panel while a slow request ran: nothing broke, and the forecast (60 hours) was saved for the stand.
- A service error (503) and an unreadable answer: the failure line in words, and the saved forecast kept.
- Deleting a waypoint removed its forecast document.
- At start, a forecast document whose waypoint no longer exists was removed, but only once every waypoint document could be read. While older unreadable waypoint documents were in the store, it was kept.
- Saving the marks wrote the waypoint again with a new `updatedAt`.
- The GPX export carried `goodWinds="0,1,4,10,14,15"` and the GeoJSON export the same list.

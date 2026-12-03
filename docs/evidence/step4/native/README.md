# Step 4a native work on the Android emulator: the document store, the keyboard, cookies and the log

Emulator `mapapp_fold` (Pixel Fold profile, Android 16), started with `-memory 1536`. Its WebView is version 133. Unfolded is display 4619827259835644672 (page 842 by 641 CSS px), folded is 4619827551948147201 (412 by 732). Masked build (`VITE_MAPAPP_MASK_OWNERS=1`); no parcel panel appears in any screenshot. No request was made to Macon County's parcel map service. The sketches use made-up figures placed in Robert Allerton Park, which is public land.

Builds:
- First pass: the document store, the cookie fix and `adjustResize` (screenshots 00 to 52, the cookie checks, the GitHub download).
- Final: the same plus one CSS rule in `app/index.html` and the permission fix in `DownloadsPlugin` (screenshots 60 and later). Kept as `build/step4a-native-masked-debug.apk`; see the end of this file.

Text quoted below was read from the WebView through the DevTools port with `docs/evidence/step3/downloader/tools/cdp.mjs`. Page measurements come from `tools/probe.js`. Typing was done with Android's own on-screen keyboard (Gboard), with `show_ime_with_hard_keyboard` set to 1 so that it shows although the emulator has a hardware keyboard. The adb server was restarted from outside about once a minute all session (another adb client on the machine); commands were retried when that happened.

## 1. The user's documents (sketches) in app storage

Layout on the phone: `files/documents/<collection>/<id>.json`, under `/data/user/0/io.github.bartbasi.mapapp/`. Today there are two collections: `sketches` (one file per sketch) and `sketch-view` (one file, `view.json`: which sketches are hidden and whether the notice was read). A write goes to `.<id>.json.tmp` in the same folder, is synced, then renamed over the old file. Backup: the manifest keeps `android:allowBackup="false"`, so these files go to no cloud backup.

| Check | Result |
|---|---|
| "Sketches will not be kept" message on Android | gone: the list says nothing about keeping (`02`), and the placed sketch says "Saved on this phone." (`06`) |
| The notice read once | `sketch-view/view.json` written, 31 bytes: `{"hidden":[],"noticeSeen":true}` |
| A sketch made through the screens (Tools, Sketch a lot, The lot's sizes, 66 by 132 ft, corner marked on the map, front line pointed on the map) | file `sketches/mx7c8bxg-5f2x3072376u.json`, 719 bytes, no temporary file beside it (`04` to `07`) |
| Force-stop (`am force-stop`, process gone), reopen | the sketch is in the list with "On map", the notice is not shown again (`08`), and it is drawn in the park (`09b`) |
| Delete, with the folder listed before and after | before: the one 719-byte file; after: the folder is empty (`10`) |
| Two files corrupted by hand: a sketch cut to its first 300 bytes, and a file with the bytes FF FE in it (not UTF-8) | both listed as "A sketch that cannot be read" with Delete (`11`); the native list marks the second one `readable: false`; each deleted through the screen, and its file is gone (`12`) |
| Name escapes sent straight to the native plugin | `put` with id `../escape`: rejected, "not a document id"; `list` of collection `..`: rejected, "not a collection name" |
| Permission error: the `sketches` folder made read-only (`chmod 500`) | the native `put` rejects with "...: open failed: EACCES (Permission denied)"; through the screen, Save for later keeps the sketch for the session and the list says "The sketch could not be saved. It is on the map for now." (`13`, `14`). Permission restored afterwards. |
| Full disk | not provoked on the emulator (4.4 GB free). The JUnit test writes half a document and fails with ENOSPC: the old document stays whole and the message reads "The phone's storage is full: ...". |

Fault seen in a screen (not in the store): after a failed save the list row still says "Saved December 3, 2026, not placed yet" (`14`).

The map does not move to a sketch when its panel is opened from the list after a restart (`09`); the sketch was found by zooming to the park.

## 2. The on-screen keyboard

How it is handled now:
- The manifest sets `android:windowSoftInputMode="adjustResize"` on the activity (nothing was set before).
- The app is edge to edge (it targets Android 15 and later), so Android does not resize the window itself. Capacitor 8's own inset handling (`SystemBars`, default "css" mode) pads the window by the keyboard's height when the soft input mode is not `adjustNothing`. The web view therefore becomes shorter and the page lays out above the keyboard. `--keyboard` (the overlap the page measures from `visualViewport`) stays 0 on Android, as it should.
- `app/index.html` gives a focused one-line field `scroll-margin-bottom: 72px`, so that when the page scrolls a field into view it leaves the buttons under it in view too. It works where the browser has to scroll (unfolded); see the folded case below.
- No change in `MainActivity` was needed for the keyboard.

Page height with the keyboard up: unfolded 641 to 353 CSS px, folded 732 to 423. After the keyboard closes it is 641 and 732 again. The safe area variables are 0 on this emulator because WebView 133 is older than 140, and Capacitor then pads the window for the status and navigation bars itself; nothing was drawn under the status bar or the navigation bar in any screenshot. This emulator has no display cutout.

| Screen | Unfolded | Folded |
|---|---|---|
| Go to an address: focus on opening raises the keyboard | yes with a real tap on the button (`20`). A DevTools click did not raise it (Android shows the keyboard only for a focus that follows a touch). | yes with a real tap (`31`) |
| Typing "102 n nei": box, Find, street suggestions | box and Find at the top, 3 of 4 suggestions fully above the keyboard (`21`) | sheet rises to just below the status bar; box, Find and all 4 suggestions above the keyboard (`32`) |
| Android back with the keyboard up | 1st press: keyboard closes, text and suggestions kept, page back to 641 px; 2nd: the screen closes; 3rd: goes to the system, the app goes to the background. This is `back.ts`. | 1st press: keyboard closes, text and suggestions kept (`33`) |
| Sketch description box | box and the typed calls above the keyboard (`41`); "Check the lines" is below and needs a scroll | same (`34`); after Check the lines the read-back shows all four lines with the keyboard down (`35`) |
| Correcting one line in the read-back (a one-line field) | first pass: field above the keyboard, its Use this and Cancel buttons hidden 14 to 66 px under it. Final build: the field and Use this, right under it, are above the keyboard (`60`); Cancel, stacked under Use this, needs a scroll | first pass: same fault (`36`). Final build: **still fails**: the field (334 to 386 px) is above the keyboard, but Use this and Cancel (400 to 452 px) are under it (`61`). See below. |
| Sketch name field (sizes form) | above the keyboard (`03`) | |
| Offline maps, Pick an area, Name | field, Done and Download above the keyboard (`40`) | same (`37`) |

Why the folded correction still fails, and the fix it needs: the sketch screen keeps a focused field in view with `el.scrollIntoView({ block: 'nearest' })` (`SketchScreen.svelte`, the keyboard effect). Chromium does nothing for `nearest` while the field's own box is visible, whatever its `scroll-margin-bottom`. Tested in the page: `nearest` left the field at 386 px; `block: 'end'` moved it to 351 px, leaving the 72 px margin and the buttons in view. Unfolded it worked because there the field was out of view when the keyboard came up, and Chromium's own scroll does honour the margin. The fix belongs in `SketchScreen.svelte` (outside this task's files): use `block: 'end'` when `el.getBoundingClientRect().bottom + 72 > innerHeight`, otherwise `nearest`.

Faults seen in the screens (outside the native work, for the screen designers):
- Unfolded, a panel in its "tall" state stops 8 px short of the bottom and the dark page background shows as a strip (`03`, `21`, `41`). Cause: in `Panel.svelte` the rule `.panel.tall { max-height: calc(100% - var(--inset-top) - 8px - ...) }` outranks the wide-screen `max-height: none`.
- Unfolded with the keyboard up, the map's control column is 353 px tall and the locate button slides under the Tools button (`21`, `41`).

## 3. Cookies and the log

When Capacitor installs its cookie handler: in `Bridge`'s constructor (`registerAllPlugins`, which loads every core plugin at once), `CapacitorCookies.load()` calls `CookieHandler.setDefault(new CapacitorCookieManager(...))`. The bridge is built once per `BridgeActivity.onCreate`. A plugin's `load()` runs once per plugin handle; it is not run again on page load (`Bridge.reload()` only reloads the URL), on resume or on restart. So it comes back only when the activity is created again (for example after Android destroyed it in the background), and then `MainActivity.onCreate` removes it again.

The fix:
- `MainActivity.onCreate` removes the default handler right after `super.onCreate` (`NoCookies.remove`), and turns off cookies in the WebView's own cookie manager (`setAcceptCookie(false)`; the page only talks to its own origin).
- Every connection the downloader opens goes through `NoCookies.open`: under one lock it removes any default handler, opens the connection, and checks again; if a handler appeared in between, that connection is dropped and opened again. `HttpURLConnection` takes the default handler when the connection is opened, so a connection opened while none is installed never asks for or keeps a cookie.
- `Http` cuts an address in an error message before its query (where a signed address carries its signature).

Control with the old build (`build/step4a-masked-debug.apk`, before any fix) against the local test server, which sets a cookie on every answer (`--set-cookie 1`), 3 range reads and one text read:
- the server saw the cookie come back on 6 of 7 requests, the signed addresses included (`cookies-control-old-build-server.log`);
- the WebView's cookie store then held 2 cookies, one for `10.0.2.2` and one for the app's own origin `localhost` (`cookies-control-old-build-store.txt`);
- logcat had 7 "Getting cookies at" lines with each address (`cookies-control-old-build-logcat.txt`).

The new build, the same requests after clearing the app's data:
- no Cookie header on any of the 7 requests; the headers sent were User-Agent, Accept-Encoding, Range, Host, Connection (`cookies-new-build-server.log`);
- the WebView cookie store: 0 cookies before and after (`cookies-new-build-store.txt`);
- logcat: no "Getting cookies" or "Setting cookie" line; one line "removed a default cookie handler (after the bridge was built)".

A real download from GitHub through the Offline maps screen (Champaign County, map and public land, 12,168,646 bytes, release `data-2026-11-18`):
- Pause at 208,438 bytes: no progress in the next 10 s (`51`). Resume: the log says "going on from byte 208438".
- Force-stop at 552,502 bytes, reopened: the area was waiting for Wi-Fi (the emulator's Wi-Fi had dropped; only mobile data was up) (`52`); "Use mobile data": "going on from byte 552502", complete 4.5 s later.
- Both files' SHA-256 equal the catalog's: basemap `2d19ea26b8189e3b...`, public land `4b9f41850687a71f...`.
- logcat over the whole download, 5,801 lines (`download-github-logcat-summary.txt`): 0 lines with `sig=`, `release-assets`, `objects.githubusercontent`, `X-Amz`, "Getting cookies" or "Setting cookie". The only GitHub host names are the catalog address and the release address the web app passes to the plugin (unsigned, see below) and "Unable to resolve host github.com" while the network was down.
- WebView cookie store after: 0 cookies.

Still printed to logcat in a debug build: Capacitor's own debug logging writes every plugin call with its arguments (`Capacitor: callback ... methodData: {...}`) and the answers (`Capacitor/Console`). That includes the catalog and release addresses (not signed), and it would include a sketch's text when it is saved. A release build does not log this. Turning it off in debug builds too is a one-line Capacitor setting (`loggingBehavior`) in `app/capacitor.config.ts`, which was outside this task's files.

A fault found on the way and fixed in `DownloadsPlugin`: a second download started while Android's notification permission question was still on screen was dropped with no answer ("Can request only one set of permissions at a time"). Now a start that comes while the question is open goes ahead without asking.

## Final build on the emulator

The emulator was started again with `-memory 1536` and only about 1 GB free on the laptop. It booted in 210 s; its system process then died once from lack of memory (`DeadSystemException` in system processes, not in the app) and restarted. Over the final run: 0 app crashes, 0 "Getting cookies" or "Setting cookie" lines, 0 `sig=`, and "removed a default cookie handler (after the bridge was built)" once per start of the app. The documents written earlier were still there after the update install.

The emulator was left with airplane mode off and Wi-Fi on, the on-screen keyboard setting back at 0, and the screen timeout as it was, and shut down with `adb emu kill`.

## Tests

- JUnit: 89 tests, 0 failures. New: `DocumentNamesTest` (4), `DocumentFolderTest` (8: put, get, list, delete; one file per document where the contract says; unsafe names refused with nothing written; a leftover temporary file neither hides nor harms the document and is cleared by list; a write that fails half way with ENOSPC leaves the old document whole; a file that is not UTF-8 or cannot be opened is still listed; size limits; a collection that is a file is an error), `NoCookiesTest` (4: a control showing the test server sees a cookie when a handler is used; requests ignore an installed handler and send no cookie; remove; error messages cut an address before its query).
- Vitest: 1,126 pass, 3 skipped (7 new in `android-documents.test.ts`).
- `npm run check`: 0 errors, 0 warnings.

## The final APK

`build/step4a-native-masked-debug.apk`, 34,938,805 bytes, SHA-256 `21993A75684EF49C802600D6865299DFAB19B5FC1EE37E59C5CC3117ACE9D399`. Built from the working tree committed as `6e087a7` (masked, catalog address the real GitHub release, debug).

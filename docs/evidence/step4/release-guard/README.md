# The release build check against parcel data

2026-12-02, run by the lead on commit dfe38b8, with the Macon County parcel archive staged in
`app/android/app/src/main/assets/archives/il-macon/` (as every test build has it).

    $ ./gradlew :app:preReleaseBuild -q
    FAILURE: Build failed with an exception.
    * Where:
    Build file 'C:\bart\MapApp\app\android\app\build.gradle' line: 70
    * What went wrong:
    Execution failed for task ':app:checkNoParcelDataInRelease'.
    > A release build must not carry county parcel data. Found 2 parcel file(s) under src/main/assets/archives. Stage the archives without parcels, or read CLAUDE.md rule 1.
    exit without flag: 1

    $ ./gradlew :app:preReleaseBuild -q -PallowParcelsInRelease=yes
    exit with flag: 0

    $ ./gradlew :app:preDebugBuild -q
    exit debug: 0

What this shows: the first task of a release build stops when a parcel archive is staged, passes
with the override, and debug builds are not affected.

What it does not show: a whole release build was not run (none exists yet). The check looks for
files named `parcels.pmtiles` and `parcels.meta.json` only, so a parcel archive under another name
would pass. `stage-archives.mjs --no-parcels` was written but its output was not inspected.

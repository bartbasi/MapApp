# MapApp. Copyright 2026 Play, Inc.
# Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
"""Prove the parcel file path without any county's delivered files.

    python3 -I pipeline/tests/parcels_files_standin.py make    [--root data/standin/il-macon-files]
    python3 -I pipeline/tests/parcels_files_standin.py compare [--root data/standin/il-macon-files]

make     Writes a realistic stand-in for a county delivery from the Macon
         County cache that the service build keeps (data/cache/parcels/il-macon/,
         read only, no request):
         - incoming/parcel_outlines.zip: a zipped shapefile in Illinois State
           Plane East, US feet (EPSG:3435), NAD83 (the service's frame
           conversion undone), with one field, PIN, written without dashes;
         - incoming/assessment_list.csv: the parcel number as the service
           writes it (with dashes), the owner, the acreage, and decoy columns
           named like a mailing address, a site address, a phone and a value,
           filled with "DECOY" text;
         - rows of both shuffled, about 1 percent dropped from each side at
           random, and a few duplicated;
         - config.json: a test parcel configuration for il-macon with
           "method": "file", and expected.json: the join numbers the build
           must report, worked out here from what was dropped and duplicated.
compare  After the build (OUT_DIR=<root>/out, PARCELS_CONFIG=<root>/config.json),
         checks the join report against expected.json, compares the archive
         with the real Macon County archive (data/build/il-macon/parcels.pmtiles)
         parcel for parcel at zoom 16, and looks for decoy text in the archive,
         its metadata, the reports and the logs.

Everything stays under data/ (never committed). Prints counts and parcel IDs,
never an owner name.
"""

import argparse
import collections
import csv
import json
import math
import os
import random
import re
import shutil
import sys
import tempfile
import zipfile

sys.dont_write_bytecode = True
PIPELINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(PIPELINE, "lib"))
import mapdata as md  # noqa: E402
import parcelfiles as pf  # noqa: E402
import vtiles  # noqa: E402

gdal, ogr, osr = md.gdal_modules()

SOURCE_COUNTY = "il-macon"
DEFAULT_ROOT = os.path.join("data", "standin", "il-macon-files")
SEED = 20261202
DROP_SHARE = 0.01
DUPLICATES = 20
DECOY_RE = re.compile(rb"(?i)decoy")
DECOYS = {
    "MAIL_ADDRESS": "DECOY MAILING ADDRESS 1 FAKE STREET",
    "MAIL_CITY_STATE_ZIP": "DECOYVILLE ZZ 00000",
    "SITE_ADDRESS": "DECOY SITE ADDRESS 2 NOWHERE ROAD",
    "PHONE": "DECOY 000-000-0000",
    "ASSESSED_VALUE": "DECOY VALUE",
}
FRAME = "nad83-esri-108190"     # what the Macon County service applied (D29)


def cache_records():
    d = os.path.join(md.CACHE, "parcels", SOURCE_COUNTY)
    m = md.read_json(os.path.join(d, "manifest.json"))
    feats = []
    for p in m["pages"]:
        feats.extend(md.read_json(os.path.join(d, p["file"]))["features"])
    if len(feats) != m["count"]:
        raise md.PipelineError("the Macon County cache is incomplete")
    return feats, m


def nonblank(pid):
    return bool(pid and pid.strip())


def make(root):
    feats, manifest = cache_records()
    n = len(feats)
    rng = random.Random(SEED)
    idx = list(range(n))
    drop_o = set(rng.sample(idx, round(n * DROP_SHARE)))
    drop_l = set(rng.sample(idx, round(n * DROP_SHARE)))
    pid = [f["properties"]["ParcelNumb"] for f in feats]
    dup_o = rng.sample([i for i in idx if i not in drop_o and nonblank(pid[i])], DUPLICATES)
    dup_l = rng.sample([i for i in idx if i not in drop_l and nonblank(pid[i])], DUPLICATES)
    keep_o = [i for i in idx if i not in drop_o] + dup_o
    keep_l = [i for i in idx if i not in drop_l] + dup_l
    rng.shuffle(keep_o)
    rng.shuffle(keep_l)

    incoming = os.path.join(root, "incoming")
    os.makedirs(incoming, exist_ok=True)

    # Outlines: undo the service's frame conversion, project to EPSG:3435.
    opts = osr.CoordinateTransformationOptions()
    opts.SetOperation(pf.FRAMES[FRAME]["pipeline"])
    to_itrf = osr.CreateCoordinateTransformation(md.wgs84(), md.wgs84(), opts)
    to_nad83 = to_itrf.GetInverse()
    sp = osr.SpatialReference()
    sp.ImportFromEPSG(3435)
    sp.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    nad83 = sp.CloneGeogCS()
    nad83.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    project = osr.CoordinateTransformation(nad83, sp)
    work = tempfile.mkdtemp(prefix="standin-")
    try:
        shp = os.path.join(work, "parcel_outlines.shp")
        ds = ogr.GetDriverByName("ESRI Shapefile").CreateDataSource(shp)
        lyr = ds.CreateLayer("parcel_outlines", srs=sp, geom_type=ogr.wkbPolygon, options=["ENCODING=UTF-8"])
        fd = ogr.FieldDefn("PIN", ogr.OFTString)
        fd.SetWidth(24)
        lyr.CreateField(fd)
        for i in keep_o:
            g = ogr.CreateGeometryFromJson(json.dumps(feats[i]["geometry"]))
            g.FlattenTo2D()
            g.Transform(to_nad83)
            g.Transform(project)
            f = ogr.Feature(lyr.GetLayerDefn())
            f.SetField("PIN", pid[i].replace("-", ""))
            f.SetGeometry(g)
            lyr.CreateFeature(f)
        ds = None
        tmp_zip = os.path.join(incoming, f".parcel_outlines.zip.tmp-{os.getpid()}")
        with zipfile.ZipFile(tmp_zip, "w", zipfile.ZIP_DEFLATED) as z:
            for ext in ("shp", "shx", "dbf", "prj", "cpg"):
                p = os.path.join(work, f"parcel_outlines.{ext}")
                if os.path.exists(p):
                    z.write(p, f"parcel_outlines.{ext}")
        os.replace(tmp_zip, os.path.join(incoming, "parcel_outlines.zip"))
    finally:
        shutil.rmtree(work, ignore_errors=True)

    # List: the parcel number as the county writes it, the owner, the acreage,
    # and decoy columns that must never be read.
    tmp_csv = os.path.join(incoming, f".assessment_list.csv.tmp-{os.getpid()}")
    cols = ["PARCEL_NUMBER", "OWNER_NAME", "MAIL_ADDRESS", "MAIL_CITY_STATE_ZIP", "SITE_ADDRESS", "PHONE",
            "ASSESSED_VALUE", "ACRES"]
    with open(tmp_csv, "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(cols)
        for i in keep_l:
            p = feats[i]["properties"]
            ac = p.get("Acreage")
            w.writerow([pid[i], p.get("PrimaryNam") or "", DECOYS["MAIL_ADDRESS"], DECOYS["MAIL_CITY_STATE_ZIP"],
                        DECOYS["SITE_ADDRESS"], DECOYS["PHONE"], DECOYS["ASSESSED_VALUE"],
                        "" if ac is None else repr(ac)])
    os.replace(tmp_csv, os.path.join(incoming, "assessment_list.csv"))

    # What the join must report, from what was dropped and duplicated.
    nb = {i for i in idx if nonblank(pid[i])}
    p_o = {pid[i] for i in set(keep_o) & nb}
    p_l = {pid[i] for i in set(keep_l) & nb}
    exp = {
        "outlines": {
            "recordsRead": len(keep_o),
            "recordsWithNoParcelNumber": sum(1 for i in keep_o if i not in nb),
            "distinctParcelNumbers": len(p_o),
            "parcelNumbersWithSeveralOutlines": len({pid[i] for i in dup_o}),
            "outlinesUnderThoseNumbers": 2 * len({pid[i] for i in dup_o}),
            "exactCopiesDropped": len(dup_o),
            "joinedIntoOneShape": 0,
        },
        "list": {
            "rowsRead": len(keep_l),
            "rowsWithNoParcelNumber": sum(1 for i in keep_l if i not in nb),
            "distinctParcelNumbers": len(p_l),
            "parcelNumbersWithSeveralRows": len({pid[i] for i in dup_l}),
            "rowsUnderThoseNumbers": 2 * len({pid[i] for i in dup_l}),
            "exactDuplicateRows": len(dup_l),
            "parcelNumbersWithSeveralOwners": 0,
        },
        "join": {
            "matched": len(p_o & p_l),
            "outlinesWithoutRow": len(p_o - p_l),
            "rowsWithoutOutline": len(p_l - p_o),
        },
        "features": len(p_o) + sum(1 for i in set(keep_o) if i not in nb),
        "made": {
            "cacheRecords": n, "cacheBlankParcelNumbers": n - len(nb),
            "droppedFromOutlines": len(drop_o), "droppedFromList": len(drop_l),
            "droppedFromBoth": len(drop_o & drop_l),
            "droppedFromOutlinesNonBlank": len(drop_o & nb), "droppedFromListNonBlank": len(drop_l & nb),
            "droppedFromBothNonBlank": len(drop_o & drop_l & nb),
            "duplicatedOutlines": len(dup_o), "duplicatedRows": len(dup_l),
        },
        # Parcel IDs only, for the comparison step.
        "pidsDroppedFromOutlines": sorted(pid[i] for i in drop_o & nb),
        "pidsDroppedFromList": sorted(pid[i] for i in drop_l & nb),
    }
    md.atomic_write_json(os.path.join(root, "expected.json"), exp)

    rel = os.path.relpath(incoming, md.REPO)
    cfg = {
        "_about": "Test configuration for the stand-in delivery made from the Macon County cache. Use only with "
                  "PARCELS_CONFIG and an OUT_DIR outside data/build/.",
        SOURCE_COUNTY: {
            "status": "approved", "method": "file", "folder": rel,
            "outlines": {"file": "parcel_outlines.zip", "pin": "PIN", "source": "macon-parcels",
                         "credit": "TEST STAND-IN made from the Macon County parcel cache. Not a delivery."},
            "list": {"file": "assessment_list.csv", "pin": "PARCEL_NUMBER", "owner": "OWNER_NAME",
                     "acres": "ACRES", "source": "macon-parcels",
                     "credit": "TEST STAND-IN made from the Macon County parcel cache. Not a delivery."},
            "pinPattern": "##-##-##-###-###",
            "frame": FRAME,
            "computeMissingAcres": True,
        },
    }
    md.atomic_write_json(os.path.join(root, "config.json"), cfg)
    sizes = {f: os.path.getsize(os.path.join(incoming, f)) for f in sorted(os.listdir(incoming))}
    m = exp["made"]
    md.log(f"Stand-in written to {os.path.relpath(root, md.REPO)} from {n} cached records "
           f"({m['cacheBlankParcelNumbers']} with a blank parcel number):")
    md.log(f"  outlines: {len(keep_o)} records ({len(drop_o)} dropped, {len(dup_o)} duplicated), "
           f"list: {len(keep_l)} rows ({len(drop_l)} dropped, {len(dup_l)} duplicated); "
           f"{m['droppedFromBoth']} records dropped from both")
    md.log(f"  files: {sizes}")


# ------------------------------------------------------------------ compare

def z16_parcels(path):
    """{pid: {"owners", "acres", "ids", "tiles": {(x, y): [rings]}}} at zoom 16,
    and the set of distinct feature ids with a blank pid."""
    out = collections.defaultdict(lambda: {"owners": set(), "acres": set(), "ids": set(), "tiles": collections.defaultdict(list)})
    blank_ids = set()
    with vtiles.Archive(path) as a:
        for z, x, y, off, length in a.entries():
            if z != 16:
                continue
            lay = vtiles.decode_tile(a.tile_data(off, length), layer_names={"parcels"}).get("parcels")
            for f in lay["features"] if lay else []:
                p = f["properties"]
                pid = p.get("pid") or ""
                if not pid.strip():
                    blank_ids.add(f["id"])
                    continue
                e = out[pid]
                e["owners"].add(p.get("owner"))
                e["acres"].add(p.get("acres"))
                e["ids"].add(f["id"])
                e["tiles"][(x, y)].extend(tuple(r) for r in f["geometry"])
    return out, blank_ids


def tile_geom(rings):
    multi = ogr.Geometry(ogr.wkbMultiPolygon)
    for poly in vtiles.polygons([list(r) for r in rings]):
        pg = ogr.Geometry(ogr.wkbPolygon)
        for ring in poly:
            r = ogr.Geometry(ogr.wkbLinearRing)
            for px, py in ring:
                r.AddPoint_2D(px, py)
            pg.AddGeometry(r)
        multi.AddGeometry(pg)
    return multi


def max_vertex_distance(a, b):
    """Largest distance from a vertex of one shape to the boundary of the
    other, both ways, in tile units."""
    worst = 0.0
    pt = ogr.Geometry(ogr.wkbPoint)
    for g1, g2 in ((a, b), (b, a)):
        bd = g2.GetBoundary()
        for i in range(g1.GetGeometryCount()):
            poly = g1.GetGeometryRef(i)
            for j in range(poly.GetGeometryCount()):
                for px, py in poly.GetGeometryRef(j).GetPoints():
                    pt.SetPoint_2D(0, px, py)
                    worst = max(worst, pt.Distance(bd))
    return worst


def unit_m(y):
    """Meters per tile unit at zoom 16 for tile row y."""
    lat = math.radians(vtiles.tile_to_lonlat(16, 0, y, 4096, 0, 2048)[1])
    return 40075016.686 * math.cos(lat) / (1 << 16) / 4096


def compare(root):
    exp = md.read_json(os.path.join(root, "expected.json"))
    out_dir = os.path.join(root, "out")
    rep = md.read_json(os.path.join(out_dir, "reports", "parcels-join.json"))
    lines = ["# Stand-in delivery test: results", "",
             "Made by `pipeline/tests/parcels_files_standin.py compare`. Counts and parcel IDs only.", ""]
    problems = []

    # 1. The join report against what was dropped and duplicated.
    lines += ["## Join report against what the stand-in removed and duplicated", "",
              "| Number | Expected | Join report | |", "|---|---|---|---|"]
    rc = rep["readCounts"]
    got = {
        ("outlines", "recordsRead"): rc["outlines"].get("outline records"),
        ("list", "rowsRead"): rc["list"].get("rows"),
        ("list", "rowsWithNoParcelNumber"): rc["list"].get("rows with no parcel number", 0),
    }
    for part in ("outlines", "list", "join"):
        for k, v in exp[part].items():
            g = got.get((part, k), rep[part].get(k))
            ok = g == v
            if not ok:
                problems.append(f"join report {part}.{k} is {g}, expected {v}")
            lines.append(f"| {part}.{k} | {v} | {g} | {'equal' if ok else 'DIFFERS'} |")
    ok = rep["features"] == exp["features"]
    lines.append(f"| features | {exp['features']} | {rep['features']} | {'equal' if ok else 'DIFFERS'} |")
    if not ok:
        problems.append("feature count differs")
    m = exp["made"]
    lines += ["", f"How the numbers add up: the cache has {m['cacheRecords']} records, {m['cacheBlankParcelNumbers']} "
              f"with a blank parcel number. {m['droppedFromOutlines']} were dropped from the outlines "
              f"({m['droppedFromOutlinesNonBlank']} with a number) and {m['droppedFromList']} from the list "
              f"({m['droppedFromListNonBlank']} with a number); {m['droppedFromBothNonBlank']} numbered parcels were "
              f"dropped from both, so they are in neither file. Outlines without a row = dropped from the list only = "
              f"{m['droppedFromListNonBlank']} - {m['droppedFromBothNonBlank']} = "
              f"{m['droppedFromListNonBlank'] - m['droppedFromBothNonBlank']}. Rows without an outline = dropped from "
              f"the outlines only = {m['droppedFromOutlinesNonBlank']} - {m['droppedFromBothNonBlank']} = "
              f"{m['droppedFromOutlinesNonBlank'] - m['droppedFromBothNonBlank']}. {m['duplicatedOutlines']} outlines "
              f"and {m['duplicatedRows']} rows were duplicated, and the report counts {rep['outlines']['exactCopiesDropped']} "
              f"exact outline copies and {rep['list']['exactDuplicateRows']} exact duplicate rows.", ""]

    # 2. Parcel for parcel against the real Macon County archive.
    real, real_blank = z16_parcels(os.path.join(md.BUILD, SOURCE_COUNTY, "parcels.pmtiles"))
    test, test_blank = z16_parcels(os.path.join(out_dir, "parcels.pmtiles"))
    dropped_o = set(exp["pidsDroppedFromOutlines"])
    dropped_l = set(exp["pidsDroppedFromList"])
    only_real = set(real) - set(test)
    only_test = set(test) - set(real)
    both = set(real) & set(test)
    c = collections.Counter()
    worst_m, worst_pid = 0.0, None
    owner_diff, acres_diff, outline_fail = [], [], []
    for pid in sorted(both):
        r, t = real[pid], test[pid]
        if len(r["ids"]) != 1:
            c["parcel IDs on several records in the real archive (not compared)"] += 1
            continue
        # Outline, tile by tile.
        tiles_equal = set(r["tiles"]) == set(t["tiles"])
        if not tiles_equal:
            c["parcels on a different set of zoom 16 tiles"] += 1
        exact = True
        for xy in set(r["tiles"]) | set(t["tiles"]):
            ra, ta = sorted(r["tiles"].get(xy, [])), sorted(t["tiles"].get(xy, []))
            if ra == ta:
                continue
            exact = False
            if not ra or not ta:
                worst_here = float("inf")
            else:
                worst_here = max_vertex_distance(tile_geom(ra), tile_geom(ta)) * unit_m(xy[1])
            if worst_here > worst_m:
                worst_m, worst_pid = worst_here, pid
            if worst_here > 0.25:
                outline_fail.append(pid)
        c["outline identical in every tile" if exact else "outline not identical in some tile"] += 1
        # Owner and acres, for parcels whose list row was kept.
        if pid in dropped_l:
            c["no list row (dropped): owner empty in the stand-in"] += int(t["owners"] == {""})
            continue
        c["compared for owner and acres"] += 1
        if r["owners"] == t["owners"]:
            c["owner equal"] += 1
        elif {(o or "").strip() for o in r["owners"]} == t["owners"]:
            c["owner equal after trimming spaces"] += 1
        else:
            owner_diff.append(pid)
        if r["acres"] == t["acres"]:
            c["acres equal"] += 1
        elif r["acres"] == {None}:
            c["acres absent in the real archive (county records 0), computed in the stand-in"] += 1
        else:
            acres_diff.append(pid)
    lines += ["## Parcel for parcel against the real Macon County archive (zoom 16)", "",
              f"- Parcel IDs: real archive {len(real)}, stand-in {len(test)}, in both {len(both)}.",
              f"- Only in the real archive: {len(only_real)}; of these, dropped from the outlines on purpose: "
              f"{len(only_real & dropped_o)}. Only in the stand-in: {len(only_test)}.",
              f"- Records with a blank parcel ID: real {len(real_blank)}, stand-in {len(test_blank)}."]
    for k, v in sorted(c.items()):
        lines.append(f"- {k}: {v}.")
    lines += [f"- Owner differs: {len(owner_diff)} {sorted(owner_diff)[:20]}.",
              f"- Acres differ: {len(acres_diff)} {sorted(acres_diff)[:20]}.",
              f"- Outline: largest distance between the two archives' zoom 16 outlines {worst_m:.3f} m "
              f"(parcel {worst_pid}); parcels over 0.25 m: {len(outline_fail)} {sorted(outline_fail)[:20]}.", ""]
    if only_real - dropped_o:
        problems.append(f"{len(only_real - dropped_o)} parcels missing from the stand-in archive that were not dropped: "
                        f"{sorted(only_real - dropped_o)[:20]}")
    if only_test:
        problems.append(f"{len(only_test)} parcel IDs only in the stand-in: {sorted(only_test)[:20]}")
    if owner_diff:
        problems.append(f"{len(owner_diff)} owners differ")
    if acres_diff:
        problems.append(f"{len(acres_diff)} acreages differ")
    if outline_fail:
        problems.append(f"{len(outline_fail)} outlines differ by more than 0.25 m")
    blank_kept = exp["outlines"]["recordsWithNoParcelNumber"]
    if len(test_blank) != blank_kept:
        problems.append(f"{len(test_blank)} blank-ID records in the stand-in archive, {blank_kept} expected")

    # 3. Decoy text anywhere it must not be.
    lines += ["## Decoy text", ""]
    inc = os.path.join(root, "incoming", "assessment_list.csv")
    with open(inc, "rb") as fh:
        n_in = len(DECOY_RE.findall(fh.read()))
    lines.append(f"- In the delivered list (on purpose): {n_in} occurrences.")
    hits = []
    with vtiles.Archive(os.path.join(out_dir, "parcels.pmtiles")) as a:
        if DECOY_RE.search(json.dumps(a.metadata()).encode()):
            hits.append("archive metadata")
        tiles = 0
        for z, x, y, off, length in a.entries():
            tiles += 1
            data = a.tile_data(off, length)
            if DECOY_RE.search(data):
                hits.append(f"tile {z}/{x}/{y}")
    lines.append(f"- Archive: {tiles} tiles decompressed and searched, and the archive's metadata: "
                 f"{len([h for h in hits if h.startswith(('tile', 'archive'))])} hits.")
    files = 0
    for dirpath, _, names in os.walk(out_dir):
        for nm in names:
            p = os.path.join(dirpath, nm)
            if nm.endswith(".pmtiles"):
                continue
            files += 1
            with open(p, "rb") as fh:
                if DECOY_RE.search(fh.read()):
                    hits.append(os.path.relpath(p, md.REPO))
    lines.append(f"- Metadata, join reports, build log and check outputs: {files} files searched in "
                 f"`{os.path.relpath(out_dir, md.REPO)}`.")
    lines.append(f"- Decoy text found outside the delivered list: {len(hits)} {hits[:10]}.")
    if hits:
        problems.append(f"decoy text found in {hits[:10]}")
    if n_in == 0:
        problems.append("the delivered list has no decoy text, so the test proves nothing")
    # 4. No owner name in any text the build or the checks wrote.
    feats, _ = cache_records()
    names = {(f["properties"].get("PrimaryNam") or "").strip() for f in feats}
    names = {n for n in names if len(n) >= 8}
    texts = []
    for dirpath, _, nms in os.walk(out_dir):
        for nm in nms:
            if not nm.endswith(".pmtiles"):
                with open(os.path.join(dirpath, nm), encoding="utf-8", errors="replace") as fh:
                    texts.append((nm, fh.read()))
    leaked = collections.Counter()
    for nm, text in texts:
        for name in names:
            if name in text:
                leaked[nm] += 1
    lines += ["", "## Owner names", "",
              f"- {len(names)} distinct owner names of 8 characters or more from the cache, searched for in the "
              f"{len(texts)} text files above: found in {sum(leaked.values())} places "
              f"{dict(leaked) if leaked else ''}(file names only, never the names)."]
    if leaked:
        problems.append(f"owner names found in {sorted(leaked)}")
    lines += ["", "## Result", ""]
    lines += ["FAIL:"] + [f"- {p}" for p in problems] if problems else ["PASS: the join numbers add up, the archive "
                                                                         "matches the real one, and no decoy text or "
                                                                         "owner name leaked."]
    text = "\n".join(lines) + "\n"
    print(text, end="")
    md.atomic_write_bytes(os.path.join(out_dir, "standin-compare.md"), text.encode("utf-8"))
    return 1 if problems else 0


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["make", "compare"])
    ap.add_argument("--root", default=DEFAULT_ROOT)
    args = ap.parse_args(argv)
    root = os.path.normpath(os.path.join(md.REPO, args.root))
    if not root.startswith(os.path.join(md.REPO, "data") + os.sep) or root.startswith(md.BUILD + os.sep):
        raise md.PipelineError("the stand-in must sit under data/ and outside data/build/")
    if args.cmd == "make":
        make(root)
        return 0
    return compare(root)


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except md.PipelineError as e:
        md.log(f"error: {e}")
        sys.exit(1)

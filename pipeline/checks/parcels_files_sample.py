# MapApp. Copyright 2026 Play, Inc.
# Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
"""Compare twenty random parcels of an archive built from files a county
handed over with those files. There is no county service to ask, so the
delivered files are the reference. No request is made.

    python3 -I pipeline/checks/parcels_files_sample.py <county-id> [--archive path] [--seed N] [--n 20] [--out file.md]

The parcels are drawn from the distinct parcel IDs at zoom 16 with a fixed
seed. For each one the delivered files are read again (only the configured
columns), and:

- owner: the archive's owner equals the owner the list gives for that parcel
  number (several owners: the distinct names, sorted, joined with '; ');
- acres: the archive's acreage equals the list's, or, where the list has
  none, the area of the delivered outline within 1 percent;
- outline: the largest distance between the archive outline at zoom 16 and
  the delivered outline after the configured frame conversion, in meters.
  Pass under 0.5 m.
- frame: the average shift between the archive outline and the delivered
  outline with no datum change, east and north. It must be the configured
  frame's shift (measured at Decatur in docs/evidence/step2/parcels/datum.md)
  within 0.15 m. A missing or doubled datum shift fails here.

It prints "match" or "differs" for owners and never the names.
Runs in WSL (needs the GDAL Python bindings). Honours PARCELS_CONFIG.
"""

import argparse
import collections
import datetime
import math
import os
import random
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "lib"))
sys.path.insert(0, HERE)
import mapdata as md  # noqa: E402
import parcelfiles as pf  # noqa: E402
import parcelsvc  # noqa: E402
import parcels_sample as ps  # noqa: E402
import vtiles  # noqa: E402

LAYER = "parcels"
Z = 16
DEFAULT_SEED = 20261202
FRAME_TOLERANCE_M = 0.15

gdal, ogr, osr = md.gdal_modules()


def union(geoms):
    parts = ogr.Geometry(ogr.wkbMultiPolygon)
    for g in geoms:
        ps.add_polygons(parts, ps.valid(g.Clone()))
    u = parts.UnionCascaded()
    u.AssignSpatialReference(md.wgs84())
    return u


def shift_m(a, b):
    """East and north offset in meters of a's centroid from b's."""
    ca, cb = a.Centroid(), b.Centroid()
    lat = math.radians(cb.GetY())
    return ((ca.GetX() - cb.GetX()) * 111319.5 * math.cos(lat), (ca.GetY() - cb.GetY()) * 111030.0)


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument("county")
    ap.add_argument("--seed", type=int, default=DEFAULT_SEED)
    ap.add_argument("--n", type=int, default=20)
    ap.add_argument("--archive")
    ap.add_argument("--out")
    args = ap.parse_args(argv)
    cfg = parcelsvc.load_config(args.county)
    if parcelsvc.method(cfg) != "file":
        raise md.PipelineError(f"{args.county} is not built from files; use parcels_sample.py")
    county = md.get_county(args.county)
    archive = args.archive or os.path.join(md.BUILD, args.county, f"{LAYER}.pmtiles")
    meta_path = os.path.join(os.path.dirname(os.path.abspath(archive)), f"{LAYER}.meta.json")
    meta = md.read_json(meta_path) if os.path.exists(meta_path) else {}

    a = vtiles.Archive(archive)
    where = collections.defaultdict(set)
    for z, x, y, off, length in a.entries():
        if z != Z:
            continue
        lay = vtiles.decode_tile(a.tile_data(off, length), geometry=False, layer_names={LAYER}).get(LAYER)
        for f in lay["features"] if lay else []:
            pid = f["properties"].get("pid")
            if pid and pid.strip():
                where[pid].add((x, y))
    pids = sorted(where)
    sample = random.Random(args.seed).sample(pids, min(args.n, len(pids)))
    keys = {pf.normalize_pin(p): p for p in sample}

    rows, _, list_info = pf.read_list(args.county, cfg)
    outlines, _, out_info = pf.read_outlines(args.county, cfg, want_keys=set(keys))
    by_row = collections.defaultdict(list)
    for key, _text, owner, acres in rows:
        if key in keys:
            by_row[key].append((owner, acres))
    rows = None
    by_out = collections.defaultdict(list)
    for key, _text, g, plain in outlines:
        by_out[key].append((g, plain))
    xform, _ = pf.equal_area(county)

    out_rows, shifts = [], []
    for pid in sample:
        key = pf.normalize_pin(pid)
        ag, a_owners, a_acres, pieces = ps.archive_parcel(a, pid, where[pid])
        r = {"pid": pid, "tiles": len(where[pid]), "outlines": len(by_out[key]), "rows": len(by_row[key])}
        if not by_out[key]:
            r.update(owner="not in the files", acres="-", dist=None, outline="FAIL")
            out_rows.append(r)
            continue
        dg = union(g for g, _ in by_out[key])
        plain = union(p.Clone() for _, p in by_out[key])
        want_owner = pf.owners_text(o for o, _ in by_row[key]) if by_row[key] else ""
        r["owner"] = "match" if a_owners == {want_owner} else "differs"
        if not by_row[key]:
            r["owner"] += " (no row in the list)"
        listed = sorted({ac for _, ac in by_row[key] if ac is not None and ac > 0})
        got = [x for x in a_acres if x is not None]
        if listed:
            r["acres"] = "match" if got == [listed[-1]] else "differs"
        else:
            gm = dg.Clone()
            gm.Transform(xform)
            computed = gm.Area() / pf.ACRE_M2
            if not got:
                r["acres"] = "match (none)" if round(computed, 2) <= 0 else "differs (none in archive)"
            else:
                r["acres"] = "match (computed)" if abs(got[0] - computed) <= max(0.01 * computed, 0.01) else "differs"
        d = ps.outline_distance(ag, dg)
        r.update(dist=d, outline="pass" if d < ps.LIMIT_M else "FAIL")
        shifts.append(shift_m(ag, plain))
        out_rows.append(r)
        md.log(f"  {pid}: owner {r['owner']}, acres {r['acres']}, outline {r['outline']} ({d:.3f} m)")

    n = len(out_rows)
    ok = {k: sum(1 for r in out_rows if str(r[k]).startswith(("match", "pass"))) for k in ("owner", "acres", "outline")}
    want = pf.FRAMES[cfg["frame"]]["shiftAtDecatur"]
    mean = (sum(s[0] for s in shifts) / len(shifts), sum(s[1] for s in shifts) / len(shifts)) if shifts else (0, 0)
    frame_ok = bool(shifts) and abs(mean[0] - want[0]) <= FRAME_TOLERANCE_M and abs(mean[1] - want[1]) <= FRAME_TOLERANCE_M
    worst = max((r["dist"] for r in out_rows if r["dist"] is not None), default=None)
    lines = [
        f"# Random parcel check against the delivered files: {args.county}", "",
        f"Run {datetime.date.today().isoformat()} by `pipeline/checks/parcels_files_sample.py`. No request was made.", "",
        f"- Archive: `{os.path.relpath(os.path.abspath(archive), md.REPO)}`, built {meta.get('buildDate', '?')}.",
        f"- Delivered files: outlines `{out_info['path']}` (field `{out_info['fieldsRead'][0]}`, {out_info['srs']}), "
        f"list `{list_info['path']}` (columns {', '.join(f'`{c}`' for c in list_info['columnsRead'])}).",
        f"- {n} parcels drawn at random from the {len(pids)} distinct parcel IDs at zoom {Z}, seed {args.seed}.",
        "- Owner: exact text equality with the list (names not printed). Acres: equality with the list, or within "
        "1 percent of the delivered outline's area where the list has none. Outline: largest distance between the "
        f"archive and the delivered outline after the frame conversion; pass under {ps.LIMIT_M} m.", "",
        "| # | Parcel ID | Zoom 16 tiles | Outlines in file | Rows in list | Owner | Acres | Outline, largest distance (m) | Outline |",
        "|---|---|---|---|---|---|---|---|---|",
    ]
    for i, r in enumerate(out_rows, 1):
        d = f"{r['dist']:.3f}" if r["dist"] is not None else "-"
        lines.append(f"| {i} | {r['pid']} | {r['tiles']} | {r['outlines']} | {r['rows']} | {r['owner']} | {r['acres']} | {d} | {r['outline']} |")
    lines += [
        "",
        f"Frame `{cfg['frame']}`: the archive sits {mean[0]:+.3f} m east and {mean[1]:+.3f} m north of the delivered "
        f"outlines read with no datum change (mean of {len(shifts)} parcels). Expected {want[0]:+.2f} m east and "
        f"{want[1]:+.2f} m north: {'pass' if frame_ok else 'FAIL'}.",
        "",
        f"Result: owner {ok['owner']} of {n} match, acres {ok['acres']} of {n} match, outline {ok['outline']} of {n} pass"
        + (f", largest outline distance {worst:.3f} m." if worst is not None else "."),
    ]
    text = "\n".join(lines) + "\n"
    print(text, end="")
    if args.out:
        os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
        with open(args.out, "w", encoding="utf-8") as f:
            f.write(text)
    return 0 if all(v == n for v in ok.values()) and frame_ok else 1


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except md.PipelineError as e:
        md.log(f"error: {e}")
        sys.exit(1)

# MapApp. Copyright 2026 Play, Inc.
# Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
"""How far the address search lands from the true place, measured on public
buildings whose address and position the USGS publishes.

The true positions come from the USGS National Structures Dataset (The
National Map, public domain): post offices, city and town halls, courthouses,
fire and EMS stations, police stations and schools inside the county outline
that have a street address. No private residence is used, and no county or
city data. Each address is run through address_lookup.py (the reference rule)
against the 'addresses' archives, and the distance from the found point to
the USGS point is reported, with its two parts: along the street (the error
of even spacing) and across it (the building's setback from the street line,
which the search does not try to model).

    python3 -I pipeline/checks/address_accuracy.py <county-id> [--dir data/build-next]

One query per structure layer per county, cached in
data/cache/addresses/checks/, logged in data/logs/addresses/requests.log.
REFRESH=1 asks again.
"""

import argparse
import json
import os
import statistics
import sys
import time
import urllib.parse
import urllib.request

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "lib"))
import address_lookup as al  # noqa: E402
import mapdata as md  # noqa: E402

NSD = "https://carto.nationalmap.gov/arcgis/rest/services/structures/MapServer"
LAYERS = {3: "post office", 4: "city or town hall", 5: "courthouse", 16: "fire or EMS station",
          18: "police station", 23: "school"}
CACHE = os.path.join(md.CACHE, "addresses", "checks")
LOG_PATH = os.path.join(md.REPO, "data", "logs", "addresses", "requests.log")


def logged_get(url):
    u = urllib.parse.urlsplit(url)
    if u.scheme != "https" or u.hostname != "carto.nationalmap.gov":
        raise md.PipelineError(f"refusing {url}")
    t0 = time.time()
    req = urllib.request.Request(url, headers={"User-Agent": md.USER_AGENT})
    status, body = "failed", b""
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            status, body = r.status, r.read()
    finally:
        stamp = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        with open(LOG_PATH, "a", encoding="utf-8") as f:
            f.write(f"{stamp} GET {u.hostname} {u.path}?{u.query[:160]} {status} {len(body)} bytes "
                    f"{time.time() - t0:.1f} s (check)\n")
    return body


def structures(county):
    path = os.path.join(CACHE, f"nsd-{county['fips']}.json")
    if md.cached(path):
        return md.read_json(path)
    w, s, e, n = md.outline_bounds(county)
    out = []
    for lid, kind in LAYERS.items():
        q = urllib.parse.urlencode({
            "geometry": f"{w},{s},{e},{n}", "geometryType": "esriGeometryEnvelope", "inSR": "4326",
            "spatialRel": "esriSpatialRelIntersects", "where": "1=1",
            "outFields": "NAME,ADDRESS,CITY,ZIPCODE,POINTLOCATIONTYPE,PERMANENT_IDENTIFIER,LOADDATE",
            "returnGeometry": "true", "outSR": "4326", "f": "json"})
        res = json.loads(logged_get(f"{NSD}/{lid}/query?{q}"))
        if res.get("error"):
            raise md.PipelineError(f"USGS structures layer {lid}: {res['error']}")
        for f in res.get("features", []):
            # The service answers with lower case field names.
            a = {k.upper(): v for k, v in f["attributes"].items()}
            out.append({"layer": lid, "kind": kind, "name": a.get("NAME"), "address": a.get("ADDRESS"),
                        "city": a.get("CITY"), "zip": a.get("ZIPCODE"), "pointType": a.get("POINTLOCATIONTYPE"),
                        "id": a.get("PERMANENT_IDENTIFIER"), "loaded": a.get("LOADDATE"),
                        "lon": f["geometry"]["x"], "lat": f["geometry"]["y"]})
    md.atomic_write_json(path, out)
    return out


def split_error(r, truth):
    """(along, across) metres: the true point projected on the block's
    stored line (two pieces when bent); along = from that projection to the
    found point, across = from the true point to the line."""
    p = r["_props"]
    pts = [(p["x0"], p["y0"])] + ([(p["xm"], p["ym"])] if "xm" in p else []) + [(p["x1"], p["y1"])]
    import math
    kx = math.cos(math.radians(truth[1]))
    best = None
    for a, b in zip(pts, pts[1:]):
        ax, ay, bx, by = (a[0] - truth[0]) * kx, a[1] - truth[1], (b[0] - truth[0]) * kx, b[1] - truth[1]
        dx, dy = bx - ax, by - ay
        L = dx * dx + dy * dy
        u = 0.0 if L == 0 else max(0.0, min(1.0, -(ax * dx + ay * dy) / L))
        q = (a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u)
        d = al.meters(q, truth)
        if best is None or d < best[0]:
            best = (d, q)
    return al.meters(best[1], (r["lon"], r["lat"])), best[0]


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument("county")
    ap.add_argument("--dir", default=os.path.join(md.REPO, "data", "build"))
    a = ap.parse_args(argv)
    county = md.get_county(a.county)
    _, ogr, _ = md.gdal_modules()
    outline = md.outline_geometry(county)
    idx = al.Index.from_dir(a.dir)
    rows, failed = [], []
    seen = set()
    for s in sorted(structures(county), key=lambda s: (s["layer"], s["name"] or "")):
        if not s["address"] or not s["address"][:1].isdigit():
            continue
        pt = ogr.CreateGeometryFromWkt(f"POINT ({s['lon']} {s['lat']})")
        if not outline.Contains(pt) or (s["address"], s["zip"]) in seen:
            continue
        seen.add((s["address"], s["zip"]))
        text = f"{s['address']}, {s['city']}, IL {s['zip']}"
        res = al.lookup(idx, text)
        hits = [r for r in res["results"] if r["kind"] == "range"]
        if not hits or res.get("otherZip"):
            failed.append((s, res["outcome"]))
            continue
        # The first result in the rule's order is the one measured. More than
        # one hit in the ZIP code (overlapping Census ranges) is flagged.
        truth = (s["lon"], s["lat"])
        for r in hits:
            r["_props"] = idx.ranges[r["id"]]
        best = hits[0]
        along, across = split_error(best, truth)
        rows.append({"s": s, "text": text, "found": (best["lon"], best["lat"]), "d": al.meters((best["lon"], best["lat"]), truth),
                     "along": along, "across": across, "hits": len(hits), "range": f"{best['name']} {best['from']}-{best['to']}"})
    print(f"{county['name']}: {len(rows)} public buildings found by number, {len(failed)} not")
    print("| Building (USGS) | Address searched | USGS point | Found point | Distance m | Along street m | Across m |")
    print("|---|---|---|---|---|---|---|")
    for r in rows:
        s = r["s"]
        print(f"| {s['name']} ({s['kind']}) | {r['text']} | {s['lon']:.6f}, {s['lat']:.6f} | "
              f"{r['found'][0]:.6f}, {r['found'][1]:.6f} | {r['d']:.0f} | {r['along']:.0f} | {r['across']:.0f} |"
              + (f" ({r['hits']} hits)" if r["hits"] > 1 else ""))
    if rows:
        ds = [r["d"] for r in rows]
        al_ = [r["along"] for r in rows]
        print(f"median distance {statistics.median(ds):.0f} m, median along the street {statistics.median(al_):.0f} m, "
              f"largest {max(ds):.0f} m")
    for s, why in failed:
        print(f"  not found by number: {s['name']} ({s['kind']}), {s['address']}, {s['zip']}: {why}")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except md.PipelineError as e:
        print(f"error: {e}", file=sys.stderr)
        sys.exit(1)

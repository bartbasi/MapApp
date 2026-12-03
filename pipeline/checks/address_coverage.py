# MapApp. Copyright 2026 Play, Inc.
# Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
"""Which roads of a county the address search cannot find by number.

ADDRFEAT holds only street edges that carry an address range, so the roads
without one are not in it. They are measured here against the roads of the
county's base map archive (OpenStreetMap, data/build/<county-id>/basemap.pmtiles):
each road inside the county outline is sampled every 25 m, and a sample is
covered when an ADDRFEAT line lies within 40 m of it. Reads local files only.

    python3 -I pipeline/checks/address_coverage.py <county-id> [--basemap <path>]
"""

import argparse
import collections
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "lib"))
import mapdata as md  # noqa: E402

STEP_M = 25.0
NEAR_M = 40.0
CELL = 0.002   # grid cell in degrees for the segment index


def local_xy(lon, lat, lat0):
    return math.radians(lon) * math.cos(lat0) * 6371008.8, math.radians(lat) * 6371008.8


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument("county")
    ap.add_argument("--basemap")
    ap.add_argument("--zoom", type=int, default=14)
    a = ap.parse_args(argv)
    county = md.get_county(a.county)
    gdal, ogr, osr = md.gdal_modules()
    outline = md.outline_geometry(county)
    lat0 = math.radians(outline.Centroid().GetY())

    # ADDRFEAT segments, in a grid.
    zips = [f for f in os.listdir(os.path.join(md.CACHE, "addresses")) if f.endswith(f"_{county['fips']}_addrfeat.zip")]
    if not zips:
        raise md.PipelineError("no cached ADDRFEAT zip for this county; build the addresses layer first")
    ds = ogr.Open(f"/vsizip/{os.path.join(md.CACHE, 'addresses', sorted(zips)[-1])}")
    grid = collections.defaultdict(list)
    for f in ds.GetLayer(0):
        g = f.GetGeometryRef()
        pts = [local_xy(g.GetX(i), g.GetY(i), lat0) for i in range(g.GetPointCount())]
        lls = [(g.GetX(i), g.GetY(i)) for i in range(g.GetPointCount())]
        for (p, q), (lp, lq) in zip(zip(pts, pts[1:]), zip(lls, lls[1:])):
            x0, x1 = sorted((lp[0], lq[0]))
            y0, y1 = sorted((lp[1], lq[1]))
            for cx in range(int(math.floor((x0 - CELL) / CELL)), int(math.floor((x1 + CELL) / CELL)) + 1):
                for cy in range(int(math.floor((y0 - CELL) / CELL)), int(math.floor((y1 + CELL) / CELL)) + 1):
                    grid[(cx, cy)].append((p, q))
    ds = None

    def near(lon, lat):
        x, y = local_xy(lon, lat, lat0)
        for p, q in grid.get((int(math.floor(lon / CELL)), int(math.floor(lat / CELL))), ()):
            dx, dy = q[0] - p[0], q[1] - p[1]
            L = dx * dx + dy * dy
            u = 0.0 if L == 0 else max(0.0, min(1.0, ((x - p[0]) * dx + (y - p[1]) * dy) / L))
            if math.hypot(p[0] + dx * u - x, p[1] + dy * u - y) <= NEAR_M:
                return True
        return False

    path = a.basemap or os.path.join(md.BUILD, county["id"], "basemap.pmtiles")
    bm = gdal.OpenEx(path, gdal.OF_VECTOR, open_options=[f"ZOOM_LEVEL={a.zoom}"])
    lyr = bm.GetLayerByName("roads")
    to_wgs = osr.CoordinateTransformation(lyr.GetSpatialRef(), md.wgs84())
    km = collections.defaultdict(lambda: [0.0, 0.0])   # kind -> [km, km uncovered]
    names = collections.defaultdict(lambda: [0, 0])     # (kind, name) -> [samples, covered]
    for f in lyr:
        kind = f"{f.GetField('kind')}/{f.GetField('kind_detail')}"
        g = f.GetGeometryRef().Clone()
        g.Transform(to_wgs)
        g.AssignSpatialReference(md.wgs84())
        g = g.Intersection(outline)
        if g is None or g.IsEmpty():
            continue
        parts = [g] if ogr.GT_Flatten(g.GetGeometryType()) == ogr.wkbLineString else \
            [g.GetGeometryRef(i) for i in range(g.GetGeometryCount())]
        for part in parts:
            if ogr.GT_Flatten(part.GetGeometryType()) != ogr.wkbLineString:
                continue
            pts = [(part.GetX(i), part.GetY(i)) for i in range(part.GetPointCount())]
            for p, q in zip(pts, pts[1:]):
                xp, yp = local_xy(*p, lat0)
                xq, yq = local_xy(*q, lat0)
                seg = math.hypot(xq - xp, yq - yp)
                n = max(1, int(round(seg / STEP_M)))
                for i in range(n):
                    t = (i + 0.5) / n
                    lon, lat = p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t
                    c = near(lon, lat)
                    km[kind][0] += seg / n / 1000
                    if not c:
                        km[kind][1] += seg / n / 1000
                    nm = names[(kind, f.GetField("name") or "")]
                    nm[0] += 1
                    nm[1] += c
    print(f"{county['name']}: OpenStreetMap roads (base map zoom {a.zoom}) against ADDRFEAT lines within {NEAR_M:.0f} m")
    print("| Road kind (OSM) | km in county | km with no address range near | share |")
    print("|---|---|---|---|")
    tot = [0.0, 0.0]
    for kind, (t, u) in sorted(km.items(), key=lambda kv: -kv[1][0]):
        print(f"| {kind} | {t:.1f} | {u:.1f} | {100 * u / t:.0f}% |")
        tot[0] += t
        tot[1] += u
    print(f"| all | {tot[0]:.1f} | {tot[1]:.1f} | {100 * tot[1] / tot[0]:.0f}% |")
    named = [(k, v) for k, v in names.items() if k[1]]
    none = [(k, v) for k, v in named if v[1] == 0 and v[0] >= 4]
    print(f"named roads (by name and kind, at least 100 m in the county): "
          f"{sum(1 for k, v in named if v[0] >= 4)}; with no address range anywhere along them: {len(none)}")
    by_kind = collections.Counter(k[0] for k, v in none)
    print("  of which by kind:", dict(by_kind.most_common()))
    print("  examples:", sorted(k[1] for k, v in none)[:25])
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except md.PipelineError as e:
        print(f"error: {e}", file=sys.stderr)
        sys.exit(1)

# MapApp. Copyright 2026 Play, Inc.
# Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
"""Checks of a flood zone archive.

    python3 -I pipeline/checks/flood_tiles.py <county-id> [--dir <build dir>]
        [--point "<name>,<lon>,<lat>" ...] [--deviation]

- Tiles and bytes per zoom, and the largest tile.
- Every tile decoded: property keys, classes and zone codes. A key outside the
  layer's list, an unknown class, or a class that does not follow from the
  zone and subtype is a failure.
- --point: the feature under each named point in the top zoom tile, decoded
  from the archive, with all its properties.
- --deviation: how far the top zoom tile lines sit from FEMA's own lines.
  Every vertex of every feature in the top zoom tiles under the points (or the
  archive centre) is measured against the same feature's outline in the build
  input (data/reports/<county-id>/flood.input.geojson). Vertices on a tile's
  cut edge are skipped.

Reads local files only. Exit status 1 on any failure.
"""

import argparse
import collections
import json
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "lib"))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "layers"))
import mapdata as md  # noqa: E402
import vtiles  # noqa: E402

KEYS = {"zone", "class", "subtype", "bfe", "datum", "unit", "depth", "panel", "eff_date", "lomr", "lomr_date"}


def classes_module():
    import flood  # noqa: E402  (the layer script; imports GDAL)
    return flood


def point_in_rings(px, py, rings):
    """Even-odd test over all rings of one feature (tile coordinates)."""
    inside = False
    for ring in rings:
        n = len(ring)
        for i in range(n - 1):
            (x1, y1), (x2, y2) = ring[i], ring[i + 1]
            if (y1 > py) != (y2 > py) and px < x1 + (py - y1) * (x2 - x1) / (y2 - y1):
                inside = not inside
    return inside


def lonlat_to_tile_px(lon, lat, z, extent):
    n = (1 << z) * extent
    gx = (lon + 180.0) / 360.0 * n
    gy = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return gx, gy


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument("county")
    ap.add_argument("--dir", default=None, help="build folder holding <county-id>/flood.pmtiles (default data/build)")
    ap.add_argument("--point", action="append", default=[])
    ap.add_argument("--deviation", action="store_true")
    args = ap.parse_args(argv)
    flood = classes_module()

    root = args.dir or md.BUILD
    path = os.path.join(root, args.county, "flood.pmtiles")
    failures = []
    arc = vtiles.Archive(path)
    h = arc.header()
    print(f"{path}: {os.path.getsize(path)} bytes, zoom {h['minzoom']} to {h['maxzoom']}, "
          f"{h['addressed_tiles']} tiles, bounds {h['bounds']}")

    per_zoom = collections.defaultdict(lambda: [0, 0, 0, None])
    keys = collections.Counter()
    classes = collections.Counter()
    zones = collections.Counter()
    seen_off = {}
    ids_per_zoom = collections.defaultdict(set)
    for z, x, y, off, ln in arc.entries():
        s = per_zoom[z]
        s[0] += 1
        s[1] += ln
        if ln > s[2]:
            s[2], s[3] = ln, f"{z}/{x}/{y}"
        if off in seen_off:
            ids_per_zoom[z].update(seen_off[off])
            continue
        layers = vtiles.decode_tile(arc.tile_data(off, ln), geometry=False)
        seen_off[off] = {f["id"] for f in layers.get("flood", {}).get("features", [])}
        ids_per_zoom[z].update(seen_off[off])
        if set(layers) != {"flood"}:
            failures.append(f"tile {z}/{x}/{y} has layers {sorted(layers)}")
        for feat in layers.get("flood", {}).get("features", []):
            p = feat["properties"]
            keys.update(p.keys())
            extra = set(p) - KEYS
            if extra:
                failures.append(f"tile {z}/{x}/{y}: unexpected keys {sorted(extra)}")
            cls = p.get("class")
            classes[cls] += 1
            zones[(p.get("zone"), p.get("subtype"))] += 1
            try:
                want = flood.classify(p.get("zone"), p.get("subtype"), "T" if p.get("zone") in flood.SFHA_ZONES else "F")
            except md.PipelineError as e:
                failures.append(f"tile {z}/{x}/{y}: {e}")
                continue
            if cls != want:
                failures.append(f"tile {z}/{x}/{y}: class {cls} for zone {p.get('zone')} {p.get('subtype')}, expected {want}")
            if "bfe" in p and not (p.get("datum") and p.get("unit")):
                failures.append(f"tile {z}/{x}/{y}: bfe without datum or unit")
    print("zoom  tiles      bytes  features  largest tile")
    top = max(per_zoom)
    for z in sorted(per_zoom):
        t, b, mx, where = per_zoom[z]
        print(f"{z:4d} {t:6d} {b:10d}  {len(ids_per_zoom[z]):8d}  {mx} bytes at {where}")
    # A feature in the top zoom tiles is in some tile at every zoom, since all
    # zooms cover the same county; one missing at a lower zoom was dropped there.
    for z in sorted(per_zoom):
        lost = ids_per_zoom[top] - ids_per_zoom[z]
        if lost:
            print(f"  zoom {z}: {len(lost)} of the {len(ids_per_zoom[top])} top zoom features are not drawn")
    print("property keys (feature pieces across all tiles):", dict(sorted(keys.items())))
    print("classes:", dict(sorted(classes.items(), key=lambda kv: str(kv[0]))))
    print("zones and subtypes:")
    for (zn, sub), n in sorted(zones.items(), key=str):
        print(f"  {n:6d}  {zn} | {sub}")

    points = []
    for spec in args.point:
        parts = spec.split(",")
        name, lon, lat = parts[:3]
        expect = parts[3] if len(parts) > 3 else "one"
        points.append((name, float(lon), float(lat), expect))
    zmax = h["maxzoom"]
    tiles_for_deviation = set()
    for name, lon, lat, expect in points:
        x, y = md.lonlat_to_tile(lon, lat, zmax)
        data = arc.tile(zmax, x, y)
        print(f"\n{name} ({lon}, {lat}): tile {zmax}/{x}/{y}")
        tiles_for_deviation.add((zmax, x, y))
        if data is None:
            print("  no tile here")
            continue
        layer = vtiles.decode_tile(data)["flood"]
        ext = layer["extent"]
        gx, gy = lonlat_to_tile_px(lon, lat, zmax, ext)
        px, py = gx - x * ext, gy - y * ext
        hits = [f for f in layer["features"] if f["type"] == 3 and point_in_rings(px, py, f["geometry"])]
        print(f"  {len(layer['features'])} features in the tile, {len(hits)} under the point")
        for f in hits:
            print(f"  id {f['id']}: {json.dumps(f['properties'], sort_keys=True)}")
        want = 0 if expect == "none" else 1
        if len(hits) != want:
            failures.append(f"{name}: {len(hits)} features under the point, expected {want}")

    if args.deviation:
        if not tiles_for_deviation:
            x, y = md.lonlat_to_tile(h["center"][0], h["center"][1], zmax)
            tiles_for_deviation.add((zmax, x, y))
        deviation(arc, args.county, sorted(tiles_for_deviation), failures)

    arc.close()
    if failures:
        print("\nFAILED:")
        for f in failures[:50]:
            print("  " + f)
        print(f"  ({len(failures)} failures)")
        return 1
    print("\nall checks passed")
    return 0


def deviation(arc, county_id, tiles, failures):
    """Distance from each decoded top zoom vertex to the source outline of the
    same feature, in metres."""
    _, ogr, osr = md.gdal_modules()
    src_path = os.path.join(md.REPO, "data", "reports", county_id, "flood.input.geojson")
    src = {f["id"]: f for f in md.read_json(src_path)["features"]}
    dists = []
    worst = [0.0, None, None, None, None]
    for z, x, y in tiles:
        data = arc.tile(z, x, y)
        if data is None:
            continue
        layer = vtiles.decode_tile(data)["flood"]
        ext = layer["extent"]
        w, s, e, n = md.tile_bounds(z, x, y)
        local = osr.SpatialReference()
        local.ImportFromProj4(f"+proj=aeqd +lat_0={(s + n) / 2} +lon_0={(w + e) / 2} +datum=WGS84 +units=m +no_defs")
        to_local = osr.CoordinateTransformation(md.wgs84(), local)
        tile_d = []
        for f in layer["features"]:
            sf = src.get(f["id"])
            if sf is None:
                failures.append(f"tile {z}/{x}/{y}: feature id {f['id']} is not in the build input")
                continue
            g = ogr.CreateGeometryFromJson(json.dumps(sf["geometry"]))
            g.AssignSpatialReference(md.wgs84())
            g.Transform(to_local)
            boundary = g.GetBoundary()
            for ring in f["geometry"]:
                for px, py in ring[:-1]:
                    if px <= 0 or py <= 0 or px >= ext or py >= ext:
                        continue   # a tile cut, not a FEMA line
                    lon, lat = vtiles.tile_to_lonlat(z, x, y, ext, px, py)
                    pt = ogr.Geometry(ogr.wkbPoint)
                    pt.AddPoint_2D(lon, lat)
                    pt.AssignSpatialReference(md.wgs84())
                    pt.Transform(to_local)
                    d = pt.Distance(boundary)
                    tile_d.append(d)
                    if d > worst[0]:
                        worst[:] = [d, f["id"], round(lon, 6), round(lat, 6), f"{z}/{x}/{y}"]
        if tile_d:
            tile_d.sort()
            print(f"\ndeviation in tile {z}/{x}/{y}: {len(tile_d)} vertices, median {tile_d[len(tile_d) // 2]:.2f} m, "
                  f"95th percentile {tile_d[int(0.95 * (len(tile_d) - 1))]:.2f} m, max {tile_d[-1]:.2f} m")
            dists.extend(tile_d)
    if worst[1] is not None:
        print(f"largest: {worst[0]:.2f} m, feature id {worst[1]} at {worst[2]}, {worst[3]} in tile {worst[4]}")
    if dists:
        dists.sort()
        print(f"deviation over all {len(dists)} vertices: median {dists[len(dists) // 2]:.2f} m, "
              f"95th percentile {dists[int(0.95 * (len(dists) - 1))]:.2f} m, max {dists[-1]:.2f} m")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

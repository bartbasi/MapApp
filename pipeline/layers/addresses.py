# MapApp. Copyright 2026 Play, Inc.
# Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
"""Layer 'addresses': street address ranges for an offline address search.

Source: the US Census Bureau's TIGER/Line Address Range-Feature shapefile
(ADDRFEAT), one zip per county, newest vintage, from www2.census.gov. A US
government work (TIGER/Line Technical Documentation, section 1.2).

Two requests per county at most: the listing of the TIGER/Line folder (to
find the newest vintage; one listing serves every county built the same day)
and the county's zip. Both are cached, so a rebuild makes no request.

Usage: python3 -I pipeline/layers/addresses.py <county-id>   (normally via build.sh)
       python3 -I pipeline/layers/addresses.py --download-only <county-id>
"""

import collections
import datetime
import email.utils
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request

sys.dont_write_bytecode = True   # keep __pycache__ out of the repository
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib"))
import addrnorm  # noqa: E402
import mapdata as md  # noqa: E402
import vtiles  # noqa: E402

LAYER = "addresses"
CACHE = os.path.join(md.CACHE, "addresses")
LOG_PATH = os.path.join(md.REPO, "data", "logs", "addresses", "requests.log")
LISTING = "https://www2.census.gov/geo/tiger/"
FILE_URL = "https://www2.census.gov/geo/tiger/TIGER{year}/ADDRFEAT/tl_{year}_{fips}_addrfeat.zip"
ALLOWED_HOSTS = {"www2.census.gov"}
# Safety limit per file, in MB. A county ADDRFEAT zip is a few MB.
MAX_FILE_MB = float(os.environ.get("ADDRESSES_MAX_FILE_MB", "100"))

log = md.log


# ------------------------------------------------------------------ requests

class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


_opener = urllib.request.build_opener(_NoRedirect)


def log_request(method, url, status, nbytes, seconds):
    os.makedirs(os.path.dirname(LOG_PATH), exist_ok=True)
    u = urllib.parse.urlsplit(url)
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    with open(LOG_PATH, "a", encoding="utf-8") as f:
        f.write(f"{stamp} {method} {u.hostname} {u.path} {status} {nbytes} bytes {seconds:.1f} s\n")


def request(url, dest=None):
    """One GET, logged, with the pipeline's generic User-Agent and nothing
    else identifying. Redirects are not followed. Returns (status, headers,
    body); with dest, a 200 body is streamed to dest under a temporary name
    and renamed when complete (body is then None)."""
    u = urllib.parse.urlsplit(url)
    if u.scheme != "https" or u.hostname not in ALLOWED_HOSTS:
        raise md.PipelineError(f"refusing to fetch {url}: not an https address on {sorted(ALLOWED_HOSTS)}")
    req = urllib.request.Request(url, headers={"User-Agent": md.USER_AGENT})
    t0 = time.time()
    nbytes = 0
    body = None
    try:
        with _opener.open(req, timeout=300) as r:
            status, headers = r.status, r.headers
            if dest and status == 200:
                size = int(headers.get("Content-Length") or 0)
                if size > MAX_FILE_MB * 1e6:
                    raise md.PipelineError(f"{url} is {size / 1e6:.0f} MB, over ADDRESSES_MAX_FILE_MB={MAX_FILE_MB:.0f}")
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                tmp = f"{dest}.part-{os.getpid()}"
                try:
                    with open(tmp, "wb") as f:
                        while True:
                            chunk = r.read(1 << 20)
                            if not chunk:
                                break
                            nbytes += len(chunk)
                            if nbytes > MAX_FILE_MB * 1e6:
                                raise md.PipelineError(f"{url} passed ADDRESSES_MAX_FILE_MB={MAX_FILE_MB:.0f}")
                            f.write(chunk)
                    if size and nbytes != size:
                        raise md.PipelineError(f"{url}: got {nbytes} bytes, expected {size}")
                    os.replace(tmp, dest)
                finally:
                    if os.path.exists(tmp):
                        os.remove(tmp)
            else:
                body = r.read()
                nbytes = len(body)
    except urllib.error.HTTPError as e:
        status, headers, body = e.code, e.headers, e.read()
        nbytes = len(body)
    except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
        log_request("GET", url, "failed", nbytes, time.time() - t0)
        raise md.PipelineError(f"request failed: {url}: {e}") from e
    log_request("GET", url, status, nbytes, time.time() - t0)
    return status, headers, body


def http_date(value):
    """An HTTP Last-Modified header as YYYY-MM-DD, or None."""
    try:
        return email.utils.parsedate_to_datetime(value).date().isoformat() if value else None
    except (TypeError, ValueError):
        return None


def newest_vintage():
    """The newest TIGER<year> folder on the Census Bureau's TIGER/Line site.
    ADDRESSES_VINTAGE=<year> pins a vintage and makes no request. The answer
    is cached for the day, so building several counties lists the folder once."""
    pinned = os.environ.get("ADDRESSES_VINTAGE")
    if pinned:
        if not re.fullmatch(r"\d{4}", pinned):
            raise md.PipelineError(f"ADDRESSES_VINTAGE must be a year, not '{pinned}'")
        return {"year": int(pinned), "how": "pinned by ADDRESSES_VINTAGE"}
    path = os.path.join(CACHE, "vintage.json")
    today = datetime.date.today().isoformat()
    if md.cached(path) and md.read_json(path).get("listed") == today:
        return md.read_json(path)
    log(f"Listing {LISTING} for the newest TIGER/Line vintage")
    status, _, body = request(LISTING)
    if status != 200:
        raise md.PipelineError(f"the TIGER/Line listing answered {status}")
    years = sorted({int(y) for y in re.findall(r'href="TIGER(\d{4})/"', body.decode("utf-8", "replace"))})
    if not years:
        raise md.PipelineError("the TIGER/Line listing has no TIGER<year>/ folder. The site layout changed.")
    v = {"year": years[-1], "how": f"newest TIGER<year> folder in {LISTING}", "listed": today,
         "foldersSeen": [years[0], years[-1]]}
    md.atomic_write_json(path, v)
    log(f"  newest vintage: {v['year']}")
    return v


def county_file(county):
    """(zip path, file info) for the county's ADDRFEAT zip, cached."""
    fips = county["fips"]
    info_path = os.path.join(CACHE, f"{fips}.file.json")
    if md.cached(info_path):
        info = md.read_json(info_path)
        zp = os.path.join(CACHE, info["file"])
        if os.path.exists(zp) and os.path.getsize(zp) == info["bytes"]:
            log(f"Reusing cached {zp} (vintage {info['vintage']}, dated {info['lastModified']})")
            return zp, info
    v = newest_vintage()
    url = FILE_URL.format(year=v["year"], fips=fips)
    name = os.path.basename(url)
    zp = os.path.join(CACHE, name)
    log(f"Downloading {url}")
    t0 = time.time()
    status, headers, _ = request(url, dest=zp)
    if status != 200:
        raise md.PipelineError(f"{url} answered {status}. The vintage {v['year']} may not have address "
                               "ranges for this county yet; ADDRESSES_VINTAGE=<year> pins an older one.")
    with open(zp, "rb") as f:
        sha = hashlib.sha256(f.read()).hexdigest()
    info = {"vintage": v["year"], "vintageFrom": v["how"], "url": url, "file": name,
            "bytes": os.path.getsize(zp), "sha256": sha,
            "lastModified": http_date(headers.get("Last-Modified")),
            "fetched": datetime.date.today().isoformat()}
    md.atomic_write_json(info_path, info)
    log(f"  {info['bytes']} bytes in {time.time() - t0:.1f} s, dated {info['lastModified']}")
    return zp, info


# ------------------------------------------------------------------ geometry

EARTH_R = 6371008.8


def meters(a, b):
    """Distance in metres between two lon/lat points (local flat earth; exact
    enough within a county)."""
    lat0 = math.radians((a[1] + b[1]) / 2)
    dx = math.radians(b[0] - a[0]) * math.cos(lat0) * EARTH_R
    dy = math.radians(b[1] - a[1]) * EARTH_R
    return math.hypot(dx, dy)


def along(coords, cum, frac):
    """The point at a fraction of the line's length."""
    total = cum[-1]
    if total == 0:
        return coords[0]
    d = frac * total
    for i in range(1, len(coords)):
        if cum[i] >= d:
            seg = cum[i] - cum[i - 1]
            u = 0.0 if seg == 0 else (d - cum[i - 1]) / seg
            a, b = coords[i - 1], coords[i]
            return (a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u)
    return coords[-1]


def lerp(a, b, u):
    return (a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u)


def approx_point(a, m, b, t):
    """The app's placement rule: straight from a to b, or through m when given."""
    if m is None:
        return lerp(a, b, t)
    return lerp(a, m, 2 * t) if t <= 0.5 else lerp(m, b, 2 * t - 1)


def nearest_on_lines(lines, p):
    """The point on any of the lines nearest to p, and its distance in metres."""
    best, best_d = None, float("inf")
    lat0 = math.radians(p[1])
    kx = math.cos(lat0)
    for coords in lines:
        for i in range(1, len(coords)):
            a, b = coords[i - 1], coords[i]
            ax, ay = (a[0] - p[0]) * kx, a[1] - p[1]
            bx, by = (b[0] - p[0]) * kx, b[1] - p[1]
            dx, dy = bx - ax, by - ay
            L = dx * dx + dy * dy
            u = 0.0 if L == 0 else max(0.0, min(1.0, -(ax * dx + ay * dy) / L))
            q = (a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u)
            d = meters(q, p)
            if d < best_d:
                best, best_d = q, d
    return best, best_d


def feature_id(*parts):
    """A stable feature id below 2^52 (exact in JavaScript), from Census ids."""
    return int(hashlib.sha256("|".join(parts).encode()).hexdigest()[:13], 16)


def r6(v):
    return round(v, 6)


def percentile(values, q):
    if not values:
        return None
    s = sorted(values)
    return s[min(len(s) - 1, int(round(q * (len(s) - 1))))]


# ------------------------------------------------------------------ reading

def read_ranges(zip_path):
    """One record per address range and street name: each side of each
    ADDRFEAT row that carries an address range. Returns (records, report)."""
    _, ogr, _ = md.gdal_modules()
    ds = ogr.Open(f"/vsizip/{zip_path}")
    if ds is None or ds.GetLayerCount() != 1:
        raise md.PipelineError(f"{zip_path} does not hold one shapefile layer")
    lyr = ds.GetLayer(0)
    srs = lyr.GetSpatialRef()
    if srs is None or srs.GetAuthorityCode(None) != "4269":
        raise md.PipelineError(f"{zip_path} is not in NAD83 longitude and latitude (EPSG:4269)")
    names = [lyr.GetLayerDefn().GetFieldDefn(i).GetName() for i in range(lyr.GetLayerDefn().GetFieldCount())]
    need = ["TLID", "ARIDL", "ARIDR", "LINEARID", "FULLNAME", "LFROMHN", "LTOHN", "RFROMHN", "RTOHN",
            "ZIPL", "ZIPR", "PARITYL", "PARITYR", "ROAD_MTFCC", "OFFSETL", "OFFSETR"]
    missing = [n for n in need if n not in names]
    if missing:
        raise md.PipelineError(f"ADDRFEAT is missing the documented fields {missing}")
    rep = collections.Counter()
    recs = []
    for f in lyr:
        rep["rows"] += 1
        g = f.GetGeometryRef()
        if g is None or ogr.GT_Flatten(g.GetGeometryType()) != ogr.wkbLineString or g.GetPointCount() < 2:
            rep["rows without a line"] += 1
            continue
        coords = [(g.GetX(i), g.GetY(i)) for i in range(g.GetPointCount())]
        sides = 0
        for s in "LR":
            arid = (f.GetField("ARID" + s) or "").strip()
            fr = (f.GetField(s + "FROMHN") or "").strip()
            to = (f.GetField(s + "TOHN") or "").strip()
            if not arid and not fr and not to:
                continue
            sides += 1
            rep["sides with a range"] += 1
            if not fr or not to:
                rep["ranges without house numbers"] += 1
                continue
            hf, ht = addrnorm.house(fr), addrnorm.house(to)
            if hf is None or ht is None or hf[0] != ht[0]:
                rep["ranges with house numbers not of a known form"] += 1
                continue
            par = (f.GetField("PARITY" + s) or "").strip()
            if par not in ("O", "E", "B"):
                raise md.PipelineError(f"parity '{par}' on ARID {arid} is not O, E or B")
            if (f.GetField("OFFSET" + s) or "N") != "N":
                rep["ranges on an offset boundary"] += 1
            recs.append({
                "arid": arid, "linearid": (f.GetField("LINEARID") or "").strip(), "tlid": f.GetField("TLID"),
                "name": re.sub(r"\s+", " ", f.GetField("FULLNAME") or "").strip(),
                "side": s, "pre": hf[0], "hf": hf[1], "ht": ht[1], "raw": (fr, to),
                "par": par, "zip": (f.GetField("ZIP" + s) or "").strip(),
                "mtfcc": f.GetField("ROAD_MTFCC"), "coords": coords})
        if sides == 0:
            rep["rows with no range on either side"] += 1
    return recs, rep


# ------------------------------------------------------------------ features

BENT_M = 1.0   # store the halfway point when it lies this far from the straight line's middle
SAMPLES = 21   # points along each block used to measure the placement error


def range_features(recs, rep):
    feats, errs_straight, errs_used, seen = [], [], [], {}
    for r in recs:
        if not r["name"]:
            rep["ranges without a street name"] += 1
            continue
        coords = r["coords"]
        cum = [0.0]
        for i in range(1, len(coords)):
            cum.append(cum[-1] + meters(coords[i - 1], coords[i]))
        a, b = coords[0], coords[-1]
        mid = along(coords, cum, 0.5)
        m = mid if meters(mid, lerp(a, b, 0.5)) > BENT_M else None
        e_straight = e_used = 0.0
        for k in range(SAMPLES):
            t = k / (SAMPLES - 1)
            true = along(coords, cum, t)
            e_straight = max(e_straight, meters(true, lerp(a, b, t)))
            e_used = max(e_used, meters(true, approx_point(a, m, b, t)))
        errs_straight.append(e_straight)
        errs_used.append(e_used)
        fid = feature_id(r["arid"], r["linearid"])
        if fid in seen:
            raise md.PipelineError(f"feature id clash: ARID {r['arid']} name {r['linearid']} and {seen[fid]}")
        seen[fid] = (r["arid"], r["linearid"])
        p = {"name": r["name"], "key": addrnorm.key(r["name"]), "side": r["side"],
             "hf": r["hf"], "ht": r["ht"], "par": r["par"], "zip": r["zip"],
             "x0": r6(a[0]), "y0": r6(a[1]), "x1": r6(b[0]), "y1": r6(b[1])}
        if r["pre"]:
            p["pre"] = r["pre"]
        if m is not None:
            p["xm"], p["ym"] = r6(m[0]), r6(m[1])
        if r["hf"] > r["ht"]:
            rep["ranges numbered high to low along the line"] += 1
        if r["pre"]:
            rep["ranges with a prefix (letters or hyphen)"] += 1
        if m is not None:
            rep["ranges with a halfway point (bent block)"] += 1
        feats.append({"type": "Feature", "id": fid, "properties": p,
                      "geometry": {"type": "Point", "coordinates": [r6(mid[0]), r6(mid[1])]},
                      "_rec": r, "_len": cum[-1]})
    rep["ranges"] = len(feats)
    stats = {"blocksMeasured": len(errs_used),
             "straightOnly": {"median": percentile(errs_straight, 0.5), "p95": percentile(errs_straight, 0.95),
                              "p99": percentile(errs_straight, 0.99), "max": max(errs_straight, default=None)},
             "asStored": {"median": percentile(errs_used, 0.5), "p95": percentile(errs_used, 0.95),
                          "p99": percentile(errs_used, 0.99), "max": max(errs_used, default=None),
                          "over5m": sum(1 for e in errs_used if e > 5), "over20m": sum(1 for e in errs_used if e > 20)}}
    for k in ("straightOnly", "asStored"):
        stats[k] = {kk: (round(v, 2) if isinstance(v, float) else v) for kk, v in stats[k].items()}
    return feats, stats


def street_features(ranges):
    """One point per street key and ZIP code, on the street nearest the
    length-weighted middle of its blocks, with its extent and number span."""
    groups = collections.defaultdict(list)
    for f in ranges:
        p = f["properties"]
        groups[(p["key"], p["zip"])].append(f)
    out = []
    for (k, z), fs in sorted(groups.items()):
        lines, seen_tlid = [], set()
        sx = sy = sw = 0.0
        xs, ys = [], []
        names = collections.Counter()
        nums = []
        for f in fs:
            r = f["_rec"]
            names[r["name"]] += 1
            if not r["pre"]:
                nums += [r["hf"], r["ht"]]
            if r["tlid"] in seen_tlid:
                continue
            seen_tlid.add(r["tlid"])
            c = r["coords"]
            lines.append(c)
            xs += [q[0] for q in c]
            ys += [q[1] for q in c]
            mid = f["geometry"]["coordinates"]
            w = max(f["_len"], 0.01)
            sx += mid[0] * w
            sy += mid[1] * w
            sw += w
        centre = (sx / sw, sy / sw)
        pt, _ = nearest_on_lines(lines, centre)
        name = sorted(names.items(), key=lambda kv: (-kv[1], kv[0]))[0][0]
        p = {"name": name, "key": k, "zip": z,
             "x": r6(pt[0]), "y": r6(pt[1]),
             "w": r6(min(xs)), "s": r6(min(ys)), "e": r6(max(xs)), "n": r6(max(ys)),
             "nr": len(fs)}
        if nums:
            p["lo"], p["hi"] = min(nums), max(nums)
        out.append({"type": "Feature", "id": feature_id("street", k, z), "properties": p,
                    "geometry": {"type": "Point", "coordinates": [r6(pt[0]), r6(pt[1])]}})
    ids = [f["id"] for f in out]
    if len(set(ids)) != len(ids):
        raise md.PipelineError("street feature id clash")
    return out


# ------------------------------------------------------------------ tiles

def write_ndjson(path, feats):
    with open(path, "w", encoding="utf-8") as fh:
        for f in feats:
            fh.write(json.dumps({k: v for k, v in f.items() if not k.startswith("_")}, separators=(",", ":")) + "\n")


def tile(work, ranges_path, streets_path, zoom, out, attribution=None):
    cmd = ["tippecanoe", "-o", out, "--force", "-q", "-t", work,
           f"-Z{zoom}", f"-z{zoom}",
           # Every feature must survive: no dropping, no limits, no buffer copies.
           "-r1", "--no-feature-limit", "--no-tile-size-limit", "--buffer=0",
           "-L", f"ranges:{ranges_path}", "-L", f"streets:{streets_path}"]
    if attribution:
        cmd[5:5] = ["-n", md.LAYERS[LAYER]["title"], "-A", attribution]
    subprocess.run(cmd, check=True)


def archive_counts(path):
    """Tiles, bytes and features of an archive, read back from its tiles.
    Features are counted once per id: a point exactly on a tile edge can sit
    in two tiles."""
    per_layer = collections.defaultdict(collections.Counter)   # layer -> id -> copies
    tiles = nbytes = largest = 0
    largest_tile = None
    with vtiles.Archive(path) as a:
        for z, x, y, off, length in a.entries():
            tiles += 1
            nbytes += length
            if length > largest:
                largest, largest_tile = length, f"{z}/{x}/{y}"
            for name, layer in vtiles.decode_tile(a.tile_data(off, length), geometry=False).items():
                for f in layer["features"]:
                    per_layer[name][f["id"]] += 1
    return {"tiles": tiles, "tileBytes": nbytes, "largestTile": largest, "largestTileAt": largest_tile,
            "features": {n: sum(c.values()) for n, c in per_layer.items()},
            "uniqueIds": {n: len(c) for n, c in per_layer.items()},
            "ids": {n: set(c) for n, c in per_layer.items()}}


def measure_zooms(work, ranges_path, streets_path, zooms):
    rows = []
    for z in zooms:
        out = os.path.join(work, f"z{z}.pmtiles")
        tile(work, ranges_path, streets_path, z, out)
        c = archive_counts(out)
        rows.append({"zoom": z, "tiles": c["tiles"], "bytes": os.path.getsize(out),
                     "largestTile": c["largestTile"], "medianTile": None})
        sizes = []
        with vtiles.Archive(out) as a:
            sizes = [length for *_, length in a.entries()]
        rows[-1]["medianTile"] = percentile(sizes, 0.5)
        log(f"  zoom {z}: {c['tiles']} tiles, {os.path.getsize(out)} bytes, largest tile {c['largestTile']} bytes, "
            f"median {rows[-1]['medianTile']} bytes")
        os.remove(out)
    return rows


# ------------------------------------------------------------------ build

def build(county_id, measure=None):
    county = md.get_county(county_id)
    spec = md.LAYERS[LAYER]
    if spec["minzoom"] != spec["maxzoom"]:
        raise md.PipelineError("the addresses layer is built at one zoom; LAYERS must give minzoom == maxzoom")
    zoom = spec["maxzoom"]
    out_dir = os.environ.get("OUT_DIR") or os.path.join(md.BUILD, county_id)
    os.makedirs(out_dir, exist_ok=True)

    outline_path, outline_prov = md.county_outline(county)
    zip_path, finfo = county_file(county)
    log(f"Reading {os.path.basename(zip_path)}")
    recs, rep = read_ranges(zip_path)
    ranges, placement = range_features(recs, rep)
    streets = street_features(ranges)
    rep["streets"] = len(streets)
    log(f"  {rep['rows']} rows, {rep['sides with a range']} address ranges, {len(ranges)} kept, "
        f"{len(streets)} named streets by ZIP code")
    for k, v in sorted(rep.items()):
        log(f"    {k}: {v}")
    log(f"  placement error along a block (metres, as stored): {placement['asStored']}")
    if not ranges:
        raise md.PipelineError("no address ranges for this county")

    work = tempfile.mkdtemp(prefix="addresses-")
    try:
        rp, sp = os.path.join(work, "ranges.ndjson"), os.path.join(work, "streets.ndjson")
        write_ndjson(rp, ranges)
        write_ndjson(sp, streets)
        if measure:
            log(f"Measuring zooms {measure}")
            measure_zooms(work, rp, sp, measure)
            return
        src = md.read_json(os.path.join(md.PIPELINE, "sources.json"))["census-tiger-addrfeat"]
        attribution = src["credit"].format(year=finfo["vintage"])
        full = os.path.join(work, "full.pmtiles")
        log(f"Running tippecanoe at zoom {zoom}, nothing dropped")
        tile(work, rp, sp, zoom, full, attribution)

        # The header bounds must cover the county outline's box (the metadata
        # 'bounds'), even where the ranges stop short of it.
        hdr = md.pmtiles_header(full)
        ob = md.outline_bounds(county)
        hb = hdr["bounds"]
        nb = [min(hb[0], ob[0]), min(hb[1], ob[1]), max(hb[2], ob[2]), max(hb[3], ob[3])]
        if nb != hb:
            hdr["bounds"] = nb
            hpath = os.path.join(work, "header.json")
            with open(hpath, "w") as fh:
                json.dump(hdr, fh)
            subprocess.run([md.PMTILES, "edit", full, f"--header-json={hpath}", "-q"], check=True)

        # Every feature put in must come out, once per id.
        c = archive_counts(full)
        want = {"ranges": {f["id"] for f in ranges}, "streets": {f["id"] for f in streets}}
        for layer_name, ids in want.items():
            got = c["ids"].get(layer_name, set())
            if got != ids:
                raise md.PipelineError(f"tile layer '{layer_name}': {len(ids)} features in, {len(got)} distinct ids "
                                       f"out ({len(ids - got)} missing, {len(got - ids)} unknown)")
        dupes = {n: c["features"][n] - c["uniqueIds"][n] for n in c["features"]}
        log(f"  checked: every feature is in the archive ({c['uniqueIds']}); copies in a second tile: {dupes}")

        tmp_out = os.path.join(out_dir, f".{LAYER}.pmtiles.tmp-{os.getpid()}")
        shutil.copyfile(full, tmp_out)
        final = os.path.join(out_dir, f"{LAYER}.pmtiles")
        os.replace(tmp_out, final)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    log(f"Wrote {final} ({os.path.getsize(final)} bytes): {c['tiles']} tiles at zoom {zoom}, "
        f"largest tile {c['largestTile']} bytes ({c['largestTileAt']})")

    notes = (f"Street address ranges from the U.S. Census Bureau's TIGER/Line files ({finfo['vintage']}), for finding a "
             "street address with no signal. An address is placed by spacing the house numbers evenly along its "
             "block, so it can land part of a block away from the house, on the street rather than on the building. "
             "The ranges are possible numbers, not a list of real addresses. Rural route and box addresses, and roads "
             "the Census Bureau has no numbers for, cannot be found by number.")
    sources = [md.source_entry("census-tiger-addrfeat", finfo["lastModified"], year=finfo["vintage"])]
    prov = {
        "file": {k: finfo[k] for k in ("url", "bytes", "sha256", "lastModified", "fetched", "vintage", "vintageFrom")},
        "dataDate": "the Last-Modified date of the county file on www2.census.gov",
        "coordinates": "NAD83 longitude and latitude as the Census gives them, written as WGS84 with no shift (about 1.3 m in central Illinois)",
        "zoom": zoom,
        "tileLayers": {"ranges": len(ranges), "streets": len(streets)},
        "tiles": c["tiles"], "largestTileBytes": c["largestTile"],
        "copiesInSecondTile": dupes,
        "counts": dict(rep),
        "placementErrorMetres": placement,
        "bentThresholdMetres": BENT_M,
        "countyOutline": outline_prov,
    }
    meta = md.make_meta(LAYER, county, final, sources, notes, provenance=prov)
    md.write_meta(os.path.join(out_dir, f"{LAYER}.meta.json"), meta, final)
    log(f"Wrote {os.path.join(out_dir, LAYER + '.meta.json')}")
    report_dir = os.path.join(md.REPO, "data", "reports", county_id)
    md.atomic_write_json(os.path.join(report_dir, f"{LAYER}.report.json"),
                         {"county": county_id, "buildDate": meta["buildDate"], **prov})


if __name__ == "__main__":
    args = sys.argv[1:]
    only = "--download-only" in args
    measure = None
    if "--measure" in args:
        i = args.index("--measure")
        measure = [int(z) for z in args[i + 1].split(",")]
        del args[i:i + 2]
    args = [a for a in args if a != "--download-only"]
    if len(args) != 1:
        log("usage: python3 -I pipeline/layers/addresses.py [--download-only | --measure 10,11,12] <county-id>")
        sys.exit(2)
    try:
        if only:
            county_file(md.get_county(args[0]))
        else:
            build(args[0], measure)
    except md.PipelineError as e:
        log(f"error: {e}")
        sys.exit(1)

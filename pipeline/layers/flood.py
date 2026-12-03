# MapApp. Copyright 2026 Play, Inc.
# Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
"""Layer 'flood': FEMA flood zones, from the National Flood Hazard Layer.

Source: FEMA's county NFHL files from the Flood Map Service Center, one zip
per county, fetched by FEMA's documented direct download address
(https://msc.fema.gov/portal/downloadProduct?productID=NFHL_<FIPS>C). The
NFHL is a US government work. No login, key or acceptance step is involved.

Every tile is whole (contract rule 1): the county file of every county that
touches the zoom-minzoom tiles of this county is read, so tiles that reach
past the county line hold the neighbours' zones too.

Usage: python3 -I pipeline/layers/flood.py <county-id>   (normally via build.sh)
"""

import collections
import datetime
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
import zipfile

sys.dont_write_bytecode = True   # keep __pycache__ out of the repository
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib"))
import mapdata as md  # noqa: E402

LAYER = "flood"
CACHE = os.path.join(md.CACHE, "flood")
LOG_PATH = os.path.join(md.REPO, "data", "logs", "flood", "requests.log")
MSC_DOWNLOAD = "https://msc.fema.gov/portal/downloadProduct?productID=NFHL_{fips}C"
# Hosts a download may be redirected to. Anything else stops the build.
ALLOWED_HOSTS = {"msc.fema.gov", "hazards.fema.gov"}
# Safety limits on downloads, in MB: per file and per build.
MAX_FILE_MB = float(os.environ.get("FLOOD_MAX_FILE_MB", "300"))
MAX_TOTAL_MB = float(os.environ.get("FLOOD_MAX_TOTAL_MB", "1500"))
# Margin added around the tile cover when choosing neighbouring counties and
# cutting their zones, in degrees (covers tippecanoe's tile buffer).
MARGIN_DEG = 0.01
ACRE_M2 = 4046.8564224
# NFHL writes -9999 for "no value" in numeric fields.
NO_VALUE = -9999

gdal, ogr, osr = md.gdal_modules()
log = md.log


# ------------------------------------------------------------------ requests

class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


_opener = urllib.request.build_opener(_NoRedirect)


def log_request(method, url, status, nbytes, seconds):
    os.makedirs(os.path.dirname(LOG_PATH), exist_ok=True)
    u = urllib.parse.urlsplit(url)
    path = u.path + ("?" + u.query if u.query else "")
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    with open(LOG_PATH, "a", encoding="utf-8") as f:
        f.write(f"{stamp} {method} {u.hostname} {path} {status} {nbytes} bytes {seconds:.1f} s\n")


def check_host(url):
    host = urllib.parse.urlsplit(url).hostname
    if urllib.parse.urlsplit(url).scheme != "https" or host not in ALLOWED_HOSTS:
        raise md.PipelineError(f"refusing to fetch {url}: not an https address on {sorted(ALLOWED_HOSTS)}")


def request(url, dest=None, method="GET"):
    """One request, logged. Redirects are not followed: returns (status,
    headers, body or None). With dest, a 200 body is streamed to dest under a
    temporary name and renamed when complete."""
    check_host(url)
    req = urllib.request.Request(url, method=method, headers={"User-Agent": md.USER_AGENT})
    t0 = time.time()
    nbytes = 0
    try:
        with _opener.open(req, timeout=300) as r:
            status, headers = r.status, r.headers
            if dest and status == 200 and method == "GET":
                size = int(headers.get("Content-Length") or 0)
                if size > MAX_FILE_MB * 1e6:
                    raise md.PipelineError(f"{url} is {size / 1e6:.0f} MB, over FLOOD_MAX_FILE_MB={MAX_FILE_MB:.0f}")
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
                                raise md.PipelineError(f"{url} passed FLOOD_MAX_FILE_MB={MAX_FILE_MB:.0f}")
                            f.write(chunk)
                    if size and nbytes != size:
                        raise md.PipelineError(f"{url}: got {nbytes} bytes, expected {size}")
                    os.replace(tmp, dest)
                finally:
                    if os.path.exists(tmp):
                        os.remove(tmp)
                body = None
            else:
                body = r.read()
                nbytes = len(body)
    except urllib.error.HTTPError as e:
        status, headers, body = e.code, e.headers, e.read()
        nbytes = len(body)
    except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
        log_request(method, url, "failed", nbytes, time.time() - t0)
        raise md.PipelineError(f"request failed: {url.split('?')[0]}: {e}") from e
    log_request(method, url, status, nbytes, time.time() - t0)
    return status, headers, body


def resolve_county_file(fips):
    """Follow FEMA's direct download address for a county NFHL file to the
    file itself without downloading it. Returns (file url, file name, size in
    bytes), or None when FEMA has no countywide NFHL file for this county."""
    url = MSC_DOWNLOAD.format(fips=fips)
    for _ in range(5):
        status, headers, _body = request(url, method="HEAD")
        if status in (301, 302, 303, 307, 308):
            url = urllib.parse.urljoin(url, headers["Location"])
            check_host(url)
            continue
        if status == 404:
            return None
        if status != 200:
            raise md.PipelineError(f"HTTP {status} from {url.split('?')[0]}")
        ctype = (headers.get("Content-Type") or "").lower()
        name = os.path.basename(urllib.parse.urlsplit(url).path)
        if "zip" not in ctype or not re.fullmatch(r"\d{5}C_\d{8}\.zip", name):
            # The service center answers a county with no countywide file
            # with a page, not a zip.
            return None
        return url, name, int(headers.get("Content-Length") or 0)
    raise md.PipelineError(f"too many redirects for NFHL_{fips}C")


def county_files(fips_list):
    """The NFHL zip of each county, downloaded once into data/cache/flood/.
    A record of which file each county resolved to is kept beside them, so a
    rebuild makes no request. REFRESH=1 asks FEMA again."""
    os.makedirs(CACHE, exist_ok=True)
    index_path = os.path.join(CACHE, "files.json")
    index = md.read_json(index_path) if os.path.exists(index_path) else {}
    refresh = os.environ.get("REFRESH") == "1"
    total = 0
    out = {}
    for fips in fips_list:
        rec = index.get(fips)
        path = os.path.join(CACHE, rec["file"]) if rec and rec.get("file") else None
        if rec and not refresh and (rec.get("file") is None or os.path.exists(path)):
            out[fips] = rec
            continue
        log(f"Asking FEMA for the NFHL file of county {fips}")
        found = resolve_county_file(fips)
        if not found:
            rec = {"file": None, "checked": datetime.date.today().isoformat()}
            log(f"  FEMA has no countywide NFHL file for {fips}")
        else:
            url, name, size = found
            path = os.path.join(CACHE, name)
            if not os.path.exists(path) or os.path.getsize(path) != size:
                if (total + size) > MAX_TOTAL_MB * 1e6:
                    raise md.PipelineError(f"downloads would pass FLOOD_MAX_TOTAL_MB={MAX_TOTAL_MB:.0f}")
                log(f"  downloading {url} ({size} bytes)")
                request(url, dest=path)
                total += size
            else:
                log(f"  {name} is already cached ({size} bytes)")
            rec = {"file": name, "url": url, "bytes": size, "checked": datetime.date.today().isoformat()}
        index[fips] = rec
        md.atomic_write_json(index_path, index)
        out[fips] = rec
    if total:
        log(f"Downloaded {total} bytes in this run")
    return out


def file_date(name):
    m = re.fullmatch(r"\d{5}C_(\d{4})(\d{2})(\d{2})\.zip", name)
    return f"{m.group(1)}-{m.group(2)}-{m.group(3)}"


def neighbour_counties(county, area):
    """FIPS codes and names of every county whose outline touches the area,
    from Census TIGERweb (one query, cached per county and area)."""
    path = os.path.join(CACHE, f"{county['id']}.counties.json")
    wkt = area.ExportToWkt()
    if md.cached(path) and md.read_json(path).get("area") == wkt:
        return md.read_json(path)["counties"]
    params = {"geometry": json.dumps(esri_polygon(area), separators=(",", ":")),
              "geometryType": "esriGeometryPolygon", "inSR": "4326",
              "spatialRel": "esriSpatialRelIntersects", "where": "1=1",
              "outFields": "GEOID,NAME", "returnGeometry": "false", "f": "json"}
    url = md.TIGERWEB_COUNTIES + "/query?" + urllib.parse.urlencode(params)
    status, _h, body = request(url)
    res = json.loads(body) if status == 200 else {}
    if status != 200 or res.get("error") or "features" not in res:
        raise md.PipelineError(f"TIGERweb county query failed: HTTP {status} {res.get('error')}")
    counties = sorted(({"fips": f["attributes"]["GEOID"], "name": f["attributes"]["NAME"]} for f in res["features"]),
                      key=lambda c: c["fips"])
    if county["fips"] not in [c["fips"] for c in counties]:
        raise md.PipelineError("TIGERweb did not return the county itself")
    md.atomic_write_json(path, {"area": wkt, "counties": counties})
    return counties


ALLOWED_HOSTS.add(urllib.parse.urlsplit(md.TIGERWEB_COUNTIES).hostname)


# ------------------------------------------------------------------ geometry

def esri_polygon(g):
    """OGR polygon or multipolygon to ArcGIS JSON rings."""
    rings = []
    polys = [g.GetGeometryRef(i) for i in range(g.GetGeometryCount())] \
        if ogr.GT_Flatten(g.GetGeometryType()) == ogr.wkbMultiPolygon else [g]
    for poly in polys:
        for j in range(poly.GetGeometryCount()):
            rings.append([[round(x, 6), round(y, 6)] for x, y in (p[:2] for p in poly.GetGeometryRef(j).GetPoints())])
    return {"rings": rings, "spatialReference": {"wkid": 4326}}


def polygonal(g):
    """Valid MultiPolygon from any geometry, or None if nothing polygonal is left."""
    if g is None:
        return None
    gdal.PushErrorHandler("CPLQuietErrorHandler")
    try:
        if not g.IsValid():
            g = g.MakeValid()
    finally:
        gdal.PopErrorHandler()
    out = ogr.Geometry(ogr.wkbMultiPolygon)
    t = ogr.GT_Flatten(g.GetGeometryType())
    if t == ogr.wkbPolygon:
        if g.GetArea() > 0:
            out.AddGeometry(g)
    elif t in (ogr.wkbMultiPolygon, ogr.wkbGeometryCollection):
        for i in range(g.GetGeometryCount()):
            part = polygonal(g.GetGeometryRef(i))
            if part:
                for j in range(part.GetGeometryCount()):
                    out.AddGeometry(part.GetGeometryRef(j))
    if out.GetGeometryCount() == 0:
        return None
    out.AssignSpatialReference(md.wgs84())
    return out


def acres(g):
    return g.GeodesicArea() / ACRE_M2 if g is not None else 0.0


# ------------------------------------------------------------------ classes

# The meaning of every code comes from FEMA's FIRM Database Technical
# Reference (November 2024), table S_Fld_Haz_Ar and Table 14 "Flood Zone and
# Zone Subtype Cross-Walk", and FEMA's flood zone glossary page. A code not
# listed here stops the build: a meaning is never guessed.
CLASSES = ["floodway", "high", "moderate", "minimal", "undetermined", "open_water", "not_mapped"]
SFHA_ZONES = {"A", "AE", "AH", "AO", "AR", "A99", "V", "VE"}
MODERATE_X_SUBTYPES = {
    "0.2 PCT ANNUAL CHANCE FLOOD HAZARD",
    "0.2 PCT ANNUAL CHANCE FLOOD HAZARD CONTAINED IN STRUCTURE",
    "0.2 PCT ANNUAL CHANCE FLOOD HAZARD CONTAINED IN CHANNEL",
    "0.2 PCT ANNUAL CHANCE FLOOD HAZARD IN COASTAL ZONE",
    "0.2 PCT ANNUAL CHANCE FLOOD HAZARD IN COMBINED RIVERINE AND COASTAL ZONE",
    "1 PCT DEPTH LESS THAN 1 FOOT",
    "1 PCT DRAINAGE AREA LESS THAN 1 SQUARE MILE",
    "1 PCT FUTURE CONDITIONS",
    "1 PCT FUTURE CONDITIONS CONTAINED IN STRUCTURE",
    "AREA WITH REDUCED FLOOD HAZARD DUE TO ACCREDITED LEVEE SYSTEM",
    "AREA WITH REDUCED FLOOD HAZARD DUE TO PROVISIONALLY ACCREDITED LEVEE SYSTEM",
}
MINIMAL_X_SUBTYPE = "AREA OF MINIMAL FLOOD HAZARD"


def norm(s):
    """Subtype text compared without dashes, underscores or repeated spaces
    (the reference writes '0.2-PCT-ANNUAL-CHANCE', the data '0.2 PCT ANNUAL')."""
    return re.sub(r"\s+", " ", re.sub(r"[-_]", " ", s or "")).strip().upper()


def classify(zone, subtype, sfha):
    """The app's class for one FEMA zone record, or raise."""
    sub = norm(subtype)
    if zone in SFHA_ZONES:
        if sfha != "T":
            raise md.PipelineError(f"zone {zone} with SFHA_TF {sfha!r}: the reference says A and V zones are SFHA")
        return "floodway" if "FLOODWAY" in sub else "high"
    if sfha == "T":
        raise md.PipelineError(f"zone {zone} has SFHA_TF T: the reference says only A and V zones are SFHA")
    if zone == "X":
        if sub == MINIMAL_X_SUBTYPE:
            return "minimal"
        if sub in MODERATE_X_SUBTYPES:
            return "moderate"
        raise md.PipelineError(f"zone X with subtype {subtype!r} is not in the class table")
    if zone == "D":
        return "undetermined"
    if zone == "OPEN WATER":
        return "open_water"
    if zone == "AREA NOT INCLUDED":
        return "not_mapped"
    raise md.PipelineError(f"zone {zone!r} (subtype {subtype!r}) is not in the class table")


def number(v):
    return None if v is None or v <= NO_VALUE + 1 else v


def fema_date(v):
    m = re.fullmatch(r"(\d{4})/(\d{2})/(\d{2})", (v or "").strip())
    return f"{m.group(1)}-{m.group(2)}-{m.group(3)}" if m else None


# ------------------------------------------------------------------ reading

def open_table(zip_path, table):
    path = f"/vsizip/{zip_path}/{table}.shp"
    try:
        ds = ogr.Open(path)
    except RuntimeError:
        return None, None
    lyr = ds.GetLayer(0)
    srs = lyr.GetSpatialRef()
    if srs is None or srs.GetAttrValue("DATUM") not in ("North_American_Datum_1983", "North American Datum 1983") \
            or not srs.IsGeographic():
        raise md.PipelineError(f"{table} in {os.path.basename(zip_path)} is not in NAD83 longitude and latitude")
    return ds, lyr


def read_county(zip_path, area):
    """Zones, panels and map revisions of one county file that touch the area."""
    zones, panels, lomrs = [], [], []
    ds, lyr = open_table(zip_path, "S_FLD_HAZ_AR")
    if lyr is None:
        raise md.PipelineError(f"{os.path.basename(zip_path)} has no S_FLD_HAZ_AR table")
    lyr.SetSpatialFilter(area)
    for f in lyr:
        g = f.GetGeometryRef()
        if g is None:
            continue
        g = g.Clone()
        g.FlattenTo2D()
        g.AssignSpatialReference(md.wgs84())
        g = polygonal(g)
        if g is None:
            continue
        if not area.Contains(g):
            g = drop_slivers(polygonal(g.Intersection(area)))
            if g is None:
                continue
        zones.append({"zone": f.GetField("FLD_ZONE"), "subtype": f.GetField("ZONE_SUBTY"),
                      "sfha": f.GetField("SFHA_TF"), "bfe": number(f.GetField("STATIC_BFE")),
                      "depth": number(f.GetField("DEPTH")), "v_datum": f.GetField("V_DATUM"),
                      "len_unit": f.GetField("LEN_UNIT"), "velocity": number(f.GetField("VELOCITY")),
                      "dfirm": f.GetField("DFIRM_ID"), "geom": g})
    ds = None
    ds, lyr = open_table(zip_path, "S_FIRM_PAN")
    if lyr is not None:
        lyr.SetSpatialFilter(area)
        for f in lyr:
            g = polygonal(f.GetGeometryRef().Clone())
            if g is not None:
                g.FlattenTo2D()
                panels.append({"panel": f.GetField("FIRM_PAN"), "eff_date": fema_date(f.GetField("EFF_DATE")),
                               "type": f.GetField("PANEL_TYP"), "geom": g})
    ds = None
    ds, lyr = open_table(zip_path, "S_LOMR")
    if lyr is not None:
        lyr.SetSpatialFilter(area)
        for f in lyr:
            g = polygonal(f.GetGeometryRef().Clone())
            if g is not None and (f.GetField("STATUS") or "").strip().lower() == "effective":
                g.FlattenTo2D()
                lomrs.append({"case": f.GetField("CASE_NO"), "eff_date": fema_date(f.GetField("EFF_DATE")), "geom": g})
    ds = None
    return dedupe(zones, os.path.basename(zip_path)), panels, lomrs


ZONE_KEYS = ("zone", "subtype", "sfha", "bfe", "depth", "v_datum", "len_unit", "velocity")


def dedupe(zones, label):
    """A county file's zone records should not overlap (one polygon per
    contiguous zone). Where they do and agree on every zone field, the later
    record loses the overlapping part. Where they disagree, the build stops."""
    overlap_m2 = 0.0
    kept = []
    for z in zones:
        g = z["geom"]
        ex = g.GetEnvelope()
        for k in kept:
            ek = k["env"]
            if ex[1] < ek[0] or ek[1] < ex[0] or ex[3] < ek[2] or ek[3] < ex[2] or not g.Intersects(k["geom"]):
                continue
            inter = polygonal(g.Intersection(k["geom"]))
            a = inter.GeodesicArea() if inter is not None else 0.0
            if a <= 1.0:
                continue
            if any(z[f] != k[f] for f in ZONE_KEYS):
                raise md.PipelineError(
                    f"{label}: zone records overlap by {a:.0f} m2 and disagree "
                    f"({[z[f] for f in ZONE_KEYS]} and {[k[f] for f in ZONE_KEYS]})")
            overlap_m2 += a
            g = drop_slivers(polygonal(g.Difference(k["geom"])))
            if g is None:
                break
        if g is not None:
            kept.append(dict(z, geom=g, env=g.GetEnvelope()))
    if overlap_m2:
        log(f"  {label}: removed {overlap_m2 / ACRE_M2:.1f} acres where two zone records with the same values overlap")
    DUPLICATES[label] = round(overlap_m2 / ACRE_M2, 1)
    return kept


DUPLICATES = {}


# Cutting zones by panel and by map revision leaves slivers where FEMA's panel
# lines and zone lines do not quite meet. Pieces smaller than this, or thinner
# than this on average, are dropped; they are not on FEMA's map.
SLIVER_M2 = 1.0
SLIVER_WIDTH_M = 0.1
SLIVERS = {"pieces": 0, "m2": 0.0}


def drop_slivers(g):
    if g is None:
        return None
    out = ogr.Geometry(ogr.wkbMultiPolygon)
    for i in range(g.GetGeometryCount()):
        part = g.GetGeometryRef(i)
        part.AssignSpatialReference(md.wgs84())
        a = part.GeodesicArea()
        b = part.GetBoundary()
        b.AssignSpatialReference(md.wgs84())
        perim = b.GeodesicLength()
        if a < SLIVER_M2 or (perim > 0 and 2 * a / perim < SLIVER_WIDTH_M):
            SLIVERS["pieces"] += 1
            SLIVERS["m2"] += a
            continue
        out.AddGeometry(part)
    if out.GetGeometryCount() == 0:
        return None
    out.AssignSpatialReference(md.wgs84())
    return out


def split(geom, parts):
    """Pieces of geom inside each of parts (list of (key, geometry)), and the
    remainder outside all of them, with slivers dropped."""
    out = []
    rest = geom
    for key, pg in parts:
        if rest is None:
            break
        if not rest.Intersects(pg):
            continue
        piece = drop_slivers(polygonal(rest.Intersection(pg)))
        if piece is not None:
            out.append((key, piece))
        rest = polygonal(rest.Difference(pg))
    return out, drop_slivers(rest)


# ------------------------------------------------------------------ build

def build(county_id):
    county = md.get_county(county_id)
    spec = md.LAYERS[LAYER]
    out_dir = os.environ.get("OUT_DIR") or os.path.join(md.BUILD, county_id)
    os.makedirs(out_dir, exist_ok=True)

    outline_path, outline_prov = md.county_outline(county)
    outline = md.outline_geometry(county)
    cover, ntiles = md.tile_cover(outline, spec["minzoom"])
    area = cover.Buffer(MARGIN_DEG, 1)
    area.AssignSpatialReference(md.wgs84())
    log(f"Area: the {ntiles} zoom-{spec['minzoom']} tiles touching the county, plus {MARGIN_DEG} degrees")

    counties = neighbour_counties(county, area)
    log(f"Counties touching that area: {', '.join(c['name'] + ' ' + c['fips'] for c in counties)}")
    files = county_files([c["fips"] for c in counties])
    own = files[county["fips"]]
    if not own.get("file"):
        raise md.PipelineError(f"FEMA has no countywide NFHL file for {county['name']}. Nothing to build.")

    records, panel_info, lomr_info, used = [], {}, {}, []
    for c in counties:
        rec = files[c["fips"]]
        if not rec.get("file"):
            log(f"  {c['name']} ({c['fips']}): no countywide NFHL file; its part of the edge tiles stays empty")
            used.append({"county": c["name"], "fips": c["fips"], "file": None})
            continue
        md.wait_for_quiet_machine(f"reading flood zones of {c['name']}")
        zones, panels, lomrs = read_county(os.path.join(CACHE, rec["file"]), area)
        panels.sort(key=lambda p: p["panel"])
        panel_parts = [(p["panel"], p["geom"]) for p in panels]
        lomr_parts = [(l["case"], l["geom"]) for l in lomrs]
        for p in panels:
            panel_info[p["panel"]] = {"eff_date": p["eff_date"], "type": p["type"]}
        for l in lomrs:
            lomr_info[l["case"]] = {"eff_date": l["eff_date"], "county": c["fips"]}
        no_panel = 0.0
        for z in zones:
            cls = classify(z["zone"], z["subtype"], z["sfha"])
            pieces, rest = split(z["geom"], panel_parts)
            if rest is not None:
                no_panel += acres(rest)
                pieces.append((None, rest))
            for panel, pg in pieces:
                lpieces, lrest = split(pg, lomr_parts)
                if lrest is not None:
                    lpieces.append((None, lrest))
                for lomr, lg in lpieces:
                    records.append(dict(z, cls=cls, panel=panel, lomr=lomr, geom=lg, county_fips=c["fips"]))
        used.append({"county": c["name"], "fips": c["fips"], "file": rec["file"], "dataDate": file_date(rec["file"]),
                     "zones": len(zones), "panels": len(panels), "lomrs": len(lomrs),
                     "acresOutsidePanels": round(no_panel, 2),
                     "duplicateAcresRemoved": DUPLICATES.get(rec["file"], 0)})
        log(f"  {c['name']}: {len(zones)} zone records, {len(panels)} panels, {len(lomrs)} map revisions, "
            f"file {rec['file']}, {round(no_panel, 2)} acres of zones outside every panel")

    log(f"Dropped {SLIVERS['pieces']} slivers, {SLIVERS['m2']:.1f} square metres in all")

    # Features for tippecanoe.
    features = []
    for i, r in enumerate(records, 1):
        p = {"zone": r["zone"], "class": r["cls"]}
        if r["subtype"]:
            p["subtype"] = r["subtype"]
        if r["bfe"] is not None or r["depth"] is not None:
            if not r["len_unit"]:
                raise md.PipelineError(f"zone {r['zone']} has an elevation or depth with no unit")
            p["unit"] = r["len_unit"]
        if r["bfe"] is not None:
            if not r["v_datum"]:
                raise md.PipelineError(f"zone {r['zone']} has a base flood elevation with no datum")
            p["bfe"] = r["bfe"]
            p["datum"] = r["v_datum"]
        if r["depth"] is not None:
            p["depth"] = r["depth"]
        if r["panel"]:
            p["panel"] = r["panel"]
            p["eff_date"] = panel_info[r["panel"]]["eff_date"]
        if r["lomr"]:
            p["lomr"] = r["lomr"]
            p["lomr_date"] = lomr_info[r["lomr"]]["eff_date"]
        features.append({"type": "Feature", "id": i, "properties": p,
                         "geometry": json.loads(r["geom"].ExportToJson())})
    if not features:
        raise md.PipelineError("no flood zones found")

    # Area of each class inside the county outline.
    county_acres = acres(outline)
    by_class = collections.defaultdict(float)
    by_zone = collections.defaultdict(float)
    for r in records:
        if r["county_fips"] != county["fips"] or not r["geom"].Intersects(outline):
            continue
        inside = r["geom"] if outline.Contains(r["geom"]) else polygonal(r["geom"].Intersection(outline))
        a = acres(inside)
        by_class[r["cls"]] += a
        by_zone[(r["zone"], r["subtype"] or "")] += a
    # Ground inside the Census outline with no zone from this county's file,
    # and with no zone from any file (the neighbours' files cover some of the
    # first along the county line, where FEMA's and the Census lines differ).
    def uncovered(recs):
        m = ogr.Geometry(ogr.wkbMultiPolygon)
        for r in recs:
            if r["geom"].Intersects(outline):
                for i in range(r["geom"].GetGeometryCount()):
                    m.AddGeometry(r["geom"].GetGeometryRef(i))
        u = m.UnionCascaded()
        u.AssignSpatialReference(md.wgs84())
        return polygonal(outline.Difference(u))
    gap_own = uncovered([r for r in records if r["county_fips"] == county["fips"]])
    gap_all = uncovered(records)
    by_class["(not in the county's file)"] = acres(gap_own)
    by_class["(no FEMA zone at all)"] = acres(gap_all)
    log(f"County area {county_acres:,.0f} acres. Inside it, by class (this county's file only):")
    for k in CLASSES + ["(not in the county's file)", "(no FEMA zone at all)"]:
        if by_class.get(k):
            log(f"  {k:28s} {by_class[k]:12,.1f} acres {100 * by_class[k] / county_acres:6.2f} %")
    if gap_all is not None:
        widest = max(gap_all.GetGeometryRef(i).GeodesicArea() for i in range(gap_all.GetGeometryCount())) / ACRE_M2
        log(f"  the ground with no zone is {gap_all.GetGeometryCount()} pieces, the largest {widest:.1f} acres")

    max_bytes = None
    work = tempfile.mkdtemp(prefix="flood-")
    try:
        src = os.path.join(work, "flood.geojson")
        with open(src, "w", encoding="utf-8") as fh:
            json.dump({"type": "FeatureCollection", "features": features}, fh)
        log(f"{len(features)} features written for tippecanoe ({os.path.getsize(src)} bytes)")
        credit = md.read_json(os.path.join(md.PIPELINE, "sources.json"))["fema-nfhl"]["credit"]
        full = os.path.join(work, "full.pmtiles")
        md.wait_for_quiet_machine("tiling flood zones")
        cmd = ["tippecanoe", "-o", full, "--force", "-q", "-t", work,
               "-l", LAYER, "-n", spec["title"], "-A", credit,
               f"-Z{spec['minzoom']}", f"-z{spec['maxzoom']}",
               "--detect-shared-borders", "--no-feature-limit", "--no-tile-size-limit",
               "--no-tiny-polygon-reduction", src]
        log("Running " + " ".join(cmd[:3] + ["..."] + cmd[-6:]))
        subprocess.run(cmd, check=True)
        report_dir = os.path.join(md.REPO, "data", "reports", county_id)
        os.makedirs(report_dir, exist_ok=True)
        tmp_in = os.path.join(report_dir, f".{LAYER}.input.tmp")
        shutil.copyfile(src, tmp_in)
        os.replace(tmp_in, os.path.join(report_dir, f"{LAYER}.input.geojson"))
        tmp_out = os.path.join(out_dir, f".{LAYER}.pmtiles.tmp-{os.getpid()}")
        subprocess.run([md.PMTILES, "extract", full, tmp_out, f"--region={outline_path}", "-q"], check=True)
        final = os.path.join(out_dir, f"{LAYER}.pmtiles")
        os.replace(tmp_out, final)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    log(f"Wrote {final} ({os.path.getsize(final)} bytes)")
    log("\n".join(subprocess.run([md.PMTILES, "show", final], capture_output=True, text=True).stdout.splitlines()[:13]))

    own_date = file_date(own["file"])
    own_panels = sorted({v["eff_date"] for k, v in panel_info.items() if k.startswith(county["fips"])})
    notes = (
        "FEMA's flood zones from its National Flood Hazard Layer, the digital form of the Flood Insurance Rate Map. "
        "Each zone shows the map panel and the date that panel took effect; a later map revision (LOMR) is shown "
        "where one applies. The map can be out of date or under revision, and single properties may have been "
        "removed from a flood zone by a letter of map amendment that this map does not show. A property's lender "
        "decides whether flood insurance is required, from FEMA's official map. Check the official map at "
        "msc.fema.gov (FEMA Flood Map Service Center). Near the county line the neighbouring counties' FEMA maps "
        "are shown, each as of its own date. Where no zone is drawn, FEMA has no digital flood map.")
    missing = [u["county"] for u in used if not u["file"]]
    if missing:
        notes += (f" FEMA has no countywide digital flood map for {' or '.join(missing)}, so nothing is drawn "
                  "there. Check msc.fema.gov for its maps.")
    prov = {
        "nfhlFiles": used,
        "panelEffectiveDates": own_panels,
        "mapRevisions": {k: v for k, v in sorted(lomr_info.items())},
        "area": f"zoom-{spec['minzoom']} tiles touching the county outline ({ntiles} tiles) plus {MARGIN_DEG} degrees",
        "coordinates": "NFHL files are NAD83 longitude and latitude. They are written to the tiles unchanged, "
                       "with no NAD83 to WGS84 shift (about 1.3 m in central Illinois).",
        "features": len(features),
        "sliversDropped": {"pieces": SLIVERS["pieces"], "squareMetres": round(SLIVERS["m2"], 1),
                           "rule": f"pieces under {SLIVER_M2} m2 or under {SLIVER_WIDTH_M} m wide on average, "
                                   "left by cutting zones at panel and map revision lines"},
        "acresByClass": {k: round(v, 1) for k, v in by_class.items()},
        "countyAcres": round(county_acres, 1),
        "countyOutline": outline_prov,
    }
    sources = [md.source_entry("fema-nfhl", own_date, name_suffix=f", {county['name']} ({county['fips']}C)")]
    meta = md.make_meta(LAYER, county, final, sources, notes, provenance=prov)
    md.write_meta(os.path.join(out_dir, f"{LAYER}.meta.json"), meta, final)
    log(f"Wrote {os.path.join(out_dir, LAYER + '.meta.json')}")

    report = {"county": county_id, "buildDate": meta["buildDate"], "features": len(features),
              "countyAcres": round(county_acres, 1),
              "acresByClass": {k: round(v, 1) for k, v in by_class.items()},
              "shareByClass": {k: round(100 * v / county_acres, 3) for k, v in by_class.items()},
              "acresByZone": {f"{z} | {s}": round(v, 1) for (z, s), v in sorted(by_zone.items())},
              "files": used, "panels": panel_info, "mapRevisions": lomr_info}
    md.atomic_write_json(os.path.join(md.REPO, "data", "reports", county_id, f"{LAYER}.report.json"), report)


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--fetch":
        print(json.dumps(county_files(sys.argv[2].split(",")), indent=2))
        sys.exit(0)
    if len(sys.argv) != 2:
        log("usage: python3 -I pipeline/layers/flood.py <county-id>")
        sys.exit(2)
    try:
        build(sys.argv[1])
    except md.PipelineError as e:
        log(f"error: {e}")
        sys.exit(1)

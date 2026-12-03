# MapApp. Copyright 2026 Play, Inc.
# Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
"""Parcels from files handed over by a county, shared by the 'parcels' layer
and the parcel checks (docs/DECISIONS.md D25, D27).

A county whose entry in pipeline/layers/parcels-services.json has
"method": "file" is built from two delivered files in
data/incoming/<county-id>/, never from a service:

- the outlines: a shapefile (loose or zipped), a file geodatabase (folder or
  zipped), a GeoPackage or GeoJSON, with one field that is the parcel number;
- the list: a CSV, Excel (XLSX) or DBF table with the parcel number, the
  owner name and the acreage, and usually many columns that must never be
  kept (addresses, phone, values, tax data).

Rules this module enforces:

- Only the configured fields are read: the parcel number of the outlines,
  and the parcel number, owner and acreage of the list. Every other column
  is set to be ignored before the first row is read, so its values never
  reach this program. Column names that look like an address, phone, tax,
  value or legal description are refused (parcelsvc.FORBIDDEN_FIELD plus
  FORBIDDEN_LIST_FIELD).
- Nothing here prints an owner name. Reports give counts and parcel IDs.
- Parcel numbers are matched on a normalized key (normalize_pin), so dashes,
  spaces, case and leading zeros do not matter.
- Coordinates are converted to WGS84 by a named, pinned frame conversion
  (FRAMES). There is no default: D29 says a new county's frame is checked
  before building, never assumed.
"""

import collections
import datetime
import json
import math
import os
import random
import re
import zipfile

import mapdata as md
import parcelsvc

# Column names of the list that must never be configured, in addition to the
# service rule (parcelsvc.FORBIDDEN_FIELD: addr, mail, phone, tel, site,
# street, city, zip, tax, legal, descr, ssn, email).
FORBIDDEN_LIST_FIELD = re.compile(r"(?i)care|attn|c/o|value|price|sale|bill|exempt|deed.?book|instrument")

# Pinned conversions from the delivered coordinates to the WGS84 numbers the
# archive holds. Each is applied to longitude and latitude in degrees after
# the plain inverse projection of the file's own projection (no datum change
# in that step). PROJ pipelines take the CRS's own axis order (latitude
# first for EPSG:4326), hence the axis swaps.
_PRE = ("+proj=pipeline +step +proj=axisswap +order=2,1 +step +proj=unitconvert +xy_in=deg +xy_out=rad "
        "+step +proj=cart +ellps=GRS80 ")
_POST = " +step +inv +proj=cart +ellps=GRS80 +step +proj=unitconvert +xy_in=rad +xy_out=deg +step +proj=axisswap +order=2,1"
FRAMES = {
    # What the Macon County archive holds (D29, docs/evidence/step2/parcels/
    # datum.md): Esri transformation 108190, WGS_1984_(ITRF00)_To_NAD_1983,
    # applied from NAD83 to ITRF00. At Decatur it moves a point 0.51 m west
    # and 0.83 m north of the plain NAD83 position.
    "nad83-esri-108190": {
        "datum": "nad83",
        "about": "NAD83 to ITRF00 by Esri transformation 108190, as the Macon County service delivers (D29)",
        "pipeline": _PRE + "+step +inv +proj=helmert +x=0.9956 +y=-1.9013 +z=-0.5215 +rx=0.025915 +ry=0.009426 "
                           "+rz=0.011599 +s=0.00062 +convention=coordinate_frame" + _POST,
        "shiftAtDecatur": [-0.51, 0.83],
    },
    # The phone's GPS frame (datum.md, recommended change): the NAD83 numbers
    # read as NAD83(2011), then the inverse of EPSG:8970 at epoch 2026.0. At
    # Decatur it moves a point 1.00 m west and 0.82 m north.
    "nad83-itrf2014-2026": {
        "datum": "nad83",
        "about": "NAD83 read as NAD83(2011), to ITRF2014 at epoch 2026.0 by the inverse of EPSG:8970",
        "pipeline": _PRE + "+step +proj=set +v_4=2026.0 +step +inv +proj=helmert +x=1.0053 +y=-1.90921 "
                           "+z=-0.54157 +rx=0.02678138 +ry=-0.00042027 +rz=0.01093206 +s=0.00036891 +dx=0.00079 "
                           "+dy=-0.0006 +dz=-0.00144 +drx=6.667e-05 +dry=-0.00075744 +drz=-5.133e-05 +ds=-7.201e-05 "
                           "+t_epoch=2010 +convention=coordinate_frame" + _POST,
        "shiftAtDecatur": [-1.00, 0.82],
    },
    # Coordinates already in WGS84: used as they are.
    "wgs84-as-is": {"datum": "wgs84", "about": "WGS84 coordinates used as delivered", "pipeline": None,
                    "shiftAtDecatur": [0.0, 0.0]},
}

ACRE_M2 = 4046.8564224
OUTLINE_SUFFIXES = (".shp", ".gpkg", ".geojson", ".json", ".gdb")
LIST_SUFFIXES = (".csv", ".txt", ".tsv", ".xlsx", ".xlsm", ".dbf")


# ------------------------------------------------------------------ configuration

def incoming_dir(county_id, cfg):
    folder = cfg.get("folder") or os.path.join("data", "incoming", county_id)
    path = os.path.normpath(folder if os.path.isabs(folder) else os.path.join(md.REPO, folder))
    data_root = os.path.join(md.REPO, "data") + os.sep
    if not path.startswith(data_root):
        raise md.PipelineError(f"the delivered files must sit under data/ (never in git), not in {folder}")
    return path


def _forbidden(name):
    return bool(parcelsvc.FORBIDDEN_FIELD.search(name) or FORBIDDEN_LIST_FIELD.search(name))


def check_config(county_id, entry):
    """Validate a 'file' entry. Returns it. Refuses any configured column whose
    name looks like an address, phone, value or tax field."""
    where = f"parcel entry {county_id}"
    for part, keys in (("outlines", ("file", "pin", "source")), ("list", ("file", "pin", "owner", "source"))):
        sub = entry.get(part)
        if not isinstance(sub, dict):
            raise md.PipelineError(f"{where} has no '{part}' section")
        for k in keys:
            if not sub.get(k):
                raise md.PipelineError(f"{where}: '{part}.{k}' is not set")
    if entry.get("frame") not in FRAMES:
        raise md.PipelineError(f"{where}: 'frame' must be one of {sorted(FRAMES)}. Check the delivered projection "
                               "and datum first (D29); there is no default.")
    cols = [("outlines.pin", entry["outlines"]["pin"]), ("list.pin", entry["list"]["pin"])]
    owner = entry["list"]["owner"]
    owners = owner if isinstance(owner, list) else [owner]
    if not owners or not all(isinstance(o, str) and o for o in owners):
        raise md.PipelineError(f"{where}: 'list.owner' must be a column name or a list of column names")
    cols += [("list.owner", o) for o in owners]
    if entry["list"].get("acres"):
        cols.append(("list.acres", entry["list"]["acres"]))
    bad = [f"{role} '{name}'" for role, name in cols if _forbidden(name)]
    if bad:
        raise md.PipelineError(f"{where} names columns that look like an address, phone, value or tax field: "
                               f"{', '.join(bad)}. Only the parcel number, owner name and acreage may be read.")
    names = [n for _, n in cols if _ != "outlines.pin"]
    if len(set(names)) != len(names):
        raise md.PipelineError(f"{where}: the same list column is named for two roles: {names}")
    pat = entry.get("pinPattern")
    if pat is not None and (not isinstance(pat, str) or "#" not in pat):
        raise md.PipelineError(f"{where}: 'pinPattern' must be text with one # per character, e.g. ##-##-##-###-###")
    for part in ("outlines", "list"):
        d = entry[part].get("dataDate")
        if d is not None and not (isinstance(d, str) and md.DATE_RE.fullmatch(d)):
            raise md.PipelineError(f"{where}: '{part}.dataDate' must be YYYY-MM-DD")
    sources = md.read_json(os.path.join(md.PIPELINE, "sources.json"))
    for part in ("outlines", "list"):
        if entry[part]["source"] not in sources:
            raise md.PipelineError(f"{where}: source '{entry[part]['source']}' is not in pipeline/sources.json")
    return entry


# ------------------------------------------------------------------ parcel numbers

_SCI = re.compile(r"^[+-]?\d+(\.\d+)?[eE][+-]?\d+$")
_FLOATY = re.compile(r"^\d+\.0+$")


def normalize_pin(value):
    """The matching key of a parcel number: letters and digits only, upper
    case, leading zeros removed. '' for a blank number. None for a number
    that cannot be trusted: a fraction, or scientific notation such as
    1.01021E+11, which is what a spreadsheet makes of a long number."""
    if value is None:
        return ""
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        s = str(value)
    elif isinstance(value, float):
        if not math.isfinite(value) or not value.is_integer():
            return None
        s = str(int(value))
    else:
        s = str(value).strip()
        if _SCI.match(s):
            return None
        if _FLOATY.match(s):
            s = s.split(".")[0]
    return re.sub(r"[^0-9A-Za-z]", "", s).upper().lstrip("0")


def plausible_pin(key, letters=False):
    """Whether a key can be a parcel number. Parcel numbers are digits only,
    unless the county's configuration says its numbers carry letters
    ('pinLetters': true), and then they are still mostly digits. Anything
    else is most likely a name from a wrongly configured column (a land
    trust's name can hold many digits); it is never matched or printed."""
    digits = sum(c.isdigit() for c in key)
    if not letters:
        return digits >= 1 and digits == len(key)
    return digits >= 1 and digits >= len(key) - digits


def format_pin(key, pattern):
    """The key written in the county's display pattern, e.g. '##-##-##-###-###'.
    The key is padded with leading zeros to the pattern's length. None when
    it does not fit."""
    n = pattern.count("#")
    if not key or len(key) > n:
        return None
    chars = iter(key.rjust(n, "0"))
    return "".join(next(chars) if c == "#" else c for c in pattern)


def pin_shape(text):
    """The shape of a parcel number as written, digits as # and letters as A,
    for the report: '##-##-##-###-###'."""
    return re.sub(r"[A-Za-z]", "A", re.sub(r"\d", "#", str(text)))


# ------------------------------------------------------------------ opening files

def _gdal():
    return md.gdal_modules()


def dataset_path(folder, spec, suffixes):
    """The GDAL path of a delivered file: a plain file, a .gdb folder, or a
    dataset inside a .zip (read in place through /vsizip/, never unpacked).
    Returns (gdal path, list of real files it is read from)."""
    path = os.path.join(folder, spec["file"])
    if not os.path.exists(path):
        raise md.PipelineError(f"the delivered file {os.path.relpath(path, md.REPO)} is not there")
    if not path.lower().endswith(".zip"):
        if os.path.isdir(path):
            files = [os.path.join(path, f) for f in sorted(os.listdir(path))]
            return path, files
        return path, [path]
    with zipfile.ZipFile(path) as z:
        names = [n for n in z.namelist() if not n.startswith("__MACOSX/")]
    member = spec.get("member")
    if not member:
        cands = sorted({n.split(".gdb/")[0] + ".gdb" if ".gdb/" in n else n for n in names
                        if (".gdb/" in n) or n.lower().endswith(suffixes)})
        cands = [c for c in cands if c.lower().endswith(suffixes)]
        if len(cands) != 1:
            raise md.PipelineError(f"{spec['file']} holds {len(cands)} readable datasets {cands[:10]}; "
                                   "name the one to read with 'member'")
        member = cands[0]
    if not any(n == member or n.startswith(member.rstrip("/") + "/") for n in names):
        raise md.PipelineError(f"{spec['file']} has no member '{member}'")
    return f"/vsizip/{path}/{member}", [path]


def open_layer(gpath, layer_name, open_options=()):
    gdal, ogr, _ = _gdal()
    try:
        ds = gdal.OpenEx(gpath, gdal.OF_VECTOR | gdal.OF_READONLY, open_options=list(open_options))
    except RuntimeError as e:
        raise md.PipelineError(f"GDAL cannot open {gpath.replace(md.REPO + os.sep, '')}: {e}") from None
    names = [ds.GetLayer(i).GetName() for i in range(ds.GetLayerCount())]
    if layer_name:
        if layer_name not in names:
            raise md.PipelineError(f"{gpath.replace(md.REPO + os.sep, '')} has no layer '{layer_name}'. Layers: {names}")
        lyr = ds.GetLayerByName(layer_name)
    else:
        if len(names) != 1:
            raise md.PipelineError(f"{gpath.replace(md.REPO + os.sep, '')} has {len(names)} layers {names[:20]}; "
                                   "name the one to read with 'layer' (or 'sheet')")
        lyr = ds.GetLayer(0)
    return ds, lyr


def _field_index(lyr, wanted, what):
    """Index of the configured column, exact name first, then ignoring case.
    On a miss, the column names (never values) are listed."""
    defn = lyr.GetLayerDefn()
    names = [defn.GetFieldDefn(i).GetName() for i in range(defn.GetFieldCount())]
    if wanted in names:
        return names.index(wanted), names
    folded = [i for i, n in enumerate(names) if n.lower() == wanted.lower()]
    if len(folded) == 1:
        return folded[0], names
    raise md.PipelineError(f"the {what} has no column '{wanted}'. Its columns are: {names}")


def _keep_only(lyr, names, keep, geometry):
    """Tell GDAL to skip every other column, so its values are never read."""
    ignored = [n for n in names if n not in keep]
    if not geometry:
        ignored.append("OGR_GEOMETRY")
    ignored.append("OGR_STYLE")
    lyr.SetIgnoredFields(ignored)


class _QuietGdal:
    """Silence GDAL warnings while rows are read: a warning can quote a cell.
    Only their number is kept."""
    def __init__(self):
        self.count = 0

    def __enter__(self):
        gdal, _, _ = _gdal()
        gdal.PushErrorHandler(self._handler)
        return self

    def _handler(self, cls, num, msg):
        self.count += 1

    def __exit__(self, *exc):
        gdal, _, _ = _gdal()
        gdal.PopErrorHandler()


def _text(feat, idx, encoding):
    """A field's value as text, or a number as it is."""
    _, ogr, _ = _gdal()
    if not feat.IsFieldSetAndNotNull(idx):
        return None
    t = feat.GetFieldDefnRef(idx).GetType()
    if t in (ogr.OFTInteger, ogr.OFTInteger64):
        return feat.GetFieldAsInteger64(idx)
    if t == ogr.OFTReal:
        return feat.GetFieldAsDouble(idx)
    raw = bytes(feat.GetFieldAsBinary(idx))
    return raw.decode(encoding)


def _number(value):
    """Acreage as a number, or None. Text such as '12.50' or '12.5 A' is read."""
    if value is None:
        return None
    if isinstance(value, (int, float)):
        v = float(value)
    else:
        m = re.match(r"^\s*([0-9]*\.?[0-9]+)", str(value).replace(",", ""))
        if not m:
            return None
        v = float(m.group(1))
    return v if math.isfinite(v) else None


# ------------------------------------------------------------------ data dates

def _zip_date(path, member):
    with zipfile.ZipFile(path) as z:
        infos = [i for i in z.infolist() if not member or i.filename == member
                 or i.filename.startswith(member.rstrip("/") + "/")
                 or (member.lower().endswith(".shp") and i.filename.rsplit(".", 1)[0] == member.rsplit(".", 1)[0])]
        if not infos:
            infos = z.infolist()
        return max(datetime.date(*i.date_time[:3]) for i in infos)


def _xlsx_date(path):
    try:
        with zipfile.ZipFile(path) as z:
            xml = z.read("docProps/core.xml").decode("utf-8", "replace")
        m = re.search(r"<dcterms:modified[^>]*>(\d{4}-\d{2}-\d{2})", xml)
        return datetime.date.fromisoformat(m.group(1)) if m else None
    except (KeyError, zipfile.BadZipFile, ValueError):
        return None


def data_date(folder, spec):
    """(YYYY-MM-DD, how it was found). The configured 'dataDate' wins (the
    date the county gives for its data). Otherwise the newest date written in
    the delivered file: the workbook's own 'modified' date for XLSX, the
    member dates inside a .zip (set by the county's machine), or the file's
    modified time, which a copy may have reset."""
    if spec.get("dataDate"):
        return spec["dataDate"], "configured"
    path = os.path.join(folder, spec["file"])
    low = path.lower()
    if low.endswith((".xlsx", ".xlsm")):
        d = _xlsx_date(path)
        if d:
            return d.isoformat(), "the workbook's modified date"
    if low.endswith(".zip"):
        return _zip_date(path, spec.get("member")).isoformat(), "the newest file date inside the zip"
    if os.path.isdir(path):
        t = max(os.path.getmtime(os.path.join(path, f)) for f in os.listdir(path))
    else:
        t = os.path.getmtime(path)
    return datetime.date.fromtimestamp(t).isoformat(), "the file's modified time on this machine, which a copy may have reset"


# ------------------------------------------------------------------ reading

def read_list(county_id, cfg, folder=None):
    """The list rows as (key, pin text, owner, acres or None) and the counts.
    Only the configured columns are read."""
    spec = cfg["list"]
    folder = folder or incoming_dir(county_id, cfg)
    gpath, files = dataset_path(folder, spec, LIST_SUFFIXES)
    low = gpath.lower()
    opts = []
    if low.endswith((".csv", ".txt", ".tsv")):
        opts = ["AUTODETECT_TYPE=NO", "KEEP_GEOM_COLUMNS=NO", "HEADERS=YES"]
    elif low.endswith((".xlsx", ".xlsm")):
        opts = ["FIELD_TYPES=STRING", "HEADERS=FORCE"]
    ds, lyr = open_layer(gpath, spec.get("sheet") or spec.get("layer"), opts)
    pin_i, names = _field_index(lyr, spec["pin"], "list")
    owners = spec["owner"] if isinstance(spec["owner"], list) else [spec["owner"]]
    own_i = [_field_index(lyr, o, "list")[0] for o in owners]
    ac_i = _field_index(lyr, spec["acres"], "list")[0] if spec.get("acres") else None
    keep = {names[pin_i]} | {names[i] for i in own_i} | ({names[ac_i]} if ac_i is not None else set())
    _keep_only(lyr, names, keep, geometry=False)
    enc = spec.get("encoding") or "utf-8"
    rows = []
    stats = collections.Counter()
    shapes = collections.Counter()
    with _QuietGdal() as quiet:
        for feat in lyr:
            stats["rows"] += 1
            try:
                pin_raw = _text(feat, pin_i, enc)
                parts = [_text(feat, i, enc) for i in own_i]
                ac_raw = _text(feat, ac_i, enc) if ac_i is not None else None
            except UnicodeDecodeError:
                raise md.PipelineError(f"row {stats['rows']} of the list is not {enc} text. Set 'list.encoding' "
                                       "(for example cp1252).") from None
            owner = " ".join(str(p).strip() for p in parts if p is not None and str(p).strip())
            key = normalize_pin(pin_raw)
            if key is None:
                stats["rows with an unusable parcel number (fraction or scientific notation)"] += 1
                continue
            if not key:
                stats["rows with no parcel number"] += 1
                continue
            if not plausible_pin(key, cfg.get("pinLetters", False)):
                stats["rows with an unusable parcel number (letters where digits belong)"] += 1
                continue
            shapes[pin_shape(pin_raw if not isinstance(pin_raw, float) else int(pin_raw))] += 1
            acres = _number(ac_raw)
            if ac_raw is not None and str(ac_raw).strip() and acres is None:
                stats["rows whose acreage is not a number"] += 1
            rows.append((key, str(pin_raw if not isinstance(pin_raw, float) else int(pin_raw)).strip(), owner, acres))
    stats["GDAL warnings while reading (not shown, they may quote a cell)"] = quiet.count
    ds = None
    info = {"path": gpath.replace(md.REPO + os.sep, "").replace(md.REPO + "/", ""), "files": files,
            "columnsRead": sorted(keep), "columnsInFile": len(names), "pinShapes": shapes.most_common(5)}
    return rows, stats, info


def frame_transforms(src_srs, frame):
    """(to the file's own geographic CRS, pinned frame conversion or None)."""
    _, _, osr = _gdal()
    geog = src_srs.CloneGeogCS()
    geog.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    datum = (geog.GetAttrValue("DATUM") or "").lower()
    want = FRAMES[frame]["datum"]
    is_nad83 = "1983" in datum or "nad83" in datum or "nad_1983" in datum
    is_wgs84 = "wgs" in datum and "84" in datum or "world geodetic system 1984" in datum
    if want == "nad83" and not is_nad83:
        raise md.PipelineError(f"frame '{frame}' expects NAD83 coordinates but the outlines are on datum '{datum}'")
    if want == "wgs84" and not is_wgs84:
        raise md.PipelineError(f"frame '{frame}' expects WGS84 coordinates but the outlines are on datum '{datum}'")
    src = src_srs.Clone()
    src.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    to_geog = osr.CoordinateTransformation(src, geog)
    shift = None
    if FRAMES[frame]["pipeline"]:
        opts = osr.CoordinateTransformationOptions()
        opts.SetOperation(FRAMES[frame]["pipeline"])
        shift = osr.CreateCoordinateTransformation(md.wgs84(), md.wgs84(), opts)
    return to_geog, shift


def source_srs(lyr, spec):
    _, _, osr = _gdal()
    s = lyr.GetSpatialRef()
    if spec.get("srs"):
        forced = osr.SpatialReference()
        forced.SetFromUserInput(spec["srs"])
        if s is not None and not s.IsSame(forced):
            raise md.PipelineError(f"'outlines.srs' is {spec['srs']} but the file says {s.GetName()}. Remove 'srs' "
                                   "or check which is right.")
        s = forced
    if s is None:
        raise md.PipelineError("the outlines carry no projection (no .prj). Ask the county which one, then set "
                               "'outlines.srs', for example EPSG:3435.")
    return s


def _polygonal(g):
    """g as a 2D Polygon or MultiPolygon, or None."""
    _, ogr, _ = _gdal()
    if g is None or g.IsEmpty():
        return None
    if g.HasCurveGeometry():
        g = g.GetLinearGeometry()
    g = g.Clone()
    g.FlattenTo2D()
    t = ogr.GT_Flatten(g.GetGeometryType())
    if t in (ogr.wkbPolygon, ogr.wkbMultiPolygon):
        return g
    if t == ogr.wkbGeometryCollection:
        multi = ogr.Geometry(ogr.wkbMultiPolygon)
        for i in range(g.GetGeometryCount()):
            p = g.GetGeometryRef(i)
            if ogr.GT_Flatten(p.GetGeometryType()) == ogr.wkbPolygon:
                multi.AddGeometry(p)
        return multi if multi.GetGeometryCount() else None
    return None


def read_outlines(county_id, cfg, folder=None, want_keys=None):
    """The outlines as (key, pin text, OGR geometry in WGS84 after the pinned
    frame conversion, the same geometry in the file's geographic CRS before
    it) and the counts. Only the parcel number field is read. With
    want_keys, only those parcels' shapes are converted (for the checks)."""
    spec = cfg["outlines"]
    folder = folder or incoming_dir(county_id, cfg)
    gpath, files = dataset_path(folder, spec, OUTLINE_SUFFIXES)
    ds, lyr = open_layer(gpath, spec.get("layer"))
    pin_i, names = _field_index(lyr, spec["pin"], "outline file")
    _keep_only(lyr, names, {names[pin_i]}, geometry=True)
    srs = source_srs(lyr, spec)
    to_geog, shift = frame_transforms(srs, cfg["frame"])
    enc = spec.get("encoding") or "utf-8"
    out = []
    stats = collections.Counter()
    shapes = collections.Counter()
    gtypes = collections.Counter()
    with _QuietGdal() as quiet:
        for feat in lyr:
            stats["outline records"] += 1
            try:
                pin_raw = _text(feat, pin_i, enc)
            except UnicodeDecodeError:
                raise md.PipelineError(f"record {stats['outline records']} of the outlines is not {enc} text. Set "
                                       "'outlines.encoding' (for example cp1252).") from None
            key = normalize_pin(pin_raw)
            if key is None:
                stats["outlines with an unusable parcel number (fraction or scientific notation)"] += 1
                continue
            if key and not plausible_pin(key, cfg.get("pinLetters", False)):
                stats["outlines with an unusable parcel number (letters where digits belong)"] += 1
                continue
            if key:
                shapes[pin_shape(pin_raw if not isinstance(pin_raw, float) else int(pin_raw))] += 1
            if want_keys is not None and key not in want_keys:
                continue
            g0 = feat.GetGeometryRef()
            gtypes[g0.GetGeometryName() if g0 is not None else "none"] += 1
            g = _polygonal(g0)
            if g is None:
                stats["outline records with no polygon shape"] += 1
                continue
            g.AssignSpatialReference(srs)
            g.Transform(to_geog)
            plain = g.Clone()
            if shift is not None:
                g.Transform(shift)
            g.AssignSpatialReference(md.wgs84())
            text = "" if pin_raw is None else str(pin_raw if not isinstance(pin_raw, float) else int(pin_raw)).strip()
            out.append((key, text, g, plain))
    stats["GDAL warnings while reading (not shown)"] = quiet.count
    ds = None
    info = {"path": gpath.replace(md.REPO + os.sep, "").replace(md.REPO + "/", ""), "files": files,
            "fieldsRead": [names[pin_i]], "fieldsInFile": len(names), "srs": srs.GetName(),
            "srsAuthority": f"{srs.GetAuthorityName(None)}:{srs.GetAuthorityCode(None)}" if srs.GetAuthorityCode(None) else None,
            "geometryTypes": dict(gtypes), "pinShapes": shapes.most_common(5),
            "frame": cfg["frame"], "frameAbout": FRAMES[cfg["frame"]]["about"],
            "framePipeline": FRAMES[cfg["frame"]]["pipeline"]}
    return out, stats, info


# ------------------------------------------------------------------ the join

def owners_text(owners):
    """Several owners of one parcel number: the distinct non-empty names in
    sorted order, joined with '; '. Sorted, so the result does not depend on
    the row order of the delivered list."""
    names = sorted({o for o in owners if o})
    return "; ".join(names)


def equal_area(county):
    """A Lambert azimuthal equal-area projection centred on the county, for
    acreage. Equal area by construction, whatever the delivered projection."""
    _, _, osr = _gdal()
    c = md.outline_geometry(county).Centroid()
    s = osr.SpatialReference()
    s.ImportFromProj4(f"+proj=laea +lat_0={c.GetY():.6f} +lon_0={c.GetX():.6f} +datum=WGS84 +units=m +no_defs")
    s.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    return osr.CoordinateTransformation(md.wgs84(), s), s.ExportToProj4()


def merge_shapes(geoms, counts):
    """One shape from the outlines of one parcel number. Exact copies are
    dropped. Several different outlines are joined into one shape (union), so
    no edge between two pieces of one parcel is drawn as a property line."""
    gdal, ogr, _ = _gdal()
    uniq, seen = [], set()
    for g in geoms:
        wkb = bytes(g.ExportToWkb())
        if wkb in seen:
            counts["exact copies of an outline dropped"] += 1
            continue
        seen.add(wkb)
        uniq.append(g)
    if len(uniq) == 1:
        return uniq[0]
    counts["parcel numbers whose several outlines were joined into one shape"] += 1
    multi = ogr.Geometry(ogr.wkbMultiPolygon)
    gdal.PushErrorHandler("CPLQuietErrorHandler")
    try:
        for g in uniq:
            v = g if g.IsValid() else g.MakeValid()
            p = _polygonal(v)
            if p is None:
                continue
            for i in range(p.GetGeometryCount()) if ogr.GT_Flatten(p.GetGeometryType()) == ogr.wkbMultiPolygon else [None]:
                multi.AddGeometry(p if i is None else p.GetGeometryRef(i))
        u = _polygonal(multi.UnionCascaded())
    finally:
        gdal.PopErrorHandler()
    if u is None:
        counts["joined shapes that failed and were kept as separate pieces"] += 1
        u = multi
    u.AssignSpatialReference(md.wgs84())
    return u


def join(county, cfg, outlines, rows, compute_missing=True, sample_n=20, seed=20261202):
    """Join outlines and list rows on the parcel number key. Returns
    (parcels, report). Each parcel is {"pid", "owner", "acres" (or absent),
    "geometry" (OGR, WGS84), "key"}. Outlines with no parcel number are kept,
    each on its own, with an empty pid and owner and no acreage (as the
    Macon County build keeps its blank records)."""
    pattern = cfg.get("pinPattern")
    counts = collections.Counter()
    by_out = collections.defaultdict(list)
    out_text = collections.defaultdict(set)
    blank = []
    for key, text, g, _plain in outlines:
        if key:
            by_out[key].append(g)
            out_text[key].add(text)
        else:
            blank.append(g)
    by_row = collections.defaultdict(list)
    row_text = collections.defaultdict(set)
    seen_rows = set()
    for key, text, owner, acres in rows:
        sig = (key, text, owner, acres)
        if sig in seen_rows:
            counts["exact duplicate rows"] += 1
        seen_rows.add(sig)
        by_row[key].append((owner, acres))
        row_text[key].add(text)

    keys_o, keys_l = set(by_out), set(by_row)
    matched = keys_o & keys_l
    only_o = keys_o - keys_l
    only_l = keys_l - keys_o
    rng = random.Random(seed)

    shown = {}
    for key in keys_o | keys_l:
        f = format_pin(key, pattern) if pattern else None
        if pattern and f is None:
            counts["parcel numbers that do not fit pinPattern"] += 1
        shown[key] = f if f is not None else sorted(row_text[key] if key in row_text else out_text[key])[0]
    disp = shown.__getitem__
    multi_owner = [k for k in keys_l if len({o for o, _ in by_row[k] if o}) > 1]
    multi_acres = [k for k in keys_l if len({a for _, a in by_row[k] if a is not None and a > 0}) > 1]

    def sample(keys):
        ks = sorted(keys)
        return sorted(disp(k) for k in (rng.sample(ks, sample_n) if len(ks) > sample_n else ks))

    xform, laea = equal_area(county)
    parcels = []
    acre_cmp = []
    for key in sorted(keys_o):
        geom = merge_shapes(by_out[key], counts)
        pid = disp(key)
        p = {"key": key, "pid": pid, "owner": "", "geometry": geom}
        gm = geom.Clone()
        gm.Transform(xform)
        computed = gm.Area() / ACRE_M2
        if key in by_row:
            rs = by_row[key]
            p["owner"] = owners_text(o for o, _ in rs)
            listed = sorted({a for _, a in rs if a is not None and a > 0})
            if listed:
                p["acres"] = listed[-1]
                counts["parcels with the list's acreage"] += 1
                acre_cmp.append((key, computed / listed[-1]))
        if "acres" not in p and compute_missing:
            a = round(computed, 2)
            if a > 0:
                p["acres"] = a
                counts["parcels with acreage computed from the outline"] += 1
        if "acres" not in p:
            counts["parcels with no acreage"] += 1
        parcels.append(p)
    blank_sorted = []
    for g in blank:
        c = g.Centroid()
        blank_sorted.append(((round(c.GetX(), 7), round(c.GetY(), 7)), g))
    blank_sorted.sort(key=lambda t: t[0])
    for _, g in blank_sorted:
        parcels.append({"key": "", "pid": "", "owner": "", "geometry": g})

    off10 = [k for k, r in acre_cmp if abs(r - 1) > 0.10]
    off50 = [k for k, r in acre_cmp if abs(r - 1) > 0.50]
    ratios = sorted(r for _, r in acre_cmp)
    leading = sum(1 for k in matched if {re.sub(r"[^0-9A-Za-z]", "", t).upper() for t in out_text[k]}
                  != {re.sub(r"[^0-9A-Za-z]", "", t).upper() for t in row_text[k]})
    report = {
        "outlines": {
            "records": len(outlines),
            "recordsWithNoParcelNumber": len(blank),
            "distinctParcelNumbers": len(keys_o),
            "parcelNumbersWithSeveralOutlines": sum(1 for k in keys_o if len(by_out[k]) > 1),
            "outlinesUnderThoseNumbers": sum(len(by_out[k]) for k in keys_o if len(by_out[k]) > 1),
            "exactCopiesDropped": counts["exact copies of an outline dropped"],
            "joinedIntoOneShape": counts["parcel numbers whose several outlines were joined into one shape"],
            "numbersWrittenSeveralWays": sum(1 for k in keys_o if len(out_text[k]) > 1),
        },
        "list": {
            "rows": len(rows),
            "distinctParcelNumbers": len(keys_l),
            "parcelNumbersWithSeveralRows": sum(1 for k in keys_l if len(by_row[k]) > 1),
            "rowsUnderThoseNumbers": sum(len(by_row[k]) for k in keys_l if len(by_row[k]) > 1),
            "exactDuplicateRows": counts["exact duplicate rows"],
            "parcelNumbersWithSeveralOwners": len(multi_owner),
            "parcelNumbersWithDifferentAcreages": len(multi_acres),
            "numbersWrittenSeveralWays": sum(1 for k in keys_l if len(row_text[k]) > 1),
        },
        "join": {
            "matched": len(matched),
            "outlinesWithoutRow": len(only_o),
            "rowsWithoutOutline": len(only_l),
            "matchedButWrittenDifferently": sum(1 for k in matched if out_text[k] != row_text[k]),
            "matchedOnlyAfterRemovingLeadingZeros": leading,
        },
        "acres": {
            "fromList": counts["parcels with the list's acreage"],
            "computedFromOutline": counts["parcels with acreage computed from the outline"],
            "none": counts["parcels with no acreage"],
            "compared": len(acre_cmp),
            "differMoreThan10Percent": len(off10),
            "differMoreThan50Percent": len(off50),
            "medianComputedOverListed": round(ratios[len(ratios) // 2], 4) if ratios else None,
            "equalAreaProjection": laea,
        },
        "features": len(parcels),
        "pinPatternMisfits": counts["parcel numbers that do not fit pinPattern"],
        "samples": {
            "outlinesWithoutRow": sample(only_o),
            "rowsWithoutOutline": sample(only_l),
            "severalOutlines": sample(k for k in keys_o if len(by_out[k]) > 1),
            "severalRows": sample(k for k in keys_l if len(by_row[k]) > 1),
            "severalOwners": sample(multi_owner),
            "acresDifferMoreThan10Percent": sample(off10),
        },
        "rules": {
            "severalOutlines": "Exact copies are dropped; different outlines with one parcel number are joined into one shape.",
            "severalRows": "Exact duplicate rows count once. Several owners: the distinct names, sorted, joined with '; '. "
                           "Several acreages: the largest.",
            "acres": "The list's acreage where it is above 0. Otherwise the area of the outline in an equal-area "
                     "projection, rounded to 0.01 acre." if compute_missing else
                     "The list's acreage where it is above 0. Otherwise none.",
            "noParcelNumber": "Outlines with no parcel number are kept as lines, with an empty pid and owner and no "
                              "acreage. List rows with no parcel number are left out.",
            "pid": f"The parcel number in the pattern {pattern}." if pattern else
                   "The parcel number as the list writes it, or as the outline file writes it when the list has no row.",
        },
    }
    return parcels, report


def report_markdown(county_id, report, read_counts, files_info, data_dates):
    """The join report as text. Counts and parcel IDs only."""
    o, l, j, a, s = report["outlines"], report["list"], report["join"], report["acres"], report["samples"]
    lines = [f"# Parcel join report: {county_id}", "",
             f"Made {datetime.date.today().isoformat()} by `pipeline/layers/parcels.py` (file path). Counts and "
             "parcel IDs only. No owner name, and no value of any column other than the configured ones, is read "
             "into the build or written here.", "", "## Files", ""]
    for part in ("outlines", "list"):
        fi = files_info[part]
        cols = fi.get("fieldsRead") or fi.get("columnsRead")
        total = fi.get("fieldsInFile") or fi.get("columnsInFile")
        lines.append(f"- {part}: `{fi['path']}`, data date {data_dates[part][0]} ({data_dates[part][1]}). "
                     f"Read {len(cols)} of its {total} columns: {', '.join(f'`{c}`' for c in cols)}.")
        lines.append(f"  - Parcel number shapes as written: "
                     + ", ".join(f"`{shape}` {n}" for shape, n in fi["pinShapes"]) + ".")
    fo = files_info["outlines"]
    lines.append(f"- Projection of the outlines: {fo['srs']} ({fo['srsAuthority']}). Geometry types: {fo['geometryTypes']}. "
                 f"Frame conversion: `{fo['frame']}`, {fo['frameAbout']}.")
    lines += ["", "## Counts", "", "| What | Count |", "|---|---|"]
    rows = [
        ("Outline records read", read_counts["outlines"].get("outline records", 0)),
        ("Outline records with no polygon shape (left out)", read_counts["outlines"].get("outline records with no polygon shape", 0)),
        ("Outline records with an unusable parcel number: a fraction, scientific notation, or letters where "
         "digits belong (left out, never printed)", sum(v for k, v in read_counts["outlines"].items() if "unusable" in k)),
        ("Outlines with no parcel number (kept as lines, no ID)", o["recordsWithNoParcelNumber"]),
        ("Distinct parcel numbers in the outlines", o["distinctParcelNumbers"]),
        ("Parcel numbers with several outlines", o["parcelNumbersWithSeveralOutlines"]),
        ("Outlines under those numbers", o["outlinesUnderThoseNumbers"]),
        ("Exact copies of an outline dropped", o["exactCopiesDropped"]),
        ("Parcel numbers whose different outlines were joined into one shape", o["joinedIntoOneShape"]),
        ("List rows read", read_counts["list"].get("rows", 0)),
        ("List rows with no parcel number (left out)", read_counts["list"].get("rows with no parcel number", 0)),
        ("List rows with an unusable parcel number: a fraction, scientific notation, or letters where digits "
         "belong (left out, never printed)", sum(v for k, v in read_counts["list"].items() if "unusable" in k)),
        ("List rows whose acreage is not a number", read_counts["list"].get("rows whose acreage is not a number", 0)),
        ("Distinct parcel numbers in the list", l["distinctParcelNumbers"]),
        ("Parcel numbers with several rows", l["parcelNumbersWithSeveralRows"]),
        ("Rows under those numbers", l["rowsUnderThoseNumbers"]),
        ("Exact duplicate rows", l["exactDuplicateRows"]),
        ("Parcel numbers with several different owners", l["parcelNumbersWithSeveralOwners"]),
        ("Parcel numbers with several different acreages", l["parcelNumbersWithDifferentAcreages"]),
        ("**Matched** (a parcel number in both files)", j["matched"]),
        ("**Outlines without a row** (drawn, no owner)", j["outlinesWithoutRow"]),
        ("**Rows without an outline** (not drawn)", j["rowsWithoutOutline"]),
        ("Matched, but the two files write the number differently", j["matchedButWrittenDifferently"]),
        ("Matched only after removing leading zeros", j["matchedOnlyAfterRemovingLeadingZeros"]),
        ("Parcel numbers that do not fit pinPattern", report["pinPatternMisfits"]),
        ("Features written to the archive", report["features"]),
    ]
    lines += [f"| {k} | {v} |" for k, v in rows]
    lines += ["", "## Acreage", "",
              f"- From the list: {a['fromList']}. Computed from the outline: {a['computedFromOutline']}. None: {a['none']}.",
              f"- Listed against computed, on the {a['compared']} parcels with a listed acreage: median ratio "
              f"{a['medianComputedOverListed']}; {a['differMoreThan10Percent']} differ by more than 10 percent, "
              f"{a['differMoreThan50Percent']} by more than 50 percent. A wrong join shows up here as a large share.",
              f"- Equal-area projection: `{a['equalAreaProjection']}`.", "",
              "## Samples (20 parcel IDs of each kind, drawn at random with a fixed seed)", ""]
    for k, label in (("outlinesWithoutRow", "Outlines without a row"), ("rowsWithoutOutline", "Rows without an outline"),
                     ("severalOutlines", "Several outlines"), ("severalRows", "Several rows"),
                     ("severalOwners", "Several owners"), ("acresDifferMoreThan10Percent", "Acreage differs by more than 10 percent")):
        lines.append(f"- {label}: {', '.join(s[k]) if s[k] else 'none'}.")
    lines += ["", "## Rules applied", ""] + [f"- {v}" for v in report["rules"].values()]
    warn = read_counts["list"].get("GDAL warnings while reading (not shown, they may quote a cell)", 0) \
        + read_counts["outlines"].get("GDAL warnings while reading (not shown)", 0)
    lines += ["", f"GDAL warnings while reading: {warn} (their text is not shown because it can quote a cell)."]
    return "\n".join(lines) + "\n"

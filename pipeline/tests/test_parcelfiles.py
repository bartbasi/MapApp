# MapApp. Copyright 2026 Play, Inc.
# Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
"""Tests of the parcel file path (lib/parcelfiles.py). Synthetic data only.

    python3 -I -m unittest discover -s pipeline/tests -v      (in WSL: needs GDAL)
"""

import csv
import math
import os
import shutil
import sys
import tempfile
import unittest
import zipfile

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib"))
import mapdata as md  # noqa: E402
import parcelfiles as pf  # noqa: E402

gdal, ogr, osr = md.gdal_modules()

DECOY = "DECOY-TEXT-THAT-MUST-NOT-LEAK"


class NormalizePin(unittest.TestCase):
    def test_punctuation_spaces_case(self):
        self.assertEqual(pf.normalize_pin("01-02-03-100-004"), "102031" + "00004")
        self.assertEqual(pf.normalize_pin(" 01 02 03.100/004 "), "10203100004")
        self.assertEqual(pf.normalize_pin("12-a4-x"), "12A4X")

    def test_leading_zeros(self):
        a = pf.normalize_pin("01-01-02-100-004")
        self.assertEqual(a, pf.normalize_pin("010102100004"))
        self.assertEqual(a, pf.normalize_pin("10102100004"))
        self.assertEqual(a, pf.normalize_pin(10102100004))
        self.assertEqual(a, pf.normalize_pin(10102100004.0))
        self.assertEqual(a, pf.normalize_pin("10102100004.0"))

    def test_blank(self):
        for v in (None, "", " ", "-", "000"):
            self.assertEqual(pf.normalize_pin(v), "")

    def test_untrustworthy_numbers(self):
        self.assertIsNone(pf.normalize_pin("1.01021E+10"))
        self.assertIsNone(pf.normalize_pin(1.5))
        self.assertIsNone(pf.normalize_pin(float("nan")))

    def test_pattern(self):
        k = pf.normalize_pin("010102100004")
        self.assertEqual(pf.format_pin(k, "##-##-##-###-###"), "01-01-02-100-004")
        self.assertIsNone(pf.format_pin("1234567890123", "##-##-##-###-###"))
        self.assertIsNone(pf.format_pin("", "##-##"))
        self.assertEqual(pf.format_pin("5", "##-##"), "00-05")

    def test_plausible(self):
        self.assertTrue(pf.plausible_pin(pf.normalize_pin("01-01-02-100-004")))
        self.assertFalse(pf.plausible_pin("1234A"))
        self.assertTrue(pf.plausible_pin("1234A", letters=True))
        self.assertFalse(pf.plausible_pin(pf.normalize_pin("TEST OWNER A")))
        self.assertFalse(pf.plausible_pin(pf.normalize_pin("ACME FARMS LLC 2")))
        # A land trust's name can be mostly digits; with no letters allowed it is refused.
        self.assertFalse(pf.plausible_pin(pf.normalize_pin("TEST TRUST NO 12345678")))

    def test_shape(self):
        self.assertEqual(pf.pin_shape("01-02 A"), "##-## A")


def base_cfg(**over):
    cfg = {"status": "approved", "method": "file", "frame": "nad83-esri-108190",
           "outlines": {"file": "o.shp", "pin": "PIN", "source": "macon-parcels"},
           "list": {"file": "l.csv", "pin": "PARCEL", "owner": "OWNER", "acres": "ACRES", "source": "macon-parcels"}}
    for k, v in over.items():
        part, _, key = k.partition("__")
        if key:
            cfg[part][key] = v
        else:
            cfg[part] = v
    return cfg


class Config(unittest.TestCase):
    def test_good(self):
        pf.check_config("t", base_cfg())

    def test_refuses_address_phone_and_values(self):
        for col in ("MAIL_ADDRESS", "SiteAddr", "PHONE", "Tel1", "OWNER_ZIP", "TAX_BILL", "ASSESSED_VALUE",
                    "CARE_OF", "LEGAL_DESC", "EMAIL"):
            with self.subTest(col=col):
                with self.assertRaisesRegex(md.PipelineError, "address, phone, value or tax"):
                    pf.check_config("t", base_cfg(list__owner=col))
        with self.assertRaises(md.PipelineError):
            pf.check_config("t", base_cfg(list__owner=["OWNER", "MAIL_ADDR"]))
        with self.assertRaises(md.PipelineError):
            pf.check_config("t", base_cfg(list__acres="SITE_ACRES"))

    def test_frame_required(self):
        cfg = base_cfg()
        del cfg["frame"]
        with self.assertRaisesRegex(md.PipelineError, "frame"):
            pf.check_config("t", cfg)

    def test_missing_keys(self):
        with self.assertRaisesRegex(md.PipelineError, "list.owner"):
            pf.check_config("t", base_cfg(list__owner=None))
        with self.assertRaisesRegex(md.PipelineError, "not in pipeline/sources.json"):
            pf.check_config("t", base_cfg(list__source="nowhere"))

    def test_folder_must_be_under_data(self):
        with self.assertRaises(md.PipelineError):
            pf.incoming_dir("t", {"folder": "pipeline"})
        self.assertTrue(pf.incoming_dir("t", {}).endswith(os.path.join("data", "incoming", "t")))


class Frames(unittest.TestCase):
    """The pinned conversions give the shifts measured in
    docs/evidence/step2/parcels/datum.md at Decatur."""
    def test_shift_at_decatur(self):
        lon, lat = -88.955, 39.84
        for name, f in pf.FRAMES.items():
            if not f["pipeline"]:
                continue
            opts = osr.CoordinateTransformationOptions()
            opts.SetOperation(f["pipeline"])
            ct = osr.CreateCoordinateTransformation(md.wgs84(), md.wgs84(), opts)
            x, y = ct.TransformPoint(lon, lat)[:2]
            de = (x - lon) * math.cos(math.radians(lat)) * 111319.5
            dn = (y - lat) * 111030.0
            with self.subTest(frame=name):
                self.assertAlmostEqual(de, f["shiftAtDecatur"][0], delta=0.03)
                self.assertAlmostEqual(dn, f["shiftAtDecatur"][1], delta=0.03)


def srs3435():
    s = osr.SpatialReference()
    s.ImportFromEPSG(3435)
    s.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    return s


SQUARES = [  # (pin as the outline file writes it, x, y in State Plane feet) near Decatur
    ("010102100004", 1000000, 1150000),
    ("010102100005", 1000300, 1150000),
    ("010102100005", 1000600, 1150000),   # a second outline of the same parcel
    ("", 1000900, 1150000),               # an outline with no parcel number
]
ROWS = [  # parcel, owner, acres, decoy
    ("01-01-02-100-004", "TEST OWNER A", "2.07", DECOY),
    ("01-01-02-100-005", "TEST OWNER C", "4.13", DECOY),
    ("01-01-02-100-005", "TEST OWNER B", "4.13", DECOY),
    ("01-01-02-100-005", "TEST OWNER B", "4.13", DECOY),   # exact copy
    ("01-01-02-100-099", "TEST OWNER D", "1", DECOY),      # no outline
]


def write_vector(path, driver, layer="parcels", pin_numeric=False):
    drv = ogr.GetDriverByName(driver)
    ds = drv.CreateDataSource(path)
    lyr = ds.CreateLayer(layer, srs=srs3435(), geom_type=ogr.wkbPolygon)
    lyr.CreateField(ogr.FieldDefn("PIN", ogr.OFTInteger64 if pin_numeric else ogr.OFTString))
    lyr.CreateField(ogr.FieldDefn("SITEADDR", ogr.OFTString))
    for pin, x, y in SQUARES:
        f = ogr.Feature(lyr.GetLayerDefn())
        if pin:
            f.SetField("PIN", int(pin) if pin_numeric else pin)
        f.SetField("SITEADDR", DECOY)
        f.SetGeometry(ogr.CreateGeometryFromWkt(f"POLYGON(({x} {y},{x} {y+300},{x+300} {y+300},{x+300} {y},{x} {y}))"))
        lyr.CreateFeature(f)
    ds = None


def write_table(path, driver):
    drv = ogr.GetDriverByName(driver)
    ds = drv.CreateDataSource(path)
    lyr = ds.CreateLayer("Sheet1" if driver == "XLSX" else "list", geom_type=ogr.wkbNone)
    for name in ("PARCEL", "OWNER", "ACRES", "MAILADDR"):
        lyr.CreateField(ogr.FieldDefn(name, ogr.OFTString))
    for row in ROWS:
        f = ogr.Feature(lyr.GetLayerDefn())
        for name, v in zip(("PARCEL", "OWNER", "ACRES", "MAILADDR"), row):
            f.SetField(name, v)
        lyr.CreateFeature(f)
    ds = None


class Formats(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.d = tempfile.mkdtemp(prefix="parcelfiles-test-")
        d = cls.d
        write_vector(os.path.join(d, "o.shp"), "ESRI Shapefile")
        with zipfile.ZipFile(os.path.join(d, "o.zip"), "w") as z:
            for ext in ("shp", "shx", "dbf", "prj"):
                z.write(os.path.join(d, f"o.{ext}"), f"inner/o.{ext}")
        write_vector(os.path.join(d, "o.gpkg"), "GPKG")
        write_vector(os.path.join(d, "num.gpkg"), "GPKG", pin_numeric=True)
        write_vector(os.path.join(d, "o.geojson"), "GeoJSON")
        write_vector(os.path.join(d, "o.gdb"), "OpenFileGDB")
        with zipfile.ZipFile(os.path.join(d, "o.gdb.zip"), "w") as z:
            for n in os.listdir(os.path.join(d, "o.gdb")):
                z.write(os.path.join(d, "o.gdb", n), f"o.gdb/{n}")
        with open(os.path.join(d, "l.csv"), "w", newline="", encoding="utf-8") as fh:
            w = csv.writer(fh)
            w.writerow(["PARCEL", "OWNER", "ACRES", "MAILADDR"])
            w.writerows(ROWS)
        write_table(os.path.join(d, "l.xlsx"), "XLSX")
        write_table(os.path.join(d, "l.dbf"), "ESRI Shapefile")
        with open(os.path.join(d, "l1252.csv"), "wb") as fh:
            fh.write("PARCEL,OWNER,ACRES\n010102100004,TEST OWN\xc9R,1\n".encode("cp1252"))

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.d, ignore_errors=True)

    def test_outline_formats(self):
        for spec in ({"file": "o.shp"}, {"file": "o.zip"}, {"file": "o.gpkg"}, {"file": "o.geojson"},
                     {"file": "o.gdb"}, {"file": "o.gdb.zip"}, {"file": "num.gpkg"}):
            with self.subTest(spec=spec):
                cfg = base_cfg(outlines={**spec, "pin": "PIN", "source": "macon-parcels"})
                out, stats, info = pf.read_outlines("t", cfg, folder=self.d)
                self.assertEqual(stats["outline records"], 4)
                self.assertEqual(sorted(k for k, *_ in out), ["", "10102100004", "10102100005", "10102100005"])
                self.assertEqual(info["fieldsRead"], ["PIN"])
                self.assertIn("3435", str(info["srsAuthority"]))
                g = out[0][2]
                lon, lat = g.Centroid().GetX(), g.Centroid().GetY()
                self.assertTrue(-90 < lon < -88 and 39 < lat < 41, (lon, lat))

    def test_list_formats_read_only_configured_columns(self):
        for f in ("l.csv", "l.xlsx", "l.dbf"):
            with self.subTest(file=f):
                cfg = base_cfg(list={"file": f, "pin": "PARCEL", "owner": "OWNER", "acres": "ACRES",
                                     "source": "macon-parcels"})
                rows, stats, info = pf.read_list("t", cfg, folder=self.d)
                self.assertEqual(stats["rows"], 5)
                self.assertEqual(info["columnsRead"], ["ACRES", "OWNER", "PARCEL"])
                self.assertEqual(len(rows), 5)
                self.assertNotIn(DECOY, repr(rows))
                self.assertEqual(rows[0][0], "10102100004")
                self.assertEqual(rows[0][3], 2.07)

    def test_swapped_columns_never_treat_names_as_numbers(self):
        cfg = base_cfg(list={"file": "l.csv", "pin": "OWNER", "owner": "PARCEL", "source": "macon-parcels"})
        rows, stats, info = pf.read_list("t", cfg, folder=self.d)
        self.assertEqual(rows, [])
        self.assertEqual(stats["rows with an unusable parcel number (letters where digits belong)"], 5)
        self.assertNotIn("TEST", repr(info))

    def test_list_encoding(self):
        cfg = base_cfg(list={"file": "l1252.csv", "pin": "PARCEL", "owner": "OWNER", "source": "macon-parcels"})
        with self.assertRaisesRegex(md.PipelineError, "encoding"):
            pf.read_list("t", cfg, folder=self.d)
        cfg["list"]["encoding"] = "cp1252"
        rows, _, _ = pf.read_list("t", cfg, folder=self.d)
        self.assertEqual(rows[0][2], "TEST OWNÉR")

    def test_missing_column_names_columns_not_values(self):
        cfg = base_cfg(list={"file": "l.csv", "pin": "NOPE", "owner": "OWNER", "source": "macon-parcels"})
        with self.assertRaises(md.PipelineError) as cm:
            pf.read_list("t", cfg, folder=self.d)
        self.assertIn("MAILADDR", str(cm.exception))
        self.assertNotIn(DECOY, str(cm.exception))

    def test_wrong_frame_for_datum(self):
        cfg = base_cfg(frame="wgs84-as-is")
        with self.assertRaisesRegex(md.PipelineError, "expects WGS84"):
            pf.read_outlines("t", cfg, folder=self.d)

    def test_join(self):
        county = md.get_county("il-macon")
        try:
            md.cached_outline_path(county)
        except md.PipelineError:
            self.skipTest("the Macon County outline is not cached")
        cfg = base_cfg(pinPattern="##-##-##-###-###")
        out, _, _ = pf.read_outlines("t", cfg, folder=self.d)
        rows, _, _ = pf.read_list("t", cfg, folder=self.d)
        parcels, rep = pf.join(county, cfg, out, rows)
        by = {p["pid"]: p for p in parcels}
        self.assertEqual(rep["join"], {"matched": 2, "outlinesWithoutRow": 0, "rowsWithoutOutline": 1,
                                       "matchedButWrittenDifferently": 2, "matchedOnlyAfterRemovingLeadingZeros": 0})
        self.assertEqual(rep["outlines"]["parcelNumbersWithSeveralOutlines"], 1)
        self.assertEqual(rep["outlines"]["joinedIntoOneShape"], 1)
        self.assertEqual(rep["list"]["exactDuplicateRows"], 1)
        self.assertEqual(rep["list"]["parcelNumbersWithSeveralOwners"], 1)
        self.assertEqual(rep["samples"]["rowsWithoutOutline"], ["01-01-02-100-099"])
        self.assertEqual(by["01-01-02-100-005"]["owner"], "TEST OWNER B; TEST OWNER C")
        self.assertEqual(by["01-01-02-100-004"]["owner"], "TEST OWNER A")
        self.assertEqual(by["01-01-02-100-004"]["acres"], 2.07)
        # Two touching 300 ft squares joined into one 600 by 300 ft rectangle.
        g = by["01-01-02-100-005"]["geometry"]
        self.assertEqual(g.GetGeometryName(), "POLYGON")
        self.assertEqual(len(parcels), 3)   # two parcels and one outline with no number
        blank = [p for p in parcels if p["pid"] == ""][0]
        self.assertNotIn("acres", blank)
        self.assertEqual(blank["owner"], "")
        # 300 ft square is 2.066 acres; listed 2.07, so no acreage mismatch.
        self.assertEqual(rep["acres"]["differMoreThan10Percent"], 0)

    def test_pattern_misfits_counted_once_and_fall_back(self):
        county = md.get_county("il-macon")
        try:
            md.cached_outline_path(county)
        except md.PipelineError:
            self.skipTest("the Macon County outline is not cached")
        cfg = base_cfg(pinPattern="##-##")
        out, _, _ = pf.read_outlines("t", cfg, folder=self.d)
        rows, _, _ = pf.read_list("t", cfg, folder=self.d)
        parcels, rep = pf.join(county, cfg, out, rows)
        self.assertEqual(rep["pinPatternMisfits"], 3)
        self.assertIn("01-01-02-100-004", {p["pid"] for p in parcels})

    def test_computed_acres_when_list_has_none(self):
        county = md.get_county("il-macon")
        try:
            md.cached_outline_path(county)
        except md.PipelineError:
            self.skipTest("the Macon County outline is not cached")
        cfg = base_cfg()
        out, _, _ = pf.read_outlines("t", cfg, folder=self.d)
        parcels, rep = pf.join(county, cfg, out, [])
        p = [p for p in parcels if p["key"] == "10102100004"][0]
        self.assertAlmostEqual(p["acres"], 300 * 300 * 0.3048006096 ** 2 / pf.ACRE_M2, delta=0.01)
        self.assertEqual(rep["acres"]["computedFromOutline"], 2)
        parcels, rep = pf.join(county, cfg, out, [], compute_missing=False)
        self.assertEqual(rep["acres"]["none"], 2)


if __name__ == "__main__":
    unittest.main()

# MapApp. Copyright 2026 Play, Inc.
# Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
"""The address search key and house number rules (pipeline/README.md,
"The address search rule"). Run: python3 -I -m unittest discover -s pipeline/tests -v"""

import os
import sys
import unittest

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib"))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "checks"))
import addrnorm  # noqa: E402
import address_lookup  # noqa: E402


class KeyTest(unittest.TestCase):
    def same(self, want, *names):
        for n in names:
            self.assertEqual(addrnorm.key(n), want, n)

    def test_directions_and_types(self):
        self.same("W MAIN ST", "West Main Street", "W Main St", "w. main st", "W. MAIN ST.")

    def test_numbered_streets(self):
        self.same("N 1ST ST", "N First St", "N 1st St", "North First Street")

    def test_county_roads(self):
        self.same("CR 1200 N", "County Road 1200 North", "CR 1200 N", "Co Rd 1200 N", "CR 1200N", "cnty rd 1200 n")
        self.assertEqual(addrnorm.loose_key(addrnorm.key("1200N")), "1200")
        self.assertEqual(addrnorm.loose_key("CR 1200 N"), "1200")

    def test_highways(self):
        self.same("US 45", "US Hwy 45", "US-45", "US 45", "US Route 45", "us45")
        self.same("SR 130", "State Rte 130", "IL-130", "IL 130", "Illinois Route 130", "State Highway 130")
        self.same("I 57", "I- 57", "Interstate 57", "I57")
        self.same("US 51 BUS", "US Hwy 51 Bus", "US 51 Business")

    def test_words_that_only_look_like_routes(self):
        self.same("N ILLINOIS ST", "N Illinois St", "North Illinois Street")
        self.same("STATE ST", "State St", "State Street")

    def test_loose(self):
        self.assertEqual(addrnorm.loose_key("W MAIN ST"), "MAIN")
        self.assertEqual(addrnorm.loose_key("NORTHWOOD DR S"), "NORTHWOOD")
        self.assertEqual(addrnorm.loose_key("ST"), "ST")


class HouseTest(unittest.TestCase):
    def test_forms(self):
        self.assertEqual(addrnorm.house("1204"), ("", 1204))
        self.assertEqual(addrnorm.house("HA912"), ("HA", 912))
        self.assertEqual(addrnorm.house("1001-05"), ("1001-", 5))
        self.assertEqual(addrnorm.house("1009-1001"), ("1009-", 1001))
        self.assertIsNone(addrnorm.house("12-B"))
        self.assertEqual(addrnorm.typed_house("123A"), ("", 123))

    def test_parse(self):
        self.assertEqual(address_lookup.parse("102 N Neil St, Champaign, IL 61820"), (("", 102), ["N", "NEIL", "ST"], "61820"))
        self.assertEqual(address_lookup.parse("400 S Vine St Urbana IL 61801"), (("", 400), ["S", "VINE", "ST", "URBANA"], "61801"))
        self.assertEqual(address_lookup.parse("103 1 / 2 East Lincoln Street"), (("", 103), ["EAST", "LINCOLN", "STREET"], None))
        self.assertEqual(address_lookup.parse("2400 N"), (None, ["2400", "N"], None))
        self.assertEqual(address_lookup.parse("12 Elm St Apt 4"), (("", 12), ["ELM", "ST"], None))


class PlaceTest(unittest.TestCase):
    def test_high_to_low_bent(self):
        # Worked example 2 of pipeline/README.md.
        p = {"hf": 399, "ht": 201, "x0": -88.275818, "y0": 39.908347, "xm": -88.274139, "ym": 39.910622,
             "x1": -88.273661, "y1": 39.91324}
        x, y, t = address_lookup.place(p, 301)
        self.assertAlmostEqual(x, -88.274156, places=6)
        self.assertAlmostEqual(y, 39.910599, places=6)

    def test_ends(self):
        p = {"hf": 100, "ht": 198, "x0": 0.0, "y0": 0.0, "x1": 1.0, "y1": 0.0}
        self.assertEqual(address_lookup.place(p, 100)[0], 0.0)
        self.assertEqual(address_lookup.place(p, 198)[0], 1.0)
        self.assertEqual(address_lookup.place(dict(p, ht=100), 100)[0], 0.5)


if __name__ == "__main__":
    unittest.main()

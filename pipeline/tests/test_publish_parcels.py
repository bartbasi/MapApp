# MapApp. Copyright 2026 Play, Inc.
# Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
"""publish.py never stages parcel data, whether built from a county service
or from files a county handed over. Runs on copies in a temporary folder;
nothing is staged in data/publish/ and nothing is sent anywhere.

    python3 -I -m unittest discover -s pipeline/tests -v
"""

import json
import os
import shutil
import sys
import tempfile
import unittest

sys.dont_write_bytecode = True
PIPELINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(PIPELINE, "lib"))
sys.path.insert(0, PIPELINE)
import mapdata as md  # noqa: E402
import publish  # noqa: E402


class PublishRefusesParcels(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="publish-test-")
        self.saved = (md.BUILD, publish.PUBLISH)
        md.BUILD = os.path.join(self.tmp, "build")
        publish.PUBLISH = os.path.join(self.tmp, "publish")
        d = os.path.join(md.BUILD, "il-macon")
        os.makedirs(d)
        with open(os.path.join(d, "parcels.pmtiles"), "wb") as f:
            f.write(b"not a real archive")
        meta = {"layer": "parcels", "county": "il-macon",
                "sources": [md.source_entry("champaign-parcels-outlines", "2026-12-01")]}
        with open(os.path.join(d, "parcels.meta.json"), "w") as f:
            json.dump(meta, f)

    def tearDown(self):
        md.BUILD, publish.PUBLISH = self.saved
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_parcels_is_never_publishable(self):
        self.assertNotIn("parcels", publish.PUBLISHABLE)
        self.assertIn("parcels", publish.NEVER)

    def test_stage_refuses_the_parcels_layer_by_name(self):
        with self.assertRaisesRegex(md.PipelineError, "may not be published"):
            publish.stage("data-2026-12-02", "http://localhost/", ["parcels"])
        self.assertFalse(os.path.exists(publish.PUBLISH))

    def test_default_stage_leaves_parcels_out(self):
        # Only a parcel archive is built: the default layers find nothing.
        with self.assertRaisesRegex(md.PipelineError, "nothing to publish"):
            publish.stage("data-2026-12-02", "http://localhost/")

    def test_staged_names_are_checked(self):
        with self.assertRaisesRegex(md.PipelineError, "parcel data is never published"):
            publish.refuse_parcels(["il-champaign.parcels.pmtiles", "catalog.json"])

    def test_delivered_file_sources_are_not_for_publication(self):
        sources = md.read_json(os.path.join(PIPELINE, "sources.json"))
        for key in ("champaign-parcels-outlines", "champaign-parcels-assessment"):
            self.assertIn("not for publication", sources[key]["license"])
        meta = {"layer": "publicland", "sources": [md.source_entry("champaign-parcels-assessment", "2026-12-01")]}
        with self.assertRaisesRegex(md.PipelineError, "not for publication"):
            publish.refuse_unpublishable("il-champaign/publicland", meta)

    def test_stage_refuses_a_publishable_layer_carrying_delivered_data(self):
        # Even under a publishable layer name, an archive whose sources say
        # "not for publication" stops the staging.
        d = os.path.join(md.BUILD, "il-macon")
        shutil.copyfile(os.path.join(d, "parcels.pmtiles"), os.path.join(d, "publicland.pmtiles"))
        meta = {"layer": "publicland", "county": "il-macon",
                "sources": [md.source_entry("champaign-parcels-outlines", "2026-12-01")]}
        with open(os.path.join(d, "publicland.meta.json"), "w") as f:
            json.dump(meta, f)
        with self.assertRaisesRegex(md.PipelineError, "not for publication"):
            publish.stage("data-2026-12-02", "http://localhost/", ["publicland"])
        self.assertFalse(os.path.exists(os.path.join(publish.PUBLISH, "data-2026-12-02")))


if __name__ == "__main__":
    unittest.main()

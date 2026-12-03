# MapApp. Copyright 2026 Play, Inc.
# Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
"""Ask FEMA's own public NFHL map service what is at named points, to set
beside what the flood archive says there (pipeline/checks/flood_tiles.py).

    python3 -I pipeline/checks/flood_service.py "<name>,<lon>,<lat>" [...]

The service is the one FEMA's NFHL Viewer draws from
(https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer). It
needs no key. Three small queries per point, with no geometry returned:
layer 28 "Flood Hazard Zones", layer 3 "FIRM Panels" and layer 1 "LOMRs".
Every request is logged to data/logs/flood/requests.log.
"""

import datetime
import json
import os
import sys
import time
import urllib.parse

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "lib"))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "layers"))
import flood  # noqa: E402

SERVICE = "https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer"
LAYERS = [(28, "zone", "FLD_ZONE,ZONE_SUBTY,SFHA_TF,STATIC_BFE,V_DATUM,DFIRM_ID"),
          (3, "panel", "FIRM_PAN,EFF_DATE,PANEL_TYP"),
          (1, "map revision", "CASE_NO,EFF_DATE,STATUS")]


def query(layer, fields, lon, lat):
    params = {"geometry": f"{lon},{lat}", "geometryType": "esriGeometryPoint", "inSR": "4326",
              "spatialRel": "esriSpatialRelIntersects", "outFields": fields,
              "returnGeometry": "false", "f": "json"}
    for attempt in range(3):
        time.sleep(1 + 5 * attempt)   # one request at a time, with a pause
        status, _h, body = flood.request(f"{SERVICE}/{layer}/query?" + urllib.parse.urlencode(params))
        res = json.loads(body) if status == 200 else {}
        if status == 200 and "error" not in res:
            break
    else:
        raise SystemExit(f"FEMA service error on layer {layer}: HTTP {status} {res.get('error')}")
    out = []
    for f in res.get("features", []):
        a = dict(f["attributes"])
        if isinstance(a.get("EFF_DATE"), (int, float)):
            a["EFF_DATE"] = datetime.datetime.fromtimestamp(a["EFF_DATE"] / 1000, datetime.timezone.utc).date().isoformat()
        out.append(a)
    return out


def main(argv):
    if not argv:
        print(__doc__)
        return 2
    for spec in argv:
        name, lon, lat = spec.split(",")[:3]
        print(f"{name} ({lon}, {lat})")
        for layer, label, fields in LAYERS:
            rows = query(layer, fields, float(lon), float(lat))
            print(f"  {label}: " + ("none" if not rows else "; ".join(json.dumps(r, sort_keys=True) for r in rows)))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

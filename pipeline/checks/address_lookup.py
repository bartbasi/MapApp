# MapApp. Copyright 2026 Play, Inc.
# Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
"""Reference implementation of the app's offline address search.

It follows the rule in pipeline/README.md ("The address search rule") step
by step, reading only the 'addresses' archives, so the app's TypeScript can
be written from the rule and compared with this. Reads local files only.

    python3 -I pipeline/checks/address_lookup.py [--dir data/build-next] "<address>" ...
    python3 -I pipeline/checks/address_lookup.py --dir data/build-next --json "1401 W Green St, Urbana 61801"

Every archive found as <dir>/<county-id>/addresses.pmtiles is searched.
"""

import argparse
import json
import math
import os
import re
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib"))
import addrnorm  # noqa: E402
import vtiles  # noqa: E402

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
STATE_WORDS = {"IL", "ILLINOIS"}
UNIT_RE = re.compile(r"\s+(APT|UNIT|STE|SUITE|LOT|#)\s*[A-Z0-9-]*$")


# ------------------------------------------------------------------ data

class Index:
    """Every range and street of the given archives, each id once (step 1)."""

    def __init__(self, paths):
        self.ranges, self.streets = {}, {}
        for path in paths:
            with vtiles.Archive(path) as a:
                for z, x, y, off, length in a.entries():
                    layers = vtiles.decode_tile(a.tile_data(off, length), geometry=False)
                    for f in layers.get("ranges", {}).get("features", []):
                        self.ranges.setdefault(f["id"], f["properties"])
                    for f in layers.get("streets", {}).get("features", []):
                        self.streets.setdefault(f["id"], f["properties"])
        self.by_key, self.by_loose = {}, {}
        for fid, p in list(self.ranges.items()) + list(self.streets.items()):
            self.by_key.setdefault(p["key"], set())
            self.by_loose.setdefault(addrnorm.loose_key(p["key"]), set()).add(p["key"])
        self.ranges_by_key, self.streets_by_key = {}, {}
        for fid, p in self.ranges.items():
            self.ranges_by_key.setdefault(p["key"], []).append((fid, p))
        for fid, p in self.streets.items():
            self.streets_by_key.setdefault(p["key"], []).append((fid, p))

    @classmethod
    def from_dir(cls, d):
        paths = sorted(os.path.join(d, c, "addresses.pmtiles") for c in os.listdir(d)
                       if os.path.exists(os.path.join(d, c, "addresses.pmtiles")))
        if not paths:
            raise SystemExit(f"no addresses archives under {d}")
        return cls(paths)


# ------------------------------------------------------------------ parsing (step 2)

def parse(text):
    """(house number or None, street words, zip or None) from what a user types."""
    s = re.sub(r"\s+", " ", (text or "").upper()).strip()
    parts = [p.strip() for p in s.split(",")]
    street, rest = parts[0], " ".join(parts[1:])
    zip_code = None
    m = re.search(r"\b(\d{5})(-\d{4})?\s*$", rest) or (None if rest else re.search(r"\s(\d{5})(-\d{4})?\s*$", street))
    if m:
        zip_code = m.group(1)
        if not rest:
            street = street[:m.start()].strip()
    toks = street.split()
    while toks and toks[-1] in STATE_WORDS and not rest:
        toks.pop()
    street = UNIT_RE.sub("", " ".join(toks))
    # "103 1/2 Main St" and "103 1 / 2 Main St" sit at 103.
    street = re.sub(r"^(\S*\d)\s+1\s*/\s*2(?=\s)", r"\1", street)
    toks = street.split()
    number = None
    if len(toks) > 1 and re.search(r"\d", toks[0]):
        h = addrnorm.typed_house(toks[0])
        rest_key = addrnorm.key(" ".join(toks[1:]))
        # "2400 N" is a street name, not number 2400 on a street called "N".
        if h is not None and rest_key not in addrnorm.DIRECTION_ABBR:
            number, toks = h, toks[1:]
    return number, toks, zip_code


# ------------------------------------------------------------------ matching (steps 3 to 6)

def candidate_keys(idx, words):
    """(keys, level, words used). Exact key first, then loose key; if neither
    matches, drop the last word (a town name typed without a comma) and try
    again, keeping at least one word."""
    words = list(words)
    while words:
        k = addrnorm.key(" ".join(words))
        if k in idx.by_key:
            return [k], "exact", words
        loose = idx.by_loose.get(addrnorm.loose_key(k))
        if loose:
            return sorted(loose), "loose", words
        words = words[:-1]
    return [], None, []


def agreement(query_key, k):
    """How well a candidate key agrees with the typed key: shared words minus
    words only one side has. Used to order loose matches."""
    q, c = query_key.split(), k.split()
    return sum(1 for t in c if t in q) - sum(1 for t in c if t not in q) - sum(1 for t in q if t not in c)


def parity_ok(par, n):
    return par == "B" or (par == "O" and n % 2 == 1) or (par == "E" and n % 2 == 0)


def place(p, n):
    """Step 6: the position of number n on range p, by even spacing."""
    hf, ht = p["hf"], p["ht"]
    t = 0.5 if hf == ht else (n - hf) / (ht - hf)
    a, b = (p["x0"], p["y0"]), (p["x1"], p["y1"])
    if "xm" in p:
        m = (p["xm"], p["ym"])
        if t <= 0.5:
            u, s, e = 2 * t, a, m
        else:
            u, s, e = 2 * t - 1, m, b
    else:
        u, s, e = t, a, b
    return s[0] + (e[0] - s[0]) * u, s[1] + (e[1] - s[1]) * u, t


def lookup(idx, text):
    number, words, zip_code = parse(text)
    keys, level, used = candidate_keys(idx, words)
    qkey = addrnorm.key(" ".join(used)) if used else ""
    out = {"input": text, "number": None if number is None else "".join(map(str, number)),
           "street": qkey, "zip": zip_code, "level": level, "ignoredWords": words[len(used):], "results": []}
    if not keys:
        out["outcome"] = "no street"
        return out
    keys.sort(key=lambda k: -agreement(qkey, k))
    if level == "loose":
        best = agreement(qkey, keys[0])
        keys = [k for k in keys if agreement(qkey, k) == best]
    # Step 5: a typed ZIP code is a hard filter. Only when the street has no
    # block at all in that ZIP code are other places offered, marked so.
    in_zip = True
    if zip_code:
        has_street = any(p["zip"] == zip_code for k in keys for _, p in idx.streets_by_key.get(k, []))
        in_zip = has_street
        out["otherZip"] = not has_street

    def zip_ok(p):
        return not zip_code or not in_zip or p["zip"] == zip_code

    if number is not None:
        pre, n = number
        hits = []
        for k in keys:
            for fid, p in idx.ranges_by_key.get(k, []):
                if not zip_ok(p) or p.get("pre", "") != pre or not parity_ok(p["par"], n):
                    continue
                if min(p["hf"], p["ht"]) <= n <= max(p["hf"], p["ht"]):
                    hits.append((fid, p))
        seen = []
        for fid, p in sorted(hits, key=lambda h: (h[1]["key"], h[1]["zip"], h[1]["name"], h[0])):
            x, y, t = place(p, n)
            # Alternate names of one block place the number at the same spot: keep one.
            if any(abs(x - sx) < 1e-6 and abs(y - sy) < 1e-6 and p["zip"] == sz for sx, sy, sz in seen):
                continue
            seen.append((x, y, p["zip"]))
            out["results"].append({"kind": "range", "lon": round(x, 6), "lat": round(y, 6), "name": p["name"],
                                   "zip": p["zip"], "side": p["side"], "from": p["hf"], "to": p["ht"],
                                   "parity": p["par"], "t": round(t, 3), "id": fid})
        if out["results"]:
            towns = {r["zip"] for r in out["results"]}
            out["outcome"] = "found" if len(towns) == 1 else "found in several ZIP codes"
            if zip_code and not in_zip:
                out["outcome"] = f"street not in ZIP {zip_code}; found elsewhere"
            return out
    # Step 7: no number, or a number outside every range: the street itself.
    streets = [(f, p) for k in keys for f, p in idx.streets_by_key.get(k, []) if zip_ok(p)]
    for fid, p in sorted(streets, key=lambda s: (s[1]["zip"], s[1]["key"])):
        r = {"kind": "street", "lon": p["x"], "lat": p["y"], "name": p["name"], "zip": p["zip"],
             "extent": [p["w"], p["s"], p["e"], p["n"]], "id": fid}
        if "lo" in p:
            r["numbers"] = [p["lo"], p["hi"]]
        out["results"].append(r)
    out["outcome"] = "street only" if number is None else "number not in any range; street only"
    if zip_code and not in_zip:
        out["outcome"] = f"street not in ZIP {zip_code}; " + out["outcome"] + " elsewhere"
    return out


def meters(a, b):
    lat0 = math.radians((a[1] + b[1]) / 2)
    return math.hypot(math.radians(b[0] - a[0]) * math.cos(lat0), math.radians(b[1] - a[1])) * 6371008.8


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", default=os.path.join(REPO, "data", "build"))
    ap.add_argument("--json", action="store_true")
    ap.add_argument("address", nargs="+")
    a = ap.parse_args(argv)
    idx = Index.from_dir(a.dir)
    for text in a.address:
        r = lookup(idx, text)
        if a.json:
            print(json.dumps(r, indent=1))
            continue
        print(f"{text!r}: {r['outcome']} (street key '{r['street']}', {r['level']} match"
              + (f", ZIP {r['zip']}" if r["zip"] else "") + (f", ignored {r['ignoredWords']}" if r["ignoredWords"] else "") + ")")
        for x in r["results"]:
            if x["kind"] == "range":
                print(f"    {x['lon']:.6f}, {x['lat']:.6f}  {x['name']} {x['zip']} side {x['side']} "
                      f"{x['from']}-{x['to']} {x['parity']} t={x['t']}")
            else:
                print(f"    {x['lon']:.6f}, {x['lat']:.6f}  street {x['name']} {x['zip']} numbers {x.get('numbers')} extent {x['extent']}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

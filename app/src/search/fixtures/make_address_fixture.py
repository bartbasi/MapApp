# MapApp. Copyright 2026 Play, Inc.
# Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
"""Writes address-reference.json, the fixture that holds the app's TypeScript
address search to the Python reference (pipeline/lib/addrnorm.py and
pipeline/checks/address_lookup.py).

Run from the repository root, in WSL:

    python3 -I app/src/search/fixtures/make_address_fixture.py --dir data/build-next

(--dir data/build once the archives move there.) Reads local archives only and
makes no network request. Deterministic: the same archives give the same file.

What it records:
- keys:     typed street names -> key and loose key (addrnorm.key, loose_key)
- houses:   typed house numbers -> house() and typed_house()
- parses:   typed addresses -> parse() (number, street words, ZIP code)
- lookups:  typed addresses -> lookup() over every addresses archive in --dir,
            with the result ids and coordinates the app must reproduce.
            The first twenty are hand picked ("named"); the rest are generated
            from real street names in the archives with typed variants.
"""

import argparse
import json
import os
import random
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", "..", "..", ".."))
sys.path.insert(0, os.path.join(REPO, "pipeline", "lib"))
sys.path.insert(0, os.path.join(REPO, "pipeline", "checks"))
import addrnorm  # noqa: E402
import address_lookup  # noqa: E402

# ------------------------------------------------------------------ hand-written cases

# From pipeline/tests/test_addrnorm.py and the README's key rule.
KEY_CASES = [
    "West Main Street", "W Main St", "w. main st", "W. MAIN ST.",
    "N First St", "N 1st St", "North First Street",
    "County Road 1200 North", "CR 1200 N", "Co Rd 1200 N", "CR 1200N", "cnty rd 1200 n", "1200N",
    "US Hwy 45", "US-45", "US 45", "US Route 45", "us45",
    "State Rte 130", "IL-130", "IL 130", "Illinois Route 130", "State Highway 130",
    "I- 57", "Interstate 57", "I57",
    "US Hwy 51 Bus", "US 51 Business",
    "N Illinois St", "North Illinois Street", "State St", "State Street",
    "NORTHWOOD DR S", "ST", "Saint Marys Rd", "St. Mary's Road",
    # Edge cases of the key rule.
    "", "   ", "-", "&", "Main & Elm", "O'Neil Ave", "Café Ln", "Ñandu Ct", "Straße", "Ｍａｉｎ Ｓｔ",
    "12NE", "12 NE", "1200NW", "CR12", "IL", "IL St", "Illinois", "US", "US HWY", "Co Rd", "Co Rd N",
    "IL RTE 10", "ILLINOIS HWY 10", "STATE RTE", "Rt 10", "Route 10", "Hwy 10", "Highway 10",
    "TWP RD 30", "Township Road 30", "Co Hwy 20", "County Highway 20",
    "Twentieth St", "Twenty First St", "Fifth Ave", "Eleventh",
    "Lake Park Dr", "Park Ln", "Heights", "Ht", "Mount Zion Rd", "Fort Dr",
    "Main St E", "E Main St W", "N", "N St", "Northeast Pkwy", "SE 3rd Ave",
    "Old US 36", "Old Route 36", "Bus 51", "Interstate 72 Business",
    "100th Ave", "1ST", "a.b.c", "x\ty", "N Main", "﻿Main St",
]

LOOSE_ONLY = ["W MAIN ST", "CR 1200 N", "NORTHWOOD DR S", "ST", "N", "N ST", "N S", "CO HWY 20", "CO HWY", "TWP RD 30",
              "US 45", "SR 130", "I 57", "HWY 10", "RTE", "E MAIN ST W", "MAIN ST E", "W N ST", "N MAIN ST N", "N ST N",
              "LOOP", "MAIN LOOP N", ""]

HOUSE_CASES = [
    "1204", "HA912", "1001-05", "1009-1001", "12-B", "123A", "123 1/2", "1231/2", "123 A", "12 3", "0",
    "", " ", "A", "A1", "AB12C", "1-", "-1", "1--2", "Z600", "ha912a", "12345678901234567",
    "１２３", "١٢٣", "12½", "1/2", "N123", "123N", "123-", "12-34-56", "﻿12",
]

PARSE_CASES = [
    # test_addrnorm.py
    "102 N Neil St, Champaign, IL 61820", "400 S Vine St Urbana IL 61801", "103 1 / 2 East Lincoln Street",
    "2400 N", "12 Elm St Apt 4",
    # README worked examples
    "102 N First St, Champaign 61820", "301 US Hwy 45 61863", "301 S Chestnut St 61863",
    "2701 County Road 1200 North 61822", "2701 1200N",
    # README step 2 and 3 edge cases
    "123A Main St", "123 1/2 Main St", "123 1 / 2 Main St", "1231/2 Main St", "HA912 Main St", "1001-05 Main St",
    "12 Elm St Unit B", "12 Elm St Ste 200", "12 Elm St Suite 3", "12 Elm St Lot 7", "12 Elm St # 4", "12 Elm St #4",
    "12 Elm St#4", "12 Elm St Apt", "100 Main St IL", "100 Main St Illinois", "100 Main St IL IL", "100 Main St, IL",
    "100 Main St 61820-1234", "100 Main St, Champaign IL 61820-1234", "100 Main St, 61820", "100 Main St 618201",
    "100 Main St, Champaign", "100 Main St Champaign", "100 Main St 61820, Champaign", "100 Main St, 61820 USA",
    "100 North", "100 N", "100 NE", "100 N Main", "2400 N 61820", "N", "61820", "IL", "", "   ", ",", ", 61820",
    "Main St", "main st 61820", "4th St", "12 4th St", "0 Main St", "12-B Main St", "1009-1001 Main St",
    "12345678901234567 Main St", "１２３ Main St", "123 Main St ６１８２０", "Main St Ü61820", "Main St, Ü61820",
    "102\tN First St\n", "102\x1cN First St", "﻿102 N First St", "102  N   First   St ,  Champaign ,  61820",
    "100 Main St, Apt 4", "100 Main St Apt 4, Urbana", "a, b, c, 61820", "100, Main St", "100 -- ", "100 ---",
    "1/2 Main St", "100 1/2", "100 1/2 Main", "100 1 /2 Main", "100 1/ 2 Main", "100A 1/2 Main",
    "2701 1200N 61822", "2701 CR 1200 N, Homer, IL 61849", "1401 W Green St, Urbana 61801",
]

# Twenty searches on real data, hand picked across both counties and every outcome.
NAMED_SEARCHES = [
    "102 N First St, Champaign 61820",          # worked example 1
    "301 US Hwy 45 61863",                      # worked example 2 (bent block, high to low)
    "2701 County Road 1200 North 61822",        # worked example 3 (high to low)
    "2701 1200N",                               # loose key, two ZIP codes
    "301 S Chestnut St 61863",                  # same block under another name
    "1401 W Green St, Urbana 61801",
    "400 S Vine St Urbana IL 61801",            # town without a comma, ZIP code
    "201 W Main St Urbana",                     # town without a comma, no ZIP code
    "500 E University Ave, Champaign",
    "1 Main St",                                # several streets called Main
    "101 N Water St, Decatur, IL 62523",
    "2000 N Oakland Ave 62526",
    "250 N Main St, Decatur",
    "1200 E Eldorado St",
    "300 S Main St 62521",                      # ZIP code filter
    "99999 W Main St 61801",                    # number in no range: street only
    "Prospect Ave, Champaign 61820",            # no number: street only
    "102 N First St 62521",                     # street not in that ZIP code: found elsewhere
    "Nowhere Such Rd",                          # no street
    "100 N Neil St 61820",
]

TOWNS = ["Champaign", "Urbana", "Rantoul", "Mahomet", "Savoy", "Tolono", "Decatur", "Forsyth", "Mount Zion",
         "Maroa", "Argenta", "Blue Mound", "Fisher", "Homer", "Sidney", "Ogden"]

# Long forms for typed variants: abbreviation -> a long form the key rule maps back.
LONG = {}
for d in (addrnorm.DIRECTIONS, addrnorm.ORDINALS, addrnorm.WORDS):
    for longw, short in d.items():
        LONG.setdefault(short, []).append(longw)


def read_ranges(paths):
    import vtiles
    ranges, streets = {}, {}
    for path in paths:
        with vtiles.Archive(path) as a:
            for z, x, y, off, length in a.entries():
                layers = vtiles.decode_tile(a.tile_data(off, length), geometry=False)
                for f in layers.get("ranges", {}).get("features", []):
                    ranges.setdefault(f["id"], f["properties"])
                for f in layers.get("streets", {}).get("features", []):
                    streets.setdefault(f["id"], f["properties"])
    return ranges, streets


def typed_name(rng, name):
    """One way a person might type a street name."""
    words = name.split()
    out = []
    for w in words:
        up = w.upper().rstrip(".")
        r = rng.random()
        if up in LONG and r < 0.45:
            w = rng.choice(LONG[up]).capitalize()
        elif r < 0.55 and up in addrnorm.DIRECTION_ABBR | addrnorm.TYPES:
            w = w + "."
        out.append(w)
    s = " ".join(out)
    if out and rng.random() < 0.15:
        # drop the first word if it is a direction, or the last if it is a type (loose match)
        if words[0].upper() in addrnorm.DIRECTION_ABBR and len(words) > 1:
            s = " ".join(out[1:])
        elif words[-1].upper() in addrnorm.TYPES and len(words) > 1:
            s = " ".join(out[:-1])
    r = rng.random()
    if r < 0.3:
        s = s.lower()
    elif r < 0.4:
        s = s.upper()
    return s


def typed_number(rng, p):
    lo, hi = sorted((p["hf"], p["ht"]))
    pre = p.get("pre", "")
    r = rng.random()
    if r < 0.08:
        return None
    if r < 0.14:
        return str(hi + 1000)  # outside the range
    cand = [n for n in range(lo, hi + 1) if address_lookup.parity_ok(p["par"], n)]
    n = rng.choice(cand) if cand else lo
    s = pre + str(n)
    r = rng.random()
    if r < 0.06:
        s += "A"
    elif r < 0.1:
        s += " 1/2"
    return s


def typed_tail(rng, p, zips):
    r = rng.random()
    if r < 0.2:
        return ""
    if r < 0.32:
        return " " + p["zip"]
    if r < 0.44:
        return ", " + rng.choice(TOWNS) + " " + p["zip"]
    if r < 0.52:
        return ", " + rng.choice(TOWNS) + ", IL " + p["zip"] + "-" + str(rng.randint(1000, 9999))
    if r < 0.6:
        return ", " + rng.choice(TOWNS)
    if r < 0.66:
        return " " + rng.choice(TOWNS)              # town with no comma
    if r < 0.72:
        return " IL " + p["zip"]
    if r < 0.76:
        return " Illinois"
    if r < 0.82:
        return " " + rng.choice(zips)               # maybe a ZIP code the street is not in
    if r < 0.86:
        return " Apt " + str(rng.randint(1, 20))
    if r < 0.9:
        return " #" + str(rng.randint(1, 9))
    return ",  " + rng.choice(TOWNS).lower() + " ,il"


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", default=os.path.join(REPO, "data", "build"))
    ap.add_argument("--out", default=os.path.join(HERE, "address-reference.json"))
    ap.add_argument("--generated", type=int, default=240)
    a = ap.parse_args(argv)
    d = a.dir if os.path.isabs(a.dir) else os.path.join(REPO, a.dir)
    paths = sorted(os.path.join(d, c, "addresses.pmtiles") for c in os.listdir(d)
                   if os.path.exists(os.path.join(d, c, "addresses.pmtiles")))
    if not paths:
        raise SystemExit(f"no addresses archives under {d}")
    ranges, streets = read_ranges(paths)
    idx = address_lookup.Index(paths)
    rng = random.Random(20261203)

    # Real street names: every distinct name, a deterministic sample of them typed.
    names = sorted({p["name"] for p in ranges.values()})
    zips = sorted({p["zip"] for p in ranges.values()})
    real_names = rng.sample(names, 150)
    key_cases = KEY_CASES + real_names + [typed_name(rng, n) for n in rng.sample(names, 150)]

    by_id = sorted(ranges.items())
    generated = []
    while len(generated) < a.generated:
        fid, p = rng.choice(by_id)
        num = typed_number(rng, p)
        text = typed_name(rng, p["name"])
        if num is not None:
            text = num + " " + text
        text += typed_tail(rng, p, zips)
        if rng.random() < 0.1:
            text = "  " + text.replace(" ", "  ") + " "
        generated.append(text)

    out = {
        "about": "Expected outputs of pipeline/lib/addrnorm.py and pipeline/checks/address_lookup.py. "
                 "Regenerate in WSL from the repository root: "
                 "python3 -I app/src/search/fixtures/make_address_fixture.py --dir data/build-next",
        "archives": [os.path.relpath(p, REPO).replace(os.sep, "/") for p in paths],
        "keys": [{"in": s, "key": addrnorm.key(s), "loose": addrnorm.loose_key(addrnorm.key(s))} for s in key_cases],
        "loose": [{"in": s, "loose": addrnorm.loose_key(s)} for s in LOOSE_ONLY],
        "storedKeys": [{"name": n, "key": addrnorm.key(n)} for n in names],
        "houses": [{"in": s, "house": addrnorm.house(s), "typed": addrnorm.typed_house(s)} for s in HOUSE_CASES],
        "parses": [],
        "lookups": [],
    }
    for s in PARSE_CASES + NAMED_SEARCHES + generated:
        number, words, zip_code = address_lookup.parse(s)
        out["parses"].append({"in": s, "number": None if number is None else list(number), "words": words, "zip": zip_code})
    for i, s in enumerate(NAMED_SEARCHES + PARSE_CASES + generated):
        r = address_lookup.lookup(idx, s)
        r["named"] = i < len(NAMED_SEARCHES)
        out["lookups"].append(r)
    # One record per line, so a change to the reference shows as a readable diff.
    with open(a.out, "w", encoding="utf-8", newline="\n") as f:
        f.write("{\n")
        items = list(out.items())
        for i, (k, v) in enumerate(items):
            f.write(json.dumps(k) + ": ")
            if isinstance(v, list) and v and isinstance(v[0], dict):
                f.write("[\n" + ",\n".join(json.dumps(x, ensure_ascii=False) for x in v) + "\n]")
            else:
                f.write(json.dumps(v, ensure_ascii=False))
            f.write(",\n" if i < len(items) - 1 else "\n")
        f.write("}\n")
    outcomes = {}
    for r in out["lookups"]:
        o = r["outcome"].split(";")[0] if r["outcome"].startswith("street not in") else r["outcome"]
        outcomes[o] = outcomes.get(o, 0) + 1
    print(f"wrote {a.out}: {len(out['keys'])} keys, {len(out['houses'])} houses, {len(out['parses'])} parses, "
          f"{len(out['lookups'])} lookups; outcomes {outcomes}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

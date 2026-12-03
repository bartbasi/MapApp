# MapApp. Copyright 2026 Play, Inc.
# Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
"""Street name and house number normalisation for the address search.

The 'addresses' layer stores, for every street name, the key this module
makes from it. The app makes the same key from what the user types and
compares keys. pipeline/README.md ("The address search rule") states the same
rule in words for the app's TypeScript; the two must stay in step. Any change
here is a change to the archive contract.

    key("West Main Street") == key("W Main St") == key("w. main st") == "W MAIN ST"
"""

import re
import unicodedata

# Direction words, written the way the Census Bureau writes them.
DIRECTIONS = {
    "NORTH": "N", "SOUTH": "S", "EAST": "E", "WEST": "W",
    "NORTHEAST": "NE", "NORTHWEST": "NW", "SOUTHEAST": "SE", "SOUTHWEST": "SW",
}
DIRECTION_ABBR = {"N", "S", "E", "W", "NE", "NW", "SE", "SW"}

# Street types and common words, to the abbreviation of USPS Publication 28,
# appendix C1, which is the form the Census Bureau uses in FULLNAME. Applied
# to every word, wherever it stands, on both sides of the comparison, so a
# word that is part of a name ("Lake Park Dr") becomes the same key whichever
# way it is typed.
WORDS = {
    "ALLEY": "ALY", "ALLEE": "ALY", "ALLY": "ALY",
    "AVENUE": "AVE", "AV": "AVE", "AVEN": "AVE", "AVENU": "AVE", "AVN": "AVE", "AVNUE": "AVE",
    "BOULEVARD": "BLVD", "BOUL": "BLVD", "BOULV": "BLVD",
    "BUSINESS": "BUS",
    "CENTER": "CTR", "CENTRE": "CTR",
    "CIRCLE": "CIR", "CIRC": "CIR", "CIRCL": "CIR", "CRCL": "CIR", "CRCLE": "CIR",
    "COURT": "CT", "CRT": "CT",
    "COVE": "CV",
    "CREEK": "CRK",
    "CROSSING": "XING", "CRSSNG": "XING",
    "DRIVE": "DR", "DRIV": "DR", "DRV": "DR",
    "ESTATES": "ESTS",
    "EXPRESSWAY": "EXPY", "EXPR": "EXPY", "EXPRESS": "EXPY", "EXPW": "EXPY",
    "EXTENSION": "EXT",
    "FORT": "FT",
    "GLEN": "GLN",
    "GROVE": "GRV", "GROV": "GRV",
    "HEIGHTS": "HTS", "HT": "HTS",
    "HIGHWAY": "HWY", "HIGHWY": "HWY", "HIWAY": "HWY", "HIWY": "HWY", "HWAY": "HWY",
    "HILL": "HL",
    "HOLLOW": "HOLW",
    "LAKE": "LK",
    "LANE": "LN",
    "MEADOW": "MDW", "MEADOWS": "MDWS",
    "MOUNT": "MT",
    "PARKWAY": "PKWY", "PARKWY": "PKWY", "PKWAY": "PKWY", "PKY": "PKWY",
    "PLACE": "PL",
    "PLAZA": "PLZ", "PLZA": "PLZ",
    "POINT": "PT",
    "RIDGE": "RDG",
    "ROAD": "RD",
    "ROUTE": "RTE", "RT": "RTE",
    "SAINT": "ST",
    "SQUARE": "SQ", "SQR": "SQ", "SQRE": "SQ", "SQU": "SQ",
    "STREET": "ST", "STR": "ST", "STRT": "ST",
    "TERRACE": "TER", "TERR": "TER",
    "TOWNSHIP": "TWP",
    "TRACE": "TRCE",
    "TRAIL": "TRL", "TRAILS": "TRL", "TRLS": "TRL",
    "VIEW": "VW",
    "VILLAGE": "VLG",
    "COUNTY": "CO", "CNTY": "CO",
    "INTERSTATE": "I",
}

# Ordinal words to numbers: "First" and "1st" are the same street.
ORDINALS = {
    "FIRST": "1ST", "SECOND": "2ND", "THIRD": "3RD", "FOURTH": "4TH", "FIFTH": "5TH",
    "SIXTH": "6TH", "SEVENTH": "7TH", "EIGHTH": "8TH", "NINTH": "9TH", "TENTH": "10TH",
    "ELEVENTH": "11TH", "TWELFTH": "12TH", "THIRTEENTH": "13TH", "FOURTEENTH": "14TH",
    "FIFTEENTH": "15TH", "SIXTEENTH": "16TH", "SEVENTEENTH": "17TH", "EIGHTEENTH": "18TH",
    "NINETEENTH": "19TH", "TWENTIETH": "20TH",
}

# Word groups that name one kind of road, after the word step above, each
# only when a number follows ("Illinois St" and "State St" stay as they are).
# The Census writes "Co Rd 1200 N", "State Rte 10", "US Hwy 45", "I- 57".
PHRASES = [
    (("CO", "RD"), "CR"),
    (("US", "HWY"), "US"), (("US", "RTE"), "US"),
    (("STATE", "RTE"), "SR"), (("STATE", "HWY"), "SR"),
    (("IL", "RTE"), "SR"), (("IL", "HWY"), "SR"), (("ILLINOIS", "RTE"), "SR"), (("ILLINOIS", "HWY"), "SR"),
    (("IL",), "SR"), (("ILLINOIS",), "SR"),
]

# Street type abbreviations a key may end with (before a direction). Only
# these are dropped by the loose key.
TYPES = {
    "ALY", "AVE", "BLVD", "CIR", "CT", "CV", "DR", "EXPY", "HWY", "LN", "LOOP", "PKWY", "PL", "PLZ",
    "RD", "RTE", "ST", "TER", "TRL", "TRCE", "WAY", "XING", "PATH", "PIKE", "RUN", "SQ", "PASS", "ROW",
}
# Road designators a key may start with. Only these are dropped by the loose key.
PRETYPES = [("CO", "HWY"), ("TWP", "HWY"), ("TWP", "RD"), ("CR",), ("US",), ("SR",), ("I",), ("HWY",), ("RTE",)]


def _tokens(text):
    s = unicodedata.normalize("NFKD", text or "").encode("ascii", "ignore").decode("ascii").upper()
    s = s.replace("&", " AND ")
    s = re.sub(r"[.']", "", s)
    s = re.sub(r"[^A-Z0-9]+", " ", s)
    out = []
    for t in s.split():
        # "1200N" -> "1200 N"; "I57", "US45", "CR12" -> "I 57", "US 45", "CR 12".
        m = re.fullmatch(r"(\d+)(N|S|E|W|NE|NW|SE|SW)", t)
        if m:
            out += [m.group(1), m.group(2)]
            continue
        m = re.fullmatch(r"(I|US|SR|IL|CR)(\d+)", t)
        if m:
            out += [m.group(1), m.group(2)]
            continue
        out.append(t)
    return out


def key(name):
    """The matching key of a street name: upper case, punctuation removed,
    directions, street types and ordinals in one abbreviated form."""
    toks = []
    for t in _tokens(name):
        t = DIRECTIONS.get(t, t)
        t = ORDINALS.get(t, t)
        t = WORDS.get(t, t)
        toks.append(t)
    out = []
    i = 0
    while i < len(toks):
        for words, repl in PHRASES:
            after = toks[i + len(words)] if i + len(words) < len(toks) else ""
            if tuple(toks[i:i + len(words)]) == words and after.isdigit():
                out.append(repl)
                i += len(words)
                break
        else:
            out.append(toks[i])
            i += 1
    return " ".join(out)


def loose_key(k):
    """A key with its leading and trailing direction, trailing street type and
    leading road designator removed, never down to nothing:
    'W MAIN ST' -> 'MAIN', 'CR 1200 N' -> '1200', 'NORTHWOOD DR S' -> 'NORTHWOOD'."""
    t = k.split()
    if len(t) > 1 and t[0] in DIRECTION_ABBR:
        t = t[1:]
    if len(t) > 1 and t[-1] in DIRECTION_ABBR:
        t = t[:-1]
    if len(t) > 1 and t[-1] in TYPES:
        t = t[:-1]
    if len(t) > 1 and t[-1] in DIRECTION_ABBR:
        t = t[:-1]
    for p in PRETYPES:
        if len(t) > len(p) and tuple(t[:len(p)]) == p:
            t = t[len(p):]
            break
    return " ".join(t)


HOUSE_RE = re.compile(r"([A-Z]*|\d+-)(\d+)")


def house(text):
    """Split a house number into (prefix, number): '1204' -> ('', 1204),
    'HA912' -> ('HA', 912), '1001-05' -> ('1001-', 5). None if it is not
    one of these forms. Used for the Census range ends and for what the
    user types (where a trailing letter or fraction is dropped first)."""
    s = re.sub(r"\s+", "", (text or "").upper())
    m = HOUSE_RE.fullmatch(s)
    if not m:
        return None
    return m.group(1), int(m.group(2))


def typed_house(text):
    """A typed house number: as house(), after dropping a trailing unit letter
    or '1/2' ('123A' and '123 1/2' sit at 123)."""
    s = re.sub(r"\s+", "", (text or "").upper())
    s = re.sub(r"(\d)(1/2|[A-Z])$", r"\1", s)
    return house(s)

// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The matching key of a street name and the house number rule, ported from
// pipeline/lib/addrnorm.py. The `addresses` archives store the key the
// pipeline made from each Census street name; the app makes the same key
// from what the user types and compares keys (pipeline/README.md, "The
// address search rule", steps 3 to 5). The two must agree on every input:
// fixtures/address-reference.json holds the Python's answers and
// address-key.test.ts checks this file against them.
//
//   streetKey('West Main Street') === streetKey('w. main st') === 'W MAIN ST'

/** Direction words, written the way the Census Bureau writes them. */
export const DIRECTIONS: Readonly<Record<string, string>> = {
  NORTH: 'N', SOUTH: 'S', EAST: 'E', WEST: 'W',
  NORTHEAST: 'NE', NORTHWEST: 'NW', SOUTHEAST: 'SE', SOUTHWEST: 'SW',
};

export const DIRECTION_ABBR: ReadonlySet<string> = new Set(['N', 'S', 'E', 'W', 'NE', 'NW', 'SE', 'SW']);

/**
 * Street types and common words, to the USPS Publication 28 abbreviation the
 * Census uses. Applied to every word wherever it stands, on both sides.
 */
export const WORDS: Readonly<Record<string, string>> = {
  ALLEY: 'ALY', ALLEE: 'ALY', ALLY: 'ALY',
  AVENUE: 'AVE', AV: 'AVE', AVEN: 'AVE', AVENU: 'AVE', AVN: 'AVE', AVNUE: 'AVE',
  BOULEVARD: 'BLVD', BOUL: 'BLVD', BOULV: 'BLVD',
  BUSINESS: 'BUS',
  CENTER: 'CTR', CENTRE: 'CTR',
  CIRCLE: 'CIR', CIRC: 'CIR', CIRCL: 'CIR', CRCL: 'CIR', CRCLE: 'CIR',
  COURT: 'CT', CRT: 'CT',
  COVE: 'CV',
  CREEK: 'CRK',
  CROSSING: 'XING', CRSSNG: 'XING',
  DRIVE: 'DR', DRIV: 'DR', DRV: 'DR',
  ESTATES: 'ESTS',
  EXPRESSWAY: 'EXPY', EXPR: 'EXPY', EXPRESS: 'EXPY', EXPW: 'EXPY',
  EXTENSION: 'EXT',
  FORT: 'FT',
  GLEN: 'GLN',
  GROVE: 'GRV', GROV: 'GRV',
  HEIGHTS: 'HTS', HT: 'HTS',
  HIGHWAY: 'HWY', HIGHWY: 'HWY', HIWAY: 'HWY', HIWY: 'HWY', HWAY: 'HWY',
  HILL: 'HL',
  HOLLOW: 'HOLW',
  LAKE: 'LK',
  LANE: 'LN',
  MEADOW: 'MDW', MEADOWS: 'MDWS',
  MOUNT: 'MT',
  PARKWAY: 'PKWY', PARKWY: 'PKWY', PKWAY: 'PKWY', PKY: 'PKWY',
  PLACE: 'PL',
  PLAZA: 'PLZ', PLZA: 'PLZ',
  POINT: 'PT',
  RIDGE: 'RDG',
  ROAD: 'RD',
  ROUTE: 'RTE', RT: 'RTE',
  SAINT: 'ST',
  SQUARE: 'SQ', SQR: 'SQ', SQRE: 'SQ', SQU: 'SQ',
  STREET: 'ST', STR: 'ST', STRT: 'ST',
  TERRACE: 'TER', TERR: 'TER',
  TOWNSHIP: 'TWP',
  TRACE: 'TRCE',
  TRAIL: 'TRL', TRAILS: 'TRL', TRLS: 'TRL',
  VIEW: 'VW',
  VILLAGE: 'VLG',
  COUNTY: 'CO', CNTY: 'CO',
  INTERSTATE: 'I',
};

/** Ordinal words to numbers: "First" and "1st" are the same street. */
export const ORDINALS: Readonly<Record<string, string>> = {
  FIRST: '1ST', SECOND: '2ND', THIRD: '3RD', FOURTH: '4TH', FIFTH: '5TH',
  SIXTH: '6TH', SEVENTH: '7TH', EIGHTH: '8TH', NINTH: '9TH', TENTH: '10TH',
  ELEVENTH: '11TH', TWELFTH: '12TH', THIRTEENTH: '13TH', FOURTEENTH: '14TH',
  FIFTEENTH: '15TH', SIXTEENTH: '16TH', SEVENTEENTH: '17TH', EIGHTEENTH: '18TH',
  NINETEENTH: '19TH', TWENTIETH: '20TH',
};

/** Word groups that name one kind of road, each only when a number follows. In order. */
const PHRASES: readonly (readonly [readonly string[], string])[] = [
  [['CO', 'RD'], 'CR'],
  [['US', 'HWY'], 'US'], [['US', 'RTE'], 'US'],
  [['STATE', 'RTE'], 'SR'], [['STATE', 'HWY'], 'SR'],
  [['IL', 'RTE'], 'SR'], [['IL', 'HWY'], 'SR'], [['ILLINOIS', 'RTE'], 'SR'], [['ILLINOIS', 'HWY'], 'SR'],
  [['IL'], 'SR'], [['ILLINOIS'], 'SR'],
];

/** Street type abbreviations a key may end with (before a direction). Only these are dropped by the loose key. */
export const TYPES: ReadonlySet<string> = new Set([
  'ALY', 'AVE', 'BLVD', 'CIR', 'CT', 'CV', 'DR', 'EXPY', 'HWY', 'LN', 'LOOP', 'PKWY', 'PL', 'PLZ',
  'RD', 'RTE', 'ST', 'TER', 'TRL', 'TRCE', 'WAY', 'XING', 'PATH', 'PIKE', 'RUN', 'SQ', 'PASS', 'ROW',
]);

/** Road designators a key may start with. Only these are dropped by the loose key. In order. */
export const PRETYPES: readonly (readonly string[])[] = [['CO', 'HWY'], ['TWP', 'HWY'], ['TWP', 'RD'], ['CR'], ['US'], ['SR'], ['I'], ['HWY'], ['RTE']];

const lookup = (table: Readonly<Record<string, string>>, w: string): string => (Object.hasOwn(table, w) ? table[w]! : w);

/** One word as the key writes it: direction, then ordinal, then word table, as addrnorm.key does. */
export function shortWord(w: string): string {
  return lookup(WORDS, lookup(ORDINALS, lookup(DIRECTIONS, w)));
}

/** The words of a name before the tables: accents gone, upper case, punctuation to spaces, joined numbers split. */
export function keyTokens(text: string): string[] {
  const s = text
    .normalize('NFKD')
    .replace(/[^\x00-\x7f]/g, '')
    .toUpperCase()
    .replace(/&/g, ' AND ')
    .replace(/[.']/g, '')
    .replace(/[^A-Z0-9]+/g, ' ');
  const out: string[] = [];
  for (const t of s.split(' ')) {
    if (t === '') continue;
    // "1200N" -> "1200 N"; "I57", "US45", "CR12" -> "I 57", "US 45", "CR 12".
    const m = /^(\d+)(N|S|E|W|NE|NW|SE|SW)$/.exec(t) ?? /^(I|US|SR|IL|CR)(\d+)$/.exec(t);
    if (m) out.push(m[1]!, m[2]!);
    else out.push(t);
  }
  return out;
}

const isDigits = (s: string | undefined): boolean => s !== undefined && /^[0-9]+$/.test(s);

/** The matching key of a street name (README step 4). */
export function streetKey(name: string): string {
  const toks = keyTokens(name).map(shortWord);
  const out: string[] = [];
  let i = 0;
  while (i < toks.length) {
    let matched = false;
    for (const [words, repl] of PHRASES) {
      if (words.every((w, j) => toks[i + j] === w) && isDigits(toks[i + words.length])) {
        out.push(repl);
        i += words.length;
        matched = true;
        break;
      }
    }
    if (!matched) out.push(toks[i++]!);
  }
  return out.join(' ');
}

/**
 * A key with its leading and trailing direction, trailing street type and
 * leading road designator removed, never down to nothing (README step 5):
 * 'W MAIN ST' -> 'MAIN', 'CR 1200 N' -> '1200'.
 */
export function looseKey(key: string): string {
  // Python's str.split() with no argument: runs of whitespace, no empty words.
  let t = key.split(' ').filter((w) => w !== '');
  if (t.length > 1 && DIRECTION_ABBR.has(t[0]!)) t = t.slice(1);
  if (t.length > 1 && DIRECTION_ABBR.has(t[t.length - 1]!)) t = t.slice(0, -1);
  if (t.length > 1 && TYPES.has(t[t.length - 1]!)) t = t.slice(0, -1);
  if (t.length > 1 && DIRECTION_ABBR.has(t[t.length - 1]!)) t = t.slice(0, -1);
  for (const p of PRETYPES) {
    if (t.length > p.length && p.every((w, j) => t[j] === w)) {
      t = t.slice(p.length);
      break;
    }
  }
  return t.join(' ');
}

// ------------------------------------------------------------------ house numbers

/**
 * Python's whitespace (str.isspace), which the reference's \s and split()
 * use. JavaScript's \s differs: it lacks U+001C to U+001F and U+0085 and adds
 * U+FEFF. Written out so the two agree.
 */
export const PY_SPACE = '\\t\\n\\v\\f\\r \\x1c-\\x1f\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000';

/** Python's \d on text: any Unicode decimal digit. */
export const PY_DIGIT = '\\p{Nd}';

const SPACES_RE = new RegExp(`[${PY_SPACE}]+`, 'gu');
const DIGIT_RE = new RegExp(PY_DIGIT, 'u');
const HOUSE_RE = new RegExp(`^([A-Z]*|${PY_DIGIT}+-)(${PY_DIGIT}+)$`, 'u');
const TYPED_TAIL_RE = new RegExp(`(${PY_DIGIT})(1/2|[A-Z])$`, 'u');

/** True when the text holds a digit, as Python's re.search(r"\d", text) finds one. */
export function hasDigit(text: string): boolean {
  return DIGIT_RE.test(text);
}

/**
 * The value of a string of Unicode decimal digits, as Python's int() reads
 * it. Every run of decimal digits in Unicode starts at a zero, so a digit's
 * value is its distance from the start of its run, modulo 10.
 */
export function decimalValue(digits: string): number {
  let ascii = '';
  for (const ch of digits) {
    const cp = ch.codePointAt(0)!;
    if (cp >= 0x30 && cp <= 0x39) {
      ascii += ch;
      continue;
    }
    let start = cp;
    while (DIGIT_RE.test(String.fromCodePoint(start - 1))) start--;
    ascii += String((cp - start) % 10);
  }
  return Number(ascii);
}

/** A house number split into the text before it and its trailing digits. */
export interface HouseNumber {
  /** Letters (`HA` in `HA912`) or digits and a hyphen (`1001-` in `1001-05`), or empty. */
  prefix: string;
  number: number;
}

/** Splits a house number: '1204' -> ('', 1204), 'HA912' -> ('HA', 912), '1001-05' -> ('1001-', 5). Null if it is none of these forms. */
export function parseHouse(text: string): HouseNumber | null {
  const s = text.toUpperCase().replace(SPACES_RE, '');
  const m = HOUSE_RE.exec(s);
  if (!m) return null;
  return { prefix: m[1]!, number: decimalValue(m[2]!) };
}

/** A typed house number: as parseHouse, after dropping a trailing unit letter or '1/2' ('123A' and '123 1/2' sit at 123). */
export function parseTypedHouse(text: string): HouseNumber | null {
  const s = text.toUpperCase().replace(SPACES_RE, '').replace(TYPED_TAIL_RE, '$1');
  return parseHouse(s);
}

// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What the user typed, split into house number, street words and ZIP code
// (pipeline/README.md, "The address search rule", step 2). A port of parse()
// in pipeline/checks/address_lookup.py, checked against it by
// fixtures/address-reference.json. The regular expressions spell out
// Python's whitespace and digits (address-key.ts) so the two agree on every
// input, not only on plain ASCII.

import { DIRECTION_ABBR, PY_DIGIT, PY_SPACE, hasDigit, parseTypedHouse, streetKey, type HouseNumber } from './address-key';

const WS = `[${PY_SPACE}]`;
const NOT_WS = `[^${PY_SPACE}]`;
const WORD_CHAR = '[\\p{L}\\p{N}_]';

const SPACES_RE = new RegExp(`${WS}+`, 'gu');
/** A ZIP code at the end of the text after the first comma. \b before it, in Python's Unicode sense. */
const ZIP_AFTER_COMMA_RE = new RegExp(`(?<!${WORD_CHAR})(${PY_DIGIT}{5})(-${PY_DIGIT}{4})?${WS}*$`, 'u');
/** A ZIP code at the end of the street when there is no comma: a space before it. */
const ZIP_AT_END_RE = new RegExp(`${WS}(${PY_DIGIT}{5})(-${PY_DIGIT}{4})?${WS}*$`, 'u');
const UNIT_RE = new RegExp(`${WS}+(APT|UNIT|STE|SUITE|LOT|#)${WS}*[A-Z0-9-]*$`, 'u');
const HALF_RE = new RegExp(`^(${NOT_WS}*${PY_DIGIT})${WS}+1${WS}*/${WS}*2(?=${WS})`, 'u');
const STATE_WORDS: ReadonlySet<string> = new Set(['IL', 'ILLINOIS']);

/** What a typed address says. */
export interface ParsedAddress {
  /** The house number, or null when none was typed. */
  house: HouseNumber | null;
  /** The house number as typed (spaces removed, upper case), for display: '123A', '1001-05'. Empty when none. */
  houseText: string;
  /** The street words, upper case, as typed. May hold a town name typed without a comma. */
  words: string[];
  /** The five-digit ZIP code, or null. */
  zip: string | null;
}

/** Python's str.strip() after whitespace has been collapsed to single spaces. */
const strip = (s: string): string => s.replace(/^ +| +$/g, '');
/** Python's str.split() after whitespace has been collapsed to single spaces. */
const words = (s: string): string[] => s.split(' ').filter((w) => w !== '');

/** Splits typed text into house number, street words and ZIP code (README step 2). */
export function parseAddress(text: string): ParsedAddress {
  const s = strip(text.toUpperCase().replace(SPACES_RE, ' '));
  const parts = s.split(',').map(strip);
  let street = parts[0]!;
  const rest = parts.slice(1).join(' ');
  let zip: string | null = null;
  const m = ZIP_AFTER_COMMA_RE.exec(rest) ?? (rest ? null : ZIP_AT_END_RE.exec(street));
  if (m) {
    zip = m[1]!;
    if (!rest) street = strip(street.slice(0, m.index));
  }
  let toks = words(street);
  while (toks.length > 0 && STATE_WORDS.has(toks[toks.length - 1]!) && !rest) toks.pop();
  street = toks.join(' ').replace(UNIT_RE, '');
  // "103 1/2 Main St" and "103 1 / 2 Main St" sit at 103.
  const halfMatch = HALF_RE.exec(street);
  if (halfMatch) street = halfMatch[1]! + street.slice(halfMatch[0].length);
  toks = words(street);
  let house: HouseNumber | null = null;
  let houseText = '';
  if (toks.length > 1 && hasDigit(toks[0]!)) {
    const h = parseTypedHouse(toks[0]!);
    // "2400 N" is a street name, not number 2400 on a street called "N".
    if (h !== null && !DIRECTION_ABBR.has(streetKey(toks.slice(1).join(' ')))) {
      house = h;
      houseText = toks[0]! + (halfMatch ? ' 1/2' : '');
      toks = toks.slice(1);
    }
  }
  return { house, houseText, words: toks, zip };
}

// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The offline address search (pipeline/README.md, "The address search rule",
// steps 6 to 10; D39). It follows lookup() in
// pipeline/checks/address_lookup.py step by step: the same street keys, the
// same hits, the same placement and the same choice among duplicates, so
// real-addresses.test.ts can hold the two to 1e-6 degrees. What it adds is
// for the screens: results ordered by distance from the map's centre, a cap
// on their number, and each result's line and note in plain words.

import { groundDistanceM } from '../geo/ground';
import { looseKey, streetKey } from './address-key';
import { compareText, type AddressIndex, type AddressSourceInfo, type RangeRecord } from './address-index';
import { parseAddress, type ParsedAddress } from './address-parse';
import { placeOnRange, rangeHolds } from './placement';
import { resultLine, resultNote, searchHeadline, type SearchOutcome } from './wording';

export type { SearchOutcome } from './wording';

/** [longitude, latitude] in degrees. */
export type LngLatPair = [number, number];

/** West, south, east, north in degrees. */
export type Box = [number, number, number, number];

/**
 * - number-on-block: the typed number placed on its block;
 * - street-only: the street as a whole (no number typed, or no block holds it);
 * - found-elsewhere: the street is not in the typed ZIP code, and this is the
 *   same street name in another; `placement` says which of the two above it is.
 */
export type ResultKind = 'number-on-block' | 'street-only' | 'found-elsewhere';

/** What to show beside the spot. */
export type ResultExtent =
  | { kind: 'block'; from: LngLatPair; to: LngLatPair; /** The bent block's halfway point, when it has one. */ via?: LngLatPair }
  | { kind: 'street'; bounds: Box };

export interface AddressResult {
  kind: ResultKind;
  /** 'block' when placed on a block by its number, 'street' when it is the street's own middle. */
  placement: 'block' | 'street';
  /** "About 102 N 1st St, 61820" or "N 1st St, 61820". */
  line: string;
  /** Why the spot is approximate, in plain sentences. */
  note: string;
  /** The street name as the address data writes it. */
  streetName: string;
  zip: string;
  /** The spot to go to. */
  position: LngLatPair;
  /** The block's two ends, or the street's extent. */
  extent: ResultExtent;
  /** A box holding the extent and the spot, ready for the map to fit. */
  bounds: Box;
  /** The archive the result came from. */
  source: AddressSourceInfo;
  /** Ground distance from the `near` point, in meters, or null when none was given. */
  distanceM: number | null;
  /** For a street: the lowest and highest numbers listed for it, when known. */
  numberSpan?: [number, number];
  /** The feature id in the address data (stable across builds), for list keys and tests. */
  id: number;
}

export interface AddressSearchResponse {
  /** What was typed. */
  text: string;
  parsed: ParsedAddress;
  /** The key of the street words used, or empty when no street was found. */
  streetKey: string;
  /** How the street was found: by its exact key, by the loose key, or not at all. */
  match: 'exact' | 'loose' | null;
  /** Typed words left out to find the street (a town name typed without a comma). */
  ignoredWords: string[];
  outcome: SearchOutcome;
  /** The typed ZIP code, when the street is not in it and the results are from other ZIP codes. */
  notInZip: string | null;
  /** The results, nearest first when `near` was given, at most `limit`. */
  results: AddressResult[];
  /** How many results there were before the cap. */
  total: number;
  /** The line above the results, in plain words. */
  headline: string;
}

export interface SearchOptions {
  /** The map's centre: results are ordered nearest first from it. */
  near?: LngLatPair;
  /** The most results returned. Default 10. */
  limit?: number;
}

export const DEFAULT_RESULT_LIMIT = 10;

/** Street keys for the typed words: exact, else loose, else with the last word dropped (README step 6). */
export function candidateKeys(index: AddressIndex, words: readonly string[]): { keys: string[]; level: 'exact' | 'loose' | null; used: string[] } {
  let w = [...words];
  while (w.length > 0) {
    const k = streetKey(w.join(' '));
    if (index.hasKey(k)) return { keys: [k], level: 'exact', used: w };
    const loose = index.keysWithLoose(looseKey(k));
    if (loose.length > 0) return { keys: [...loose], level: 'loose', used: w };
    w = w.slice(0, -1);
  }
  return { keys: [], level: null, used: [] };
}

/** How well a candidate key agrees with the typed key: shared words minus words only one side has. */
export function agreement(queryKey: string, key: string): number {
  const q = queryKey.split(' ').filter(Boolean);
  const c = key.split(' ').filter(Boolean);
  return c.filter((t) => q.includes(t)).length - c.filter((t) => !q.includes(t)).length - q.filter((t) => !c.includes(t)).length;
}

function boxOf(points: readonly LngLatPair[]): Box {
  const b: Box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points) {
    b[0] = Math.min(b[0], x);
    b[1] = Math.min(b[1], y);
    b[2] = Math.max(b[2], x);
    b[3] = Math.max(b[3], y);
  }
  return b;
}

/** Python's order for tuples of (text, text, text, number). */
function compareHits(a: RangeRecord, b: RangeRecord): number {
  return compareText(a.key, b.key) || compareText(a.zip, b.zip) || compareText(a.name, b.name) || a.id - b.id;
}

/** Searches for typed text (README steps 2 and 6 to 10). */
export function searchAddress(index: AddressIndex, text: string, options: SearchOptions = {}): AddressSearchResponse {
  const parsed = parseAddress(text);
  const limit = options.limit ?? DEFAULT_RESULT_LIMIT;
  const base = { text, parsed, streetKey: '', match: null, ignoredWords: [] as string[], notInZip: null, results: [], total: 0 };
  if (index.empty) return finish({ ...base, outcome: 'no-data' });

  const { keys: found, level, used } = candidateKeys(index, parsed.words);
  const qkey = used.length > 0 ? streetKey(used.join(' ')) : '';
  const ignoredWords = parsed.words.slice(used.length);
  if (found.length === 0) return finish({ ...base, ignoredWords, outcome: 'no-street' });

  // A stable sort, best agreement first; a loose match keeps only the best.
  let keys = [...found].sort((a, b) => agreement(qkey, b) - agreement(qkey, a));
  if (level === 'loose') {
    const best = agreement(qkey, keys[0]!);
    keys = keys.filter((k) => agreement(qkey, k) === best);
  }

  // Step 7: a typed ZIP code is a hard filter, unless the street has no
  // street point at all in it; then the other places are offered, marked so.
  const zip = parsed.zip;
  let inZip = true;
  if (zip !== null) inZip = keys.some((k) => Array.from(index.streetsOf(k)).some((i) => index.streetZip(i) === zip));
  const zipOk = (z: string): boolean => zip === null || !inZip || z === zip;
  const notInZip = zip !== null && !inZip ? zip : null;
  const head = { text, parsed, streetKey: qkey, match: level, ignoredWords, notInZip };
  const near = options.near;
  const distance = (p: LngLatPair): number | null => (near ? groundDistanceM(near, p) : null);

  // Step 8: the ranges that hold the number, placed (step 9), each spot once per ZIP code.
  if (parsed.house !== null) {
    const { prefix, number: n } = parsed.house;
    const hits: RangeRecord[] = [];
    for (const k of keys) {
      for (const i of index.rangesOf(k)) {
        const r = index.range(i);
        if (zipOk(r.zip) && rangeHolds(r, prefix, n)) hits.push(r);
      }
    }
    hits.sort(compareHits);
    const results: AddressResult[] = [];
    const seen: { x: number; y: number; zip: string }[] = [];
    for (const r of hits) {
      const { lng, lat } = placeOnRange(r, n);
      // Another name of the same block places the number at the same spot: keep one.
      if (seen.some((s) => Math.abs(lng - s.x) < 1e-6 && Math.abs(lat - s.y) < 1e-6 && s.zip === r.zip)) continue;
      seen.push({ x: lng, y: lat, zip: r.zip });
      const from: LngLatPair = [r.x0, r.y0];
      const to: LngLatPair = [r.x1, r.y1];
      const via: LngLatPair | undefined = r.xm !== undefined && r.ym !== undefined ? [r.xm, r.ym] : undefined;
      const position: LngLatPair = [lng, lat];
      results.push({
        kind: notInZip ? 'found-elsewhere' : 'number-on-block',
        placement: 'block',
        line: resultLine('block', parsed.houseText, r.name, r.zip),
        note: resultNote({ placement: 'block', houseText: parsed.houseText, notInZip, zip: r.zip }),
        streetName: r.name,
        zip: r.zip,
        position,
        extent: via ? { kind: 'block', from, to, via } : { kind: 'block', from, to },
        bounds: boxOf(via ? [from, to, via, position] : [from, to, position]),
        source: index.sources[r.source]!,
        distanceM: distance(position),
        id: r.id,
      });
    }
    if (results.length > 0) {
      const zips = new Set(results.map((r) => r.zip));
      return finish({ ...head, outcome: zips.size === 1 ? 'found' : 'found-in-several-zips', results }, near, limit);
    }
  }

  // Step 10: no number, or no block holds it: the street itself.
  const streets = keys
    .flatMap((k) => Array.from(index.streetsOf(k), (i) => index.street(i)))
    .filter((s) => zipOk(s.zip))
    .sort((a, b) => compareText(a.zip, b.zip) || compareText(a.key, b.key));
  const results: AddressResult[] = streets.map((s) => {
    const position: LngLatPair = [s.x, s.y];
    const bounds: Box = [s.w, s.s, s.e, s.n];
    const r: AddressResult = {
      kind: notInZip ? 'found-elsewhere' : 'street-only',
      placement: 'street',
      line: resultLine('street', '', s.name, s.zip),
      note: resultNote({ placement: 'street', houseText: parsed.houseText, notInZip, zip: s.zip, ...(s.lo !== undefined ? { lo: s.lo, hi: s.hi } : {}) }),
      streetName: s.name,
      zip: s.zip,
      position,
      extent: { kind: 'street', bounds },
      bounds: boxOf([position, [s.w, s.s], [s.e, s.n]]),
      source: index.sources[s.source]!,
      distanceM: distance(position),
      id: s.id,
    };
    if (s.lo !== undefined && s.hi !== undefined) r.numberSpan = [s.lo, s.hi];
    return r;
  });
  return finish({ ...head, outcome: parsed.house === null ? 'street-only' : 'number-not-listed', results }, near, limit);
}

type Unfinished = Omit<AddressSearchResponse, 'total' | 'headline'>;

/** Orders by distance when a point was given, caps the list and writes the headline. */
function finish(r: Unfinished, near?: LngLatPair, limit = DEFAULT_RESULT_LIMIT): AddressSearchResponse {
  const all = near ? [...r.results].sort((a, b) => a.distanceM! - b.distanceM!) : r.results;
  const results = all.slice(0, Math.max(0, limit));
  const total = all.length;
  const streets = new Set(all.map((x) => x.streetName.toLowerCase())).size;
  const headline = searchHeadline({ outcome: r.outcome, notInZip: r.notInZip, total, shown: results.length, ignoredWords: r.ignoredWords, streets, zipTyped: r.parsed.zip !== null });
  return { ...r, results, total, headline };
}

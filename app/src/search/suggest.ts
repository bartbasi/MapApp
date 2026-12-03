// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Street names offered while the user types, nearest first. The words typed
// so far (after the house number, if any) are matched against each street
// key's words in order: every typed word but the last must equal a key word
// in the key's short form ("north" is N, "first" is 1ST), and the last may be
// the start of one, in either form ("fir" finds 1ST, "nor" finds N and
// NORTHWOOD). A key may have words the user left out, but only directions,
// street types and road designators ("main" finds W MAIN ST; "1200" finds
// CR 1200 N), and anything may follow the last typed word. A typed direction
// or road designator that the key lacks is passed over ("county road 12"
// finds CR 1200 N).
//
// A typed direction still counts: streets whose key has every direction the
// user typed come before those that lack one, and distance orders each of
// the two groups ("2001 n matt" puts N Mattis Ave above S Mattis Ave even
// when S Mattis is nearer).
//
// This is a convenience for picking a street. The search itself (address-
// search.ts) follows the contract; a picked suggestion fills the box with
// text the search finds exactly.

import { groundDistanceM } from '../geo/ground';
import { DIRECTIONS, DIRECTION_ABBR, ORDINALS, PRETYPES, TYPES, WORDS, hasDigit, keyTokens, parseTypedHouse, streetKey } from './address-key';
import { compareText, type AddressIndex, type AddressSourceInfo } from './address-index';
import type { Box, LngLatPair } from './address-search';

export interface StreetSuggestion {
  /** The street name as the address data writes it. */
  streetName: string;
  zip: string;
  /** "N 1st St, 61820": the line to show. */
  line: string;
  /** The text to put in the search box when this is picked: the typed number, the street and its ZIP code. */
  fill: string;
  /** The middle of the street in this ZIP code. */
  position: LngLatPair;
  /** The street's extent in this ZIP code. */
  bounds: Box;
  source: AddressSourceInfo;
  distanceM: number | null;
  id: number;
}

export interface SuggestOptions {
  near?: LngLatPair;
  /** The most suggestions returned. Default 8. */
  limit?: number;
}

export const DEFAULT_SUGGESTION_LIMIT = 8;

/** Key words a typed text may leave out: directions, street types, road designators and their parts. */
const SKIPPABLE_KEY_WORDS: ReadonlySet<string> = new Set([
  ...DIRECTION_ABBR, ...TYPES, ...PRETYPES.flat(), 'CO', 'TWP',
]);
/** Typed words passed over when the key lacks them: directions and the words of road designators. */
const SKIPPABLE_TYPED_WORDS: ReadonlySet<string> = new Set([
  ...DIRECTION_ABBR, 'CR', 'CO', 'RD', 'US', 'SR', 'IL', 'ILLINOIS', 'STATE', 'HWY', 'RTE', 'TWP', 'I',
]);

/** Each short form's long forms: N -> NORTH, 1ST -> FIRST, ST -> STREET, SAINT and the rest. */
const LONG_FORMS: ReadonlyMap<string, readonly string[]> = (() => {
  const m = new Map<string, string[]>();
  for (const table of [DIRECTIONS, ORDINALS, WORDS]) {
    for (const [long, short] of Object.entries(table)) m.set(short, [...(m.get(short) ?? []), long]);
  }
  m.set('CR', ['COUNTY']);
  m.set('SR', ['STATE', 'ILLINOIS']);
  return m;
})();

interface Typed {
  /** The typed words in short form, every one complete. */
  words: string[];
  /** The last typed word: short form and as typed, to match as the start of a key word. Null when the text ends in a space. */
  last: { short: string; raw: string } | null;
}

/**
 * The readings of a typed street name, for matching. Usually one. A last
 * word that the key rule splits ("1s" into 1 and S, as "1200n" is 1200 N)
 * may be the start of a longer word ("1st"), so it is also read whole.
 */
function typedWords(street: string): Typed[] {
  const raw = keyTokens(street);
  if (raw.length === 0) return [];
  const complete = /[\s,.\-/]$/.test(street);
  const short = streetKey(street).split(' ').filter(Boolean);
  if (complete || short.length === 0) return [{ words: short, last: null }];
  const out: Typed[] = [{ words: short.slice(0, -1), last: { short: short[short.length - 1]!, raw: raw[raw.length - 1]! } }];
  const lastTyped = /([A-Za-z0-9]+)$/.exec(street)?.[1]?.toUpperCase();
  if (lastTyped && /^\d+(N|S|E|W|NE|NW|SE|SW)$/.test(lastTyped)) {
    const before = street.slice(0, street.length - lastTyped.length);
    out.push({ words: streetKey(before).split(' ').filter(Boolean), last: { short: lastTyped, raw: lastTyped } });
  }
  return out;
}

function startsLike(keyWord: string, last: { short: string; raw: string }): boolean {
  if (keyWord.startsWith(last.short) || keyWord.startsWith(last.raw)) return true;
  return (LONG_FORMS.get(keyWord) ?? []).some((l) => l.startsWith(last.raw));
}

/** A test of a key's words against the typed words, as the header describes. Made once per typed text. */
export function keyMatcher(typed: Typed): (keyWords: readonly string[]) => boolean {
  const last = typed.last;
  const all = last ? [...typed.words, last.short] : typed.words;
  const n = all.length;
  const skipTyped = all.map((t, i) => !(last && i === n - 1) && SKIPPABLE_TYPED_WORDS.has(t));
  let keyWords: readonly string[] = [];
  const go = (ti: number, ki: number, matched: boolean): boolean => {
    if (ti === n) return matched;
    const isLast = last !== null && ti === n - 1;
    const t = all[ti]!;
    for (let kj = ki; kj < keyWords.length; kj++) {
      const w = keyWords[kj]!;
      if ((isLast ? startsLike(w, last) : w === t) && go(ti + 1, kj + 1, true)) return true;
      if (!SKIPPABLE_KEY_WORDS.has(w)) break;
    }
    return skipTyped[ti]! && go(ti + 1, ki, matched);
  };
  return (words) => {
    keyWords = words;
    return go(0, 0, false);
  };
}

/** The typed text split into the house number as typed (or empty) and the street part, before any comma. */
function splitNumber(text: string): { houseText: string; street: string }[] {
  const street = (text.split(',')[0] ?? '').replace(/^\s+/, '');
  const toks = street.split(/\s+/).filter(Boolean);
  const out = [{ houseText: '', street }];
  if (toks.length > 1 && hasDigit(toks[0]!) && parseTypedHouse(toks[0]!) !== null) {
    let rest = street.slice(street.indexOf(toks[0]!) + toks[0]!.length).replace(/^\s+/, '');
    let houseText = toks[0]!.toUpperCase();
    const half = /^1\s*\/\s*2(\s+|$)/.exec(rest);
    if (half) {
      houseText += ' 1/2';
      rest = rest.slice(half[0].length);
    }
    if (rest.trim() !== '') out.unshift({ houseText, street: rest });
  }
  return out;
}

/** A bit for a word's first character (letters one each, digits sharing six), for a quick first test. */
function charBit(word: string): number {
  const c = word.charCodeAt(0);
  if (c >= 65 && c <= 90) return 1 << (c - 65);
  if (c >= 48 && c <= 57) return 1 << (26 + ((c - 48) % 6));
  return 0;
}

interface KeyWords {
  words: readonly string[];
  /** The first characters of its words and of their long forms. */
  mask: number;
}

/** Per-key words, made once per index. */
const keyWordCache = new WeakMap<AddressIndex, readonly KeyWords[]>();

function keyWordsOf(index: AddressIndex): readonly KeyWords[] {
  let list = keyWordCache.get(index);
  if (!list) {
    list = index.keys.map((k) => {
      const words = k.split(' ');
      let mask = 0;
      for (const w of words) {
        mask |= charBit(w);
        for (const l of LONG_FORMS.get(w) ?? []) mask |= charBit(l);
      }
      return { words, mask };
    });
    keyWordCache.set(index, list);
  }
  return list;
}

/** The first characters a key must have to take the typed words: of each typed word it cannot pass over, and of the last. */
function neededMasks(typed: Typed): number[] {
  const out = typed.words.filter((w) => !SKIPPABLE_TYPED_WORDS.has(w)).map(charBit);
  if (typed.last) out.push(charBit(typed.last.short) | charBit(typed.last.raw));
  return out.filter((m) => m !== 0);
}

/** Street names that fit the typed text, nearest first when `near` is given. */
export function suggestStreets(index: AddressIndex, text: string, options: SuggestOptions = {}): StreetSuggestion[] {
  const limit = options.limit ?? DEFAULT_SUGGESTION_LIMIT;
  const near = options.near;
  const words = keyWordsOf(index);
  const readings = splitNumber(text);
  // Which reading of the text picked each street (-1: none), and the picked streets in order.
  const pickedBy = new Int8Array(index.streetCount).fill(-1);
  /** 0 when the street's key has every direction typed, 1 when it lacks one. */
  const tier = new Uint8Array(index.streetCount);
  const picked: number[] = [];
  for (let reading = 0; reading < readings.length; reading++) {
    for (const typed of typedWords(readings[reading]!.street)) {
      if (typed.words.length === 0 && !typed.last) continue;
      const matches = keyMatcher(typed);
      const needed = neededMasks(typed);
      const directions = typed.words.filter((w) => DIRECTION_ABBR.has(w));
      keys: for (let k = 0; k < words.length; k++) {
        const kw = words[k]!;
        for (const m of needed) if ((kw.mask & m) === 0) continue keys;
        if (!matches(kw.words)) continue;
        const t = directions.every((d) => kw.words.includes(d)) ? 0 : 1;
        for (const i of index.streetsOf(index.keys[k]!)) {
          if (pickedBy[i] !== -1) continue;
          pickedBy[i] = reading;
          tier[i] = t;
          picked.push(i);
        }
      }
    }
  }
  const houseOf = (i: number): string => readings[pickedBy[i]!]!.houseText;
  let top: { i: number; houseText: string; d: number | null }[];
  if (near) {
    // Rank on a flat approximation (cheap for thousands of streets), then
    // give the few kept their ground distance and order them by it.
    // A single letter can match thousands of streets: keep only the best
    // `limit` while going through them, instead of sorting them all.
    const kx = Math.cos((near[1] * Math.PI) / 180);
    const best: { i: number; q: number }[] = [];
    const n = Math.max(0, limit);
    for (const i of picked) {
      const dx = (index.streetLng(i) - near[0]) * kx;
      const dy = index.streetLat(i) - near[1];
      // A street lacking a typed direction ranks after every one that has them (distances here are far under 1000 squared degrees).
      const q = dx * dx + dy * dy + tier[i]! * 1000;
      if (best.length === n && (n === 0 || q >= best[n - 1]!.q)) continue;
      let at = best.length;
      while (at > 0 && best[at - 1]!.q > q) at--;
      best.splice(at, 0, { i, q });
      if (best.length > n) best.pop();
    }
    top = best
      .map(({ i }) => ({ i, houseText: houseOf(i), d: groundDistanceM(near, [index.streetLng(i), index.streetLat(i)]) }))
      .sort((a, b) => tier[a.i]! - tier[b.i]! || a.d - b.d || a.i - b.i);
  } else {
    const named = picked.map((i) => ({ i, houseText: houseOf(i), d: null, name: index.street(i).name, zip: index.streetZip(i) }));
    named.sort((a, b) => tier[a.i]! - tier[b.i]! || compareText(a.name, b.name) || compareText(a.zip, b.zip));
    top = named.slice(0, Math.max(0, limit));
  }
  return top.map(({ i, houseText, d }) => {
    const s = index.street(i);
    const line = `${s.name}, ${s.zip}`;
    return {
      streetName: s.name,
      zip: s.zip,
      line,
      fill: houseText ? `${houseText} ${line}` : line,
      position: [s.x, s.y],
      bounds: [s.w, s.s, s.e, s.n],
      source: index.sources[s.source]!,
      distanceM: d,
      id: s.id,
    };
  });
}

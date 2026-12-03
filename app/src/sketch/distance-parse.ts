// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Reads lengths and areas from the tokens of one call.
//
// A length is a number with a unit: feet (ft, feet, foot, '), inches (in,
// "), yards, meters, chains (66 ft), rods, poles and perches (16.5 ft) and
// links (0.66 ft). Pieces in falling units are added: 150' 6", 150 ft 6 in,
// 10 chains 25 links, 4 rods 3 feet. A number with no unit is kept as
// "bare": the call reader decides whether it can be taken as feet.
//
// Never a unit: "M/L", "m.o.l." and "mol" (more or less); "in" before a
// word ("100 in a straight line"); a letter glued into a number ("1l0").
// A bare "m" is meters only when nothing else explains it. A word after a
// bare number that is not a unit is reported (numberTrouble), never taken
// as feet. The vara is not known: its length differed from place to place
// (Texas and California used different ones) and Illinois surveys did not
// use it, so a vara call is reported, not converted.
//
// An area is a number with acres, square feet or square meters, as in
// "containing 0.52 acres".

import { FEET_PER, SQ_FT_PER_ACRE, type LengthUnit } from './calls';
import { isSym, isWord, type Token } from './tokens';

const UNIT_WORDS: Record<string, LengthUnit> = {
  ft: 'ft', feet: 'ft', foot: 'ft',
  in: 'in', inch: 'in', inches: 'in', ins: 'in',
  yd: 'yd', yds: 'yd', yard: 'yd', yards: 'yd',
  m: 'm', meter: 'm', meters: 'm', metre: 'm', metres: 'm', mtr: 'm', mtrs: 'm',
  ch: 'ch', chs: 'ch', chain: 'ch', chains: 'ch',
  rd: 'rd', rds: 'rd', rod: 'rd', rods: 'rd', pole: 'rd', poles: 'rd', perch: 'rd', perches: 'rd',
  lk: 'lk', lks: 'lk', link: 'lk', links: 'lk', li: 'lk', l: 'lk',
};

export interface Quantity {
  kind: 'length' | 'bare' | 'area';
  /** Feet for a length or a bare number; square feet for an area. */
  value: number;
  /** The units it was written in, largest first; empty for a bare number. */
  units: (LengthUnit | 'area')[];
  /** Token range, end not included. */
  from: number;
  to: number;
}

/** Whether "more or less" is written short at j: M/L, m.o.l., mol. Never a unit. */
export function moreOrLessAt(toks: readonly Token[], j: number): boolean {
  if (isWord(toks[j], 'mol')) return true;
  if (!isWord(toks[j], 'm')) return false;
  if (isSym(toks[j + 1], '/') && isWord(toks[j + 2], 'l')) return true;
  return isSym(toks[j + 1], '.') && isWord(toks[j + 2], 'o', 'l');
}

/**
 * The unit at j. first is true for the unit straight after a distance's
 * first number, false for a smaller piece after it ("150 ft 6 in").
 */
function unitAt(toks: readonly Token[], j: number, first = true): [LengthUnit | null, number] {
  const tok = toks[j];
  if (isSym(tok, "'")) return ['ft', j + 1];
  if (isSym(tok, '"')) return ['in', j + 1];
  if (tok?.t === 'word') {
    // "100 lineal feet", "100 linear ft".
    if ((tok.w === 'lineal' || tok.w === 'linear') && toks[j + 1]?.t === 'word' && UNIT_WORDS[(toks[j + 1] as { w: string }).w]) return unitAt(toks, j + 1, first);
    const u = UNIT_WORDS[tok.w];
    if (!u) return [null, j];
    // "l" is a link only straight after a number ("25 l"), never "L=" in a curve table.
    if (tok.w === 'l' && isSym(toks[j + 1], '=', ':')) return [null, j];
    // M/L and m.o.l. are "more or less", not meters.
    if (moreOrLessAt(toks, j)) return [null, j];
    // "100 in a straight line": in before a word is not inches, unless it follows feet ("150 ft 6 in to").
    if (tok.w === 'in' && first && toks[j + 1]?.t === 'word') return [null, j];
    // A letter glued into a number ("1l0", "1m5") is not a unit but a garbled number.
    if (toks[j + 1]?.t === 'num' && toks[j + 1]!.s === tok.e) return [null, j];
    return [u, isSym(toks[j + 1], '.') && toks[j + 1]!.s === tok.e ? j + 2 : j + 1];
  }
  return [null, j];
}

/** Square feet per unit of an area written at j: acres, square feet, square meters. */
function areaUnitAt(toks: readonly Token[], j: number): [number | null, number] {
  const tok = toks[j];
  if (isWord(tok, 'acre', 'acres', 'ac')) return [SQ_FT_PER_ACRE, j + 1];
  if (isWord(tok, 'sf', 'sqft')) return [1, j + 1];
  if (isWord(tok, 'hectare', 'hectares', 'ha')) return [107639.1041671, j + 1];
  if (isWord(tok, 'square', 'sq')) {
    let k = j + 1;
    if (isSym(toks[k], '.')) k += 1;
    if (isWord(toks[k], 'ft', 'feet', 'foot')) return [1, k + 1];
    if (isWord(toks[k], 'm', 'meters', 'metres', 'meter', 'metre')) return [1 / (0.3048 * 0.3048), k + 1];
  }
  return [null, j];
}

/** A quantity starting at the number token i, or null if i is not a number. */
export function readQuantity(toks: readonly Token[], i: number): Quantity | null {
  const first = toks[i];
  if (first?.t !== 'num') return null;
  const [area, areaEnd] = areaUnitAt(toks, i + 1);
  if (area !== null) return { kind: 'area', value: first.v * area, units: ['area'], from: i, to: areaEnd };
  const [unit, end] = unitAt(toks, i + 1);
  if (!unit) return { kind: 'bare', value: first.v, units: [], from: i, to: i + 1 };
  let value = first.v * FEET_PER[unit];
  const units: LengthUnit[] = [unit];
  let j = end;
  // Add pieces in smaller units: 150' 6", 10 chains 25 links.
  for (;;) {
    let k = j;
    if (isWord(toks[k], 'and') || isSym(toks[k], '-', ',')) k += 1;
    const num = toks[k];
    if (num?.t !== 'num') break;
    const [next, nextEnd] = unitAt(toks, k + 1, false);
    if (!next || FEET_PER[next] >= FEET_PER[units[units.length - 1]!]) break;
    value += num.v * FEET_PER[next];
    units.push(next);
    j = nextEnd;
  }
  return { kind: 'length', value, units, from: i, to: j };
}

/** Direction words, which may follow a number ("33 feet east of"). */
export const DIRECTION_WORDS = new Set([
  'n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw', 'north', 'south', 'east', 'west', 'northeast', 'northwest', 'southeast', 'southwest',
  'northerly', 'southerly', 'easterly', 'westerly', 'northeasterly', 'northwesterly', 'southeasterly', 'southwesterly', 'nly', 'sly', 'ely', 'wly',
]);

/**
 * Words that may follow a number with no unit without being taken for an
 * unknown unit: "N 45 E 100 to the pin", "100 more or less", "25 west of".
 * Any other word straight after such a number is reported as a unit the app
 * does not know ("100 varas"), never assumed to be feet.
 */
const AFTER_NUMBER = new Set([
  'to', 'along', 'more', 'or', 'less', 'and', 'thence', 'then', 'with', 'from', 'at', 'on', 'by', 'the', 'a', 'an', 'said', 'of', 'in', 'into',
  'toward', 'towards', 'unto', 'until', 'till', 'through', 'thru', 'across', 'past', 'beyond', 'being', 'which', 'where', 'running', 'parallel',
  'containing', 'pob', 'point', 'place', 'thereof', 'measured', 'record', 'deed', 'plat', 'calculated', 'calc', 'as', 'per', 'for', 'mol', 'plus',
  'distant', 'wide', 'within', 'right', 'left', 'r', 'l', 'ch', 'cb', 'lc', 'delta', 'arc', 'radius', 'chord', 'curve',
  ...DIRECTION_WORDS,
]);

/** Something wrong with a number that is not part of a bearing. Token range, end not included. */
export interface NumberTrouble {
  kind: 'garbled-number' | 'unknown-unit';
  from: number;
  to: number;
}

/** Whether two tokens touch, with no space between. */
function glued(a: Token | undefined, b: Token | undefined): boolean {
  return !!a && !!b && a.e === b.s;
}

/**
 * The first number in the tokens (skipping those marked used) that is
 * garbled or has a unit the app does not know:
 * - letters inside a number, as a scan makes them: "1OO.OO", "1l0", "l00",
 *   "15O": a word glued to numbers on both sides, or an o, l or i glued to
 *   one;
 * - a number with no unit followed by a word that is neither a unit nor a
 *   word that can follow a distance: "100 varas", "100 paces".
 */
export function numberTrouble(toks: readonly Token[], used: readonly boolean[]): NumberTrouble | null {
  for (let k = 0; k < toks.length; k++) {
    const t = toks[k]!;
    if (used[k] || t.t !== 'word') continue;
    const left = toks[k - 1]?.t === 'num' && glued(toks[k - 1], t);
    const right = toks[k + 1]?.t === 'num' && glued(t, toks[k + 1]);
    if ((left && right) || ((left || right) && /^[oli]+$/.test(t.w))) {
      // The whole run of glued numbers, letters and points.
      let from = k;
      let to = k + 1;
      while (from > 0 && glued(toks[from - 1], toks[from]) && (toks[from - 1]!.t !== 'sym' || isSym(toks[from - 1], '.', ','))) from--;
      while (to < toks.length && glued(toks[to - 1], toks[to]) && (toks[to]!.t !== 'sym' || isSym(toks[to], '.', ','))) to++;
      return { kind: 'garbled-number', from, to };
    }
  }
  for (const q of findQuantities(toks, used)) {
    if (q.kind !== 'bare') continue;
    const next = toks[q.to];
    if (next?.t !== 'word' || used[q.to]) continue;
    if (AFTER_NUMBER.has(next.w) || moreOrLessAt(toks, q.to)) continue;
    return { kind: 'unknown-unit', from: q.from, to: q.to + 1 };
  }
  return null;
}

/** Every quantity in the tokens, skipping tokens marked used. */
export function findQuantities(toks: readonly Token[], used: readonly boolean[]): Quantity[] {
  const out: Quantity[] = [];
  let i = 0;
  while (i < toks.length) {
    if (used[i] || toks[i]!.t !== 'num') {
      i += 1;
      continue;
    }
    const q = readQuantity(toks, i)!;
    out.push(q);
    i = q.to;
  }
  return out;
}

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

function unitAt(toks: readonly Token[], j: number): [LengthUnit | null, number] {
  const tok = toks[j];
  if (isSym(tok, "'")) return ['ft', j + 1];
  if (isSym(tok, '"')) return ['in', j + 1];
  if (tok?.t === 'word') {
    const u = UNIT_WORDS[tok.w];
    // "l" is a link only straight after a number ("25 l"), never "L=" in a curve table.
    if (u && !(tok.w === 'l' && isSym(toks[j + 1], '=', ':'))) {
      return [u, isSym(toks[j + 1], '.') && toks[j + 1]!.s === tok.e ? j + 2 : j + 1];
    }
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
    const [next, nextEnd] = unitAt(toks, k + 1);
    if (!next || FEET_PER[next] >= FEET_PER[units[units.length - 1]!]) break;
    value += num.v * FEET_PER[next];
    units.push(next);
    j = nextEnd;
  }
  return { kind: 'length', value, units, from: i, to: j };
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

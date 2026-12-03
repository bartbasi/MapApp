// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Reads the calls of a metes-and-bounds description from typed or pasted
// text.
//
// HOW THE TEXT IS CUT INTO CALLS
//
// A new call starts at "thence" (or "then"), after a semicolon and at a new
// line. A piece of text with two or more bearings in it ("N 45 E 100, S 45 E
// 200") is cut again at each bearing. Each piece is then one of:
// - a call, read into a line or a curve;
// - a call that could not be read: it is reported with its place in the
//   text and the reason, never dropped and never guessed;
// - a statement of area ("containing 0.52 acres"), kept for comparison;
// - other text (a preamble such as "Beginning at an iron pin at the
//   northwest corner of Lot 3"), listed as not read as a call.
//
// COMMENCING AND THE POINT OF BEGINNING
//
// A description that commences at a section corner and runs to "the point
// of beginning" before the boundary itself starts has tie calls: they lead
// to the lot but are not its sides. Every call up to the last mention of
// the point (or place) of beginning that has calls after it is a tie call.
//
// LINES
//
// The first bearing in a piece is its direction. A wrong reading with no
// warning is the worst outcome; "could not be read" is always acceptable.
// So the distance is chosen by these rules, in order:
// 1. A distance that places the line or a thing near it is not the line's
//    length: "33 feet east of and parallel with", "20 feet from the well",
//    "25 feet north of the south line", "being 30 feet wide", "16 foot wide
//    alley", "33 feet distant", "within 10 feet", "a width of 20 feet",
//    "measured at right angles". These are references.
// 2. Of the distances left, those with a unit come before numbers with
//    none. One left: it is the length.
// 3. Several left: the one introduced by "a distance of", "distance" or
//    "for" is the length, if exactly one is.
// 4. Otherwise the call is reported with every candidate shown, for the
//    user to choose by editing the line. Record and measured distances
//    ("100.00'(R) 99.85'(M)") end here.
// 5. Only references: reported, never taken as the length.
// A lone number with no unit is read as feet, and the call says so. Words
// with a number in them that were not used (a reference, an unused
// distance) are kept with the call and shown beside it. A number with
// letters in it ("1OO.OO") or a unit the app does not know ("100 varas") is
// reported.
//
// CURVES
//
// A piece that mentions a curve, an arc, a radius, a delta or a chord is a
// curve. It needs a radius; a central angle, an arc length or a chord
// length; which way it turns (left or right, or the side it is concave to);
// and the direction of its chord, or else it is taken to start in the
// direction the call before it ends (a tangent curve), and says so. A curve
// with no radius or no turn but with a chord bearing and chord length is
// drawn straight along its chord, and says so. Anything less is reported.

import { findBearings, readAngle, type BearingHit, type BearingProblem } from './bearing-parse';
import {
  computedBearing,
  endTangentDeg,
  type Bearing,
  type Call,
  type CallNote,
  type CurveCall,
  type LineCall,
  type TextSpan,
  type Turn,
} from './calls';
import { DIRECTION_WORDS, findQuantities, moreOrLessAt, numberTrouble, readQuantity, type Quantity } from './distance-parse';
import { isSym, isWord, maskedText, normalizeText, tokenize, type Token } from './tokens';

export type CallProblem =
  | BearingProblem
  /** A direction such as "northerly" or "northeast", which is not a bearing. */
  | { kind: 'vague-direction'; word: string }
  | { kind: 'no-bearing' }
  | { kind: 'no-distance' }
  | { kind: 'no-bearing-or-distance' }
  /** Two or more numbers with no unit, and nothing to say which is the distance. */
  | { kind: 'several-numbers'; texts: string[] }
  /** Two or more distances, none of them only placing a line nearby, and nothing to say which is the length. */
  | { kind: 'several-distances'; texts: string[] }
  /** Every distance in the call places a line or a thing nearby ("20 feet from the well"); none is said to be the length. */
  | { kind: 'distance-is-reference'; text: string }
  /** Letters inside a number, as a scan makes them ("1OO.OO"). */
  | { kind: 'garbled-number'; text: string }
  /** A number followed by a word that is not a unit the app knows ("100 varas"). */
  | { kind: 'unknown-unit'; text: string; word: string }
  | { kind: 'zero-distance' }
  /** A curve lacking these figures. */
  | { kind: 'curve-missing'; missing: ('radius' | 'size' | 'turn' | 'chord bearing')[] }
  /** A chord longer than the circle is wide. */
  | { kind: 'curve-impossible' }
  /** A curve with no chord bearing, after a call that could not be read or as the first call. */
  | { kind: 'tangent-unknown' };

export interface CallEntry {
  /** The call's number in the description, counting every call, read or not, from 1. */
  number: number;
  /** A tie call leads from where the description commences to the point of beginning. */
  role: 'tie' | 'boundary';
  span: TextSpan;
  /** The call's text as typed, with runs of spaces made one. */
  text: string;
  call: Call | null;
  problem: CallProblem | null;
}

export interface TextPiece {
  span: TextSpan;
  text: string;
}

export interface ParsedDescription {
  /** Every call, read or not, in order. */
  entries: CallEntry[];
  /** The boundary calls that were read, in order. */
  calls: Call[];
  /** The tie calls that were read, in order. */
  ties: Call[];
  /** The calls that could not be read. */
  unreadable: CallEntry[];
  /** Text that is not a call: a preamble, a note. */
  ignored: TextPiece[];
  /** An area the description states, in square feet. */
  statedArea: (TextPiece & { sqft: number }) | null;
  /** The description commences somewhere but never names the point of beginning: every call is taken as a side. */
  commencesWithoutBeginning: boolean;
}

const POB = /\b(?:true\s+)?(?:point|place)\s+of\s+beginning\b|\bp\.?\s?o\.?\s?b\b\.?/;

interface Segment {
  start: number;
  end: number;
}

/** Cuts the text at "thence", semicolons and new lines. */
function segments(norm: string): Segment[] {
  const out: Segment[] = [];
  const re = /;|\n|\r|\bthence\b|\bthen\b/g;
  let start = 0;
  for (const m of norm.matchAll(re)) {
    const at = m.index ?? 0;
    const isWordSep = m[0] === 'thence' || m[0] === 'then';
    if (at > start) out.push({ start, end: at });
    start = isWordSep ? at : at + m[0].length;
  }
  if (start < norm.length) out.push({ start, end: norm.length });
  return out.filter((s) => norm.slice(s.start, s.end).trim().length > 0);
}

/** A segment trimmed of spaces, commas and list numbers ("1.", "(2)", "L3", "C1:", "Course 4"). */
function trimSegment(masked: string, norm: string, seg: Segment): { seg: Segment; masked: string } {
  let { start, end } = seg;
  while (start < end && /[\s,.:]/.test(masked[start]!)) start++;
  // The end is trimmed on the typed text, so a blanked phrase at the end ("of Section 12") stays in the call.
  while (end > start && /[\s,]/.test(norm[end - 1]!)) end--;
  const head = /^(?:\(?\d{1,3}[.)](?=\s)|[lc]\d{1,3}\b:?|(?:course|call|line|curve)\s+\d{1,3}\b:?)/.exec(masked.slice(start, end));
  let out = masked;
  if (head) out = masked.slice(0, start) + ' '.repeat(head[0].length) + masked.slice(start + head[0].length);
  return { seg: { start, end }, masked: out };
}

const CURVE_WORDS = new Set(['curve', 'arc', 'radius', 'delta', 'chord', 'cb', 'lc', 'curving']);

function isCurve(toks: readonly Token[]): boolean {
  return toks.some((t, i) => (t.t === 'word' && CURVE_WORDS.has(t.w)) || (isWord(t, 'r', 'l', 'ch') && isSym(toks[i + 1], '=', ':')));
}

function clean(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function quantityText(text: string, toks: readonly Token[], q: Quantity): string {
  return clean(text.slice(toks[q.from]!.s, toks[q.to - 1]!.e));
}

function hasMoreOrLess(toks: readonly Token[]): boolean {
  return toks.some((t, i) => (isWord(t, 'more') && isWord(toks[i + 1], 'or') && isWord(toks[i + 2], 'less')) || moreOrLessAt(toks, i));
}

type Read = { call: Call; problem: null } | { call: null; problem: CallProblem };

/** Whether a distance only places the line or a thing near it: "33 feet east of", "20 feet from", "30 feet wide". */
function isReference(toks: readonly Token[], q: Quantity): boolean {
  const at = (k: number) => toks[k];
  let k = q.to;
  if (isSym(at(k), ',')) k += 1;
  const a = at(k);
  if (a?.t === 'word' && DIRECTION_WORDS.has(a.w)) {
    let m = k + 1;
    if (isSym(at(m), '.')) m += 1;
    if (isWord(at(m), 'of', 'from', 'thereof')) return true;
  }
  if (isWord(a, 'from', 'distant', 'wide', 'width', 'perpendicular', 'perpendicularly')) return true;
  if (isWord(a, 'in') && isWord(at(k + 1), 'width')) return true;
  if (isWord(a, 'at') && isWord(at(k + 1), 'right') && isWord(at(k + 2), 'angles', 'angle')) return true;
  if (isWord(a, 'measured') && isWord(at(k + 1), 'at', 'perpendicular', 'perpendicularly', 'from')) return true;
  const p1 = at(q.from - 1);
  if (isWord(p1, 'within')) return true;
  if (isWord(p1, 'of') && isWord(at(q.from - 2), 'width')) return true;
  return false;
}

/** Whether a distance is introduced as the length: "a distance of 150 feet", "distance 150 feet", "for 150 feet". Gives the first token of the words that introduce it. */
function introducedAt(toks: readonly Token[], q: Quantity): number | null {
  const p1 = toks[q.from - 1];
  if (isWord(p1, 'for', 'distance')) return isWord(p1, 'distance') && isWord(toks[q.from - 2], 'a') ? q.from - 2 : q.from - 1;
  if (isWord(p1, 'of') && isWord(toks[q.from - 2], 'distance')) return isWord(toks[q.from - 3], 'a') ? q.from - 3 : q.from - 2;
  return null;
}

/** Words at the start of a stretch of unused words that are not worth showing. */
const LEAD_FILLER = new Set(['thence', 'then', 'and', 'to', 'continuing']);

/**
 * Each stretch of tokens not used that has a number in it, as typed: from
 * its first word worth showing up to the next used token (or the end of the
 * call), so masked words such as "Section 12" stay in it.
 */
function leftOutTexts(text: string, toks: readonly Token[], used: readonly boolean[], spanEnd: number): string[] {
  const out: string[] = [];
  let k = 0;
  while (k < toks.length) {
    if (used[k]) {
      k += 1;
      continue;
    }
    let end = k;
    while (end < toks.length && !used[end]) end++;
    let from = k;
    while (from < end && (isSym(toks[from], ',', '.', ';', ':') || (toks[from]!.t === 'word' && LEAD_FILLER.has((toks[from] as { w: string }).w)))) from++;
    if (toks.slice(from, end).some((t) => t.t === 'num')) {
      const stop = end < toks.length ? toks[end]!.s : spanEnd;
      const piece = text.slice(toks[from]!.s, stop).replace(/[\s,;:]+$/, '');
      out.push(clean(piece));
    }
    k = end;
  }
  return out;
}

/** One straight call from its tokens and the directions found in them. */
function readLine(text: string, toks: readonly Token[], hits: readonly BearingHit[], span: TextSpan): Read {
  const used = toks.map(() => false);
  for (const h of hits) for (let k = h.from; k < h.to; k++) used[k] = true;
  const bearingHit = hits.find((h) => h.kind === 'bearing');
  const problemHit = hits.find((h) => h.kind === 'problem');
  const vagueHit = hits.find((h) => h.kind === 'vague');
  if (problemHit?.kind === 'problem' && (!bearingHit || problemHit.from < bearingHit.from)) return { call: null, problem: problemHit.problem };

  const trouble = numberTrouble(toks, used);
  if (trouble) {
    const t = clean(text.slice(toks[trouble.from]!.s, toks[trouble.to - 1]!.e));
    if (trouble.kind === 'garbled-number') return { call: null, problem: { kind: 'garbled-number', text: t } };
    const word = toks[trouble.to - 1]!;
    return { call: null, problem: { kind: 'unknown-unit', text: t, word: text.slice(word.s, word.e) } };
  }

  const quantities = findQuantities(toks, used).filter((q) => q.kind !== 'area');
  const references = quantities.filter((q) => isReference(toks, q));
  const free = quantities.filter((q) => !references.includes(q));
  const united = free.filter((q) => q.kind === 'length');
  const candidates = united.length > 0 ? united : free;
  const notes: CallNote[] = [];

  let chosen: Quantity | null = null;
  let distanceProblem: CallProblem | null = null;
  if (candidates.length === 1) chosen = candidates[0]!;
  else if (candidates.length > 1) {
    const introduced = candidates.filter((q) => introducedAt(toks, q) !== null);
    if (introduced.length === 1) chosen = introduced[0]!;
    else {
      const texts = candidates.map((q) => quantityText(text, toks, q));
      distanceProblem = united.length > 0 ? { kind: 'several-distances', texts } : { kind: 'several-numbers', texts };
    }
  } else if (references.length > 0) {
    const q = references[0]!;
    // The reference with the words that make it one, up to the end of the call or the next comma.
    let end = q.to;
    while (end < toks.length && !isSym(toks[end], ',') && end < q.to + 4) end++;
    distanceProblem = { kind: 'distance-is-reference', text: clean(text.slice(toks[q.from]!.s, toks[end - 1]!.e)) };
  }

  if (!bearingHit) {
    if (vagueHit?.kind === 'vague') return { call: null, problem: { kind: 'vague-direction', word: vagueHit.word } };
    if (chosen === null && !distanceProblem) return { call: null, problem: { kind: 'no-bearing-or-distance' } };
    return { call: null, problem: { kind: 'no-bearing' } };
  }
  if (distanceProblem) return { call: null, problem: distanceProblem };
  if (chosen === null) return { call: null, problem: { kind: 'no-distance' } };
  if (!(chosen.value > 0)) return { call: null, problem: { kind: 'zero-distance' } };
  if (chosen.kind === 'bare') notes.push({ kind: 'assumed-feet' });
  if (hasMoreOrLess(toks)) notes.push({ kind: 'more-or-less' });
  if (bearingHit.kind === 'bearing' && bearingHit.altMark) notes.push({ kind: 'read-as-degree', mark: bearingHit.altMark, bearing: bearingHit.bearing.text });

  for (let k = chosen.from; k < chosen.to; k++) used[k] = true;
  const intro = introducedAt(toks, chosen);
  if (intro !== null) for (let k = intro; k < chosen.from; k++) used[k] = true;
  // A stated area is reported on its own, and "more or less" has its own note, so neither is shown as left out.
  for (const q of findQuantities(toks, used)) if (q.kind === 'area') for (let k = q.from; k < q.to; k++) used[k] = true;
  toks.forEach((t, k) => {
    if (isWord(t, 'more') && isWord(toks[k + 1], 'or') && isWord(toks[k + 2], 'less')) used[k] = used[k + 1] = used[k + 2] = true;
  });
  for (const t of leftOutTexts(text, toks, used, span.end)) notes.push({ kind: 'left-out', text: t });

  const line: LineCall = { kind: 'line', bearing: bearingHit.bearing, distanceFt: chosen.value, span, notes };
  return { call: line, problem: null };
}

/** Compass directions a curve can be concave to, as azimuths. */
const COMPASS: Record<string, number> = {
  n: 0, north: 0, northerly: 0, ne: 45, northeast: 45, northeasterly: 45, e: 90, east: 90, easterly: 90,
  se: 135, southeast: 135, southeasterly: 135, s: 180, south: 180, southerly: 180, sw: 225, southwest: 225, southwesterly: 225,
  w: 270, west: 270, westerly: 270, nw: 315, northwest: 315, northwesterly: 315,
};

/** Words that may sit between a keyword and its number ("a radius of 500 feet"). */
const FILLER = new Set(['of', 'is', 'a', 'an', 'the', 'length', 'distance', 'having', 'with', 'and', 'said', 'curve', 'along', 'measured', 'which', 'angle']);

/** The first quantity at most a few filler tokens after index i. */
function quantityAfter(toks: readonly Token[], i: number, used: boolean[]): Quantity | null {
  for (let k = i; k < Math.min(toks.length, i + 6); k++) {
    const tok = toks[k]!;
    if (used[k]) return null;
    if (tok.t === 'num') {
      const q = readQuantity(toks, k);
      if (!q || q.kind === 'area') return null;
      for (let x = q.from; x < q.to; x++) used[x] = true;
      return q;
    }
    if (tok.t === 'word' && !FILLER.has(tok.w)) return null;
  }
  return null;
}

/** One curve call. prevTangent is the direction the call before it ends in, if it was read. */
function readCurve(text: string, toks: readonly Token[], span: TextSpan, prevTangent: number | null): Read {
  const used = toks.map(() => false);
  let radius: number | null = null;
  let arc: number | null = null;
  let delta: number | null = null;
  let chordLen: number | null = null;
  let chordBearing: Bearing | null = null;
  let turn: Turn | null = null;
  let concaveAz: number | null = null;
  let concaveSign = 1;
  let nonTangent = false;
  let altNote: CallNote | null = null;
  const hits = findBearings(text, toks);
  const inHits = toks.map((_, k) => hits.some((h) => k >= h.from && k < h.to));
  const trouble = numberTrouble(toks, inHits);
  if (trouble) {
    const t = clean(text.slice(toks[trouble.from]!.s, toks[trouble.to - 1]!.e));
    if (trouble.kind === 'garbled-number') return { call: null, problem: { kind: 'garbled-number', text: t } };
    const word = toks[trouble.to - 1]!;
    return { call: null, problem: { kind: 'unknown-unit', text: t, word: text.slice(word.s, word.e) } };
  }
  // A garbled chord bearing would otherwise leave the curve drawn on another bearing in the text, or none.
  const badBearing = hits.find((h) => h.kind === 'problem' && (h.problem.kind === 'bearing-garbled' || h.problem.kind === 'no-north-south'));
  if (badBearing?.kind === 'problem') return { call: null, problem: badBearing.problem };

  for (let i = 0; i < toks.length; i++) {
    const tok = toks[i]!;
    if (tok.t !== 'word' || used[i]) continue;
    const w = tok.w;
    const eq = isSym(toks[i + 1], '=', ':');
    if ((w === 'radius' || (w === 'r' && eq)) && radius === null) {
      used[i] = true;
      const q = quantityAfter(toks, eq ? i + 2 : i + 1, used);
      if (q) radius = q.value;
    } else if ((w === 'delta' || (w === 'central' && isWord(toks[i + 1], 'angle'))) && delta === null) {
      used[i] = true;
      let k = i + 1;
      while (k < toks.length && ((toks[k]!.t === 'word' && FILLER.has((toks[k] as { w: string }).w)) || isSym(toks[k], '=', ':'))) used[k++] = true;
      const angle = readAngle(toks, k, 'azimuth');
      if (angle && !angle.problem) {
        delta = angle.deg;
        for (let x = k; x < angle.end; x++) used[x] = true;
      }
    } else if ((w === 'arc' || (w === 'l' && eq)) && arc === null) {
      used[i] = true;
      const q = quantityAfter(toks, eq ? i + 2 : i + 1, used);
      if (q) arc = q.value;
    } else if (w === 'chord' || w === 'cb' || w === 'lc' || (w === 'ch' && (eq || isWord(toks[i + 1], 'brg', 'bearing', 'bears')))) {
      used[i] = true;
      // A chord bearing within the next few tokens, then its length.
      const hit = hits.find((h) => h.from > i && h.from <= i + 5 && h.kind === 'bearing');
      if (hit?.kind === 'bearing' && chordBearing === null && w !== 'ch') {
        chordBearing = hit.bearing;
        if (hit.altMark) altNote = { kind: 'read-as-degree', mark: hit.altMark, bearing: hit.bearing.text };
        for (let x = hit.from; x < hit.to; x++) used[x] = true;
        if (chordLen === null) {
          let k = hit.to;
          while (isSym(toks[k], ',', '.')) k++;
          const q = quantityAfter(toks, k, used);
          if (q) chordLen = q.value;
        }
      } else if (chordLen === null) {
        const q = quantityAfter(toks, eq ? i + 2 : i + 1, used);
        if (q) chordLen = q.value;
      }
    } else if (w === 'left' || w === 'right') {
      turn ??= w;
    } else if (w === 'concave' || w === 'convex') {
      let k = i + 1;
      while (isWord(toks[k], 'to', 'the', 'toward', 'towards')) k++;
      const dir = toks[k];
      if (dir?.t === 'word' && COMPASS[dir.w] !== undefined) {
        concaveAz = COMPASS[dir.w]!;
        concaveSign = w === 'concave' ? 1 : -1;
        for (let x = i; x <= k; x++) used[x] = true;
      }
    } else if (w === 'nontangent' || (w === 'non' && isWord(toks[i + 2], 'tangent', 'tangential')) || (w === 'not' && isWord(toks[i + 1], 'tangent'))) {
      nonTangent = true;
    }
  }
  // A distance with no keyword in a curve call is its length along the arc ("a distance of 100 feet").
  if (arc === null) {
    for (const h of hits) for (let x = h.from; x < h.to; x++) used[x] = true;
    const rest = findQuantities(toks, used).filter((q) => q.kind === 'length');
    if (rest.length > 0) arc = rest[0]!.value;
  }

  const notes: CallNote[] = altNote ? [altNote] : [];
  const chordOnly = (): Read | null => {
    if (!chordBearing || chordLen === null || !(chordLen > 0)) return null;
    const line: LineCall = { kind: 'line', bearing: chordBearing, distanceFt: chordLen, span, notes: [...notes, { kind: 'curve-chord-only' }] };
    return { call: line, problem: null };
  };

  // The central angle, from what was given: the angle itself, else the arc, else the chord.
  let deltaDeg: number | null = null;
  if (radius !== null && radius > 0) {
    if (delta !== null) deltaDeg = delta;
    else if (arc !== null) deltaDeg = (arc / radius) * (180 / Math.PI);
    else if (chordLen !== null) {
      if (chordLen > 2 * radius) return { call: null, problem: { kind: 'curve-impossible' } };
      deltaDeg = 2 * Math.asin(chordLen / (2 * radius)) * (180 / Math.PI);
      notes.push({ kind: 'curve-minor-arc' });
    }
  }
  if (deltaDeg !== null && !(deltaDeg > 0 && deltaDeg < 360)) deltaDeg = null;

  if (radius === null || deltaDeg === null) {
    const c = chordOnly();
    if (c) return c;
    const missing: ('radius' | 'size' | 'turn' | 'chord bearing')[] = [];
    if (radius === null) missing.push('radius');
    if (deltaDeg === null && (arc === null && delta === null && chordLen === null)) missing.push('size');
    return { call: null, problem: { kind: 'curve-missing', missing: missing.length ? missing : ['size'] } };
  }

  // The chord's direction, given or from the call before.
  let startDirection: number | null = null;
  if (!chordBearing) {
    if (nonTangent) {
      const c = chordOnly();
      if (c) return c;
      return { call: null, problem: { kind: 'curve-missing', missing: ['chord bearing'] } };
    }
    if (prevTangent === null) return { call: null, problem: { kind: 'tangent-unknown' } };
    startDirection = prevTangent;
  }

  if (!turn && concaveAz !== null) {
    // The center is on the concave side: left of the direction of travel if that side is to the left.
    const ref = chordBearing ? chordBearing.azimuthDeg : startDirection!;
    const side = Math.sin(((concaveAz - ref) * Math.PI) / 180) * concaveSign;
    if (Math.abs(side) > 1e-9) turn = side > 0 ? 'right' : 'left';
  }
  if (!turn) {
    const c = chordOnly();
    if (c) return c;
    return { call: null, problem: { kind: 'curve-missing', missing: ['turn'] } };
  }

  const half = deltaDeg / 2;
  const chord = chordBearing ?? computedBearing(startDirection! + (turn === 'right' ? half : -half));
  if (!chordBearing) notes.push({ kind: 'curve-tangent' });
  // Say so when the given figures disagree with the curve drawn.
  const drawnArc = (radius * deltaDeg * Math.PI) / 180;
  const drawnChord = 2 * radius * Math.sin((deltaDeg * Math.PI) / 360);
  if (arc !== null && delta !== null && Math.abs(arc - drawnArc) > 0.1) notes.push({ kind: 'curve-figures-differ', what: 'arc', givenFt: arc, drawnFt: drawnArc });
  if (chordLen !== null && (delta !== null || arc !== null) && Math.abs(chordLen - drawnChord) > 0.1) {
    notes.push({ kind: 'curve-figures-differ', what: 'chord', givenFt: chordLen, drawnFt: drawnChord });
  }
  const curve: CurveCall = { kind: 'curve', radiusFt: radius, deltaDeg, turn, chord, span, notes };
  return { call: curve, problem: null };
}

/**
 * Reads the calls of a description. Never throws: anything it cannot read
 * is in `unreadable`, with its place in the text.
 */
export function parseDescription(text: string): ParsedDescription {
  const norm = normalizeText(text);
  const masked0 = maskedText(text);
  const entries: CallEntry[] = [];
  const ignored: TextPiece[] = [];
  let statedArea: ParsedDescription['statedArea'] = null;
  // Each place a point of beginning is named, as the number of entries before it.
  const pobMentions: number[] = [];
  let prevTangent: number | null = null;

  for (const raw of segments(norm)) {
    const { seg, masked } = trimSegment(masked0, norm, raw);
    if (seg.end <= seg.start) continue;
    const toks = tokenize(masked, seg.start, seg.end);
    const segText = clean(text.slice(seg.start, seg.end));
    const startsThence = /^\s*(?:thence|then)\b/.test(norm.slice(seg.start, seg.end));
    const namesPob = POB.test(norm.slice(seg.start, seg.end));

    const add = (span: TextSpan, read: Read) => {
      entries.push({ number: entries.length + 1, role: 'boundary', span, text: clean(text.slice(span.start, span.end)), call: read.call, problem: read.problem });
      prevTangent = read.call ? endTangentDeg(read.call) : null;
    };

    const quantities = findQuantities(toks, toks.map(() => false));
    const area = quantities.find((q) => q.kind === 'area');
    if (area) statedArea ??= { span: seg, text: segText, sqft: area.value };

    if (isCurve(toks)) {
      add(seg, readCurve(text, toks, seg, prevTangent));
      if (namesPob) pobMentions.push(entries.length);
      continue;
    }

    const hits = findBearings(text, toks);
    const hasLength = quantities.some((q) => q.kind !== 'area');

    if (hits.length === 0 && !startsThence) {
      if (area) {
        // An area statement: kept above.
      } else if (hasLength && entries.length > 0) {
        add(seg, { call: null, problem: { kind: 'no-bearing' } });
      } else {
        ignored.push({ span: seg, text: segText });
      }
      if (namesPob) pobMentions.push(entries.length);
      continue;
    }

    // Cut at each bearing after the first, read or not, so "N 45 E 100, S 45 E 200" is two calls
    // and a bad bearing does not take the good call after it down with it.
    const cuts = hits
      .filter((h) => h.kind !== 'vague')
      .slice(1)
      .map((h) => h.from);
    const bounds = [0, ...cuts, toks.length];
    for (let p = 0; p < bounds.length - 1; p++) {
      const from = bounds[p]!;
      const to = bounds[p + 1]!;
      const pieceToks = toks.slice(from, to);
      const pieceHits = hits.filter((h) => h.from >= from && h.from < to).map((h) => ({ ...h, from: h.from - from, to: Math.min(h.to, to) - from }));
      if (pieceToks.length === 0) continue;
      const span = { start: p === 0 ? seg.start : toks[from]!.s, end: to < toks.length ? toks[to - 1]!.e : seg.end };
      add(span, readLine(text, pieceToks, pieceHits, span));
    }
    if (namesPob) pobMentions.push(entries.length);
  }

  // Tie calls: everything up to the last mention of the point of beginning that has calls after it.
  const pobAfter = Math.max(0, ...pobMentions.filter((n) => n < entries.length));
  for (let k = 0; k < pobAfter; k++) entries[k]!.role = 'tie';
  const commences = /\bcommenc/.test(norm.slice(0, 200));
  const hasTies = entries.some((e) => e.role === 'tie');
  return {
    entries,
    calls: entries.filter((e) => e.role === 'boundary' && e.call).map((e) => e.call!),
    ties: entries.filter((e) => e.role === 'tie' && e.call).map((e) => e.call!),
    unreadable: entries.filter((e) => e.problem),
    ignored,
    statedArea,
    commencesWithoutBeginning: commences && !hasTies,
  };
}

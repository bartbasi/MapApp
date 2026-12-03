// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Reads directions from the tokens of one call.
//
// Forms read:
// - quadrant bearings, with the angle written in any common way:
//   N 89°30'15" E, N89-30-15E, N 89 30 15 E, S45E, N 0°15' W, N 89.5 E,
//   North 89 degrees 30 minutes East, N. 89 deg. 30 min. E.;
// - due directions: North, due east, thence West;
// - azimuths: az 271.5, azimuth 271°30', or an angle with a degree mark and
//   no quadrant letters (271°30').
//
// STAND-IN DEGREE SIGNS
//
// Typed and scanned deeds put other marks where the degree sign goes. Inside
// a quadrant bearing only (N or S, a number, the mark, then minutes or the
// E or W letter), an asterisk, a caret or a letter o is read as a degree
// sign, and the call says so. A letter o glued to the number could also be
// a scanned zero ("N 4O E" may be N 40 E): it is read as a degree sign only
// when reading it as a zero would give more than 90 degrees, and minutes
// after it must carry their own mark. Otherwise the bearing is reported.
// "d" and "deg" are degree abbreviations anywhere.
//
// Read as problems, never guessed:
// - a quadrant angle over 90 degrees, minutes or seconds of 60 or more;
// - a quadrant bearing with no east or west letter (N 89 30 15);
// - a garbled quadrant bearing: N or S, then numbers with a stray mark, a
//   letter or a doubled degree sign among them, then E or W
//   (N 89#15'17" E, N 89°l5'17" E, N 89°°15' E, N 89, 15' 17" E). It is one
//   bad call, never cut into a due north and a due east;
// - an angle ending in E or W with no N or S before it (5 45°30' E, where a
//   scanned S became a 5);
// - a general direction (northerly, northeast), which is not a bearing;
// - a call by turned or deflection angle ("turning 90° to the left"),
//   which needs the bearing of the line before it to mean anything.
//
// Words that only look like directions are left alone: "the East line",
// "North Half", "Smith's", a road named "1500 N".

import { normalizeDeg, type Bearing } from './calls';
import { isSym, isWord, type Token } from './tokens';

export type BearingProblem =
  | { kind: 'angle-over-90'; text: string }
  | { kind: 'angle-over-360'; text: string }
  | { kind: 'bad-minutes'; text: string }
  | { kind: 'bad-seconds'; text: string }
  | { kind: 'bearing-incomplete'; text: string }
  /** N or S, numbers with something odd among them, then E or W. `odd` is the odd character or letters as typed, if one was found. */
  | { kind: 'bearing-garbled'; text: string; odd: string | null }
  /** An angle that ends in E or W with nothing before it for N or S. */
  | { kind: 'no-north-south'; text: string }
  | { kind: 'turned-angle'; text: string };

export type BearingHit =
  /** altMark: a stand-in degree sign that was read as one, as typed ("*", "o"). */
  | { kind: 'bearing'; bearing: Bearing; from: number; to: number; altMark?: string }
  | { kind: 'problem'; problem: BearingProblem; from: number; to: number }
  | { kind: 'vague'; word: string; from: number; to: number };

const NS: Record<string, 'n' | 's'> = { n: 'n', north: 'n', s: 's', south: 's' };
const EW: Record<string, 'e' | 'w'> = { e: 'e', east: 'e', w: 'w', west: 'w' };
const DEG_WORDS = ['deg', 'degs', 'degree', 'degrees', 'd'];
const MIN_WORDS = ['min', 'mins', 'minute', 'minutes'];
const SEC_WORDS = ['sec', 'secs', 'second', 'seconds'];

/** Words after a direction word that make it a name ("the East line"), not a direction. */
const NAME_AFTER = new Set([
  'line', 'lines', 'half', 'quarter', 'side', 'sides', 'corner', 'corners', 'edge', 'boundary', 'right', 'most', 'end', 'part',
  'portion', 'of', 'bank', 'face', 'wall', 'fence', 'row', 'street', 'road', 'avenue', 'lot', 'lots', 'addition', 'subdivision', 'branch',
]);
/** Words before a direction word that make it a name ("the North", "said East"). */
const NAME_BEFORE = new Set(['the', 'said', 'that', 'its', 'whose', 'which', 'of', 'a']);

const VAGUE = new Set([
  'northerly', 'southerly', 'easterly', 'westerly', 'northeasterly', 'northwesterly', 'southeasterly', 'southwesterly',
  'northeast', 'northwest', 'southeast', 'southwest', 'ne', 'nw', 'se', 'sw', 'nly', 'sly', 'ely', 'wly',
]);

type Mark = 'deg' | 'min' | 'sec';

function markAt(toks: readonly Token[], j: number): [Mark | null, number] {
  const tok = toks[j];
  if (isSym(tok, '°') || isWord(tok, ...DEG_WORDS)) return ['deg', skipDot(toks, j + 1)];
  if (isSym(tok, "'") || isWord(tok, ...MIN_WORDS)) return ['min', skipDot(toks, j + 1)];
  if (isSym(tok, '"') || isWord(tok, ...SEC_WORDS)) return ['sec', skipDot(toks, j + 1)];
  return [null, j];
}

function skipDot(toks: readonly Token[], j: number): number {
  return isSym(toks[j], '.') && toks[j]!.s === toks[j - 1]!.e ? j + 1 : j;
}

export interface Angle {
  deg: number;
  /** Token index just after the angle. */
  end: number;
  /** How many numbers it was written with. */
  parts: number;
  /** It had a degree, minute or second mark, or dashes. */
  marked: boolean;
  problem: 'bad-minutes' | 'bad-seconds' | null;
  /** The token index of a stand-in degree sign read as one, or null. */
  altMark: number | null;
}

/**
 * Whether the token after the degrees number at j is a stand-in degree sign
 * (an asterisk, a caret, a letter o) in a place where it can be nothing
 * else: minutes or the E or W letter come next. Gives the index after it.
 */
function altDegreeAt(toks: readonly Token[], j: number): number | null {
  const num = toks[j];
  const mark = toks[j + 1];
  if (num?.t !== 'num' || !mark) return null;
  const isO = isWord(mark, 'o');
  if (!isO && !isSym(mark, '*', '^')) return null;
  const next = toks[j + 2];
  const ewNext = next?.t === 'word' && EW[next.w] !== undefined;
  if (!ewNext && next?.t !== 'num') return null;
  if (isO) {
    // Glued to the number, the o could be a scanned zero: N 4O E may be N 40 E.
    if (mark.s === num.e) {
      const right = next?.t === 'num' && next.s === mark.e ? String(next.v) : '';
      if (Number(`${num.v}0${right}`) <= 90) return null;
    }
    // Minutes after a letter o must carry their own mark: N 89o15' E, not N 89o15 E.
    if (next?.t === 'num' && !(isSym(toks[j + 3], "'") || isWord(toks[j + 3], ...MIN_WORDS))) return null;
  }
  return j + 2;
}

/**
 * An angle starting at token i: degrees, then minutes and seconds if given,
 * with marks (89°30'15"), dashes (89-30-15) or spaces (89 30 15).
 * In 'azimuth' mode a number with no mark after a marked one ends the
 * angle, since it is the distance ("271°30' 150 ft"), and spaces alone do
 * not join numbers.
 */
export function readAngle(toks: readonly Token[], i: number, mode: 'quadrant' | 'azimuth'): Angle | null {
  const comps: { v: number; mark: Mark | null }[] = [];
  let j = i;
  let marked = false;
  let dashed = false;
  let altMark: number | null = null;
  while (comps.length < 3 && toks[j]?.t === 'num') {
    let [mark, after] = markAt(toks, j + 1);
    if (!mark && mode === 'quadrant' && comps.length === 0) {
      const alt = altDegreeAt(toks, j);
      if (alt !== null) {
        mark = 'deg';
        after = alt;
        altMark = j + 1;
      }
    }
    if (comps.length > 0 && !mark && !dashed && (mode === 'azimuth' || comps.some((c) => c.mark))) {
      // In quadrant mode an unmarked number after a marked one is still part of the angle only if
      // a quadrant letter follows it ("N 89°30 E").
      if (mode === 'azimuth' || !EW[(toks[after] as { w?: string } | undefined)?.w ?? '']) break;
    }
    comps.push({ v: (toks[j] as { v: number }).v, mark });
    if (mark) marked = true;
    j = after;
    dashed = false;
    if (isSym(toks[j], '-') && toks[j + 1]?.t === 'num' && comps.length < 3) {
      j += 1;
      dashed = true;
      marked = true;
      continue;
    }
    if (mode === 'azimuth' && !mark) break;
  }
  if (comps.length === 0) return null;
  // Put each number in its slot: a mark names the slot, an unmarked number takes the next one.
  const slots: (number | null)[] = [null, null, null];
  let next = 0;
  for (const c of comps) {
    const slot = c.mark === 'deg' ? 0 : c.mark === 'min' ? 1 : c.mark === 'sec' ? 2 : next;
    if (slot < next || slot > 2) return null;
    slots[slot] = c.v;
    next = slot + 1;
  }
  if (slots[0] === null) return null;
  const [d, m, s] = slots as [number, number | null, number | null];
  let problem: Angle['problem'] = null;
  if (m !== null && (m >= 60 || (s !== null && !Number.isInteger(m)))) problem = 'bad-minutes';
  else if (s !== null && s >= 60) problem = 'bad-seconds';
  else if ((m !== null || s !== null) && !Number.isInteger(d)) problem = 'bad-minutes';
  return { deg: d + (m ?? 0) / 60 + (s ?? 0) / 3600, end: j, parts: comps.length, marked, problem, altMark };
}

/** Marks that may sit between the numbers of a bearing. */
const ANGLE_MARKS = new Set(['°', "'", '"', '-', '.', ',']);

/**
 * Looks from the first number of a bearing (at start) for its E or W letter
 * a few tokens on, over numbers, marks and letters glued to numbers. When it
 * is there but the angle could not be read, because of a stray mark, a
 * letter, a degree sign that does not fit, or several numbers, the whole
 * stretch is one garbled bearing. Gives its end and the first odd token.
 * Null when there is no E or W, or the stretch could be a plain distance
 * ("N 100', E 50'").
 */
function garbledBearing(toks: readonly Token[], start: number): { end: number; odd: number | null } | null {
  if (toks[start]?.t !== 'num') return null;
  let odd: number | null = null;
  let hasDeg = false;
  let nums = 0;
  for (let k = start; k < Math.min(toks.length, start + 14); k++) {
    const t = toks[k]!;
    if (t.t === 'num') {
      nums += 1;
      continue;
    }
    if (t.t === 'word') {
      if (EW[t.w] && k > start) {
        // Plain numbers and marks are a distance when the first number is in feet: "North 150' 6", East 66'".
        const feetFirst = isSym(toks[start + 1], "'", '"');
        if (odd === null && !hasDeg && (nums < 2 || feetFirst)) return null;
        return { end: skipDot(toks, k + 1), odd };
      }
      if (DEG_WORDS.includes(t.w)) {
        hasDeg = true;
        continue;
      }
      if (MIN_WORDS.includes(t.w) || SEC_WORDS.includes(t.w)) continue;
      const glued = (toks[k - 1]?.t === 'num' && toks[k - 1]!.e === t.s) || (toks[k + 1]?.t === 'num' && toks[k + 1]!.s === t.e);
      if (glued && t.w.length <= 3) {
        odd ??= k;
        continue;
      }
      return null;
    }
    if (t.c === ';') return null;
    if (t.c === '°') hasDeg = true;
    else if (!ANGLE_MARKS.has(t.c)) odd ??= k;
  }
  return null;
}

/**
 * An angle that ends in an E or W letter, starting at the number at i, with
 * no N or S before it: two or more numbers, or one with a degree sign
 * (5 45°30' E, 5 45 30 E). Gives the index after the letter, or null.
 */
function orphanQuadrant(toks: readonly Token[], i: number): number | null {
  let nums = 0;
  let hasDeg = false;
  for (let k = i; k < Math.min(toks.length, i + 10); k++) {
    const t = toks[k]!;
    if (t.t === 'num') nums += 1;
    else if (t.t === 'sym') {
      if (t.c === '°' || t.c === '*' || t.c === '^') hasDeg = true;
      else if (!ANGLE_MARKS.has(t.c) || t.c === ',') return null;
    } else if (DEG_WORDS.includes(t.w)) hasDeg = true;
    else if (MIN_WORDS.includes(t.w) || SEC_WORDS.includes(t.w)) continue;
    else if (EW[t.w] && k > i) {
      if (nums < 2 && !hasDeg) return null;
      if (wordAt(toks, k + 1) && NAME_AFTER.has(wordAt(toks, k + 1)!)) return null;
      return skipDot(toks, k + 1);
    } else return null;
  }
  return null;
}

function textOf(text: string, toks: readonly Token[], from: number, to: number): string {
  return text.slice(toks[from]!.s, toks[to - 1]!.e).replace(/\s+/g, ' ').trim();
}

function wordAt(toks: readonly Token[], j: number): string | null {
  const t = toks[j];
  return t?.t === 'word' ? t.w : null;
}

/** Whether a direction word at j is a name, such as "the East line" or "Smith's", rather than a direction. */
function isName(toks: readonly Token[], j: number): boolean {
  // "the N. line", "10 ft. N. of the creek": a point after the letter is skipped.
  const next = wordAt(toks, isSym(toks[j + 1], '.') ? j + 2 : j + 1);
  if (next && NAME_AFTER.has(next)) return true;
  const prev = toks[j - 1];
  if (prev?.t === 'word' && NAME_BEFORE.has(prev.w)) return true;
  // A possessive: the s of "Smith's".
  if (prev?.t === 'sym' && prev.c === "'" && prev.e === toks[j]!.s) return true;
  // A single letter just after a number is a road name such as 1500 N or 900E.
  if (prev?.t === 'num' && (toks[j] as { w: string }).w.length === 1) return true;
  return false;
}

const TURN_WORDS = new Set(['turn', 'turning', 'turned', 'deflect', 'deflecting', 'deflection', 'deflected', 'angle', 'interior', 'exterior']);

/**
 * Every direction in the tokens, in order. The text is the original typed
 * text, for the bearing's words. Quadrant letters, angle numbers and marks
 * used by a bearing are inside its token range.
 */
export function findBearings(text: string, toks: readonly Token[]): BearingHit[] {
  const hits: BearingHit[] = [];
  let i = 0;
  while (i < toks.length) {
    const tok = toks[i]!;
    const w = tok.t === 'word' ? tok.w : null;

    // An azimuth with a word: az 271.5, azimuth 271°30'.
    if (w && (w === 'az' || w === 'azimuth' || w === 'azm')) {
      let at = skipDot(toks, i + 1);
      if (isWord(toks[at], 'of') || isSym(toks[at], '=', ':')) at += 1;
      const angle = readAngle(toks, at, 'azimuth');
      if (angle) {
        const t = textOf(text, toks, i, angle.end);
        if (angle.problem) hits.push({ kind: 'problem', problem: { kind: angle.problem, text: t }, from: i, to: angle.end });
        else if (angle.deg >= 360) hits.push({ kind: 'problem', problem: { kind: 'angle-over-360', text: t }, from: i, to: angle.end });
        else hits.push({ kind: 'bearing', bearing: { azimuthDeg: normalizeDeg(angle.deg), form: 'azimuth', text: t }, from: i, to: angle.end });
        i = angle.end;
        continue;
      }
    }

    // A quadrant bearing, or a due north or south.
    if (w && NS[w] && !isName(toks, i)) {
      const start = skipDot(toks, i + 1);
      const angle = readAngle(toks, start, 'quadrant');
      // A dash before the letter is harmless: N 89-15-17-E.
      let ewAt = angle ? angle.end : -1;
      if (angle && isSym(toks[ewAt], '-') && EW[wordAt(toks, ewAt + 1) ?? '']) ewAt += 1;
      const ewWord = angle ? wordAt(toks, ewAt) : null;
      if (angle && ewWord && EW[ewWord]) {
        const end = skipDot(toks, ewAt + 1);
        const t = textOf(text, toks, i, end);
        if (angle.problem) hits.push({ kind: 'problem', problem: { kind: angle.problem, text: t }, from: i, to: end });
        else if (angle.deg > 90) hits.push({ kind: 'problem', problem: { kind: 'angle-over-90', text: t }, from: i, to: end });
        else {
          const ns = NS[w]!;
          const ew = EW[ewWord]!;
          const a = angle.deg;
          const az = ns === 'n' ? (ew === 'e' ? a : 360 - a) : ew === 'e' ? 180 - a : 180 + a;
          const hit: BearingHit = { kind: 'bearing', bearing: { azimuthDeg: normalizeDeg(az), form: 'quadrant', text: t }, from: i, to: end };
          if (angle.altMark !== null) hit.altMark = text.slice(toks[angle.altMark]!.s, toks[angle.altMark]!.e);
          hits.push(hit);
        }
        i = end;
        continue;
      }
      const garbled = garbledBearing(toks, start);
      if (garbled) {
        const t = textOf(text, toks, i, garbled.end);
        const odd = garbled.odd === null ? null : text.slice(toks[garbled.odd]!.s, toks[garbled.odd]!.e);
        hits.push({ kind: 'problem', problem: { kind: 'bearing-garbled', text: t, odd }, from: i, to: garbled.end });
        i = garbled.end;
        continue;
      }
      if (angle && (angle.parts > 1 || angle.marked)) {
        // N 89 30 15 with no east or west: an angle with no quadrant to put it in.
        const t = textOf(text, toks, i, angle.end);
        hits.push({ kind: 'problem', problem: { kind: 'bearing-incomplete', text: t }, from: i, to: angle.end });
        i = angle.end;
        continue;
      }
      hits.push({ kind: 'bearing', bearing: { azimuthDeg: NS[w] === 'n' ? 0 : 180, form: 'due', text: dueText(text, toks, i) }, from: i, to: i + 1 });
      i += 1;
      continue;
    }

    // A due east or west.
    if (w && EW[w] && !isName(toks, i)) {
      hits.push({ kind: 'bearing', bearing: { azimuthDeg: EW[w] === 'e' ? 90 : 270, form: 'due', text: dueText(text, toks, i) }, from: i, to: i + 1 });
      i += 1;
      continue;
    }

    // A general direction: northerly, northeast.
    if (w && VAGUE.has(w) && !isName(toks, i)) {
      hits.push({ kind: 'vague', word: text.slice(tok.s, tok.e), from: i, to: i + 1 });
      i += 1;
      continue;
    }

    // An angle ending in E or W with no N or S: 5 45°30' E, where a scanned S became a 5.
    if (tok.t === 'num') {
      const end = orphanQuadrant(toks, i);
      if (end !== null) {
        hits.push({ kind: 'problem', problem: { kind: 'no-north-south', text: textOf(text, toks, i, end) }, from: i, to: end });
        i = end;
        continue;
      }
    }

    // An angle with a mark and no quadrant letters: an azimuth, unless the call is turned by an angle.
    if (tok.t === 'num') {
      const angle = readAngle(toks, i, 'azimuth');
      if (angle && (isSym(toks[i + 1], '°') || isWord(toks[i + 1], ...DEG_WORDS))) {
        const t = textOf(text, toks, i, angle.end);
        const turned = toks.slice(Math.max(0, i - 6), i).some((x) => x.t === 'word' && TURN_WORDS.has(x.w));
        if (turned) hits.push({ kind: 'problem', problem: { kind: 'turned-angle', text: t }, from: i, to: angle.end });
        else if (angle.problem) hits.push({ kind: 'problem', problem: { kind: angle.problem, text: t }, from: i, to: angle.end });
        else if (angle.deg >= 360) hits.push({ kind: 'problem', problem: { kind: 'angle-over-360', text: t }, from: i, to: angle.end });
        else hits.push({ kind: 'bearing', bearing: { azimuthDeg: normalizeDeg(angle.deg), form: 'azimuth', text: t }, from: i, to: angle.end });
        i = angle.end;
        continue;
      }
    }
    i += 1;
  }
  return hits;
}

/** The words of a due direction, with "due" if it was typed. */
function dueText(text: string, toks: readonly Token[], i: number): string {
  const from = isWord(toks[i - 1], 'due') ? i - 1 : i;
  return textOf(text, toks, from, i + 1);
}

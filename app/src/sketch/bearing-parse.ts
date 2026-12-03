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
// Read as problems, never guessed:
// - a quadrant angle over 90 degrees, minutes or seconds of 60 or more;
// - a quadrant bearing with no east or west letter (N 89 30 15);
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
  | { kind: 'turned-angle'; text: string };

export type BearingHit =
  | { kind: 'bearing'; bearing: Bearing; from: number; to: number }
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
  while (comps.length < 3 && toks[j]?.t === 'num') {
    const [mark, after] = markAt(toks, j + 1);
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
  return { deg: d + (m ?? 0) / 60 + (s ?? 0) / 3600, end: j, parts: comps.length, marked, problem };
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
  const next = wordAt(toks, j + 1);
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
      const angle = readAngle(toks, skipDot(toks, i + 1), 'quadrant');
      const ewWord = angle ? wordAt(toks, angle.end) : null;
      if (angle && ewWord && EW[ewWord]) {
        const end = skipDot(toks, angle.end + 1);
        const t = textOf(text, toks, i, end);
        if (angle.problem) hits.push({ kind: 'problem', problem: { kind: angle.problem, text: t }, from: i, to: end });
        else if (angle.deg > 90) hits.push({ kind: 'problem', problem: { kind: 'angle-over-90', text: t }, from: i, to: end });
        else {
          const ns = NS[w]!;
          const ew = EW[ewWord]!;
          const a = angle.deg;
          const az = ns === 'n' ? (ew === 'e' ? a : 360 - a) : ew === 'e' ? 180 - a : 180 + a;
          hits.push({ kind: 'bearing', bearing: { azimuthDeg: normalizeDeg(az), form: 'quadrant', text: t }, from: i, to: end });
        }
        i = end;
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

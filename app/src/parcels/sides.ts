// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Splits a parcel outline into sides, the way a plat would name them.
//
// A county outline is drawn with many points: extra points where the
// neighbours' corners fall on a straight line, points every meter or two
// along a curved street, and hundreds along a creek. A label per point would
// bury the map. The rules:
//
// 1. Points that sit within NOISE_M of a straight line through their
//    neighbours are dropped (Douglas-Peucker). That removes the extra points
//    on straight lines and the rounding of the stored outline (0.11 m units).
// 2. What is left is a chain of straight pieces, long (LONG_PIECE_M or more)
//    or short. Where two pieces meet the outline turns, and the turn decides
//    whether that point is a corner (isCorner):
//    - a turn of CORNER_DEG or more is always a corner;
//    - between two long pieces, a turn of BEND_DEG or more is a corner (a
//      real bend in a long line), and a smaller one is not;
//    - between a long piece and a short one, a turn of TANGENT_DEG or more is
//      a corner (where a straight line meets a curve or a jog);
//    - between two short pieces, anything less than CORNER_DEG is not: that
//      is a curve or a ragged edge such as a creek.
// 3. A side runs from one corner to the next. A side that is straight (no
//    point more than STRAIGHT_M, or half a percent of its length, off the
//    line between its ends) is labelled with its length. Any other side is a
//    curve or a ragged edge: it gets one label, with "about".
// 4. A long straight piece at either end of a curved side is split off as a
//    side of its own, so a lot's frontage is not lost in the curve that
//    rounds its corner. Where a straight side meets a curve with no corner
//    between them, the point where one ends and the other begins is only
//    known to a meter or so (the curve leaves the line gradually), so that
//    straight side is given with "about" as well.
// 5. Three or more sides in a row that are each curved, or shorter than
//    LONG_PIECE_M and than a tenth of the outline, are one ragged edge (a
//    creek with sharp bends): one side, with "about".
//
// Decisions (corners, straightness) are made in a flat frame in meters;
// every length is measured on the ellipsoid (geo/ground.ts).

import { pathLengthM, type LngLatPair } from '../geo/ground';
import { LocalFrame } from './local-frame';

export const NOISE_M = 0.15;
export const LONG_PIECE_M = 12;
export const CORNER_DEG = 60;
export const BEND_DEG = 10;
export const TANGENT_DEG = 3;
export const STRAIGHT_M = 0.3;
export const STRAIGHT_SHARE = 0.005;
export const RAGGED_SHARE = 0.1;
export const RAGGED_RUN = 3;
/** A joint between a straight side and a curve that turns less than this is where the curve leaves the line gradually. */
export const SOFT_DEG = 30;

export interface Side {
  /** The side's points along the outline, ends included. */
  points: LngLatPair[];
  /** Its length along the outline, in ground meters. */
  lengthM: number;
  /** The straight distance between its ends, in ground meters. */
  chordM: number;
  /** False for a curve or a ragged edge. */
  straight: boolean;
  /** Its length is given with "about": a curve, a ragged edge, or a straight side whose end meets a curve with no corner. */
  about: boolean;
}

type XY = [number, number];

/** Whether the point between two straight pieces (lengths in meters) with this turn is a corner (rule 2). */
export function isCorner(turnDeg: number, beforeM: number, afterM: number): boolean {
  if (turnDeg >= CORNER_DEG) return true;
  const longBefore = beforeM >= LONG_PIECE_M;
  const longAfter = afterM >= LONG_PIECE_M;
  if (longBefore && longAfter) return turnDeg >= BEND_DEG;
  if (longBefore || longAfter) return turnDeg >= TANGENT_DEG;
  return false;
}

/** The turn in degrees (0 to 180) at b, going from a through b to c. */
export function turnAt(a: XY, b: XY, c: XY): number {
  const h1 = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const h2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
  let d = Math.abs(h2 - h1) * (180 / Math.PI);
  if (d > 180) d = 360 - d;
  return d;
}

function offLine(a: XY, b: XY, p: XY): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  return len === 0 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs(dx * (p[1] - a[1]) - dy * (p[0] - a[0])) / len;
}

/** Douglas-Peucker on an open polyline: the indices kept, in order, ends included. */
export function simplifiedIndices(xy: readonly XY[], eps: number): number[] {
  const keep = new Set([0, xy.length - 1]);
  const stack: [number, number][] = [[0, xy.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    let worst = -1;
    let worstD = eps;
    for (let i = a + 1; i < b; i++) {
      const d = offLine(xy[a]!, xy[b]!, xy[i]!);
      if (d > worstD) [worst, worstD] = [i, d];
    }
    if (worst >= 0) {
      keep.add(worst);
      stack.push([a, worst], [worst, b]);
    }
  }
  return [...keep].sort((a, b) => a - b);
}

/** A walk along an outline: its points, the same in meters, the points kept by rule 1, and which of those are corners. */
interface Walk {
  ll: LngLatPair[];
  xy: XY[];
  keep: number[];
  corner: boolean[];
}

function walk(ll: LngLatPair[], frame: LocalFrame): Walk {
  const xy = ll.map((p) => frame.toLocal(p[0], p[1]));
  const keep = simplifiedIndices(xy, NOISE_M);
  const len = (k: number) => Math.hypot(xy[keep[k + 1]!]![0] - xy[keep[k]!]![0], xy[keep[k + 1]!]![1] - xy[keep[k]!]![1]);
  const corner = keep.map((_, k) => {
    if (k === 0 || k === keep.length - 1) return true;
    return isCorner(turnAt(xy[keep[k - 1]!]!, xy[keep[k]!]!, xy[keep[k + 1]!]!), len(k - 1), len(k));
  });
  return { ll, xy, keep, corner };
}

function makeSide(w: Walk, i: number, j: number): Side {
  const points = w.ll.slice(i, j + 1);
  const lengthM = pathLengthM(points);
  const chordM = pathLengthM([points[0]!, points[points.length - 1]!]);
  let off = 0;
  for (let k = i; k <= j; k++) off = Math.max(off, offLine(w.xy[i]!, w.xy[j]!, w.xy[k]!));
  const straight = off <= Math.max(STRAIGHT_M, STRAIGHT_SHARE * chordM);
  return { points, lengthM, chordM, straight, about: !straight };
}

/** A side as found, and whether each of its ends is a soft joint: a turn under SOFT_DEG, or a split made by rule 4. */
interface Found {
  side: Side;
  softStart: boolean;
  softEnd: boolean;
}

/** The turn at a kept point. The first and last points of a closed walk are the same point. */
function keptTurn(w: Walk, k: number, closed: boolean): number {
  const n = w.keep.length;
  if (k > 0 && k < n - 1) return turnAt(w.xy[w.keep[k - 1]!]!, w.xy[w.keep[k]!]!, w.xy[w.keep[k + 1]!]!);
  if (!closed || n < 3) return 180;
  return turnAt(w.xy[w.keep[n - 2]!]!, w.xy[0]!, w.xy[w.keep[1]!]!);
}

/** One side between two corners (kept is its run of kept indices), with long straight ends split off a curve (rule 4). */
function sideRun(w: Walk, kept: readonly number[], softStart: boolean, softEnd: boolean): Found[] {
  const whole = makeSide(w, kept[0]!, kept[kept.length - 1]!);
  if (whole.straight || kept.length <= 2) return [{ side: whole, softStart, softEnd }];
  const len = (k: number) => Math.hypot(w.xy[kept[k + 1]!]![0] - w.xy[kept[k]!]![0], w.xy[kept[k + 1]!]![1] - w.xy[kept[k]!]![1]);
  if (!kept.slice(0, -1).some((_, k) => len(k) < LONG_PIECE_M)) return [{ side: whole, softStart, softEnd }];
  let a = 0;
  let b = kept.length - 1;
  const head: Found[] = [];
  const tail: Found[] = [];
  if (len(0) >= LONG_PIECE_M && b - a > 1) {
    head.push({ side: makeSide(w, kept[0]!, kept[1]!), softStart, softEnd: true });
    a = 1;
  }
  if (len(b - 1) >= LONG_PIECE_M && b - a > 1) {
    tail.push({ side: makeSide(w, kept[b - 1]!, kept[b]!), softStart: true, softEnd });
    b -= 1;
  }
  const middle: Found = { side: makeSide(w, kept[a]!, kept[b]!), softStart: head.length > 0 || softStart, softEnd: tail.length > 0 || softEnd };
  return [...head, middle, ...tail];
}

/** Rule 5: three or more short or curved sides in a row become one ragged side. */
function mergeRagged(found: readonly Found[]): Found[] {
  const total = found.reduce((s, f) => s + f.side.lengthM, 0);
  const irregular = (f: Found) => !f.side.straight || (f.side.lengthM < LONG_PIECE_M && f.side.lengthM < RAGGED_SHARE * total);
  const out: Found[] = [];
  let i = 0;
  while (i < found.length) {
    let j = i;
    while (j < found.length && irregular(found[j]!)) j++;
    if (j - i >= RAGGED_RUN) {
      const run = found.slice(i, j);
      const points = [run[0]!.side.points[0]!, ...run.flatMap((f) => f.side.points.slice(1))];
      const side: Side = {
        points,
        lengthM: run.reduce((s, f) => s + f.side.lengthM, 0),
        chordM: pathLengthM([points[0]!, points[points.length - 1]!]),
        straight: false,
        about: true,
      };
      out.push({ side, softStart: run[0]!.softStart, softEnd: run[run.length - 1]!.softEnd });
      i = j;
    } else {
      out.push(found[i]!);
      i++;
    }
  }
  return out;
}

function sidesOf(w: Walk, closed: boolean): Side[] {
  const raw: Found[] = [];
  let from = 0;
  for (let k = 1; k < w.keep.length; k++) {
    if (!w.corner[k]) continue;
    raw.push(...sideRun(w, w.keep.slice(from, k + 1), keptTurn(w, from, closed) < SOFT_DEG, keptTurn(w, k, closed) < SOFT_DEG));
    from = k;
  }
  const found = mergeRagged(raw);
  // Rule 4, second part: a straight side that meets a curve at a soft joint is "about".
  const n = found.length;
  return found.map((f, i) => {
    if (f.side.about) return f.side;
    const prev = i > 0 ? found[i - 1] : closed ? found[n - 1] : undefined;
    const next = i < n - 1 ? found[i + 1] : closed ? found[0] : undefined;
    const meetsCurve = (f.softStart && !!prev && !prev.side.straight) || (f.softEnd && !!next && !next.side.straight);
    return meetsCurve ? { ...f.side, about: true } : f.side;
  });
}

/**
 * The sides of an outline in longitude and latitude: a closed ring (the
 * first point may or may not be repeated at the end) or an open chain,
 * whose two ends are taken as corners.
 */
export function outlineSides(points: readonly LngLatPair[], closed: boolean): Side[] {
  const pts: LngLatPair[] = [];
  for (const p of points) {
    const last = pts[pts.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) pts.push(p);
  }
  if (closed && pts.length > 1 && pts[0]![0] === pts[pts.length - 1]![0] && pts[0]![1] === pts[pts.length - 1]![1]) pts.pop();
  if (pts.length < 2 || (closed && pts.length < 3)) return [];
  let cx = 0;
  let cy = 0;
  for (const p of pts) {
    cx += p[0];
    cy += p[1];
  }
  const frame = new LocalFrame(cx / pts.length, cy / pts.length);
  if (!closed) return sidesOf(walk(pts, frame), false);

  // A closed ring is walked once round, from a corner back to it. Start at
  // the sharpest turn, which is a corner if the ring has any.
  const n = pts.length;
  const xy = pts.map((p) => frame.toLocal(p[0], p[1]));
  let start = 0;
  let sharpest = -1;
  for (let i = 0; i < n; i++) {
    const t = turnAt(xy[(i + n - 1) % n]!, xy[i]!, xy[(i + 1) % n]!);
    if (t > sharpest) [sharpest, start] = [t, i];
  }
  const round = (from: number) => [...pts.slice(from), ...pts.slice(0, from), pts[from]!];
  let w = walk(round(start), frame);
  const k = w.keep.length;
  const len = (a: number) => Math.hypot(w.xy[w.keep[a + 1]!]![0] - w.xy[w.keep[a]!]![0], w.xy[w.keep[a + 1]!]![1] - w.xy[w.keep[a]!]![1]);
  if (k < 3 || !isCorner(keptTurn(w, 0, true), len(k - 2), len(0))) {
    // The start is not a corner after all: begin at the first corner there is.
    const first = w.corner.findIndex((c, i) => c && i > 0 && i < k - 1);
    // No corner anywhere (a pond, a round lot): one curved side all the way round.
    if (first < 0) return [makeSide(w, 0, w.ll.length - 1)];
    w = walk(round((start + w.keep[first]!) % n), frame);
  }
  return sidesOf(w, true);
}

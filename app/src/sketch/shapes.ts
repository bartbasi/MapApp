// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Lots drawn from a few numbers instead of a description: they are turned
// into ordinary calls, so the same walk, closure and placement serve them.
//
// Both shapes are seen from the street: the user stands in the street,
// facing the lot. The front line runs from the front left corner to the
// front right corner, and the lot lies beyond it, which is to the left of
// that direction. So a lot with its front on a street to the south and its
// front line running due east lies to the north.
//
// THE RECTANGLE
//
// Frontage, depth and the bearing of the front line ("66 by 132", most town
// lots). The calls start at the chosen front corner and go round the lot.
//
// THE FOUR-SIDED LOT
//
// Four sides (front, right, back, left) and the angle inside the lot at the
// front left corner, between the front and the left side. That is enough,
// with one rule: the front and the left side fix the front left, front
// right and back left corners. The back right corner is where the right
// side and the back meet; two places fit, one on each side of the line from
// the front right corner to the back left corner. The one away from the
// front left corner is taken, the ordinary lot shape. The other makes a lot
// whose back right corner points into it, or whose sides cross; such a lot
// has to be typed as calls. Four sides with no angle are not enough: a
// four-sided frame folds like a hinge.

import { computedBearing, normalizeDeg, type LineCall } from './calls';

export type FrontCorner = 'front-left' | 'front-right';

export interface RectangleSpec {
  frontageFt: number;
  depthFt: number;
  /**
   * The direction from the front left corner to the front right corner,
   * degrees clockwise from north; null when it is set on the ground instead,
   * by pointing or by a second corner (the figure is then drawn with its
   * front running north and turned when placed).
   */
  frontBearingDeg: number | null;
  /** The corner the calls start from, where the user will stand. */
  start: FrontCorner;
}

export interface FourSidedSpec {
  frontFt: number;
  rightFt: number;
  backFt: number;
  leftFt: number;
  /** The angle inside the lot at the front left corner, between the front and the left side; more than 0 and less than 180. */
  frontLeftAngleDeg: number;
  /** As for RectangleSpec. */
  frontBearingDeg: number | null;
  start: FrontCorner;
}

export type ShapeResult = { ok: true; calls: LineCall[] } | { ok: false; reason: ShapeProblem };

export type ShapeProblem = 'not-positive' | 'angle-out-of-range' | 'sides-do-not-meet';

function line(azimuthDeg: number, distanceFt: number): LineCall {
  return { kind: 'line', bearing: computedBearing(azimuthDeg), distanceFt, span: null, notes: [] };
}

/** Calls round a lot given by its four corners in order front left, front right, back right, back left, from the start corner. */
function roundFrom(legs: LineCall[], start: FrontCorner): LineCall[] {
  // legs run FL→FR, FR→BR, BR→BL, BL→FL; from the front right the walk is the same loop begun one leg later.
  return start === 'front-left' ? legs : [...legs.slice(1), legs[0]!];
}

export function rectangleCalls(spec: RectangleSpec): ShapeResult {
  const { frontageFt: w, depthFt: d } = spec;
  const f = spec.frontBearingDeg ?? 0;
  if (!(w > 0) || !(d > 0) || !Number.isFinite(f)) return { ok: false, reason: 'not-positive' };
  const into = f - 90; // from the front into the lot: to the left of the front line
  const legs = [line(f, w), line(into, d), line(f + 180, w), line(into + 180, d)];
  return { ok: true, calls: roundFrom(legs, spec.start) };
}

export function fourSidedCalls(spec: FourSidedSpec): ShapeResult {
  const { frontFt: a, rightFt: b, backFt: c, leftFt: d, frontLeftAngleDeg: angle } = spec;
  const f = spec.frontBearingDeg ?? 0;
  if (![a, b, c, d].every((x) => x > 0) || !Number.isFinite(f)) return { ok: false, reason: 'not-positive' };
  if (!(angle > 0 && angle < 180)) return { ok: false, reason: 'angle-out-of-range' };
  const rad = Math.PI / 180;
  // Work with the front along +x and the lot above it (y > 0); turn to the front bearing at the end.
  const fr: [number, number] = [a, 0];
  const bl: [number, number] = [d * Math.cos(angle * rad), d * Math.sin(angle * rad)];
  const dx = bl[0] - fr[0];
  const dy = bl[1] - fr[1];
  const diag = Math.hypot(dx, dy);
  if (diag > b + c || diag < Math.abs(b - c)) return { ok: false, reason: 'sides-do-not-meet' };
  // Circle meeting: the point at distance b from fr and c from bl, on the side of the diagonal away from the front left corner (the origin).
  const along = (b * b - c * c + diag * diag) / (2 * diag);
  const h = Math.sqrt(Math.max(0, b * b - along * along));
  const mx = fr[0] + (dx * along) / diag;
  const my = fr[1] + (dy * along) / diag;
  const nx = -dy / diag;
  const ny = dx / diag;
  // The origin is on the side where (0 - m)·n is positive or negative; take the other.
  const originSide = (0 - mx) * nx + (0 - my) * ny;
  const sign = originSide > 0 ? -1 : 1;
  const br: [number, number] = [mx + sign * h * nx, my + sign * h * ny];
  const corners: [number, number][] = [[0, 0], fr, br, bl];
  // A direction in this frame (x along the front, y into the lot) as a bearing: the front is at f, into the lot at f - 90.
  const bearingOf = (p: [number, number], q: [number, number]) => normalizeDeg(f - (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI);
  const legs = corners.map((p, i) => {
    const q = corners[(i + 1) % 4]!;
    return line(bearingOf(p, q), Math.hypot(q[0] - p[0], q[1] - p[1]));
  });
  return { ok: true, calls: roundFrom(legs, spec.start) };
}

// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Walks the calls of a description in a flat plane, in feet: x to the east
// and y to the north of the description's north, starting at a corner.
//
// - Each call moves along its bearing (a line) or along its chord (a curve).
// - The gap between where the walk ends and where it started is the
//   misclosure. A perfect description has none; rounding leaves a little;
//   a typing slip or a missing call leaves a lot.
// - The area is the shoelace sum over the corners, plus or minus the
//   sliver between each curve and its chord: R²/2 × (Δ − sin Δ), added when
//   the curve bulges out of the figure and taken away when it bulges in.
//   A figure that does not close is measured as if closed by the gap.
// - The compass rule (Bowditch) spreads the misclosure over the calls in
//   proportion to their lengths, so the adjusted figure closes. It is a
//   separate figure, labelled as adjusted: the description as written is
//   never changed silently.

import { callAzimuthDeg, callLengthFt, chordFt, computedBearing, type Call, type CurveCall, type LineCall } from './calls';

/** A point in the plane, in feet: [east, north]. */
export type XY = readonly [number, number];

const DEG = Math.PI / 180;

export interface Leg {
  call: Call;
  from: XY;
  to: XY;
  /** Along the line, or along the arc for a curve. */
  lengthFt: number;
  /** The straight distance from start to end. */
  chordFt: number;
}

export interface Closure {
  /** The vector from the end of the walk back to its start, in feet. */
  dx: number;
  dy: number;
  /** Its length. */
  gapFt: number;
  /** Its direction, from the end back to the start, degrees clockwise from north. */
  azimuthDeg: number;
  /** The perimeter divided by the gap ("1 in 5,000"); null when the gap is zero. */
  ratio: number | null;
}

export interface Traverse {
  legs: Leg[];
  /** Each leg's start, then the end of the walk: one more point than legs. */
  points: XY[];
  perimeterFt: number;
  closure: Closure;
  /** Square feet of the figure, closed by the gap if it does not close. */
  areaSqFt: number;
}

function offset(az: number, d: number): [number, number] {
  return [d * Math.sin(az * DEG), d * Math.cos(az * DEG)];
}

/** Walks the calls from a start point (the origin by default). */
export function walkCalls(calls: readonly Call[], start: XY = [0, 0]): Traverse {
  const legs: Leg[] = [];
  const points: XY[] = [start];
  let at = start;
  let perimeter = 0;
  for (const call of calls) {
    const chord = call.kind === 'line' ? call.distanceFt : chordFt(call);
    const [dx, dy] = offset(callAzimuthDeg(call), chord);
    const to: XY = [at[0] + dx, at[1] + dy];
    const lengthFt = callLengthFt(call);
    legs.push({ call, from: at, to, lengthFt, chordFt: chord });
    points.push(to);
    perimeter += lengthFt;
    at = to;
  }
  const dx = start[0] - at[0];
  const dy = start[1] - at[1];
  const gapFt = Math.hypot(dx, dy);
  const azimuthDeg = gapFt === 0 ? 0 : ((Math.atan2(dx, dy) / DEG) % 360 + 360) % 360;
  const closure: Closure = { dx, dy, gapFt, azimuthDeg, ratio: gapFt === 0 ? null : perimeter / gapFt };
  return { legs, points, perimeterFt: perimeter, closure, areaSqFt: Math.abs(signedAreaSqFt(legs, points)) };
}

/** The sliver between a curve and its chord, in square feet. */
export function curveSliverSqFt(c: CurveCall): number {
  const d = c.deltaDeg * DEG;
  return ((c.radiusFt * c.radiusFt) / 2) * (d - Math.sin(d));
}

/** Signed area, positive counterclockwise, of the corners closed back to the first, with each curve's sliver. */
function signedAreaSqFt(legs: readonly Leg[], points: readonly XY[]): number {
  const n = points.length;
  if (n < 3) return 0;
  let s = 0;
  for (let i = 0; i < n; i++) {
    const a = points[i]!;
    const b = points[(i + 1) % n]!;
    s += a[0] * b[1] - b[0] * a[1];
  }
  s /= 2;
  // A curve to the left bulges to the right of its chord: outward on a counterclockwise walk.
  for (const leg of legs) if (leg.call.kind === 'curve') s += (leg.call.turn === 'left' ? 1 : -1) * curveSliverSqFt(leg.call);
  return s;
}

/** Points along a leg for drawing: its two ends for a line, and points no more than maxStepDeg apart along a curve. */
export function legPoints(leg: Leg, maxStepDeg = 2): XY[] {
  if (leg.call.kind === 'line') return [leg.from, leg.to];
  const c = leg.call;
  const delta = c.deltaDeg * DEG;
  // The center is off the chord's middle, toward the turn side, by R cos(Δ/2) (past the chord when Δ is over 180°).
  const ux = (leg.to[0] - leg.from[0]) / (leg.chordFt || 1);
  const uy = (leg.to[1] - leg.from[1]) / (leg.chordFt || 1);
  const side = c.turn === 'right' ? 1 : -1;
  const radius = leg.chordFt / (2 * Math.sin(delta / 2));
  const off = radius * Math.cos(delta / 2);
  const cx = (leg.from[0] + leg.to[0]) / 2 + side * uy * off;
  const cy = (leg.from[1] + leg.to[1]) / 2 - side * ux * off;
  const a0 = Math.atan2(leg.from[1] - cy, leg.from[0] - cx);
  const steps = Math.max(2, Math.ceil(c.deltaDeg / maxStepDeg));
  const out: XY[] = [leg.from];
  for (let k = 1; k < steps; k++) {
    const a = a0 - side * delta * (k / steps);
    out.push([cx + radius * Math.cos(a), cy + radius * Math.sin(a)]);
  }
  out.push(leg.to);
  return out;
}

/**
 * The compass rule: every point moves against the misclosure by its share
 * of the distance walked to it, so the walk ends where it began. Each call
 * is rebuilt from its moved ends: a line gets a new bearing and length, a
 * curve keeps its central angle and turn and gets a new chord and radius.
 */
export function compassAdjust(t: Traverse): Traverse {
  const start = t.points[0]!;
  if (t.closure.gapFt === 0 || t.perimeterFt === 0) return t;
  const ex = -t.closure.dx;
  const ey = -t.closure.dy;
  let walked = 0;
  const moved: XY[] = [start];
  for (const leg of t.legs) {
    walked += leg.lengthFt;
    const share = walked / t.perimeterFt;
    moved.push([leg.to[0] - ex * share, leg.to[1] - ey * share]);
  }
  const calls: Call[] = t.legs.map((leg, i) => {
    const a = moved[i]!;
    const b = moved[i + 1]!;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const chord = Math.hypot(dx, dy);
    const bearing = computedBearing(Math.atan2(dx, dy) / DEG);
    if (leg.call.kind === 'line') {
      const line: LineCall = { kind: 'line', bearing, distanceFt: chord, span: leg.call.span, notes: leg.call.notes };
      return line;
    }
    const radiusFt = chord / (2 * Math.sin((leg.call.deltaDeg * DEG) / 2));
    const curve: CurveCall = { ...leg.call, chord: bearing, radiusFt };
    return curve;
  });
  const adjusted = walkCalls(calls, start);
  // The rebuilt walk lands back on the start but for rounding in the last bit: make it exact.
  return { ...adjusted, closure: { dx: 0, dy: 0, gapFt: 0, azimuthDeg: 0, ratio: null } };
}

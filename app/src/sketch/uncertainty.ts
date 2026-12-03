// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// How far off the drawn lines may be, in feet, at each corner of a sketch.
//
// THE RULE
//
// Four sources of error, each taken at its usual size, added as the root of
// the sum of their squares (they are independent of each other, and that
// is how independent errors combine; it gives a figure of the same kind as
// the phone's accuracy, which the true position is inside about two times
// in three):
//
// 1. Position. The whole figure moves with the anchor, so every corner is
//    off by as much as the anchor: its GPS accuracy, or for a tapped point
//    TAPPED_POINT_ACCURACY_M.
//
// 2. Turn. A corner at distance r from the anchor moves sideways by about
//    r × the error in the figure's turn (in radians).
//    - With one anchor, the turn is only as good as the description's
//      north: ONE_ANCHOR_TURN_DEG (1 degree) unless the caller gives more.
//      One degree moves a corner 1.75 ft for every 100 ft from the anchor:
//      5.2 ft at 300 ft, 23 ft at a quarter mile. A description in magnetic
//      bearings from long ago can be off by several degrees; that is the
//      caller's to pass in.
//    - With a second point at distance b from the anchor, the turn is set
//      by the two fixes, each off by its accuracy: the line between them is
//      off sideways by about √(a1² + a2²), so the turn by that over b. Two
//      fixes close together give a poor turn: 15 ft fixes 100 ft apart
//      leave 12 degrees. When that is worse than the one-anchor allowance,
//      the result says so (secondPointHelps is false).
//
// 3. Scale. Only when the user chose to stretch the figure to the second
//    point: the stretch is off by √(a1² + a2²) / b, so a corner at r moves
//    by r times that, along the line from the anchor.
//
// 4. The description itself. Its misclosure says its calls disagree with
//    each other by that much; where along the figure the error lies is not
//    known, so the whole gap is allowed at every corner but the anchor.
//
// The figure is rounded up to the next whole foot. It says nothing about
// whether the description is the right one, or whether the corner the user
// stood on is the corner the description starts from.

export const ONE_ANCHOR_TURN_DEG = 1;

/**
 * The accuracy given to a point tapped on the map, in meters: aerial
 * imagery here is placed to a meter or two, and a corner pin cannot be seen
 * on it, so the user taps a fence corner or a road crossing near it. A
 * judgement, not a measurement.
 */
export const TAPPED_POINT_ACCURACY_M = 5;

const FT_PER_M = 1 / 0.3048;

export interface UncertaintyInput {
  /** The anchor's accuracy in meters (GPS accuracy, or TAPPED_POINT_ACCURACY_M). */
  anchorAccuracyM: number;
  /** The second point, if the figure was turned to one. */
  second: { accuracyM: number; baselineFt: number } | null;
  /** True when the figure was stretched to the second point. */
  scaled: boolean;
  /** The description's misclosure in feet (0 for a shape). */
  misclosureFt: number;
  /** Each corner's distance from the anchor, in feet. */
  distancesFt: readonly number[];
  /** With one anchor: how far the description's north may be from true, in degrees. Default ONE_ANCHOR_TURN_DEG. */
  turnAllowanceDeg?: number;
}

export interface Uncertainty {
  /** For each corner, in whole feet. */
  perCornerFt: number[];
  /** The largest, at the corner farthest out. */
  largestFt: number;
  /** Which corner that is. */
  largestAt: number;
  /** The four parts at that corner, in feet, before rounding. */
  parts: { positionFt: number; turnFt: number; scaleFt: number; closureFt: number };
  /** The turn error used, in degrees. */
  turnDeg: number;
  /** With a second point: whether it gives a better turn than the one-anchor allowance. */
  secondPointHelps: boolean | null;
}

export function sketchUncertainty(input: UncertaintyInput): Uncertainty {
  const allowance = input.turnAllowanceDeg ?? ONE_ANCHOR_TURN_DEG;
  const anchorFt = input.anchorAccuracyM * FT_PER_M;
  let turnRad = (allowance * Math.PI) / 180;
  let scaleShare = 0;
  let secondPointHelps: boolean | null = null;
  if (input.second && input.second.baselineFt > 0) {
    const pairFt = Math.hypot(anchorFt, input.second.accuracyM * FT_PER_M);
    const fitted = Math.atan2(pairFt, input.second.baselineFt);
    secondPointHelps = fitted < turnRad;
    turnRad = fitted;
    if (input.scaled) scaleShare = pairFt / input.second.baselineFt;
  }
  const at = (r: number) => {
    const positionFt = anchorFt;
    const turnFt = r * Math.sin(turnRad);
    const scaleFt = r * scaleShare;
    const closureFt = r > 0 ? input.misclosureFt : 0;
    return { positionFt, turnFt, scaleFt, closureFt, total: Math.hypot(positionFt, turnFt, scaleFt, closureFt) };
  };
  const all = input.distancesFt.map(at);
  let largestAt = 0;
  all.forEach((a, i) => {
    if (a.total > all[largestAt]!.total) largestAt = i;
  });
  const worst = all[largestAt] ?? at(0);
  return {
    perCornerFt: all.map((a) => Math.ceil(a.total - 1e-9)),
    largestFt: Math.ceil(worst.total - 1e-9),
    largestAt,
    parts: { positionFt: worst.positionFt, turnFt: worst.turnFt, scaleFt: worst.scaleFt, closureFt: worst.closureFt },
    turnDeg: (turnRad * 180) / Math.PI,
    secondPointHelps,
  };
}

/** How far a one degree turn moves a point at a distance, in feet. */
export function oneDegreeFt(distanceFt: number): number {
  return distanceFt * Math.sin(Math.PI / 180);
}

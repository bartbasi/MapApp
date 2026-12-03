// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Snapping a measuring point to a property corner or a property line.
//
// THE RULE
//
// - A corner reaches farther than a line: 1.5 times the line's reach, and
//   never less than 1 m (about 3 ft), so a point put down a foot or two from
//   a corner takes the corner even at the closest zoom, where the line's
//   reach shrinks to half a meter. A corner is what a user lines a
//   measurement up on, and a point on a line beside the corner moves a leg
//   and the area (finding F5: 2 ft off a corner moved a leg by 2 ft and the
//   area by 4 percent).
// - Any corner within its reach wins over every line, the nearest corner
//   first. Otherwise the nearest point of the nearest line within its reach
//   is taken. Otherwise the point stays where it is.
//
// Distances are in a flat frame in meters around the point, which is exact
// enough over the few meters of reach.

import type { LngLatPair } from '../geo/ground';
import { LocalFrame } from '../parcels/local-frame';
import { nearestT } from '../parcels/planar';
import type { SnapKind } from './measure-path';

export interface SnapTargets {
  corners: LngLatPair[];
  lines: [LngLatPair, LngLatPair][];
  /** A parcel archive covers the spot: false where there are no property lines at all to snap to (the tools then say so). */
  covered?: boolean;
}

export const NO_TARGETS: SnapTargets = { corners: [], lines: [], covered: false };

export interface Snapped {
  at: LngLatPair;
  kind: SnapKind;
  /** How far the point was moved, in meters. */
  distanceM: number;
}

/** The reach of a snap to a line on screen: about a fingertip's half width. */
export const SNAP_PX = 24;
/** A line's reach is never less or more than this on the ground, in meters, whatever the zoom. */
export const SNAP_MIN_M = 0.5;
export const SNAP_MAX_M = 15;
/** A corner reaches this many times as far as a line, and never less than CORNER_MIN_M. */
export const CORNER_REACH_RATIO = 1.5;
export const CORNER_MIN_M = 1;

/** The snap reach to a line in meters, for the map's meters per pixel at the point. */
export function snapRadiusM(metersPerPixel: number): number {
  return Math.min(SNAP_MAX_M, Math.max(SNAP_MIN_M, SNAP_PX * metersPerPixel));
}

/** The reach to a corner for a line reach: farther, so a corner wins near itself. Also how far to ask for targets. */
export function cornerReachM(lineReachM: number): number {
  return Math.max(CORNER_MIN_M, CORNER_REACH_RATIO * lineReachM);
}

/** Where a point snaps to, or null when no corner or line is within reach. `radiusM` is the line's reach. */
export function snapPoint(p: LngLatPair, targets: SnapTargets, radiusM: number): Snapped | null {
  const f = new LocalFrame(p[0], p[1]);
  const cornerM = cornerReachM(radiusM);
  let best: Snapped | null = null;
  for (const c of targets.corners) {
    const [x, y] = f.toLocal(c[0], c[1]);
    const d = Math.hypot(x, y);
    if (d <= cornerM && (!best || d < best.distanceM)) best = { at: c, kind: 'corner', distanceM: d };
  }
  if (best) return best;
  for (const [a, b] of targets.lines) {
    const [ax, ay] = f.toLocal(a[0], a[1]);
    const [bx, by] = f.toLocal(b[0], b[1]);
    const t = nearestT(ax, ay, bx, by, 0, 0);
    const x = ax + (bx - ax) * t;
    const y = ay + (by - ay) * t;
    const d = Math.hypot(x, y);
    if (d <= radiusM && (!best || d < best.distanceM)) best = { at: f.toLngLat(x, y), kind: 'line', distanceM: d };
  }
  return best;
}

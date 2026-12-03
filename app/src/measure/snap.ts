// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Snapping a measuring point to a property corner or a property line. A
// corner within reach wins over a line, because a corner is what a user
// lines a measurement up on; otherwise the nearest point of the nearest line
// within reach is taken. Distances are in a flat frame in meters around the
// point, which is exact enough over the few meters of reach.

import type { LngLatPair } from '../geo/ground';
import { LocalFrame } from '../parcels/local-frame';
import { nearestT } from '../parcels/planar';
import type { SnapKind } from './measure-path';

export interface SnapTargets {
  corners: LngLatPair[];
  lines: [LngLatPair, LngLatPair][];
}

export const NO_TARGETS: SnapTargets = { corners: [], lines: [] };

export interface Snapped {
  at: LngLatPair;
  kind: SnapKind;
  /** How far the point was moved, in meters. */
  distanceM: number;
}

/** The reach of a snap on screen: about a fingertip's half width. */
export const SNAP_PX = 24;
/** The reach is never less or more than this on the ground, in meters, whatever the zoom. */
export const SNAP_MIN_M = 0.5;
export const SNAP_MAX_M = 15;

/** The snap reach in meters for the map's meters per pixel at the point. */
export function snapRadiusM(metersPerPixel: number): number {
  return Math.min(SNAP_MAX_M, Math.max(SNAP_MIN_M, SNAP_PX * metersPerPixel));
}

/** Where a point snaps to, or null when no corner or line is within reach. */
export function snapPoint(p: LngLatPair, targets: SnapTargets, radiusM: number): Snapped | null {
  const f = new LocalFrame(p[0], p[1]);
  let best: Snapped | null = null;
  for (const c of targets.corners) {
    const [x, y] = f.toLocal(c[0], c[1]);
    const d = Math.hypot(x, y);
    if (d <= radiusM && (!best || d < best.distanceM)) best = { at: c, kind: 'corner', distanceM: d };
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

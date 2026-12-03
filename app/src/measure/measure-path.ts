// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The measuring tool's path: the points the user has placed, each leg's
// length, the total, and the area once the shape is closed. Plain data and
// pure functions: every change returns a new path. Lengths and areas are
// measured on the ellipsoid (geo/ground.ts).

import { groundDistanceM, ringAreaM2, type LngLatPair } from '../geo/ground';
import { LocalFrame } from '../parcels/local-frame';

export type SnapKind = 'corner' | 'line';

export interface MeasurePoint {
  at: LngLatPair;
  /** The point was moved onto a property corner or line. */
  snap: SnapKind | null;
  /** The point is the phone's GPS position when it was placed. */
  gps: { accuracyM: number } | null;
}

export interface MeasurePath {
  points: MeasurePoint[];
  /** The last point joins the first: the shape has an area. */
  closed: boolean;
}

export const EMPTY_PATH: MeasurePath = { points: [], closed: false };

/** The fewest points that make a shape with an area. */
export const MIN_SHAPE_POINTS = 3;

export function addPoint(p: MeasurePath, point: MeasurePoint): MeasurePath {
  if (p.closed) return p;
  const last = p.points[p.points.length - 1];
  // The same spot twice adds nothing.
  if (last && last.at[0] === point.at[0] && last.at[1] === point.at[1]) return p;
  return { points: [...p.points, point], closed: false };
}

/** Takes back the last step: reopens a closed shape, or removes the last point. */
export function undo(p: MeasurePath): MeasurePath {
  if (p.closed) return { points: p.points, closed: false };
  return { points: p.points.slice(0, -1), closed: false };
}

export function canClose(p: MeasurePath): boolean {
  return !p.closed && p.points.length >= MIN_SHAPE_POINTS;
}

export function closeShape(p: MeasurePath): MeasurePath {
  return canClose(p) ? { points: p.points, closed: true } : p;
}

/** Each leg's length in ground meters, in order; the leg back to the first point last when closed. */
export function legsM(p: MeasurePath): number[] {
  const legs: number[] = [];
  for (let i = 1; i < p.points.length; i++) legs.push(groundDistanceM(p.points[i - 1]!.at, p.points[i]!.at));
  if (p.closed && p.points.length >= 2) legs.push(groundDistanceM(p.points[p.points.length - 1]!.at, p.points[0]!.at));
  return legs;
}

export function totalM(p: MeasurePath): number {
  return legsM(p).reduce((s, l) => s + l, 0);
}

/** Whether two segments cross (touching at a shared end does not count). */
function crosses(a: [number, number], b: [number, number], c: [number, number], d: [number, number]): boolean {
  const orient = (p: [number, number], q: [number, number], r: [number, number]) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return orient(a, b, c) * orient(a, b, d) < 0 && orient(c, d, a) * orient(c, d, b) < 0;
}

/** Whether the closed shape's edges cross each other: then it has no single area. */
export function selfCrossing(p: MeasurePath): boolean {
  const n = p.points.length;
  if (n < 4) return false;
  const f = new LocalFrame(p.points[0]!.at[0], p.points[0]!.at[1]);
  const xy = p.points.map((q) => f.toLocal(q.at[0], q.at[1]));
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue; // neighbours across the closing point
      if (crosses(xy[i]!, xy[(i + 1) % n]!, xy[j]!, xy[(j + 1) % n]!)) return true;
    }
  }
  return false;
}

/** The area in square meters of a closed shape, or null when it is open or crosses itself. */
export function areaM2(p: MeasurePath): number | null {
  if (!p.closed || p.points.length < MIN_SHAPE_POINTS || selfCrossing(p)) return null;
  return ringAreaM2(p.points.map((q) => q.at));
}

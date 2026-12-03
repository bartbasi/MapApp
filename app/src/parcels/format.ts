// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Compass points for the position readout. Distances are written by the
// app's one distance formatter, formatDistance in ui/format.ts.

export type CompassPoint = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

const POINTS: readonly CompassPoint[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

/** The nearest of the eight compass points to a bearing in degrees. Any bearing is accepted, including negative ones. */
export function compassPoint(bearingDeg: number): CompassPoint {
  const b = ((bearingDeg % 360) + 360) % 360;
  return POINTS[Math.round(b / 45) % 8] ?? 'N';
}

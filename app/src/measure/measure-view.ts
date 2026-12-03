// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Every word the measuring tool says. Plain words, feet first with meters
// in brackets, as the rest of the app.

import { groundDistanceM, type LngLatPair } from '../geo/ground';
import { accuracyText } from '../position/messages';
import { formatArea, formatDistance } from '../ui/format';
import { areaM2, legsM, selfCrossing, totalM, type MeasurePath, type SnapKind } from './measure-path';

const len = (m: number) => formatDistance(m, { milesFrom: 5280 }).text;

export interface MeasureView {
  /** The large line: the total, or what to do first. */
  headline: string;
  /** Each leg's length, in order. */
  legs: string[];
  /** The closed shape's area, or why there is none. */
  area: string | null;
  /** The distance from the last point to the crosshair, while placing points. */
  next: string | null;
  /** Where the next point will snap, or that the last one did. */
  snap: string | null;
  /** That the path starts at the GPS position, with its accuracy. */
  gps: string | null;
}

const SNAP_WORDS: Record<SnapKind, string> = { corner: 'a property corner', line: 'a property line' };

export function measureView(path: MeasurePath, aim: LngLatPair | null, target: SnapKind | null): MeasureView {
  const n = path.points.length;
  const legs = legsM(path).map((m, i) => `${i + 1}. ${len(m)}`);
  let headline: string;
  if (n === 0) headline = 'Move the map to put the cross on the first spot, then tap Add point.';
  else if (n === 1) headline = 'Move the map to the next spot.';
  else headline = `${path.closed ? 'Perimeter' : 'Total'} ${len(totalM(path))}`;
  let area: string | null = null;
  if (path.closed) {
    const a = areaM2(path);
    area = a !== null ? `Area ${formatArea(a).text}` : selfCrossing(path) ? 'The shape crosses itself, so it has no single area.' : null;
  }
  const last = path.points[n - 1];
  const next = !path.closed && last && aim ? `To the cross: ${len(groundDistanceM(last.at, aim))}` : null;
  let snap: string | null = null;
  if (!path.closed && target) snap = `The next point will snap to ${SNAP_WORDS[target]}.`;
  else if (last?.snap) snap = `The last point snapped to ${SNAP_WORDS[last.snap]}.`;
  const first = path.points[0];
  const gps = first?.gps ? `Starts at your position. ${accuracyText(first.gps.accuracyM)}.` : null;
  return { headline, legs, area, next, snap, gps };
}

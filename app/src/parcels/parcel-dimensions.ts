// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The dimensions of a tapped parcel, from its whole outline (parcel-outline.ts):
// its sides and their lengths, its corners, its perimeter and its area.
//
// The outline is read from the zoom 16 tiles, the only zoom with every
// parcel at full detail (D27), and followed across tile edges, so a parcel
// cut by a tile edge is measured whole. Its lines come in runs that stop at
// each tile edge; outline-chains.ts joins them into whole rings before the
// sides are found (sides.ts). The area is the sum of the fill pieces, which
// meet edge to edge at the tile edges and never overlap.
//
// HOW EXACT THE STORED OUTLINE IS
//
// A zoom 16 tile is 4,096 units across (the pipeline's --full-detail=12),
// and every point is rounded to a whole unit. At 39.85 degrees north a unit
// is 0.115 m on the ground, so a point can sit up to 0.057 m off in each
// direction, 0.081 m at worst. A side's two ends can each be that far off,
// so its stored length is within 0.16 m (0.53 ft) of the county's own
// length. Lengths are therefore given to the whole foot and never finer:
// a label can be one foot off the county's figure, and no more.

import type { MultiPolygon, Position } from 'geojson';
import { polygonAreaM2, type LngLatPair } from '../geo/ground';
import { joinOutlineRuns } from './outline-chains';
import type { ParcelOutline } from './parcel-outline';
import { outlineSides, type Side } from './sides';

/** The worst-case error of a stored side length against the county's own outline, in meters (see the top of this file). */
export const STORED_LENGTH_ERROR_M = 0.16;

export interface DimensionSide extends Side {
  /** Which ring of the outline it belongs to (index into rings). */
  ring: number;
  /** The ring is a hole in the parcel. */
  hole: boolean;
}

export interface ParcelDimensions {
  /** Every side of every ring, longest first is not implied: in order round each ring. */
  sides: DimensionSide[];
  /** The corners: where one side meets the next. */
  corners: LngLatPair[];
  /** Ground meters round every ring, holes included. */
  perimeterM: number;
  /** Square meters, from the parcel's fill: holes taken out. */
  areaM2: number;
  /** Separate parts (outer rings) and holes. */
  parts: number;
  holes: number;
  /** False when the outline could not be read whole (too large, or its lines do not close): then only what was read is given. */
  complete: boolean;
}

const pair = (p: Position): LngLatPair => [p[0]!, p[1]!];

/** The area of a MultiPolygon fill whose polygons each have one outline and any holes. */
export function fillAreaM2(fill: MultiPolygon): number {
  let total = 0;
  for (const poly of fill.coordinates) total += polygonAreaM2(poly.map((r) => r.map(pair)));
  return total;
}

export function parcelDimensions(outline: Pick<ParcelOutline, 'fill' | 'lines' | 'complete'>): ParcelDimensions {
  const chains = joinOutlineRuns(outline.lines.coordinates);
  const sides: DimensionSide[] = [];
  const corners: LngLatPair[] = [];
  chains.forEach((c, ring) => {
    const found = outlineSides(c.points.map(pair), c.closed);
    // A ring that is one curve all the way round (a pond) has no corner.
    const round = found.length === 1 && !found[0]!.straight;
    for (const s of found) {
      sides.push({ ...s, ring, hole: c.hole });
      if (!round) corners.push(s.points[0]!);
    }
    const last = found[found.length - 1];
    if (!c.closed && last) corners.push(last.points[last.points.length - 1]!);
  });
  return {
    sides,
    corners,
    perimeterM: sides.reduce((s, x) => s + x.lengthM, 0),
    areaM2: fillAreaM2(outline.fill),
    parts: chains.filter((c) => c.closed && !c.hole).length,
    holes: chains.filter((c) => c.closed && c.hole).length,
    complete: outline.complete && chains.length > 0 && chains.every((c) => c.closed),
  };
}

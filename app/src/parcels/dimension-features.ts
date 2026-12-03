// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// A tapped parcel's dimensions as map features, for the style's dimension
// layers (map/style/dimensions.ts):
// - label: a side's length, at the middle of the side (drawn level);
// - corner: a small mark where one side meets the next, where a pin may be.
//
// A label is drawn only from the zoom at which its side is long enough on
// the screen to hold it (minzoom), so a small lot at a low zoom shows no
// pile of numbers; more labels come as the user zooms in. The map's own
// collision test then hides any label that would still overlap another, or
// the position marker (style/position.ts keeps a clear space round it).

import type { Feature, FeatureCollection, Point } from 'geojson';
import type { LngLatPair } from '../geo/ground';
import { sideLabel } from './dimension-text';
import { LocalFrame } from './local-frame';
import type { ParcelDimensions } from './parcel-dimensions';

export interface DimensionLabelProps {
  part: 'label';
  text: string;
  /** The whole zoom from which the side is long enough on screen to hold its label (see showFromZoom). */
  minzoom: number;
  /** Longer sides are placed first. */
  sort: number;
}

export interface DimensionCornerProps {
  part: 'corner';
  minzoom: number;
}

export type DimensionData = FeatureCollection<Point, DimensionLabelProps | DimensionCornerProps>;

export const EMPTY_DIMENSIONS: DimensionData = { type: 'FeatureCollection', features: [] };

/** Earth's equator in meters, and the map's tile size in CSS pixels: zoom z shows 512 x 2^z pixels round the world. */
const EQUATOR_M = 40075016.686;
const TILE_PX = 512;

/** About how wide a label is on screen: 7 px a character at the label's size, plus the pill's padding. */
export function labelWidthPx(text: string): number {
  return text.length * 7 + 14;
}

/** The zoom at which a ground length at a latitude covers a number of screen pixels. */
export function zoomForPixels(lengthM: number, px: number, latDeg: number): number {
  if (lengthM <= 0) return 99;
  return Math.log2((px * EQUATOR_M * Math.cos((latDeg * Math.PI) / 180)) / (TILE_PX * lengthM));
}

/**
 * The whole zoom from which a feature shows, for a zoom worked out exactly.
 * The map engine tests a zoom in a filter at the tile's whole zoom, so a
 * threshold of 14.2 would wait until zoom 15. Rounding to the nearest whole
 * zoom shows a label within half a zoom step of the zoom that fits it: at
 * worst its side is 0.7 times the length wanted, and the collision test
 * still keeps labels off each other.
 */
export function showFromZoom(exact: number): number {
  return Math.round(exact);
}

/** The point halfway along a path. */
export function middleOf(points: readonly LngLatPair[]): LngLatPair {
  const first = points[0]!;
  const frame = new LocalFrame(first[0], first[1]);
  const xy = points.map((p) => frame.toLocal(p[0], p[1]));
  let total = 0;
  for (let i = 1; i < xy.length; i++) total += Math.hypot(xy[i]![0] - xy[i - 1]![0], xy[i]![1] - xy[i - 1]![1]);
  let left = total / 2;
  for (let i = 1; i < xy.length; i++) {
    const [ax, ay] = xy[i - 1]!;
    const [bx, by] = xy[i]!;
    const d = Math.hypot(bx - ax, by - ay);
    if (d >= left && d > 0) return frame.toLngLat(ax + ((bx - ax) * left) / d, ay + ((by - ay) * left) / d);
    left -= d;
  }
  const last = xy[xy.length - 1]!;
  return frame.toLngLat(last[0], last[1]);
}

/** The pixels of clear line a corner mark wants on each side before it shows. */
const CORNER_PX = 14;

export function dimensionFeatures(d: ParcelDimensions | null): DimensionData {
  if (!d || !d.complete) return EMPTY_DIMENSIONS;
  const features: Feature<Point, DimensionLabelProps | DimensionCornerProps>[] = [];
  d.sides.forEach((s) => {
    const at = middleOf(s.points);
    const text = sideLabel(s.lengthM, s.about);
    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [at[0], at[1]] },
      properties: {
        part: 'label',
        text,
        minzoom: showFromZoom(zoomForPixels(s.chordM, labelWidthPx(text) + 12, at[1])),
        sort: -Math.round(s.lengthM),
      },
    });
  });
  // A corner shows once the shorter of its two sides is long enough on screen.
  d.sides.forEach((s) => {
    const ringSides = d.sides.filter((x) => x.ring === s.ring);
    if (ringSides.length === 1 && !s.straight) return;
    const k = ringSides.indexOf(s);
    const prev = ringSides[(k + ringSides.length - 1) % ringSides.length]!;
    const p = s.points[0]!;
    const shorter = Math.min(s.chordM, prev.chordM);
    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [p[0], p[1]] },
      properties: { part: 'corner', minzoom: showFromZoom(zoomForPixels(shorter, CORNER_PX, p[1])) },
    });
  });
  return { type: 'FeatureCollection', features };
}

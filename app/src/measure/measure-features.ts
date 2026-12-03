// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The measuring tool on the map, as features for the style's measure layers
// (map/style/measure.ts):
// - fill: the closed shape;
// - path: the legs placed so far;
// - preview: the leg from the last point to where the next would go;
// - vertex: each point, marked when it snapped or came from the GPS;
// - target: where the next point would snap, while the map is still;
// - leg: each leg's length, level at the leg's middle, shown once the leg can hold it.

import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { groundDistanceM, type LngLatPair } from '../geo/ground';
import { labelWidthPx, showFromZoom, zoomForPixels } from '../parcels/dimension-features';
import { LocalFrame } from '../parcels/local-frame';
import { formatDistance } from '../ui/format';
import { areaM2, type MeasurePath, type SnapKind } from './measure-path';

export type MeasurePart = 'fill' | 'path' | 'preview' | 'vertex' | 'target' | 'leg';

export interface MeasureProps {
  part: MeasurePart;
  /** vertex and target: how the point was placed. */
  snap?: SnapKind | 'none';
  gps?: boolean;
  /** leg: its words and the zoom from which it shows. */
  text?: string;
  minzoom?: number;
}

export type MeasureData = FeatureCollection<Geometry, MeasureProps>;

export const EMPTY_MEASURE: MeasureData = { type: 'FeatureCollection', features: [] };

/** A leg's length on the map: whole feet up to a mile. */
export function legLabel(m: number): string {
  return formatDistance(m, { milesFrom: 5280 }).imperial;
}

function legFeature(a: LngLatPair, b: LngLatPair): Feature<Geometry, MeasureProps> {
  const f = new LocalFrame(a[0], a[1]);
  const [bx, by] = f.toLocal(b[0], b[1]);
  const mid = f.toLngLat(bx / 2, by / 2);
  const len = groundDistanceM(a, b);
  const text = legLabel(len);
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [mid[0], mid[1]] },
    properties: {
      part: 'leg',
      text,
      minzoom: showFromZoom(zoomForPixels(len, labelWidthPx(text) + 24, mid[1])),
    },
  };
}

/**
 * @param aim where the next point would go (the crosshair), or null when the tool is not placing points
 * @param target where it would snap to, if anywhere
 */
export function measureFeatures(path: MeasurePath, aim: LngLatPair | null, target: { at: LngLatPair; kind: SnapKind } | null): MeasureData {
  const features: Feature<Geometry, MeasureProps>[] = [];
  const coords = path.points.map((p) => [p.at[0], p.at[1]]);
  if (path.closed && areaM2(path) !== null) {
    features.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[...coords, coords[0]!]] }, properties: { part: 'fill' } });
  }
  if (coords.length >= 2) {
    features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: path.closed ? [...coords, coords[0]!] : coords }, properties: { part: 'path' } });
  }
  const last = path.points[path.points.length - 1];
  const next = target?.at ?? aim;
  if (!path.closed && last && next && (next[0] !== last.at[0] || next[1] !== last.at[1])) {
    features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [[last.at[0], last.at[1]], [next[0], next[1]]] }, properties: { part: 'preview' } });
  }
  for (let i = 1; i < path.points.length; i++) features.push(legFeature(path.points[i - 1]!.at, path.points[i]!.at));
  if (path.closed && path.points.length >= 3) features.push(legFeature(last!.at, path.points[0]!.at));
  for (const p of path.points) {
    features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.at[0], p.at[1]] }, properties: { part: 'vertex', snap: p.snap ?? 'none', gps: !!p.gps } });
  }
  if (target && !path.closed) {
    features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [target.at[0], target.at[1]] }, properties: { part: 'target', snap: target.kind } });
  }
  return { type: 'FeatureCollection', features };
}

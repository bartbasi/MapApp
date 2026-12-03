// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What the map draws for a picked address result (map/style/address-mark.ts
// draws it). It says "about here on this block", never "this lot" (D39):
// - a house number on a block: the block's line between its two ends,
//   through its halfway point when the block bends, and a soft glow at the
//   estimated spot;
// - a street: the area the street runs through (its extent) and a soft glow
//   at its middle.
// Each feature carries a `part`; the spot carries the label shown beside it.

import type { Feature, FeatureCollection } from 'geojson';
import type { AddressResult, Box } from './address-search';

export const EMPTY_ADDRESS_MARK: FeatureCollection = { type: 'FeatureCollection', features: [] };

export type MarkPart = 'block' | 'street' | 'spot';

/** How close the map comes when it shows a result: near enough to see the block and its neighbours, never one lot. */
export const MARK_MAX_ZOOM: Record<AddressResult['placement'], number> = { block: 17, street: 16 };

function boxRing(b: Box): [number, number][] {
  const [w, s, e, n] = b;
  return [
    [w, s],
    [e, s],
    [e, n],
    [w, n],
    [w, s],
  ];
}

/** A street's area narrower than this on its short side is drawn as a line: a faint area that thin cannot be seen. */
export const STRAIGHT_STREET_M = 30;

/**
 * A street whose area is a thin strip: it runs nearly straight north-south or
 * east-west, and is drawn as a line along the strip, like a block.
 */
export function streetIsStraight(r: AddressResult): boolean {
  if (r.extent.kind !== 'street') return false;
  const [w, s, e, n] = r.extent.bounds;
  const kx = Math.cos((((s + n) / 2) * Math.PI) / 180);
  const widthM = (e - w) * kx * 111_320;
  const heightM = (n - s) * 111_320;
  return Math.min(widthM, heightM) < STRAIGHT_STREET_M;
}

/** The line along a thin street's strip, through its middle. */
function stripLine(b: Box): [number, number][] {
  const [w, s, e, n] = b;
  const kx = Math.cos((((s + n) / 2) * Math.PI) / 180);
  if ((e - w) * kx >= n - s) {
    const y = (s + n) / 2;
    return [[w, y], [e, y]];
  }
  const x = (w + e) / 2;
  return [[x, s], [x, n]];
}

/** The features of the mark for one result, with `label` beside the spot. */
export function addressMarkFeatures(r: AddressResult, label: string): FeatureCollection {
  const features: Feature[] = [];
  if (r.extent.kind === 'block') {
    const line = r.extent.via ? [r.extent.from, r.extent.via, r.extent.to] : [r.extent.from, r.extent.to];
    features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: line }, properties: { part: 'block' } });
  } else {
    // A street that runs nearly straight north-south or east-west has a thin area: draw it as a line.
    const geometry = streetIsStraight(r)
      ? { type: 'LineString' as const, coordinates: stripLine(r.extent.bounds) }
      : { type: 'Polygon' as const, coordinates: [boxRing(r.extent.bounds)] };
    features.push({ type: 'Feature', geometry, properties: { part: 'street' } });
  }
  features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: r.position }, properties: { part: 'spot', label, placement: r.placement } });
  return { type: 'FeatureCollection', features };
}

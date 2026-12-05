// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import type { FeatureCollection, Point } from 'geojson';
import { describe, expect, it } from 'vitest';
import { positionPalette } from '../map/style/palette';
import { LABEL_GAP, NEAR_PX, PIN_OUTER, PIN_OUTER_UNDER, UNDER_PX, markPinsUnderMarker, markerDot } from './under-marker';
import type { WaypointProps } from './waypoint-features';

const pin = (id: string, x: number, y: number) => ({
  type: 'Feature' as const,
  geometry: { type: 'Point' as const, coordinates: [x, y] },
  properties: { waypoint: id, fill: '#d42a20', glyph: 'waypoint-corner', label: id },
});
const pins = (...f: ReturnType<typeof pin>[]): FeatureCollection<Point, WaypointProps> => ({ type: 'FeatureCollection', features: f });
// The tests put pins straight in screen pixels: lng is x and lat is y.
const project = (p: [number, number]) => ({ x: p[0], y: p[1] });
const half = positionPalette.keepoutSize / 2;

describe('a pin the position marker stands on', () => {
  it('is drawn larger and its name starts below the marker’s clear square', () => {
    const got = markPinsUnderMarker(pins(pin('a', 100, 100)), { x: 100, y: 100 }, project);
    const p = got.features[0]!.properties;
    expect(p.under).toBe(true);
    // The name's top is clear of the empty square the marker keeps for itself, so it is placed.
    expect(p.labelPx).toBeGreaterThanOrEqual(half + LABEL_GAP);
    expect(p.labelPx).toBeGreaterThanOrEqual(PIN_OUTER_UNDER + 2);
    // The larger pin reaches past the marker's dot, white ring and soft edge, so its color shows round it.
    expect(PIN_OUTER_UNDER - 4).toBeGreaterThan(positionPalette.dotRadius + positionPalette.ringWidth + positionPalette.edgeWidth);
  });

  it('moves the name further down when the marker stands below the pin, so the name still clears the square', () => {
    const got = markPinsUnderMarker(pins(pin('a', 100, 100)), { x: 100, y: 110 }, project);
    const p = got.features[0]!.properties;
    expect(p.under).toBe(true);
    expect(p.labelPx! - 10).toBeGreaterThanOrEqual(half + LABEL_GAP);
  });

  it('only moves the name of a pin near the marker, and leaves the pin its usual size', () => {
    const got = markPinsUnderMarker(pins(pin('a', 100, 100)), { x: 100 + UNDER_PX + 6, y: 100 }, project);
    const p = got.features[0]!.properties;
    expect(p.under).toBeUndefined();
    expect(p.labelPx).toBe(Math.max(PIN_OUTER + 2, half + LABEL_GAP));
  });

  it('leaves pins away from the marker, and every pin when there is no marker, exactly as they were', () => {
    const data = pins(pin('a', 100, 100), pin('b', 300, 300));
    const got = markPinsUnderMarker(data, { x: 300 + NEAR_PX + 1, y: 300 }, project);
    expect(got).toBe(data);
    expect(markPinsUnderMarker(data, null, project)).toBe(data);
    const one = markPinsUnderMarker(data, { x: 100, y: 100 }, project);
    expect(one.features[1]).toBe(data.features[1]);
    expect(data.features[0]!.properties).not.toHaveProperty('under');
  });

  it('finds the marker’s dot among the position features', () => {
    expect(markerDot(null)).toBeNull();
    expect(
      markerDot({
        type: 'FeatureCollection',
        features: [
          { type: 'Feature', geometry: { type: 'Polygon', coordinates: [] }, properties: { part: 'accuracy' } },
          { type: 'Feature', geometry: { type: 'Point', coordinates: [-88.9, 39.8] }, properties: { part: 'dot' } },
        ],
      }),
    ).toEqual([-88.9, 39.8]);
  });
});

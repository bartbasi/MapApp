// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import type { AddressResult } from './address-search';
import { addressMarkFeatures, streetIsStraight } from './address-mark';

const base: AddressResult = {
  kind: 'number-on-block',
  placement: 'block',
  line: 'About 102 N 1st St, 61820',
  note: '',
  streetName: 'N 1st St',
  zip: '61820',
  position: [-88.2405, 40.117],
  extent: { kind: 'block', from: [-88.2405, 40.1165], to: [-88.2405, 40.1175] },
  bounds: [-88.2405, 40.1165, -88.2405, 40.1175],
  source: { archiveId: 'il-champaign/addresses', county: 'il-champaign', countyName: 'Champaign County, Illinois' },
  distanceM: null,
  id: 1,
};

describe('the mark of an address result', () => {
  it('draws a numbered result as its block, end to end, and a spot with its label', () => {
    const fc = addressMarkFeatures(base, 'About 102 N 1st St');
    expect(fc.features.map((f) => f.properties?.['part'])).toEqual(['block', 'spot']);
    expect(fc.features[0]!.geometry).toEqual({ type: 'LineString', coordinates: [[-88.2405, 40.1165], [-88.2405, 40.1175]] });
    expect(fc.features[1]!.geometry).toEqual({ type: 'Point', coordinates: [-88.2405, 40.117] });
    expect(fc.features[1]!.properties).toMatchObject({ label: 'About 102 N 1st St', placement: 'block' });
  });

  it('draws a bent block through its halfway point', () => {
    const bent: AddressResult = { ...base, extent: { kind: 'block', from: [0, 0], to: [2, 0], via: [1, 1] } };
    expect(addressMarkFeatures(bent, 'x').features[0]!.geometry).toEqual({ type: 'LineString', coordinates: [[0, 0], [1, 1], [2, 0]] });
  });

  it('draws a street as the area it runs through, or as a line when it runs straight', () => {
    const street: AddressResult = { ...base, kind: 'street-only', placement: 'street', extent: { kind: 'street', bounds: [0, 0, 0.01, 0.02] } };
    const fc = addressMarkFeatures(street, 'N 1st St, whole street');
    expect(fc.features.map((f) => f.properties?.['part'])).toEqual(['street', 'spot']);
    expect(fc.features[0]!.geometry).toEqual({ type: 'Polygon', coordinates: [[[0, 0], [0.01, 0], [0.01, 0.02], [0, 0.02], [0, 0]]] });
    const straight: AddressResult = { ...street, extent: { kind: 'street', bounds: [0, 0, 0, 0.02] } };
    expect(addressMarkFeatures(straight, 'x').features[0]!.geometry).toEqual({ type: 'LineString', coordinates: [[0, 0], [0, 0.02]] });
    // Co Rd 1200 N in 61874: 1.55 km east to west, 13 m north to south. A line through the strip's middle.
    const strip: AddressResult = { ...street, extent: { kind: 'street', bounds: [-88.267421, 40.054479, -88.24913, 40.054602] } };
    expect(streetIsStraight(strip)).toBe(true);
    expect(addressMarkFeatures(strip, 'x').features[0]!.geometry).toEqual({ type: 'LineString', coordinates: [[-88.267421, 40.0545405], [-88.24913, 40.0545405]] });
    expect(streetIsStraight(straight)).toBe(true);
    expect(streetIsStraight(street)).toBe(false);
    expect(streetIsStraight(base)).toBe(false);
  });
});

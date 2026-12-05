// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { styleImage } from '../map/style/images';
import { waypointPalette } from '../map/style/palette';
import { WAYPOINT_COLORS, newWaypoint, type Waypoint } from './waypoint';
import { darkGlyph, waypointFeatures } from './waypoint-features';

const at = { lng: -88.95, lat: 39.84, accuracyM: null, elevationM: null, source: 'map' as const, time: null };
const wp = (id: string, o: Partial<Waypoint> = {}): Waypoint => ({ ...newWaypoint(id, at, 'parking', new Date('2026-12-05T12:00:00Z')), ...o });

describe('waypoints as map features', () => {
  it('draws each shown waypoint as a pin with its id, color, picture and name', () => {
    const fc = waypointFeatures([wp('a', { name: 'Gate' })], { shown: true, selected: null });
    expect(fc.features).toEqual([
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [-88.95, 39.84] },
        properties: { waypoint: 'a', fill: waypointPalette.colors.blue, glyph: 'waypoint-parking', label: 'Gate' },
      },
    ]);
  });

  it('names an unnamed pin by what it is', () => {
    expect(waypointFeatures([wp('a')], { shown: true, selected: null }).features[0]!.properties.label).toBe('Parking');
  });

  it('draws the picture dark on the light pins only', () => {
    expect(WAYPOINT_COLORS.filter(darkGlyph)).toEqual(['yellow', 'white']);
    expect(waypointFeatures([wp('a', { color: 'yellow' })], { shown: true, selected: null }).features[0]!.properties.glyph).toBe('waypoint-parking-dark');
  });

  it('gives the selected pin a ring and draws it last', () => {
    const fc = waypointFeatures([wp('a'), wp('b'), wp('c')], { shown: true, selected: 'a' });
    expect(fc.features.map((f) => f.properties.waypoint)).toEqual(['b', 'c', 'a']);
    expect(fc.features[2]!.properties.selected).toBe(true);
  });

  it('with waypoints hidden draws only the one whose panel is open, and a pin being placed', () => {
    const preview = { lng: -88.9, lat: 39.9, name: '', type: 'corner' as const, customType: '', color: 'pink' as const };
    const fc = waypointFeatures([wp('a'), wp('b')], { shown: false, selected: 'b', preview });
    expect(fc.features.map((f) => f.properties.waypoint ?? 'preview')).toEqual(['b', 'preview']);
    expect(fc.features[1]!.properties).toMatchObject({ preview: true, selected: true, glyph: 'waypoint-corner' });
    expect(waypointFeatures([wp('a')], { shown: false, selected: null }).features).toEqual([]);
  });

  it('leaves out the stored pin of a waypoint being changed, which shows as the preview', () => {
    expect(waypointFeatures([wp('a'), wp('b')], { shown: true, selected: null, hide: 'a' }).features.map((f) => f.properties.waypoint)).toEqual(['b']);
  });

  it('asks only for pictures the style can draw', () => {
    for (const color of WAYPOINT_COLORS) {
      for (const type of ['corner', 'trail-camera', 'tree-stand', 'parking', 'sighting', 'custom'] as const) {
        const glyph = waypointFeatures([wp('a', { type, color })], { shown: true, selected: null }).features[0]!.properties.glyph;
        expect(styleImage(glyph, 2), glyph).not.toBeNull();
      }
    }
  });
});

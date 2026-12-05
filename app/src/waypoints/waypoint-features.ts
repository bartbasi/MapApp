// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The waypoints as map features, for the layers in map/style/waypoints.ts.
// Each pin is a point carrying:
// - waypoint: its id, so a tap can tell which was touched (absent for a pin
//   being placed, which cannot be tapped);
// - fill: its exact color, from the palette;
// - glyph: the name of its type's picture, white or dark by the pin's color;
// - label: the name it is shown by;
// - selected: its panel is open (it gets a ring);
// - preview: it is being placed or changed and is not saved yet.
//
// With waypoints hidden (the Layers switch), only the waypoint whose panel is
// open and a pin being placed are drawn.

import type { Feature, FeatureCollection, Point } from 'geojson';
import { waypointGlyphImage } from '../map/style/images';
import { waypointPalette } from '../map/style/palette';
import type { Waypoint, WaypointColor } from './waypoint';
import { displayName } from './waypoint-text';

export interface WaypointProps {
  waypoint?: string;
  fill: string;
  glyph: string;
  label: string;
  selected?: true;
  preview?: true;
}

/** A pin being placed: where it is and what it will look like. */
export type PreviewPin = Pick<Waypoint, 'name' | 'type' | 'customType' | 'color'> & { lng: number; lat: number };

export interface FeatureOptions {
  /** The Layers switch: all waypoints drawn. */
  shown: boolean;
  /** The waypoint whose panel is open. */
  selected: string | null;
  /** A waypoint not to draw from the store, because it is being changed and shows as the preview. */
  hide?: string | null;
  preview?: PreviewPin | null;
}

export const EMPTY_WAYPOINTS: FeatureCollection<Point, WaypointProps> = { type: 'FeatureCollection', features: [] };

export function pinFill(color: WaypointColor): string {
  return waypointPalette.colors[color];
}

/** The picture is drawn dark on a light pin. */
export function darkGlyph(color: WaypointColor): boolean {
  return waypointPalette.darkGlyphOn.includes(color);
}

function pin(w: Pick<Waypoint, 'name' | 'type' | 'customType' | 'color'>, lng: number, lat: number, extra: Partial<WaypointProps>): Feature<Point, WaypointProps> {
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [lng, lat] },
    properties: { fill: pinFill(w.color), glyph: waypointGlyphImage(w.type, darkGlyph(w.color)), label: displayName(w), ...extra },
  };
}

export function waypointFeatures(list: readonly Waypoint[], o: FeatureOptions): FeatureCollection<Point, WaypointProps> {
  const plain: Feature<Point, WaypointProps>[] = [];
  const top: Feature<Point, WaypointProps>[] = [];
  for (const w of list) {
    if (w.id === o.hide) continue;
    const selected = w.id === o.selected;
    if (!o.shown && !selected) continue;
    // The selected pin goes last, so it draws over its neighbours.
    (selected ? top : plain).push(pin(w, w.at.lng, w.at.lat, { waypoint: w.id, ...(selected ? { selected: true as const } : {}) }));
  }
  if (o.preview) top.push(pin(o.preview, o.preview.lng, o.preview.lat, { selected: true, preview: true }));
  const features = [...plain, ...top];
  return features.length ? { type: 'FeatureCollection', features } : EMPTY_WAYPOINTS;
}

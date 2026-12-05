// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// A waypoint the phone stands on, as the map draws it.
//
// The position marker draws above every pin, and an empty square round it
// keeps every label off it (D26). Right after "Where I stand" the marker
// sits exactly on the new pin, so without this the pin vanished under the
// dot and its name under the empty square. Here, from where each pin and the
// marker's dot are on the screen:
// - a pin under the dot is marked `under`, and the style draws it larger, so
//   its color shows as a band round the marker;
// - a pin near the dot gets `labelPx`, how far below the pin's middle its
//   name starts, so the name sits just below the marker's clear square
//   instead of inside it, where it would not be drawn.
// The marker is not changed: it stays on top and readable.

import type { Feature, FeatureCollection, Point } from 'geojson';
import { positionPalette, waypointPalette } from '../map/style/palette';
import type { WaypointProps } from './waypoint-features';

export interface ScreenPoint {
  x: number;
  y: number;
}

/** A pin whose middle is this close to the dot's middle, in screen pixels, is under the dot. */
export const UNDER_PX = 12;
/** A pin this close to the dot has its name moved clear of the marker's square. */
export const NEAR_PX = 30;
/** The square round the dot that no label is placed in: half its side. */
const KEEPOUT_HALF = positionPalette.keepoutSize / 2;
/**
 * Room between the square and the top of the name. The map counts a name's
 * box from a little above its letters, and with its padding of 2 pixels the
 * name was still left out at 3 pixels below the square and placed from 6
 * (seen in a desktop browser); 7 leaves a pixel to spare.
 */
export const LABEL_GAP = 7;

export const PIN_OUTER_UNDER = waypointPalette.pinRadiusUnderMarker + waypointPalette.whiteEdge + waypointPalette.darkEdge;
export const PIN_OUTER = waypointPalette.pinRadius + waypointPalette.whiteEdge + waypointPalette.darkEdge;

export interface UnderMarkerProps extends WaypointProps {
  under?: true;
  /** Where the name starts below the pin's middle, in screen pixels; absent for the usual place. */
  labelPx?: number;
}

/**
 * The pins with `under` and `labelPx` set where the dot is on or near them.
 * `dot` is the marker's dot on the screen, or null when there is none;
 * `project` gives a pin's place on the screen. Pins far from the dot come
 * back unchanged.
 */
export function markPinsUnderMarker(
  data: FeatureCollection<Point, WaypointProps>,
  dot: ScreenPoint | null,
  project: (lngLat: [number, number]) => ScreenPoint,
): FeatureCollection<Point, UnderMarkerProps> {
  if (!dot || data.features.length === 0) return data;
  let changed = false;
  const features = data.features.map((f): Feature<Point, UnderMarkerProps> => {
    const [lng, lat] = f.geometry.coordinates as [number, number];
    const p = project([lng, lat]);
    const dx = dot.x - p.x;
    const dy = dot.y - p.y;
    const d = Math.hypot(dx, dy);
    if (!(d <= NEAR_PX)) return f;
    const under = d <= UNDER_PX;
    const usual = (under ? PIN_OUTER_UNDER : PIN_OUTER) + 2;
    const labelPx = Math.round(Math.max(usual, dy + KEEPOUT_HALF + LABEL_GAP));
    changed = true;
    return { ...f, properties: { ...f.properties, ...(under ? { under: true as const } : {}), labelPx } };
  });
  return changed ? { ...data, features } : data;
}

/** The marker's dot in the position source's features, or null. */
export function markerDot(position: FeatureCollection | null | undefined): [number, number] | null {
  const f = position?.features.find((g) => g.properties?.['part'] === 'dot' && g.geometry.type === 'Point');
  return f && f.geometry.type === 'Point' ? (f.geometry.coordinates as [number, number]) : null;
}

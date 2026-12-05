// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The layers of the user's waypoints (D45). One GeoJSON source holds every
// waypoint shown, made by waypoints/waypoint-features.ts, and the map updates
// it in place.
//
// A pin is a disc in the waypoint's color with a white edge and a dark edge
// outside that, and the type's small white picture in it (dark on a light
// pin). The pin always draws, wherever other things are. The name sits under
// it from LABEL_MINZOOM, with a halo, and gives way where it would cover
// another label. The waypoint whose panel is open, and one being placed, get
// a ring.
//
// The pins sit above parcels, flood zones, public land, sketches and tracks,
// and under the measuring tool and the position marker (D26). A pin the
// marker stands on is drawn larger, and its name is moved clear of the
// marker's square (waypoints/under-marker.ts).

import type { ExpressionSpecification, LayerSpecification } from 'maplibre-gl';
import { fonts } from './fonts';
import { waypointPalette as w } from './palette';

export const WAYPOINT_SOURCE = 'waypoints';

/** The layers a tap looks in for a waypoint. */
export const WAYPOINT_TAP_LAYERS = ['waypoint-pin', 'waypoint-label'] as const;

export const WAYPOINT_LAYER_IDS = ['waypoint-ring-edge', 'waypoint-ring', 'waypoint-edge', 'waypoint-pin', 'waypoint-glyph', 'waypoint-label'] as const;

/** A pin's whole radius on the screen, edges included. */
export const PIN_OUTER_RADIUS = w.pinRadius + w.whiteEdge + w.darkEdge;

const flag = (name: string): ExpressionSpecification => ['==', ['get', name], true];
const opacity: ExpressionSpecification = ['case', flag('preview'), w.previewOpacity, 1];
/** The colored disc's radius: larger under the position marker, so its color shows round the marker. */
const discRadius = (extra: number): ExpressionSpecification => ['case', flag('under'), w.pinRadiusUnderMarker + extra, w.pinRadius + extra];
/** Where the name starts below the pin's middle, in ems: just below the pin, or below the marker's square (labelPx). */
const labelOffset: ExpressionSpecification = [
  'interpolate',
  ['linear'],
  ['/', ['coalesce', ['get', 'labelPx'], PIN_OUTER_RADIUS + 2], w.labelSize],
  0,
  ['literal', [0, 0]],
  100,
  ['literal', [0, 100]],
];

export function waypointLayers(source: string, onImagery: boolean): LayerSpecification[] {
  const ringRadius = (extra: number) => discRadius(w.whiteEdge + w.darkEdge + w.ringGap + extra);
  return [
    {
      // The ring: a dark band with a white line in its middle.
      id: 'waypoint-ring-edge',
      type: 'circle',
      source,
      filter: flag('selected'),
      paint: {
        'circle-radius': ringRadius(-w.ringDark),
        'circle-opacity': 0,
        'circle-stroke-color': w.dark,
        'circle-stroke-width': w.ringWhite + 2 * w.ringDark,
      },
    },
    {
      id: 'waypoint-ring',
      type: 'circle',
      source,
      filter: flag('selected'),
      paint: { 'circle-radius': ringRadius(0), 'circle-opacity': 0, 'circle-stroke-color': w.white, 'circle-stroke-width': w.ringWhite },
    },
    {
      // The dark edge outside the white edge.
      id: 'waypoint-edge',
      type: 'circle',
      source,
      paint: {
        'circle-radius': discRadius(w.whiteEdge),
        'circle-opacity': 0,
        'circle-stroke-color': w.dark,
        'circle-stroke-width': w.darkEdge,
        'circle-stroke-opacity': opacity,
      },
    },
    {
      id: 'waypoint-pin',
      type: 'circle',
      source,
      paint: {
        'circle-radius': discRadius(0),
        'circle-color': ['get', 'fill'],
        'circle-stroke-color': w.white,
        'circle-stroke-width': w.whiteEdge,
        'circle-opacity': opacity,
        'circle-stroke-opacity': opacity,
      },
    },
    {
      id: 'waypoint-glyph',
      type: 'symbol',
      source,
      layout: {
        'icon-image': ['get', 'glyph'],
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'icon-rotation-alignment': 'viewport',
      },
      paint: { 'icon-opacity': opacity },
    },
    {
      id: 'waypoint-label',
      type: 'symbol',
      source,
      minzoom: w.labelMinzoom,
      layout: {
        'text-field': ['get', 'label'],
        'text-font': fonts.medium,
        'text-size': w.labelSize,
        'text-anchor': 'top',
        // Just below the pin's dark edge, or below the position marker's clear square.
        'text-offset': labelOffset,
        'text-max-width': 10,
        'text-padding': 2,
        'text-rotation-alignment': 'viewport',
        // The selected waypoint's name is placed first.
        'symbol-sort-key': ['case', flag('selected'), 0, 1],
      },
      paint: {
        'text-color': onImagery ? w.labelTextOnImagery : w.labelText,
        'text-halo-color': onImagery ? w.labelHaloOnImagery : w.labelHalo,
        'text-halo-width': 2,
        'text-opacity': opacity,
      },
    },
  ];
}

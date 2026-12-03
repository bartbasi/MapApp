// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The layers of a picked address result (search/address-mark.ts makes the
// data). The block's stroke, the street's area and the soft glow sit above
// the property lines and under the place names, so street names still read
// through them; the label sits above the place names and under everything
// about the phone's position, and the map's collision test keeps it off the
// clear space round the position marker (D26).

import type { ExpressionSpecification, LayerSpecification } from 'maplibre-gl';
import { fonts } from './fonts';
import { addressPalette as a } from './palette';

export const ADDRESS_MARK_SOURCE = 'address-mark';

export const ADDRESS_MARK_LAYER_IDS = ['address-street-area', 'address-street-edge', 'address-block', 'address-spot'] as const;
export const ADDRESS_LABEL_LAYER_IDS = ['address-label'] as const;

const isPolygon: ExpressionSpecification = ['==', ['geometry-type'], 'Polygon'];

const part = (name: string): ExpressionSpecification => ['==', ['get', 'part'], name];

/** The stroke, the area and the glow: above the property lines, below the place names. */
export function addressMarkLayers(source: string, onImagery: boolean): LayerSpecification[] {
  return [
    {
      id: 'address-street-area',
      type: 'fill',
      source,
      filter: ['all', part('street'), isPolygon],
      paint: { 'fill-color': a.stroke, 'fill-opacity': onImagery ? a.areaFillOpacityOnImagery : a.areaFillOpacity },
    },
    {
      id: 'address-street-edge',
      type: 'line',
      source,
      filter: ['all', part('street'), isPolygon],
      layout: { 'line-join': 'round' },
      paint: { 'line-color': a.stroke, 'line-width': a.areaEdgeWidth, 'line-opacity': onImagery ? a.strokeOpacityOnImagery : a.strokeOpacity },
    },
    {
      // A block, or a street that runs straight north-south or east-west (its area has no width): the highlighter stroke.
      // A whole street is shown zoomed out, where a block's stroke reads faint, so it is wider and stronger.
      id: 'address-block',
      type: 'line',
      source,
      filter: ['any', part('block'), ['all', part('street'), ['!', isPolygon]]],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': a.stroke,
        'line-width': [
          'interpolate',
          ['linear'],
          ['zoom'],
          ...a.strokeWidth.flatMap(([z, w]) => [z, ['case', part('street'), w + a.streetExtraWidth, w]]),
        ] as unknown as ExpressionSpecification,
        'line-opacity': ['case', part('street'), onImagery ? a.streetOpacityOnImagery : a.streetOpacity, onImagery ? a.strokeOpacityOnImagery : a.strokeOpacity],
      },
    },
    {
      id: 'address-spot',
      type: 'circle',
      source,
      filter: part('spot'),
      paint: {
        'circle-radius': a.glowRadius,
        'circle-color': a.stroke,
        'circle-opacity': onImagery ? a.glowOpacityOnImagery : a.glowOpacity,
        'circle-blur': a.glowBlur,
        'circle-pitch-alignment': 'map',
      },
    },
  ];
}

/** The label beside the glow: above the place names, below the phone's position. */
export function addressLabelLayers(source: string, onImagery: boolean): LayerSpecification[] {
  return [
    {
      id: 'address-label',
      type: 'symbol',
      source,
      filter: part('spot'),
      layout: {
        'text-field': ['get', 'label'],
        'text-font': fonts.medium,
        'text-size': a.textSize,
        'text-max-width': 14,
        // Above the glow by choice, else below it; never on it. Not to a side,
        // where it would run off the edge of a narrow map.
        'text-variable-anchor': ['bottom', 'top'],
        'text-radial-offset': 1.5,
        'text-padding': 4,
        'text-rotation-alignment': 'viewport',
        'symbol-sort-key': -100,
      },
      paint: {
        'text-color': onImagery ? a.textOnImagery : a.text,
        'text-halo-color': onImagery ? a.haloOnImagery : a.halo,
        'text-halo-width': 2.4,
      },
    },
  ];
}

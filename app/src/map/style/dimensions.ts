// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The layers of a tapped parcel's side lengths and corners
// (parcels/dimension-features.ts makes the data), and of the measuring tool
// (measure/measure-features.ts). Both draw from GeoJSON sources the map
// updates in place.
//
// Labels are placed by the map's collision test: a label that would overlap
// another label, or the clear space round the position marker
// (style/position.ts), is left out. Each label also waits for the zoom at
// which its side or leg is long enough on screen to hold it (its minzoom).
// The position layers come after all of these, so the marker is always on
// top (D26).

import type { ExpressionSpecification, FilterSpecification, LayerSpecification } from 'maplibre-gl';
import { fonts } from './fonts';
import { IMAGE_CORNER_MARK, IMAGE_LABEL_PILL, IMAGE_LABEL_PILL_DARK } from './images';
import { dimensionPalette as d } from './palette';

export const PARCEL_DIMENSIONS_SOURCE = 'parcel-dimensions';
export const MEASURE_SOURCE = 'measure';

const part = (name: string): ExpressionSpecification => ['==', ['get', 'part'], name];
/** A feature of this part, from the zoom its minzoom property names. */
const partFromZoom = (name: string): FilterSpecification => ['all', part(name), ['>=', ['zoom'], ['get', 'minzoom']]] as FilterSpecification;

/**
 * A length in a pill, level on the screen at the middle of its line. Level,
 * not turned along the line as a plat writes it: a pill is drawn from a
 * stretched image, and the map engine draws a turned stretched image in
 * pieces that do not meet. Level text also never reads upside down when
 * the map is turned.
 */
function pillLabel(id: string, source: string, filter: FilterSpecification, pill: string, color: string): LayerSpecification {
  return {
    id,
    type: 'symbol',
    source,
    filter,
    layout: {
      'text-field': ['get', 'text'],
      'text-font': fonts.medium,
      'text-size': d.labelSize,
      'text-max-width': 30,
      'text-rotation-alignment': 'viewport',
      'icon-image': pill,
      'icon-rotation-alignment': 'viewport',
      'icon-text-fit': 'both',
      'icon-text-fit-padding': [2, 5, 2, 5],
      'text-padding': 3,
      'symbol-sort-key': ['coalesce', ['get', 'sort'], 0],
    },
    paint: { 'text-color': color },
  };
}

/** A tapped parcel's corners and side lengths. Above the parcel lines and the place names, below the phone's position. */
export function dimensionLayers(source: string): LayerSpecification[] {
  return [
    {
      id: 'parcel-dimension-corner',
      type: 'symbol',
      source,
      filter: partFromZoom('corner'),
      layout: {
        'icon-image': IMAGE_CORNER_MARK,
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
      },
    },
    pillLabel('parcel-dimension-label', source, partFromZoom('label'), IMAGE_LABEL_PILL, d.pillText),
  ];
}

export const DIMENSION_LAYER_IDS = ['parcel-dimension-corner', 'parcel-dimension-label'] as const;

/** The measuring tool: its shape, legs, points and their lengths. Below the phone's position. */
export function measureLayers(source: string): LayerSpecification[] {
  const pathFilter = part('path');
  const previewFilter = part('preview');
  return [
    {
      id: 'measure-fill',
      type: 'fill',
      source,
      filter: part('fill'),
      paint: { 'fill-color': d.measureFill, 'fill-opacity': d.measureFillOpacity },
    },
    {
      id: 'measure-casing',
      type: 'line',
      source,
      filter: ['any', pathFilter, previewFilter],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': d.measureLight, 'line-width': d.measureCasingWidth, 'line-opacity': ['case', previewFilter, 0.7, 1] },
    },
    {
      id: 'measure-line',
      type: 'line',
      source,
      filter: pathFilter,
      layout: { 'line-join': 'round', 'line-cap': 'butt' },
      paint: { 'line-color': d.measureDark, 'line-width': d.measureWidth },
    },
    {
      id: 'measure-bands',
      type: 'line',
      source,
      filter: pathFilter,
      layout: { 'line-join': 'round', 'line-cap': 'butt' },
      paint: { 'line-color': d.measureLight, 'line-width': d.measureWidth, 'line-dasharray': [...d.measureDash] },
    },
    {
      id: 'measure-preview',
      type: 'line',
      source,
      filter: previewFilter,
      layout: { 'line-cap': 'butt' },
      paint: { 'line-color': d.measureDark, 'line-width': d.measureWidth - 1, 'line-dasharray': [...d.measurePreviewDash] },
    },
    pillLabel('measure-leg', source, partFromZoom('leg'), IMAGE_LABEL_PILL_DARK, d.measurePillText),
    ...snapRingLayers('measure-target', source, part('target'), ['get', 'snap'], d.snapped),
    {
      id: 'measure-vertex',
      type: 'circle',
      source,
      filter: part('vertex'),
      paint: {
        'circle-radius': d.pointRadius,
        'circle-color': ['case', ['==', ['get', 'snap'], 'none'], d.measureLight, d.snapped],
        'circle-stroke-color': d.measureDark,
        'circle-stroke-width': d.pointEdge,
        'circle-pitch-alignment': 'map',
      },
    },
  ];
}

export const MEASURE_LAYER_IDS = ['measure-fill', 'measure-casing', 'measure-line', 'measure-bands', 'measure-preview', 'measure-leg', 'measure-target', 'measure-target-inner', 'measure-target-dot', 'measure-vertex'] as const;

/**
 * Where a point would snap, as yellow rings that say what it will take: a
 * corner gets a wide double ring, a line a single thinner, smaller ring with
 * a dot at the exact spot on the line. `kind` reads 'corner' or 'line' from
 * the feature. Shared by the measuring tool and the sketch tool.
 */
export function snapRingLayers(id: string, source: string, filter: ExpressionSpecification, kind: ExpressionSpecification, color: string): LayerSpecification[] {
  const isCorner: ExpressionSpecification = ['==', kind, 'corner'];
  return [
    {
      id,
      type: 'circle',
      source,
      filter,
      paint: {
        'circle-radius': ['case', isCorner, 16, 11],
        'circle-color': 'rgba(0,0,0,0)',
        'circle-stroke-color': color,
        'circle-stroke-width': ['case', isCorner, 4, 3],
        'circle-pitch-alignment': 'map',
      },
    },
    {
      id: `${id}-inner`,
      type: 'circle',
      source,
      filter: ['all', filter, isCorner],
      paint: { 'circle-radius': 8, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': color, 'circle-stroke-width': 3, 'circle-pitch-alignment': 'map' },
    },
    {
      id: `${id}-dot`,
      type: 'circle',
      source,
      filter: ['all', filter, ['!', isCorner]],
      paint: { 'circle-radius': 3, 'circle-color': color, 'circle-stroke-color': '#14130f', 'circle-stroke-width': 1, 'circle-pitch-alignment': 'map' },
    },
  ];
}

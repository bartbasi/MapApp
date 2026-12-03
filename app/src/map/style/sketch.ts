// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The layers of sketches drawn from a deed or plat (D41). One GeoJSON source
// holds every sketch shown, each feature carrying its sketch's id, and the
// map updates it in place (sketch/sketch-features.ts makes the data).
//
// The lines sit above the property lines and the base map and imagery, and
// the labels above the lines; everything about the phone's position draws
// later, so the marker is always on top (D26). The labels are placed before
// the base map's names, so a street name gives way to "Sketch: <name>" and
// not the other way round.

import type { ExpressionSpecification, FilterSpecification, LayerSpecification } from 'maplibre-gl';
import { fonts } from './fonts';
import { IMAGE_SKETCH_AIM, IMAGE_SKETCH_CORNER, IMAGE_SKETCH_MARK, IMAGE_SKETCH_PILL } from './images';
import { sketchPalette as k } from './palette';

export const SKETCH_SOURCE = 'sketches';

const part = (name: string): ExpressionSpecification => ['==', ['get', 'part'], name];
const partFromZoom = (name: string): FilterSpecification => ['all', part(name), ['>=', ['zoom'], ['get', 'minzoom']]] as FilterSpecification;
const byZoom = (stops: ReadonlyArray<readonly [number, number]>, add = 0): ExpressionSpecification =>
  ['interpolate', ['linear'], ['zoom'], ...stops.flatMap(([z, v]) => [z, v + add])] as unknown as ExpressionSpecification;
/** A preview (before the corner is marked) is drawn fainter. */
const opacity: ExpressionSpecification = ['case', ['==', ['get', 'preview'], true], k.previewOpacity, 1];

/** A sketch's name and marks show from this zoom: farther out, a lot is a speck and its name would lie over a whole county. */
export const LABEL_MINZOOM = 14;

/** The rail layer ids, for finding the sketch under a tap. */
export const SKETCH_TAP_LAYERS = ['sketch-edge', 'sketch-label', 'sketch-title'] as const;

/** The lines: the double rails, the gap of a description that does not close, the tie line. */
export function sketchLineLayers(source: string): LayerSpecification[] {
  return [
    {
      id: 'sketch-tie',
      type: 'line',
      source,
      filter: part('tie'),
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': k.tieCasing, 'line-width': k.tieWidth + 3, 'line-opacity': ['*', 0.85, opacity] },
    },
    {
      id: 'sketch-tie-dots',
      type: 'line',
      source,
      filter: part('tie'),
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': k.edge, 'line-width': k.tieWidth, 'line-dasharray': [...k.tieDash], 'line-opacity': opacity },
    },
    {
      id: 'sketch-gap-edge',
      type: 'line',
      source,
      filter: part('gap'),
      layout: { 'line-cap': 'butt' },
      paint: { 'line-color': k.edge, 'line-width': k.gapLineWidth + 2 * k.edgeWidth, 'line-opacity': opacity },
    },
    {
      id: 'sketch-gap',
      type: 'line',
      source,
      filter: part('gap'),
      layout: { 'line-cap': 'butt' },
      paint: { 'line-color': k.rail, 'line-width': k.gapLineWidth, 'line-dasharray': [...k.gapLineDash], 'line-opacity': opacity },
    },
    {
      // Each rail's dark edge: the rails widened by the edge on both sides, the gap narrowed by it.
      id: 'sketch-edge',
      type: 'line',
      source,
      filter: part('outline'),
      layout: { 'line-join': 'miter', 'line-cap': 'butt' },
      paint: {
        'line-color': k.edge,
        'line-width': byZoom(k.railWidth, 2 * k.edgeWidth),
        'line-gap-width': byZoom(k.gapWidth, -2 * k.edgeWidth),
        'line-opacity': opacity,
      },
    },
    {
      id: 'sketch-rail',
      type: 'line',
      source,
      filter: part('outline'),
      layout: { 'line-join': 'miter', 'line-cap': 'butt' },
      paint: { 'line-color': k.rail, 'line-width': byZoom(k.railWidth), 'line-gap-width': byZoom(k.gapWidth), 'line-opacity': opacity },
    },
    {
      // Where a point being marked would snap to: the measuring tool's yellow ring.
      id: 'sketch-target',
      type: 'circle',
      source,
      filter: part('target'),
      paint: { 'circle-radius': 14, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': k.snapped, 'circle-stroke-width': 4, 'circle-pitch-alignment': 'map' },
    },
  ];
}

/** Corners, marks, side lengths and the name. */
export function sketchLabelLayers(source: string, onImagery: boolean): LayerSpecification[] {
  return [
    {
      id: 'sketch-corner',
      type: 'symbol',
      source,
      filter: partFromZoom('corner'),
      layout: { 'icon-image': IMAGE_SKETCH_CORNER, 'icon-allow-overlap': true, 'icon-ignore-placement': true },
      paint: { 'icon-opacity': opacity },
    },
    {
      id: 'sketch-mark',
      type: 'symbol',
      source,
      minzoom: LABEL_MINZOOM,
      filter: part('mark'),
      layout: {
        'icon-image': ['case', ['==', ['get', 'role'], 'aim'], IMAGE_SKETCH_AIM, IMAGE_SKETCH_MARK],
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
      },
    },
    {
      id: 'sketch-title',
      type: 'symbol',
      source,
      minzoom: LABEL_MINZOOM,
      filter: part('title'),
      layout: {
        'text-field': ['get', 'text'],
        'text-font': fonts.medium,
        'text-size': k.titleSize,
        'text-max-width': 9,
        'text-padding': 4,
        'text-rotation-alignment': 'viewport',
        'symbol-sort-key': -1000,
      },
      paint: {
        'text-color': onImagery ? k.titleTextOnImagery : k.titleText,
        'text-halo-color': onImagery ? k.titleHaloOnImagery : k.titleHalo,
        'text-halo-width': 2.4,
        'text-opacity': opacity,
      },
    },
    {
      // A length in a cyan pill, level on the screen at the middle of its side, as a parcel's lengths are (dimensions.ts).
      id: 'sketch-label',
      type: 'symbol',
      source,
      filter: partFromZoom('label'),
      layout: {
        'text-field': ['get', 'text'],
        'text-font': fonts.medium,
        'text-size': k.labelSize,
        'text-max-width': 30,
        'text-rotation-alignment': 'viewport',
        'icon-image': IMAGE_SKETCH_PILL,
        'icon-rotation-alignment': 'viewport',
        'icon-text-fit': 'both',
        'icon-text-fit-padding': [2, 5, 2, 5],
        'text-padding': 3,
        'symbol-sort-key': ['coalesce', ['get', 'sort'], 0],
      },
      paint: { 'text-color': k.pillText, 'text-opacity': opacity, 'icon-opacity': opacity },
    },
  ];
}

export const SKETCH_LAYER_IDS = [
  'sketch-tie',
  'sketch-tie-dots',
  'sketch-gap-edge',
  'sketch-gap',
  'sketch-edge',
  'sketch-rail',
  'sketch-target',
  'sketch-corner',
  'sketch-mark',
  'sketch-title',
  'sketch-label',
] as const;

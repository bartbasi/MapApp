// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The flood zone overlay (FEMA's flood zones, pipeline/README.md). Each
// shaded class is drawn as a translucent fill and a pattern over it (see
// floodPalette for why there are no edge strokes). Minimal risk, open water
// and land left off FEMA's map are not drawn. A tap reads the archive itself
// (flood/flood-source.ts), not these layers.

import type { ExpressionSpecification, FilterSpecification, LayerSpecification } from 'maplibre-gl';
import { FLOOD_LAYER, SHADED_FLOOD_CLASSES } from '../flood';
import { IMAGE_FLOOD_FLOODWAY, IMAGE_FLOOD_HIGH, IMAGE_FLOOD_MODERATE, IMAGE_FLOOD_UNDETERMINED } from './images';
import { floodPalette as fp } from './palette';

export const FLOOD_FILL = 'flood-fill';
export const FLOOD_PATTERN = 'flood-pattern';

/** The pattern image of each shaded class. The legend draws the same marks (ui/FloodSwatch.svelte). */
export const FLOOD_PATTERN_IMAGES: Readonly<Record<(typeof SHADED_FLOOD_CLASSES)[number], string>> = {
  floodway: IMAGE_FLOOD_FLOODWAY,
  high: IMAGE_FLOOD_HIGH,
  moderate: IMAGE_FLOOD_MODERATE,
  undetermined: IMAGE_FLOOD_UNDETERMINED,
};

const shaded: FilterSpecification = ['in', ['get', 'class'], ['literal', [...SHADED_FLOOD_CLASSES]]];

/** A value per shaded class. The filter keeps other classes out; the last value is only for the expression's form. */
function byClass(values: Readonly<Record<(typeof SHADED_FLOOD_CLASSES)[number], string>>): ExpressionSpecification {
  return ['match', ['get', 'class'], ...SHADED_FLOOD_CLASSES.flatMap((c) => [c, values[c]]), values.undetermined] as unknown as ExpressionSpecification;
}

export function floodAreaLayers(source: string, onImagery: boolean): LayerSpecification[] {
  const base = { source, 'source-layer': FLOOD_LAYER, filter: shaded } as const;
  return [
    {
      id: FLOOD_FILL,
      type: 'fill',
      ...base,
      // No antialiasing: its edge line would draw the cuts between pieces of one zone (at FEMA's panel lines) as faint seams.
      paint: { 'fill-color': byClass(onImagery ? fp.fillOnImagery : fp.fill), 'fill-antialias': false },
    },
    {
      id: FLOOD_PATTERN,
      type: 'fill',
      ...base,
      paint: { 'fill-pattern': byClass(FLOOD_PATTERN_IMAGES), 'fill-antialias': false },
    },
  ];
}

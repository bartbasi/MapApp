// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The layers of the user's tracks (D46). One GeoJSON source holds every track
// shown, made by tracks/track-features.ts: one line a run, so a pause shows as
// a gap, and a dot for a run of one point. The map updates it in place.
//
// Each line is the track's color over a dark casing. The track being
// recorded is dashed; the one whose panel is open has a white glow. Tracks
// sit above parcels, flood zones and public land, and under place names,
// waypoints, the measuring tool and the position marker (D26).

import type { ExpressionSpecification, FilterSpecification, LayerSpecification } from 'maplibre-gl';
import { WAYPOINT_COLORS } from '../../waypoints/waypoint';
import { trackPalette as t, waypointPalette } from './palette';

export const TRACK_SOURCE = 'tracks';

/** The layers a tap looks in for a track: the casing is the widest, so the easiest to hit. */
export const TRACK_TAP_LAYERS = ['track-casing', 'track-line', 'track-line-live', 'track-dot'] as const;

export const TRACK_LAYER_IDS = ['track-glow', 'track-casing', 'track-line', 'track-line-live', 'track-dot'] as const;

const flag = (name: string): ExpressionSpecification => ['==', ['get', name], true];
const isRun: ExpressionSpecification = ['==', ['get', 'part'], 'run'];
const byZoom = (add = 0): ExpressionSpecification => ['interpolate', ['linear'], ['zoom'], ...t.lineWidth.flatMap(([z, v]) => [z, v + add])] as unknown as ExpressionSpecification;

/** The track's color from its color name, as the waypoint pins have it. */
export const trackColor: ExpressionSpecification = ['match', ['get', 'color'], ...WAYPOINT_COLORS.flatMap((c) => [c, waypointPalette.colors[c]]), waypointPalette.colors.blue] as unknown as ExpressionSpecification;

export function trackLayers(source: string): LayerSpecification[] {
  return [
    {
      id: 'track-glow',
      type: 'line',
      source,
      filter: ['all', isRun, flag('selected')] as FilterSpecification,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': t.glow, 'line-opacity': t.glowOpacity, 'line-width': byZoom(t.casingExtra + t.glowExtra) },
    },
    {
      id: 'track-casing',
      type: 'line',
      source,
      filter: isRun as FilterSpecification,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': t.casing, 'line-opacity': t.casingOpacity, 'line-width': byZoom(t.casingExtra) },
    },
    {
      id: 'track-line',
      type: 'line',
      source,
      filter: ['all', isRun, ['!', flag('live')]] as FilterSpecification,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': trackColor, 'line-width': byZoom() },
    },
    {
      // The track being recorded: dashed, so the casing shows between the dashes.
      id: 'track-line-live',
      type: 'line',
      source,
      filter: ['all', isRun, flag('live')] as FilterSpecification,
      layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: { 'line-color': trackColor, 'line-width': byZoom(), 'line-dasharray': [...t.liveDash] },
    },
    {
      id: 'track-dot',
      type: 'circle',
      source,
      filter: ['==', ['get', 'part'], 'dot'] as FilterSpecification,
      paint: { 'circle-radius': t.dotRadius, 'circle-color': trackColor, 'circle-stroke-color': t.casing, 'circle-stroke-width': t.dotStroke },
    },
  ];
}

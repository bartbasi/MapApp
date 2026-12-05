// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Tracks as shapes for the map: one line a run, so a pause shows as a gap
// and never as a straight line across ground nobody walked. A run of one
// point is a dot. The track being recorded is marked, so the style can draw
// it apart from finished ones.

import type { Feature, FeatureCollection, LineString, Point } from 'geojson';
import type { WaypointColor } from '../waypoints/waypoint';
import type { LoggedRun } from './track-log';

export interface TrackFeatureProps {
  /** The track's id. */
  track: string;
  color: WaypointColor;
  /** The track is being recorded or is paused. */
  live: boolean;
  /** What the feature is: a run's line, or the dot of a run with one point. */
  part: 'run' | 'dot';
}

export type TrackFeature = Feature<LineString | Point, TrackFeatureProps>;
export type TrackData = FeatureCollection<LineString | Point, TrackFeatureProps>;

export const EMPTY_TRACKS: TrackData = { type: 'FeatureCollection', features: [] };

/** The shapes of one track. */
export function trackFeatures(id: string, runs: readonly LoggedRun[], color: WaypointColor, live: boolean): TrackFeature[] {
  const out: TrackFeature[] = [];
  for (const run of runs) {
    if (run.points.length === 0) continue;
    const properties: TrackFeatureProps = { track: id, color, live, part: run.points.length === 1 ? 'dot' : 'run' };
    if (run.points.length === 1) {
      const p = run.points[0]!;
      out.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] }, properties });
    } else {
      out.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: run.points.map((p) => [p.lng, p.lat]) }, properties });
    }
  }
  return out;
}

export function combineTracks(parts: readonly TrackFeature[][]): TrackData {
  const features = parts.flat();
  return features.length === 0 ? EMPTY_TRACKS : { type: 'FeatureCollection', features };
}

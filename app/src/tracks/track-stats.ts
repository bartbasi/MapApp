// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What a track's panel shows about it (the brief: "Each saved track shows
// distance and time"), worked out from the runs of its point log.
//
// - The distance is the ground length of each run, added up. Nothing is
//   added for the jump between the end of one run and the start of the
//   next: the recorder was paused there, and the user may have driven.
// - The time is the length of each run, added up, so a pause does not
//   count. A run that is still open runs to the time given (now, while
//   recording); a run that was cut off ends at its last point.
// - A track from a file with no times has no time to show.

import { groundDistanceM } from '../geo/ground';
import type { InterchangeTrack, TrackPoint } from '../interchange/items';
import type { LoggedPoint, LoggedRun } from './track-log';

export interface TrackStats {
  /** Meters along the ground. */
  distanceM: number;
  /** Milliseconds of recording, pauses left out; null for a track with no times. */
  durationMs: number | null;
  points: number;
  /** When the first run started and the last ended; null for a track with no times or no runs. */
  startMs: number | null;
  endMs: number | null;
  /** [west, south, east, north] in degrees; null when there are no points. */
  bounds: [number, number, number, number] | null;
}

function runEnd(run: LoggedRun, openEndMs: number | undefined): number {
  if (run.endMs !== null) return run.endMs;
  const last = run.points[run.points.length - 1];
  const cutOff = last ? last.timeMs : run.startMs;
  return openEndMs === undefined ? cutOff : Math.max(openEndMs, cutOff);
}

/** True for runs with real times: a track from a file with no times has 0 everywhere. */
export function isTimed(runs: readonly LoggedRun[]): boolean {
  return runs.some((r) => r.startMs > 0);
}

/**
 * The figures for a track. `openEndMs` is the time an open last run counts
 * up to (now, for a recording in progress); leave it out for a finished or
 * cut-off track.
 */
export function trackStats(runs: readonly LoggedRun[], openEndMs?: number): TrackStats {
  let distanceM = 0;
  let durationMs = 0;
  let points = 0;
  let bounds: [number, number, number, number] | null = null;
  runs.forEach((run, i) => {
    const isLast = i === runs.length - 1;
    durationMs += Math.max(0, runEnd(run, isLast ? openEndMs : undefined) - run.startMs);
    let prev: LoggedPoint | undefined;
    for (const p of run.points) {
      points++;
      if (prev) distanceM += groundDistanceM([prev.lng, prev.lat], [p.lng, p.lat]);
      prev = p;
      if (!bounds) bounds = [p.lng, p.lat, p.lng, p.lat];
      else {
        if (p.lng < bounds[0]) bounds[0] = p.lng;
        if (p.lat < bounds[1]) bounds[1] = p.lat;
        if (p.lng > bounds[2]) bounds[2] = p.lng;
        if (p.lat > bounds[3]) bounds[3] = p.lat;
      }
    }
  });
  const timed = isTimed(runs);
  const first = runs[0];
  const last = runs[runs.length - 1];
  return {
    distanceM,
    durationMs: timed ? durationMs : null,
    points,
    startMs: timed && first ? first.startMs : null,
    endMs: timed && last ? runEnd(last, openEndMs) : null,
    bounds,
  };
}

/** When each run with points started and ended, for a track's own record in an export file: one pair a segment of runsToSegments; none for a track with no times. */
export function runTimes(runs: readonly LoggedRun[]): Array<[number, number]> {
  if (!isTimed(runs)) return [];
  return runs
    .filter((r) => r.points.length > 0)
    .map((r) => {
      const last = (r.points[r.points.length - 1] as LoggedPoint).timeMs;
      return [r.startMs, Math.max(r.endMs ?? last, last)];
    });
}

/** The runs as an export file carries them: one segment a run, runs with no points left out. */
export function runsToSegments(runs: readonly LoggedRun[]): TrackPoint[][] {
  const timed = isTimed(runs);
  return runs
    .filter((r) => r.points.length > 0)
    .map((r) => r.points.map((p) => ({ lng: p.lng, lat: p.lat, elevationM: p.altitudeM, time: timed ? new Date(p.timeMs).toISOString() : null })));
}

/**
 * A track from a file as runs for a point log. The times are kept only when
 * every point has one and no run goes back in time; otherwise the track has
 * no times (0 everywhere), which the screens show as a track with a
 * distance and no time. `runTimes` are the runs' own starts and ends from
 * this app's record in the file (runTimes above); they are used when there
 * is one pair for every segment and each holds its segment's points.
 */
export function segmentsToRuns(segments: InterchangeTrack['segments'], runTimes?: ReadonlyArray<readonly [number, number]>): LoggedRun[] {
  const kept = segments.filter((s) => s.length > 0);
  const times = kept.map((s) => s.map((p) => (p.time === null ? NaN : Date.parse(p.time))));
  const timed = kept.length > 0 && times.every((ts) => ts.every((t, i) => Number.isFinite(t) && t > 0 && (i === 0 || t >= (ts[i - 1] as number))));
  return kept.map((s, si) => {
    const ts = times[si] as number[];
    const points: LoggedPoint[] = s.map((p, i) => ({
      timeMs: timed ? (ts[i] as number) : 0,
      lat: p.lat,
      lng: p.lng,
      accuracyM: null,
      altitudeM: p.elevationM,
      speedMps: null,
    }));
    const first = ts[0] as number;
    const last = ts[ts.length - 1] as number;
    // The run's own start and end, when the file carried them for every segment and they hold its points.
    const own = timed && runTimes && runTimes.length === segments.length && kept.length === segments.length ? runTimes[si] : undefined;
    const fits = own !== undefined && own[0] > 0 && own[0] <= first && own[1] >= last;
    return { startMs: timed ? (fits ? own[0] : first) : 0, endMs: timed ? (fits ? own[1] : last) : 0, points };
  });
}

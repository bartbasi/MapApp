// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The brief's check on a recorded track: "A two-hour replayed route with
// the screen off produces one continuous track with no gaps."
//
// This reads a point log taken off the emulator and the list of fixes that
// scripts/replay-route.mjs sent, and holds the one against the other. It
// runs only when both files are named:
//
//   MAPAPP_TRACK_LOG=../build/track.log MAPAPP_ROUTE_SENT=../build/route-sent.jsonl \
//     npx vitest run src/tracks/recorded-track.check.test.ts
//
// Optional: MAPAPP_TRACK_MIN_SECONDS (7200 by default) and
// MAPAPP_TRACK_RUNS (1 by default: a recording that was never paused).
//
// "No gaps" is made exact here:
// - the log is one run (or the number of runs given), ended properly;
// - no two points next to each other in a run are more than MAX_GAP_S apart
//   in time while the walker was moving;
// - every point lies within MAX_OFF_M of where the walker was sent at that
//   moment (by the clock of the laptop that sent the fixes, which is also
//   the emulator's clock);
// - the track's time covers the time asked for, and its length is the
//   length of the walk to within LENGTH_TOLERANCE.

import { describe, expect, it } from 'vitest';
import { fs } from '../downloads/test-node';
import { groundDistanceM } from '../geo/ground';
import { parseTrackLog } from './track-log';
import { trackStats } from './track-stats';

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
const LOG = env['MAPAPP_TRACK_LOG'];
const SENT = env['MAPAPP_ROUTE_SENT'];
const MIN_SECONDS = Number(env['MAPAPP_TRACK_MIN_SECONDS'] ?? '7200');
const RUNS = Number(env['MAPAPP_TRACK_RUNS'] ?? '1');
const readFileSync = (path: string): string => fs!.readFileSync(path, 'utf8');

/** At a walk of 1.4 m/s and a step of 3 m a point comes about every 3 s. */
const MAX_GAP_S = 15;
/** The emulator reports its fixes as accurate to a few meters; the clocks agree to a second or two of walking. */
const MAX_OFF_M = 25;
const LENGTH_TOLERANCE = 0.03;

interface Sent {
  timeMs: number;
  lat: number;
  lng: number;
  sent: boolean;
}

describe.skipIf(!LOG || !SENT)('a track recorded from a replayed route', () => {
  const log = parseTrackLog(LOG ? readFileSync(LOG) : '');
  const sent: Sent[] = SENT
    ? readFileSync(SENT)
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l) as Sent)
        .filter((s) => s.sent)
    : [];
  const points = log.runs.flatMap((r) => r.points);

  it('reads as a track log with nothing left out', () => {
    expect(log.header).toBe(true);
    expect(log.foreign).toBe(false);
    expect(log.skipped).toBe(0);
    expect(log.rest).toBe('');
    console.log(`runs ${log.runs.length}, points ${points.length}, fixes sent ${sent.length}`);
  });

  it('is the number of runs expected, each ended properly', () => {
    expect(log.runs).toHaveLength(RUNS);
    expect(log.open).toBe(false);
    for (const run of log.runs) expect(run.endMs).not.toBeNull();
  });

  it('has no gap in time between points', () => {
    let worst = 0;
    let worstAt = 0;
    for (const run of log.runs) {
      for (let i = 1; i < run.points.length; i++) {
        const gap = (run.points[i]!.timeMs - run.points[i - 1]!.timeMs) / 1000;
        if (gap > worst) {
          worst = gap;
          worstAt = run.points[i - 1]!.timeMs;
        }
      }
    }
    console.log(`longest time between two points: ${worst.toFixed(1)} s, at ${new Date(worstAt).toISOString()}`);
    expect(worst).toBeLessThanOrEqual(MAX_GAP_S);
  });

  it('starts when the walk started and ends when it ended', () => {
    const first = sent[0]!;
    const last = sent[sent.length - 1]!;
    const run0 = log.runs[0]!;
    const runN = log.runs[log.runs.length - 1]!;
    const lateStart = (run0.points[0]!.timeMs - first.timeMs) / 1000;
    const earlyEnd = (last.timeMs - runN.points[runN.points.length - 1]!.timeMs) / 1000;
    console.log(`first point ${lateStart.toFixed(1)} s after the first fix sent; last point ${earlyEnd.toFixed(1)} s before the last fix sent`);
    // The recorder may be started a little after the walk and stopped a little before its end.
    expect(lateStart).toBeLessThanOrEqual(120);
    expect(earlyEnd).toBeLessThanOrEqual(120);
  });

  it('lies on the route that was sent', () => {
    let worst = 0;
    let j = 0;
    for (const p of points) {
      while (j + 1 < sent.length && sent[j + 1]!.timeMs <= p.timeMs) j++;
      // The nearest of the fixes sent around that moment: the phone's fix time and the laptop's send time differ a little.
      let best = Infinity;
      for (let k = Math.max(0, j - 5); k <= Math.min(sent.length - 1, j + 5); k++) {
        best = Math.min(best, groundDistanceM([sent[k]!.lng, sent[k]!.lat], [p.lng, p.lat]));
      }
      if (best > worst) worst = best;
    }
    console.log(`furthest a point lies from the route sent: ${worst.toFixed(1)} m`);
    expect(worst).toBeLessThanOrEqual(MAX_OFF_M);
  });

  it('covers the time asked for and the length of the walk', () => {
    const stats = trackStats(log.runs);
    const seconds = (stats.durationMs ?? 0) / 1000;
    // The length of the walk while the recorder was recording: for each run, the fixes sent
    // between its first and its last point. The walk goes on through a pause; the track does not.
    let routeM = 0;
    for (const run of log.runs) {
      if (run.points.length < 2) continue;
      const from = run.points[0]!.timeMs;
      const to = run.points[run.points.length - 1]!.timeMs;
      const walked = sent.filter((s) => s.timeMs >= from - 1500 && s.timeMs <= to + 1500);
      for (let i = 1; i < walked.length; i++) routeM += groundDistanceM([walked[i - 1]!.lng, walked[i - 1]!.lat], [walked[i]!.lng, walked[i]!.lat]);
    }
    console.log(`recorded ${seconds.toFixed(0)} s and ${stats.distanceM.toFixed(0)} m; the walk in that time was ${routeM.toFixed(0)} m`);
    expect(seconds).toBeGreaterThanOrEqual(MIN_SECONDS);
    expect(Math.abs(stats.distanceM - routeM) / routeM).toBeLessThanOrEqual(LENGTH_TOLERANCE);
  });
});

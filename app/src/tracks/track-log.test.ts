// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { emptyTrackLog, feedTrackLog, parseTrackLog, pointLine, TRACK_LOG_HEADER, writeTrackLog, type LoggedPoint, type LoggedRun } from './track-log';
import { isTimed, runsToSegments, runTimes, segmentsToRuns, trackStats } from './track-stats';

const T0 = 1_796_500_000_000;

function pt(i: number, over: Partial<LoggedPoint> = {}): LoggedPoint {
  return { timeMs: T0 + i * 1000, lat: 40.1 + i * 0.0001, lng: -88.2 - i * 0.0001, accuracyM: 3.5, altitudeM: 213.4, speedMps: 1.25, ...over };
}

const RUNS: LoggedRun[] = [
  { startMs: T0, endMs: T0 + 3000, points: [pt(0), pt(1), pt(2, { altitudeM: null, speedMps: null }), pt(3, { accuracyM: null })] },
  { startMs: T0 + 60_000, endMs: T0 + 62_000, points: [pt(60), pt(61), pt(62)] },
];

describe('the point log of a track', () => {
  it('writes a point with the digits the recorder uses', () => {
    expect(pointLine(pt(0))).toBe(`P ${T0} 40.1000000 -88.2000000 3.5 213.4 1.25`);
    expect(pointLine(pt(0, { accuracyM: null, altitudeM: null, speedMps: null, lat: -0.00000004, lng: 179.99999996 }))).toBe(`P ${T0} -0.0000000 180.0000000 - - -`);
  });

  it('reads back what it wrote', () => {
    const text = writeTrackLog(RUNS);
    expect(text.startsWith(`${TRACK_LOG_HEADER}\nS ${T0}\nP `)).toBe(true);
    expect(text.endsWith(`E ${T0 + 62_000}\n`)).toBe(true);
    const got = parseTrackLog(text);
    expect(got).toMatchObject({ header: true, foreign: false, open: false, skipped: 0, rest: '' });
    expect(got.runs).toHaveLength(2);
    got.runs.forEach((run, ri) => {
      expect([run.startMs, run.endMs]).toEqual([RUNS[ri]!.startMs, RUNS[ri]!.endMs]);
      run.points.forEach((p, pi) => {
        const want = RUNS[ri]!.points[pi]!;
        expect(p.timeMs).toBe(want.timeMs);
        expect(p.lat).toBeCloseTo(want.lat, 7);
        expect(p.lng).toBeCloseTo(want.lng, 7);
        expect([p.accuracyM, p.altitudeM, p.speedMps]).toEqual([want.accuracyM, want.altitudeM, want.speedMps]);
      });
    });
  });

  it('gives the same result fed a character at a time as fed whole', () => {
    const text = writeTrackLog(RUNS);
    const whole = parseTrackLog(text);
    const state = emptyTrackLog();
    let added = 0;
    for (const ch of text) added += feedTrackLog(state, ch);
    expect(added).toBe(7);
    expect(state).toEqual(whole);
  });

  it('holds back a last line that has no end yet, and never reads it as a point', () => {
    const text = writeTrackLog(RUNS);
    const cut = text.slice(0, text.indexOf('P', text.indexOf('P') + 1) + 20);
    const state = parseTrackLog(cut);
    expect(state.runs[0]!.points).toHaveLength(1);
    expect(state.rest.startsWith('P ')).toBe(true);
    expect(state.open).toBe(true);
    // The rest of the file arrives.
    expect(feedTrackLog(state, text.slice(cut.length))).toBe(6);
    expect(state).toEqual(parseTrackLog(text));
  });

  it('ends a run that was cut off at its last point, and starts the next', () => {
    const text = `${TRACK_LOG_HEADER}\nS ${T0}\n${pointLine(pt(0))}\n${pointLine(pt(5))}\nS ${T0 + 90_000}\n${pointLine(pt(90))}\n`;
    const got = parseTrackLog(text);
    expect(got.runs.map((r) => [r.startMs, r.endMs, r.points.length])).toEqual([
      [T0, null, 2],
      [T0 + 90_000, null, 1],
    ]);
    expect(got.open).toBe(true);
    expect(trackStats(got.runs).durationMs).toBe(5000);
    expect(trackStats(got.runs, T0 + 100_000).durationMs).toBe(5000 + 10_000);
  });

  it('starts a run at a point that comes before any start line', () => {
    const got = parseTrackLog(`${TRACK_LOG_HEADER}\n${pointLine(pt(3))}\n${pointLine(pt(4))}\nE ${T0 + 9000}\n`);
    expect(got.runs).toEqual([{ startMs: T0 + 3000, endMs: T0 + 9000, points: [expect.anything(), expect.anything()] }]);
  });

  it('leaves out and counts lines that do not read, and goes on', () => {
    const good = pointLine(pt(1));
    const lines = [
      TRACK_LOG_HEADER,
      `S ${T0}`,
      good,
      'P abc 40.1 -88.2 3.0 - -',
      `P ${T0 + 2000} 91.0000000 -88.2000000 3.0 - -`,
      `P ${T0 + 2000} 40.1000000 -181.0000000 3.0 - -`,
      `P ${T0 + 2000} 40.1000000 -88.2000000 -3.0 - -`,
      `P ${T0 + 2000} 40.1000000 -88.2000000 3.0 -`,
      `P ${T0 + 2000} 40.1000000 -88.2000000 3.0 - - extra`,
      `P ${T0 + 2000} 4e1 -88.2000000 3.0 - -`,
      `P ${T0 + 2000} NaN -88.2000000 3.0 - -`,
      `P ${T0 - 5000} 40.1000000 -88.2000000 3.0 - -`,
      `S ${T0} extra`,
      'E',
      'X 123 a later kind of line',
      '',
      pointLine(pt(3)),
      `E ${T0 + 1000}`,
    ];
    const got = parseTrackLog(lines.join('\r\n') + '\r\n');
    expect(got.runs).toHaveLength(1);
    expect(got.runs[0]!.points.map((p) => p.timeMs)).toEqual([T0 + 1000, T0 + 3000]);
    expect(got.skipped).toBe(11);
    // The end line's clock was behind the last point: the run still ends no earlier than it.
    expect(got.runs[0]!.endMs).toBe(T0 + 3000);
  });

  it('reads nothing from a file that is not a track log', () => {
    for (const text of ['<gpx></gpx>\n', 'mapapp-track 2\nS 1\n', `\n${TRACK_LOG_HEADER}\n`]) {
      const got = parseTrackLog(text + `P ${T0} 40.1000000 -88.2000000 3.0 - -\n`);
      expect(got.foreign, text).toBe(true);
      expect(got.runs).toEqual([]);
    }
    const state = parseTrackLog('something else\n');
    expect(feedTrackLog(state, `S ${T0}\n${pointLine(pt(0))}\n`)).toBe(0);
    expect(state.runs).toEqual([]);
  });

  it('reads an empty file and a header alone as a track with no runs', () => {
    expect(parseTrackLog('')).toMatchObject({ header: false, foreign: false, runs: [] });
    expect(parseTrackLog(`${TRACK_LOG_HEADER}\n`)).toMatchObject({ header: true, foreign: false, runs: [], open: false });
  });
});

describe('the figures of a track', () => {
  it('adds up the length of each run and nothing for the jump between them', () => {
    // Two runs of 3 points each, 100 m apart point to point, the runs 5 km apart.
    const step = 100 / 111_320;
    const run = (lat0: number, t: number): LoggedRun => ({
      startMs: t,
      endMs: t + 120_000,
      points: [0, 1, 2].map((i) => ({ timeMs: t + i * 60_000, lat: lat0 + i * step, lng: -88.2, accuracyM: 3, altitudeM: null, speedMps: null })),
    });
    const stats = trackStats([run(40.1, T0), run(40.145, T0 + 600_000)]);
    expect(stats.distanceM).toBeGreaterThan(398);
    expect(stats.distanceM).toBeLessThan(402);
    expect(stats.durationMs).toBe(240_000);
    expect(stats.points).toBe(6);
    expect([stats.startMs, stats.endMs]).toEqual([T0, T0 + 720_000]);
    expect(stats.bounds![0]).toBe(-88.2);
    expect(stats.bounds![1]).toBe(40.1);
    expect(stats.bounds![3]).toBeCloseTo(40.145 + 2 * step, 9);
  });

  it('counts an open run up to now, and only the last one', () => {
    const runs: LoggedRun[] = [
      { startMs: T0, endMs: null, points: [pt(0), pt(10)] },
      { startMs: T0 + 100_000, endMs: null, points: [pt(100), pt(105)] },
    ];
    expect(trackStats(runs).durationMs).toBe(10_000 + 5_000);
    expect(trackStats(runs, T0 + 130_000).durationMs).toBe(10_000 + 30_000);
    expect(trackStats(runs, T0 + 130_000).endMs).toBe(T0 + 130_000);
  });

  it('gives no time for a track with none, and nothing for no track', () => {
    const untimed: LoggedRun[] = [{ startMs: 0, endMs: 0, points: [pt(0, { timeMs: 0 }), pt(1, { timeMs: 0 })] }];
    expect(isTimed(untimed)).toBe(false);
    expect(trackStats(untimed)).toMatchObject({ durationMs: null, startMs: null, endMs: null, points: 2 });
    expect(trackStats(untimed).distanceM).toBeGreaterThan(10);
    expect(trackStats([])).toEqual({ distanceM: 0, durationMs: null, points: 0, startMs: null, endMs: null, bounds: null });
  });
});

describe('a track to and from an export file', () => {
  it('gives one segment a run, with the times, and leaves out an empty run', () => {
    const segs = runsToSegments([...RUNS, { startMs: T0 + 99_000, endMs: T0 + 99_500, points: [] }]);
    expect(segs.map((s) => s.length)).toEqual([4, 3]);
    expect(segs[0]![0]).toEqual({ lng: -88.2, lat: 40.1, elevationM: 213.4, time: new Date(T0).toISOString() });
    expect(segs[0]![2]!.elevationM).toBeNull();
  });

  it('comes back from a file as the same runs, through the log', () => {
    const back = parseTrackLog(writeTrackLog(segmentsToRuns(runsToSegments(RUNS)))).runs;
    expect(back.map((r) => [r.startMs, r.endMs, r.points.length])).toEqual([
      [T0, T0 + 3000, 4],
      [T0 + 60_000, T0 + 62_000, 3],
    ]);
    expect(back[0]!.points[1]).toMatchObject({ timeMs: T0 + 1000, altitudeM: 213.4, accuracyM: null, speedMps: null });
    expect(trackStats(back).distanceM).toBeCloseTo(trackStats(RUNS).distanceM, 1);
  });

  it("comes back with each run's own start and end when the file carries them", () => {
    const runs: LoggedRun[] = [...RUNS, { startMs: T0 + 99_000, endMs: T0 + 99_500, points: [] }, { startMs: T0 + 200_000, endMs: null, points: [pt(205), pt(210)] }];
    const times = runTimes(runs);
    expect(times).toEqual([
      [T0, T0 + 3000],
      [T0 + 60_000, T0 + 62_000],
      [T0 + 200_000, T0 + 210_000],
    ]);
    const back = segmentsToRuns(runsToSegments(runs), times);
    expect(back.map((r) => [r.startMs, r.endMs])).toEqual(times);
    // The run with no points is not in a file, so its half second is not in the time.
    expect(trackStats(back).durationMs).toBe(trackStats(runs.filter((r) => r.points.length > 0)).durationMs);
    // Times that do not hold the points, or are not one pair a segment, are not used.
    expect(segmentsToRuns(runsToSegments(RUNS), [[T0 + 500, T0 + 3000], [T0 + 60_000, T0 + 62_000]])[0]!.startMs).toBe(T0);
    expect(segmentsToRuns(runsToSegments(RUNS), [[T0, T0 + 2000], [T0 + 60_000, T0 + 62_000]])[0]!.endMs).toBe(T0 + 3000);
    expect(segmentsToRuns(runsToSegments(RUNS), [[T0 - 5000, T0 + 9000]]).map((r) => [r.startMs, r.endMs])).toEqual([
      [T0, T0 + 3000],
      [T0 + 60_000, T0 + 62_000],
    ]);
    expect(runTimes([{ startMs: 0, endMs: 0, points: [pt(0, { timeMs: 0 })] }])).toEqual([]);
  });

  it('keeps no times when any point lacks one or a run goes back in time', () => {
    const a = { lng: -88.2, lat: 40.1, elevationM: null, time: '2026-12-01T15:00:00.000Z' };
    const b = { lng: -88.21, lat: 40.11, elevationM: 200, time: null };
    const c = { lng: -88.22, lat: 40.12, elevationM: null, time: '2026-12-01T14:00:00.000Z' };
    for (const segs of [[[a, b]], [[a, c]]]) {
      const runs = segmentsToRuns(segs);
      expect(isTimed(runs)).toBe(false);
      expect(runs[0]!.points.map((p) => p.timeMs)).toEqual([0, 0]);
      expect(runsToSegments(parseTrackLog(writeTrackLog(runs)).runs)[0]!.map((p) => p.time)).toEqual([null, null]);
    }
    expect(segmentsToRuns([[], [a]]).map((r) => r.points.length)).toEqual([1]);
    expect(segmentsToRuns([])).toEqual([]);
  });
});

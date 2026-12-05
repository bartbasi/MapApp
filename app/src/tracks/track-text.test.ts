// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { combineTracks, EMPTY_TRACKS, trackFeatures } from './track-features';
import type { LoggedRun } from './track-log';
import { clockText, durationText, problemText, statusText, trackDisplayName } from './track-text';

describe('track wording', () => {
  it('says a length of recording', () => {
    expect(durationText(0)).toBe('0 sec');
    expect(durationText(45_900)).toBe('45 sec');
    expect(durationText(60_000)).toBe('1 min');
    expect(durationText(12 * 60_000 + 59_000)).toBe('12 min');
    expect(durationText(65 * 60_000)).toBe('1 h 05 min');
    expect(durationText(26 * 3_600_000 + 10 * 60_000)).toBe('26 h 10 min');
    expect(durationText(-5)).toBe('0 sec');
  });

  it('shows a running clock', () => {
    expect(clockText(7_000)).toBe('0:07');
    expect(clockText(754_000)).toBe('12:34');
    expect(clockText(3_909_000)).toBe('1:05:09');
    expect(clockText(-1)).toBe('0:00');
  });

  it('names a track by its name, or by when it was made', () => {
    const made = new Date(2026, 11, 5, 14, 5).toISOString();
    expect(trackDisplayName({ name: 'West fence line', createdAt: made, origin: 'recorded' })).toBe('West fence line');
    expect(trackDisplayName({ name: '', createdAt: made, origin: 'recorded' })).toBe('Track of Dec 5, 2026, 2:05 PM');
    expect(trackDisplayName({ name: '', createdAt: made, origin: 'import' })).toBe('Track from a file, Dec 5, 2026');
  });

  it('says what the recorder is doing and what went wrong', () => {
    expect(statusText({ state: 'recording', interrupted: false })).toBe('Recording');
    expect(statusText({ state: 'paused', interrupted: false })).toBe('Paused');
    expect(statusText({ state: 'paused', interrupted: true })).toMatch(/cut off/);
    expect(statusText({ state: 'idle', interrupted: false })).toBe('Not recording');
    for (const p of ['denied', 'location-off', 'storage', 'not-allowed'] as const) expect(problemText(p).length).toBeGreaterThan(20);
  });
});

describe('tracks as shapes for the map', () => {
  const p = (i: number) => ({ timeMs: i * 1000, lat: 40.1 + i * 0.001, lng: -88.2, accuracyM: 4, altitudeM: null, speedMps: null });
  const runs: LoggedRun[] = [
    { startMs: 0, endMs: 3000, points: [p(0), p(1), p(2)] },
    { startMs: 9000, endMs: 9500, points: [] },
    { startMs: 10_000, endMs: 11_000, points: [p(10)] },
    { startMs: 20_000, endMs: null, points: [p(20), p(21)] },
  ];

  it('gives one line a run, a dot for one point, and nothing for an empty run', () => {
    const got = trackFeatures('trk-1', runs, 'orange', true);
    expect(got.map((f) => [f.geometry.type, f.properties.part])).toEqual([
      ['LineString', 'run'],
      ['Point', 'dot'],
      ['LineString', 'run'],
    ]);
    expect(got[0]!.geometry.coordinates).toEqual([
      [-88.2, 40.1],
      [-88.2, 40.101],
      [-88.2, 40.102],
    ]);
    expect(got.every((f) => f.properties.track === 'trk-1' && f.properties.color === 'orange' && f.properties.live)).toBe(true);
  });

  it('never joins two runs', () => {
    const lines = trackFeatures('t', runs, 'blue', false).filter((f) => f.geometry.type === 'LineString');
    expect(lines.map((f) => (f.geometry.coordinates as number[][]).length)).toEqual([3, 2]);
  });

  it('combines tracks into one collection', () => {
    expect(combineTracks([])).toBe(EMPTY_TRACKS);
    expect(combineTracks([[], []])).toBe(EMPTY_TRACKS);
    expect(combineTracks([trackFeatures('a', runs, 'blue', false), trackFeatures('b', runs, 'red', true)]).features).toHaveLength(6);
  });
});

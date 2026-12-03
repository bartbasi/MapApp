// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { EMPTY_AVERAGING, addFix, averageOf, type AveragedFix, type FixAveraging } from './fix-average';

const LAT = 40.1;
const K = 111_320 * Math.cos((LAT * Math.PI) / 180);
/** A fix at x m east and y m north of a point, t seconds after start. */
const fix = (x: number, y: number, t: number, accuracyM = 4, speedMps: number | null = 0): AveragedFix => ({
  lng: -88.2 + x / K,
  lat: LAT + y / 111_320,
  accuracyM,
  timeMs: 1_000_000 + t * 1000,
  speedMps,
});
const feed = (fixes: AveragedFix[], from: FixAveraging = EMPTY_AVERAGING) => fixes.reduce(addFix, from);
const eastM = (lng: number) => (lng + 88.2) * K;
const northM = (lat: number) => (lat - LAT) * 111_320;

describe('averaging fixes on a corner', () => {
  it('offers nothing until three fixes, then the mean of them', () => {
    expect(averageOf(feed([fix(1, 0, 0), fix(-1, 0, 1)]))).toBeNull();
    const a = averageOf(feed([fix(1, 0, 0), fix(-1, 0, 1), fix(0, 1.5, 2)]))!;
    expect(a.count).toBe(3);
    expect(eastM(a.lng)).toBeCloseTo(0, 6);
    expect(northM(a.lat)).toBeCloseTo(0.5, 6);
    expect(a.spanS).toBe(2);
  });

  it('gains little from fixes a second apart, more over a minute, and never claims less than their spread', () => {
    // Ten fixes over 9 s, all 4 m: 1 + 9/30 = 1.3 independent readings, so 4 / sqrt(1.3) = 3.51 m.
    const quick = averageOf(feed(Array.from({ length: 10 }, (_, i) => fix(0, 0, i))))!;
    expect(quick.accuracyM).toBeCloseTo(4 / Math.sqrt(1.3), 6);
    // Twenty fixes over 60 s (every 3 s, 4 m): 3 independent readings, 2.31 m.
    const slow = averageOf(feed(Array.from({ length: 21 }, (_, i) => fix(0, 0, i * 3))))!;
    expect(slow.count).toBe(20);
    expect(slow.spanS).toBe(57);
    expect(slow.accuracyM).toBeCloseTo(4 / Math.sqrt(1 + 57 / 30), 6);
    // Four 2 m fixes 30 s apart count as 4 readings (2 / 2 = 1 m), but they scatter 1.8 m about their mean: 1.8 m is given.
    const wide = averageOf(feed([fix(1.8, 0, 0, 2), fix(-1.8, 0, 30, 2), fix(0, 1.8, 60, 2), fix(0, -1.8, 90, 2)]))!;
    expect(wide.count).toBe(4);
    expect(wide.accuracyM).toBeCloseTo(1.8, 6);
  });

  it('starts again when the phone moves: a fix more than twice its accuracy (and 3 m) from the mean, or a walking speed', () => {
    const still = feed([fix(0, 0, 0), fix(0.5, 0, 1), fix(-0.5, 0, 2)]);
    // 8.1 m away with 4 m accuracy: moved.
    const moved = addFix(still, fix(8.1, 0, 3));
    expect(moved.restarted).toBe(true);
    expect(moved.fixes).toHaveLength(1);
    expect(averageOf(moved)).toBeNull();
    // It still says so until the new average has enough fixes.
    const again = feed([fix(8.2, 0, 4), fix(8.0, 0, 5)], moved);
    expect(again.restarted).toBe(false);
    expect(addFix(moved, fix(8.2, 0, 4)).restarted).toBe(true);
    // 7.9 m away: still jitter.
    const jitter = addFix(still, fix(7.9, 0, 3));
    expect(jitter.restarted).toBe(false);
    expect(jitter.fixes).toHaveLength(4);
    // Close, but at 1.2 m/s: walking.
    expect(addFix(still, fix(0.2, 0, 3, 4, 1.2)).restarted).toBe(true);
    // With 1 m fixes, 3.1 m off is a move (the 3 m floor), 2.9 m is not.
    const sharp = feed([fix(0, 0, 0, 1), fix(0, 0, 1, 1), fix(0, 0, 2, 1)]);
    expect(addFix(sharp, fix(3.1, 0, 3, 1)).restarted).toBe(true);
    expect(addFix(sharp, fix(2.9, 0, 3, 1)).restarted).toBe(false);
  });

  it('leaves out rough fixes, and drops kept ones when a much better fix comes', () => {
    // Rougher than 15 m, or with no accuracy: not used.
    expect(feed([fix(0, 0, 0, 16), fix(0, 0, 1, 0)]).fixes).toHaveLength(0);
    // 10 m fixes, then a 3 m fix: the 10 m ones are more than twice as rough and go.
    const s = feed([fix(0, 0, 0, 10), fix(0, 0, 1, 10), fix(0, 0, 2, 3)]);
    expect(s.fixes.map((f) => f.accuracyM)).toEqual([3]);
    // Then a 7 m fix is passed over.
    expect(addFix(s, fix(0, 0, 3, 7)).fixes.map((f) => f.accuracyM)).toEqual([3]);
  });

  it('forgets fixes older than two minutes', () => {
    const s = feed([fix(0, 0, 0), fix(0, 0, 1), fix(0, 0, 130)]);
    expect(s.fixes).toHaveLength(1);
  });
});

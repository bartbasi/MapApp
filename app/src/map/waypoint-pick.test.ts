// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { LABEL_ALLOWANCE_PX, TapLog, pickWaypoint, type PinCandidate } from './waypoint-pick';

const c = (id: string | null, x: number, y: number, layer = 'waypoint-pin', preview = false): PinCandidate => ({ id, x, y, layer, preview });

describe('which waypoint a tap was meant for', () => {
  it('takes the nearest pin within reach', () => {
    const got = pickWaypoint([c('far', 130, 100), c('near', 105, 100)], 100, 100, 37, 'waypoint-label');
    expect(got.id).toBe('near');
    expect(got.weighed.map((w) => [w.id, w.d])).toEqual([
      ['far', 30],
      ['near', 5],
    ]);
  });

  it('counts a tap on a name as a tap a little way from its pin', () => {
    const got = pickWaypoint([c('a', 100, 100, 'waypoint-label')], 100, 100 + LABEL_ALLOWANCE_PX + 10, 37, 'waypoint-label');
    expect(got.id).toBe('a');
    expect(got.weighed[0]!.d).toBe(10);
  });

  it('never picks a pin being placed, one with no id, or one out of reach', () => {
    expect(pickWaypoint([c('p', 100, 100, 'waypoint-pin', true), c(null, 100, 100), c('x', 140, 100)], 100, 100, 37, 'waypoint-label').id).toBeNull();
  });
});

describe('the tap log a tester reads', () => {
  it('keeps the last few taps, newest last, and hands out copies', () => {
    const log = new TapLog(2);
    const rec = (n: number) => ({ timeMs: n, x: 0, y: 0, zoom: 17, waypoint: { id: null, weighed: [] }, sketch: null, track: null, site: false, outcome: '' });
    log.add(rec(1));
    const second = log.add(rec(2));
    log.add(rec(3));
    expect(log.list().map((r) => r.timeMs)).toEqual([2, 3]);
    second.outcome = 'opened details: parcel';
    expect(log.list()[0]!.outcome).toBe('opened details: parcel');
    log.list()[0]!.outcome = 'changed by a reader';
    expect(log.list()[0]!.outcome).toBe('opened details: parcel');
  });
});

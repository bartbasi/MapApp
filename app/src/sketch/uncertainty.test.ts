// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Expected figures worked out by hand from the rule at the top of
// uncertainty.ts (a phone accuracy of 3 m is 9.8425 ft).

import { describe, expect, it } from 'vitest';
import { oneDegreeFt, sketchUncertainty } from './uncertainty';

describe('sketchUncertainty', () => {
  it('with one anchor, allows the GPS accuracy and a 1 degree turn at each corner', () => {
    const u = sketchUncertainty({ anchorAccuracyM: 3, second: null, scaled: false, misclosureFt: 0, distancesFt: [0, 132, Math.hypot(66, 132), 66] });
    expect(u.perCornerFt).toEqual([10, 11, 11, 10]);
    expect(u.largestFt).toBe(11);
    expect(u.largestAt).toBe(2);
    expect(u.parts.positionFt).toBeCloseTo(9.842520, 6);
    expect(u.parts.turnFt).toBeCloseTo(2.575635, 6);
    expect(u.turnDeg).toBe(1);
    expect(u.secondPointHelps).toBeNull();
  });

  it('adds the description’s own gap at every corner but the anchor', () => {
    const u = sketchUncertainty({ anchorAccuracyM: 3, second: null, scaled: false, misclosureFt: 0.2, distancesFt: [0, 300] });
    expect(u.perCornerFt).toEqual([10, 12]);
    expect(u.parts.turnFt).toBeCloseTo(5.235722, 6);
    expect(u.parts.closureFt).toBe(0.2);
  });

  it('takes a larger turn allowance for an old magnetic description', () => {
    const u = sketchUncertainty({ anchorAccuracyM: 3, second: null, scaled: false, misclosureFt: 0, distancesFt: [0, 300], turnAllowanceDeg: 4 });
    expect(u.parts.turnFt).toBeCloseTo(300 * Math.sin((4 * Math.PI) / 180), 9);
    expect(u.largestFt).toBe(24);
  });

  it('with a second point close by, says it fixes the turn worse than the allowance', () => {
    const u = sketchUncertainty({ anchorAccuracyM: 3, second: { accuracyM: 3, baselineFt: 150 }, scaled: false, misclosureFt: 0, distancesFt: [0, 150] });
    expect(u.turnDeg).toBeCloseTo(5.301646, 6);
    expect(u.secondPointHelps).toBe(false);
    expect(u.perCornerFt).toEqual([10, 17]);
  });

  it('with a second point a quarter mile away, fixes the turn to about 0.6 degree', () => {
    const u = sketchUncertainty({ anchorAccuracyM: 3, second: { accuracyM: 3, baselineFt: 1320 }, scaled: false, misclosureFt: 0, distancesFt: [0, 1320] });
    expect(u.turnDeg).toBeCloseTo(0.604163, 6);
    expect(u.secondPointHelps).toBe(true);
    expect(u.perCornerFt).toEqual([10, 18]);
  });

  it('adds the stretch when the figure was scaled to the second point', () => {
    const u = sketchUncertainty({ anchorAccuracyM: 3, second: { accuracyM: 3, baselineFt: 1320 }, scaled: true, misclosureFt: 0, distancesFt: [0, 1320] });
    expect(u.parts.scaleFt).toBeCloseTo(13.919425, 6);
    expect(u.perCornerFt).toEqual([10, 23]);
  });

  it('says what one degree does', () => {
    expect(oneDegreeFt(100)).toBeCloseTo(1.745241, 6);
    expect(oneDegreeFt(1320)).toBeCloseTo(23.037176, 6);
  });
});

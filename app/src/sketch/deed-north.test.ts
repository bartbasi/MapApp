// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { TRUE_NORTH_TURN_DEG, deedNorthOf, deedNorthOptions } from './deed-north';
import { DEFAULT_OPTIONS } from './saved-sketch';
import { degreesText, twoPointText } from './sketch-text';
import { sketchUncertainty } from './uncertainty';

describe("the deed's north", () => {
  it('true north halves the turn allowance; not known keeps one degree', () => {
    expect(deedNorthOptions('true')).toEqual({ bearingBasis: 'true', turnAllowanceDeg: 0.5 });
    expect(deedNorthOptions('not-known')).toEqual({ bearingBasis: 'not-stated', turnAllowanceDeg: 1 });
    expect(deedNorthOf(DEFAULT_OPTIONS)).toBe('not-known');
    expect(deedNorthOf({ bearingBasis: 'true' })).toBe('true');
    expect(deedNorthOf({ bearingBasis: 'magnetic' })).toBeNull();
  });

  it('halves the turn part of the uncertainty at a far corner', () => {
    const base = { anchorAccuracyM: 0, second: null, scaled: false, misclosureFt: 0, distancesFt: [0, 1000] };
    const one = sketchUncertainty({ ...base, turnAllowanceDeg: 1 });
    const half = sketchUncertainty({ ...base, turnAllowanceDeg: TRUE_NORTH_TURN_DEG });
    // 1 degree at 1,000 ft is 17.45 ft; half a degree is 8.73 ft.
    expect(one.parts.turnFt).toBeCloseTo(17.45, 1);
    expect(half.parts.turnFt).toBeCloseTo(8.73, 1);
  });
});

describe('degreesText', () => {
  it('says half a degree, 1 degree and 2.5 degrees', () => {
    expect([0.5, 1, 2, 2.5].map(degreesText)).toEqual(['half a degree', '1 degree', '2 degrees', '2.5 degrees']);
  });
});

describe('the two-corner result', () => {
  const fit = { rotationDeg: 0.2, deedDistanceFt: 112.7, groundDistanceFt: 113, mismatchFt: 0.3, scaleToFit: 113 / 112.7 };
  it('says "the description" for a description and "the sizes you entered" for a lot entered by its sizes', () => {
    expect(twoPointText(fit, false, 18)[0]).toMatch(/^The description puts these two corners 112\.7.ft apart\./);
    expect(twoPointText(fit, false, 18, true, 'sizes')[0]).toMatch(/^The sizes you entered put these two corners 112\.7.ft apart\./);
  });
});

// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The expected values were computed apart from this code, with Vincenty's
// inverse formula on the WGS84 ellipsoid (distances) and the exact formula
// for the area of a latitude and longitude box on the ellipsoid (areas).

import { describe, expect, it } from 'vitest';
import { groundDistanceM, pathLengthM, polygonAreaM2, ringAreaM2, ringSignedAreaM2, type LngLatPair } from './ground';

describe('groundDistanceM', () => {
  it('agrees with the geodesic to a tenth of a millimeter in Macon County', () => {
    const cases: [LngLatPair, LngLatPair, number][] = [
      // 0.001 degree east at 39.845 N: a degree of longitude here is not a degree of latitude.
      [[-88.955, 39.845], [-88.954, 39.845], 85.5866],
      [[-88.955, 39.845], [-88.955, 39.846], 111.0317],
      [[-88.955, 39.845], [-88.95, 39.849], 616.7371],
      [[-89.06, 39.915], [-89.04, 39.915], 1709.9929],
      [[-89.0, 40.0], [-89.0, 40.01], 1110.3473],
    ];
    for (const [a, b, want] of cases) expect(groundDistanceM(a, b)).toBeCloseTo(want, 4);
  });

  it('is within 0.11 m over 47 km', () => {
    expect(Math.abs(groundDistanceM([-89.2, 39.7], [-88.8, 40.0]) - 47763.5363)).toBeLessThan(0.11);
  });

  it('is not the web mercator distance', () => {
    // Web mercator would make 0.001 degree of longitude 111.3 m at any latitude.
    expect(groundDistanceM([-88.955, 39.845], [-88.954, 39.845])).toBeLessThan(86);
  });

  it('adds up a path', () => {
    expect(pathLengthM([[-88.955, 39.845], [-88.954, 39.845], [-88.954, 39.846]])).toBeCloseTo(85.5866 + 111.0318, 2);
    expect(pathLengthM([[-88.955, 39.845]])).toBe(0);
  });
});

describe('ringAreaM2', () => {
  it('agrees with the exact area of a box on the ellipsoid', () => {
    const box = (w: number, s: number, e: number, n: number): LngLatPair[] => [[w, s], [e, s], [e, n], [w, n]];
    expect(ringAreaM2(box(-88.955, 39.845, -88.954, 39.846))).toBeCloseTo(9502.756, 1);
    expect(ringAreaM2(box(-89.07, 39.91, -89.06, 39.92))).toBeCloseTo(949328.199, 0);
    expect(ringAreaM2(box(-88.9551, 39.8451, -88.9549, 39.8452))).toBeCloseTo(190.056, 2);
  });

  it('gives a sign by direction and the same size either way', () => {
    const ccw: LngLatPair[] = [[-88.955, 39.845], [-88.954, 39.845], [-88.954, 39.846], [-88.955, 39.846]];
    expect(ringSignedAreaM2(ccw)).toBeGreaterThan(0);
    expect(ringSignedAreaM2([...ccw].reverse())).toBeLessThan(0);
    expect(ringAreaM2([...ccw, ccw[0]!])).toBeCloseTo(9502.756, 1);
  });

  it('takes holes away', () => {
    const outer: LngLatPair[] = [[-88.955, 39.845], [-88.954, 39.845], [-88.954, 39.846], [-88.955, 39.846]];
    const hole: LngLatPair[] = [[-88.9551 + 0.0006, 39.8451], [-88.9549 + 0.0006, 39.8451], [-88.9549 + 0.0006, 39.8452], [-88.9551 + 0.0006, 39.8452]];
    expect(polygonAreaM2([outer, hole])).toBeCloseTo(9502.756 - 190.056, 0);
  });
});

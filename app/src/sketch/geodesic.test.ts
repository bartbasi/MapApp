// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The geodesic code against Vincenty's formulas (test-geodesic.ts), a
// separate method. Vincenty's inverse is first checked against two
// distances published in geo/ground.test.ts, worked out elsewhere.

import { describe, expect, it } from 'vitest';
import { groundDistanceM, type LngLatPair } from '../geo/ground';
import { geodesicDirect, geodesicInverse } from './geodesic';
import { vincentyDirect, vincentyInverse } from './test-geodesic';

const HERE: LngLatPair = [-88.2434, 40.1164];

describe('the Vincenty reference', () => {
  it('agrees with distances worked out elsewhere', () => {
    expect(vincentyInverse([-88.955, 39.845], [-88.95, 39.849]).distanceM).toBeCloseTo(616.7371, 4);
    expect(vincentyInverse([-89.2, 39.7], [-88.8, 40.0]).distanceM).toBeCloseTo(47763.5363, 4);
  });

  it('goes there and back', () => {
    const b = vincentyDirect(HERE, 37, 2500);
    const inv = vincentyInverse(HERE, b);
    expect(inv.distanceM).toBeCloseTo(2500, 7);
    expect(inv.azimuthDeg).toBeCloseTo(37, 8);
  });
});

describe('geodesicDirect and geodesicInverse', () => {
  const azimuths = Array.from({ length: 48 }, (_, i) => i * 7.5);

  it.each([
    [1000, 0.000001],
    [5000, 0.000001],
  ])('lands within a thousandth of a millimeter of Vincenty at %i m, in every direction', (d, tolM) => {
    let worst = 0;
    for (const az of azimuths) worst = Math.max(worst, groundDistanceM(geodesicDirect(HERE, az, d).at, vincentyDirect(HERE, az, d)));
    expect(worst).toBeLessThan(tolM);
  });

  it('gives the same distance and direction back as Vincenty, up to 5 km', () => {
    for (const d of [10, 150, 1000, 5000]) {
      for (const az of azimuths) {
        const b = vincentyDirect(HERE, az, d);
        const got = geodesicInverse(HERE, b);
        const want = vincentyInverse(HERE, b);
        expect(Math.abs(got.distanceM - want.distanceM)).toBeLessThan(1e-6);
        const dAz = Math.abs(((got.azimuthDeg - want.azimuthDeg + 540) % 360) - 180);
        // The direction, as how far sideways it moves the far point: under a thousandth of a millimeter.
        expect(((dAz * Math.PI) / 180) * d).toBeLessThan(1e-6);
      }
    }
  });

  it('gives the direction at the far end', () => {
    // Going due east, a geodesic turns toward the equator: at 5 km its direction is 90° plus the meridians' convergence.
    const r = geodesicDirect(HERE, 90, 5000);
    const back = vincentyInverse(r.at, HERE);
    expect(r.azimuthDeg).toBeCloseTo((back.azimuthDeg + 180) % 360, 6);
    expect(r.azimuthDeg - 90).toBeCloseTo(0.0379, 3);
  });

  it('handles nothing to do', () => {
    expect(geodesicInverse(HERE, HERE)).toEqual({ distanceM: 0, azimuthDeg: 0 });
    expect(geodesicDirect(HERE, 45, 0).at).toEqual([HERE[0], HERE[1]]);
  });
});

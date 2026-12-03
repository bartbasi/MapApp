// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Placing figures on the ground, checked against Vincenty's direct and
// inverse formulas (test-geodesic.ts), a method separate from the code.

import { describe, expect, it } from 'vitest';
import { groundDistanceM, type LngLatPair } from '../geo/ground';
import { fitTwoPoints, placePoint, placePoints, type Placement } from './place';
import { vincentyDirect, vincentyInverse } from './test-geodesic';
import type { XY } from './traverse';

const FT = 0.3048;
const A: LngLatPair = [-88.2434, 40.1164];
const RECT: XY[] = [[0, 0], [0, 132], [66, 132], [66, 0]];

describe('placing a figure on its anchor', () => {
  it('puts each corner at the geodesic distance and direction from the anchor', () => {
    const pl: Placement = { anchorXY: [0, 0], anchorAt: A, rotationDeg: 0, scale: 1 };
    const got = placePoints(RECT, pl);
    expect(got[0]).toEqual(A);
    for (let i = 1; i < 4; i++) {
      const [x, y] = RECT[i]!;
      const want = vincentyDirect(A, (Math.atan2(x, y) * 180) / Math.PI, Math.hypot(x, y) * FT);
      expect(groundDistanceM(got[i]!, want)).toBeLessThan(1e-6);
    }
    // The sides come out the length the description gives.
    expect(vincentyInverse(got[1]!, got[2]!).distanceM / FT).toBeCloseTo(66, 6);
    expect(vincentyInverse(got[2]!, got[3]!).distanceM / FT).toBeCloseTo(132, 6);
  });

  it('anchors any corner, and turns about it', () => {
    const pl: Placement = { anchorXY: [66, 132], anchorAt: A, rotationDeg: 12.5, scale: 1 };
    const got = placePoint([0, 0], pl);
    // From the north-east corner to the south-west one is 180° + 26.565°, turned 12.5° clockwise.
    const want = vincentyDirect(A, 180 + (Math.atan2(66, 132) * 180) / Math.PI + 12.5, Math.hypot(66, 132) * FT);
    expect(groundDistanceM(got, want)).toBeLessThan(1e-6);
  });

  it('keeps every length within half a millimeter for a 5 km figure, and far closer for 1 km', () => {
    // A square anchored at one corner. The side between the two far corners is the one the method stretches most.
    for (const [sideM, tolM] of [
      [1000, 0.00001],
      [5000, 0.001],
    ] as const) {
      const s = sideM / FT;
      const pts = placePoints([[0, 0], [0, s], [s, s], [s, 0]], { anchorXY: [0, 0], anchorAt: A, rotationDeg: 0, scale: 1 });
      for (let i = 0; i < 4; i++) {
        const len = vincentyInverse(pts[i]!, pts[(i + 1) % 4]!).distanceM;
        expect(Math.abs(len - sideM), `side ${i} of the ${sideM} m square`).toBeLessThan(tolM);
      }
    }
  });
});

describe('the two-point fit', () => {
  it('finds the turn and the mismatch between the description and the ground', () => {
    // The description puts corner 2 at (66, 132) from corner 0. On the ground it lies 7.5° clockwise of that, 1.2 ft short.
    const deedAz = (Math.atan2(66, 132) * 180) / Math.PI;
    const deedFt = Math.hypot(66, 132);
    const B = vincentyDirect(A, deedAz + 7.5, (deedFt - 1.2) * FT);
    const fit = fitTwoPoints([0, 0], [66, 132], A, B)!;
    expect(fit.rotationDeg).toBeCloseTo(7.5, 8);
    expect(fit.deedDistanceFt).toBeCloseTo(147.5805, 4);
    expect(fit.groundDistanceFt).toBeCloseTo(deedFt - 1.2, 6);
    expect(fit.mismatchFt).toBeCloseTo(-1.2, 6);
    expect(fit.scaleToFit).toBeCloseTo((deedFt - 1.2) / deedFt, 9);

    // Placed with that turn, corner 2 lies in the direction of B, at the description's distance.
    const placed = placePoint([66, 132], { anchorXY: [0, 0], anchorAt: A, rotationDeg: fit.rotationDeg, scale: 1 });
    expect(vincentyInverse(A, placed).azimuthDeg).toBeCloseTo(vincentyInverse(A, B).azimuthDeg, 8);
    expect(vincentyInverse(A, placed).distanceM / FT).toBeCloseTo(deedFt, 6);
    // Only when asked to scale does it land on B.
    const scaled = placePoint([66, 132], { anchorXY: [0, 0], anchorAt: A, rotationDeg: fit.rotationDeg, scale: fit.scaleToFit });
    expect(groundDistanceM(scaled, B)).toBeLessThan(1e-6);
  });

  it('turns counterclockwise when the ground says so, across north', () => {
    const B = vincentyDirect(A, 357, 100 * FT);
    const fit = fitTwoPoints([0, 0], [0, 100], A, B)!;
    expect(fit.rotationDeg).toBeCloseTo(-3, 8);
  });

  it('refuses two points on top of each other', () => {
    expect(fitTwoPoints([0, 0], [0, 100], A, A)).toBeNull();
    expect(fitTwoPoints([0, 0], [0, 0], A, vincentyDirect(A, 0, 10))).toBeNull();
  });
});

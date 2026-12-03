// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import type { LngLatPair } from '../geo/ground';
import type { DimensionSide } from './parcel-dimensions';
import { bearingDeg, compassWord, insideFill, sideList } from './side-list';

const label = (m: number, about: boolean) => `${about ? 'about ' : ''}${Math.round(m / 0.3048)} ft`;

/** Sides round a ring given in meters east and north of a point in Decatur. */
function ring(pts: [number, number][], about: boolean[] = []): DimensionSide[] {
  const k = 111_320 * Math.cos((39.845 * Math.PI) / 180);
  const ll = (p: [number, number]): LngLatPair => [-88.954 + p[0] / k, 39.845 + p[1] / 111_320];
  return pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length]!;
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return { points: [ll(p), ll(q)], lengthM: len, chordM: len, straight: !about[i], about: !!about[i], ring: 0, hole: false };
  });
}

describe('compass words', () => {
  it('splits the circle into eight words of 45 degrees', () => {
    expect([0, 22, 23, 90, 180, 200, 248, 270, 337.4, 337.6, 359].map(compassWord)).toEqual([
      'north',
      'north',
      'northeast',
      'east',
      'south',
      'south',
      'west',
      'west',
      'northwest',
      'north',
      'north',
    ]);
  });

  it('measures a bearing on the ground, not in degrees of longitude', () => {
    // 1 m east and 1 m north at 39.8 degrees north is northeast, 45 degrees.
    const k = Math.cos((39.8 * Math.PI) / 180);
    expect(bearingDeg([-89, 39.8], [-89 + 1 / (111_320 * k), 39.8 + 1 / 111_320])).toBeCloseTo(45, 1);
  });
});

describe('sideList', () => {
  it('reads a lot clockwise from the north side, whichever way its ring runs', () => {
    const cw = ring([[0, 0], [0, 31], [15, 31], [15, 0]]);
    const ccw = ring([[0, 0], [15, 0], [15, 31], [0, 31]]);
    const want = [
      {
        title: null,
        items: [
          { name: 'North side', length: '49 ft' },
          { name: 'East side', length: '102 ft' },
          { name: 'South side', length: '49 ft' },
          { name: 'West side', length: '102 ft' },
        ],
      },
    ];
    expect(sideList({ sides: cw }, label)).toEqual(want);
    expect(sideList({ sides: ccw }, label)).toEqual(want);
  });

  it('names the sides of a lot turned 45 degrees by the way each faces, and gives a curve with about', () => {
    const d = 20 / Math.SQRT2;
    const g = sideList({ sides: ring([[0, 0], [d, d], [2 * d, 0], [d, -d]], [false, true, false, false]) }, label);
    expect(g[0]!.items).toEqual([
      { name: 'Northwest side', length: '66 ft' },
      { name: 'Northeast side', length: 'about 66 ft' },
      { name: 'Southeast side', length: '66 ft' },
      { name: 'Southwest side', length: '66 ft' },
    ]);
  });

  it('keeps the same word for two sides that face the same way', () => {
    // An L: two north sides and two east sides.
    const g = sideList({ sides: ring([[0, 0], [0, 40], [20, 40], [20, 20], [40, 20], [40, 0]]) }, label);
    expect(g[0]!.items.map((i) => i.name)).toEqual(['North side', 'East side', 'North side', 'East side', 'South side', 'West side']);
    // Two north sides: the list starts from the longer one.
    const notched = sideList({ sides: ring([[0, 0], [0, 40], [40, 40], [40, 30], [50, 30], [50, 40], [60, 40], [60, 0]]) }, label);
    expect(notched[0]!.items.slice(0, 2)).toEqual([
      { name: 'North side', length: '131 ft' },
      { name: 'East side', length: '33 ft' },
    ]);
  });
});

describe('insideFill', () => {
  it('is true inside the parcel and false in its hole and outside', () => {
    const fill = {
      type: 'MultiPolygon' as const,
      coordinates: [
        [
          [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]],
          [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]],
        ],
      ],
    };
    expect(insideFill(fill, [2, 2])).toBe(true);
    expect(insideFill(fill, [5, 5])).toBe(false);
    expect(insideFill(fill, [12, 5])).toBe(false);
  });
});

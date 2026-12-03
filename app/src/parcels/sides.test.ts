// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import type { LngLatPair } from '../geo/ground';
import { LocalFrame } from './local-frame';
import { isCorner, outlineSides, simplifiedIndices } from './sides';

// Shapes are drawn in meters east and north of a point in Decatur, then
// turned into longitude and latitude. At the frame's origin a meter in the
// frame is a ground meter to a few parts in a million.
const frame = new LocalFrame(-88.955, 39.845);
const ll = (pts: [number, number][]): LngLatPair[] => pts.map(([x, y]) => frame.toLngLat(x, y));
const FT = 0.3048;

/** Points every `step` meters along a straight line from a to b, a included, b left out. */
function line(a: [number, number], b: [number, number], step: number): [number, number][] {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(len / step));
  return Array.from({ length: n }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n] as [number, number]);
}

/** Points along an arc about c, from angle a0 to a1 (degrees, counterclockwise from east), a1 left out. */
function arc(c: [number, number], r: number, a0: number, a1: number, stepDeg: number): [number, number][] {
  const n = Math.max(1, Math.round(Math.abs(a1 - a0) / stepDeg));
  return Array.from({ length: n }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)] as [number, number];
  });
}

const lengths = (pts: [number, number][], closed = true) =>
  outlineSides(ll(pts), closed)
    .map((s) => Math.round(s.lengthM * 1000) / 1000)
    .sort((a, b) => a - b);

describe('isCorner', () => {
  it('follows the four rules', () => {
    expect(isCorner(90, 1, 1)).toBe(true);
    expect(isCorner(60, 1, 1)).toBe(true);
    expect(isCorner(59, 1, 1)).toBe(false); // two short pieces: a curve
    expect(isCorner(12, 30, 30)).toBe(true); // a bend in a long line
    expect(isCorner(9, 30, 30)).toBe(false);
    expect(isCorner(4, 30, 2)).toBe(true); // a straight line meeting a curve
    expect(isCorner(2, 30, 2)).toBe(false);
  });
});

describe('simplifiedIndices', () => {
  it('drops points on a straight line and keeps the bends', () => {
    expect(simplifiedIndices([[0, 0], [1, 0.01], [2, 0], [2, 5], [2.1, 10]], 0.15)).toEqual([0, 2, 4]);
  });
});

describe('outlineSides', () => {
  it('gives a town lot four sides however many points its lines have', () => {
    // 50 ft by 150 ft, with neighbours' corners on its long sides.
    const w = 50 * FT;
    const h = 150 * FT;
    const pts: [number, number][] = [[0, 0], [w, 0], [w, h / 3], [w, (2 * h) / 3], [w, h], [0, h], [0, h / 2]];
    const sides = outlineSides(ll(pts), true);
    expect(sides).toHaveLength(4);
    expect(sides.every((s) => s.straight && !s.about)).toBe(true);
    expect(lengths(pts)).toEqual([15.24, 15.24, 45.72, 45.72]);
  });

  it('is not misled by the rounding of the stored outline', () => {
    // The same lot drawn every meter, each point moved up to 0.057 m (half a tile unit) each way.
    const w = 50 * FT;
    const h = 150 * FT;
    let seed = 7;
    const jitter = () => {
      seed = (seed * 16807) % 2147483647;
      return ((seed / 2147483647) * 2 - 1) * 0.057;
    };
    const pts = [...line([0, 0], [w, 0], 1), ...line([w, 0], [w, h], 1), ...line([w, h], [0, h], 1), ...line([0, h], [0, 0], 1)].map(
      ([x, y]) => [x + jitter(), y + jitter()] as [number, number],
    );
    const sides = outlineSides(ll(pts), true);
    expect(sides).toHaveLength(4);
    for (const s of sides) {
      expect(s.straight).toBe(true);
      const want = s.chordM > 30 ? h : w;
      // Zigzag inflates a path, so the length is compared within the data's own rounding: 0.16 m.
      expect(Math.abs(s.chordM - want)).toBeLessThan(0.16);
    }
  });

  it('keeps a short jog as a side of its own', () => {
    const pts: [number, number][] = [[0, 0], [20, 0], [20, 15], [22, 15], [22, 40], [0, 40]];
    expect(lengths(pts)).toEqual([2, 15, 20, 22, 25, 40]);
  });

  it('gives a curve one side, with its length along the curve, and keeps the straight frontage either side', () => {
    // A 30 m square with its north-east corner rounded on an 8 m radius, drawn every 3 degrees.
    const pts: [number, number][] = [[0, 0], [30, 0], [30, 22], ...arc([22, 22], 8, 0, 90, 3), [22, 30], [0, 30]];
    const sides = outlineSides(ll(pts), true);
    expect(sides).toHaveLength(5);
    const curved = sides.filter((s) => !s.straight);
    expect(curved).toHaveLength(1);
    // The whole outline: 30 + 30 + 22 + 22 plus the curve, drawn every 3 degrees on an 8 m radius.
    const curve = 8 * 2 * Math.sin((1.5 * Math.PI) / 180) * 30;
    expect(sides.reduce((s, x) => s + x.lengthM, 0)).toBeCloseTo(104 + curve, 3);
    // Where the curve leaves the straight frontage is known only to about a meter, so both frontages say "about".
    const frontage = sides.filter((s) => s.straight && s.about);
    expect(frontage).toHaveLength(2);
    for (const f of frontage) expect(Math.abs(f.lengthM - 22)).toBeLessThan(1.5);
    // The two sides away from the curve are exact.
    expect(sides.filter((s) => !s.about).map((s) => Math.round(s.lengthM * 1000) / 1000)).toEqual([30, 30]);
  });

  it('gives a ragged creek edge one side and no label per point', () => {
    // A 200 m by 120 m field whose west edge follows a creek: 60 pieces wandering up to 4 m.
    const creek: [number, number][] = Array.from({ length: 60 }, (_, i) => [-4 * Math.sin(i * 0.9) * Math.cos(i * 0.37), 120 - 2 * i] as [number, number]);
    const pts: [number, number][] = [[0, 0], [200, 0], [200, 120], ...creek];
    const sides = outlineSides(ll(pts), true);
    expect(sides).toHaveLength(4);
    const ragged = sides.filter((s) => !s.straight);
    expect(ragged).toHaveLength(1);
    expect(ragged[0]!.lengthM).toBeGreaterThan(120);
    expect(ragged[0]!.points).toHaveLength(61);
  });

  it('keeps a gentle road curve with long chords in one side', () => {
    // A 300 m radius curve drawn every 15 m (about 2.9 degrees a point), between two straight lines.
    const curve = arc([0, -300], 300, 120, 60, 2.865);
    const pts: [number, number][] = [...curve, [150, -400], [-150, -400]];
    const sides = outlineSides(ll(pts), true);
    expect(sides).toHaveLength(4);
    expect(sides.filter((s) => !s.straight)).toHaveLength(1);
  });

  it('merges a long line drawn with a slight bend into one side, marked as not straight', () => {
    const pts: [number, number][] = [[0, 0], [100, 0], [200, 3], [200, 50], [0, 50]];
    const sides = outlineSides(ll(pts), true);
    expect(sides).toHaveLength(4);
    expect(sides.filter((s) => !s.straight)).toHaveLength(1);
  });

  it('gives a round outline one curved side', () => {
    const sides = outlineSides(ll(arc([0, 0], 20, 0, 360, 4)), true);
    expect(sides).toHaveLength(1);
    expect(sides[0]!.straight).toBe(false);
    expect(sides[0]!.lengthM).toBeCloseTo(20 * 2 * Math.sin((2 * Math.PI) / 180) * 90, 3);
  });

  it('measures an open chain from end to end', () => {
    expect(lengths([[0, 0], [10, 0], [10, 10]], false)).toEqual([10, 10]);
  });

  it('accepts a ring that repeats its first point', () => {
    expect(lengths([[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]])).toEqual([10, 10, 10, 10]);
  });

  it('measures on the ground, not in degrees', () => {
    // 0.001 degree east and 0.001 degree north at 39.845 N (the geodesic values from ground.test.ts).
    const sides = outlineSides([[-88.955, 39.845], [-88.954, 39.845], [-88.954, 39.846], [-88.955, 39.846]], true);
    const sorted = sides.map((s) => s.lengthM).sort((a, b) => a - b);
    expect(sorted[0]).toBeCloseTo(85.5866, 1);
    expect(sorted[3]).toBeCloseTo(111.0317, 3);
  });
});
